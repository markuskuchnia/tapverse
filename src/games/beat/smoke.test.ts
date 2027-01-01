/** Runs every Beat Rush screen with a fake canvas: catches crashes without a browser. */
import { describe, expect, it } from 'vitest';
import { silentAudio } from '../../audio/types';
import type { AppContext, Scene } from '../../core/scene';
import { defaultSave } from '../../core/storage';
import { GameSelectScene } from '../../scenes/gameSelect';
import type { ShopScene } from '../../scenes/shop';
import { beatCard } from './card';
import { STEP } from './config';
import { BeatHubScene } from './hub';
import { LEVELS, getLevel, levelSeconds } from './levels';
import { SpanPlayer } from './logic';
import { BeatScene } from './scene';
import { beatShop } from './shop';
import { SKINS, drawArrowShip, drawBall, drawJet, drawSkin, drawWings } from './skins';

function fakeCtx(): CanvasRenderingContext2D {
  const gradient = { addColorStop: () => undefined };
  const target: Record<string | symbol, unknown> = {
    globalAlpha: 1,
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    measureText: (s: string) => ({ width: s.length * 12 }),
  };
  return new Proxy(target, {
    get: (t, p) => (p in t ? t[p] : () => undefined),
    set: (t, p, v) => {
      t[p] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

function fakeApp(): AppContext & { scene: Scene | null } {
  const app = {
    save: defaultSave(),
    isTouch: false,
    audio: silentAudio,
    scene: null as Scene | null,
    persist: () => undefined,
    setScene: (s: Scene) => {
      app.scene = s;
    },
  };
  return app;
}

function unlockAll(app: AppContext): void {
  for (const l of LEVELS) app.save.beat.progress[`level-${l.n}`] = 100;
}

function run(scene: Scene, steps: number, pressEvery: number, holdFor = 3): void {
  const ctx = fakeCtx();
  for (let i = 1; i <= steps; i++) {
    if (pressEvery > 0 && i % pressEvery === 0) scene.onAction?.();
    if (pressEvery > 0 && i % pressEvery === holdFor) scene.onRelease?.();
    scene.update(STEP);
    if (i % 4 === 0) scene.render(ctx);
  }
}

/** Plays a level through the scene with recorded inputs. */
function playSolution(scene: BeatScene, n: number, ctx: CanvasRenderingContext2D, render = 8): void {
  const level = getLevel(n);
  const player = new SpanPlayer(level.solution, level.spec.bpm);
  let t = 0;
  // drum walls and speed portals: the level lasts as long as its music, not length / speed
  const steps = Math.ceil((levelSeconds(level.spec) + 1) / STEP);
  for (let i = 0; i < steps; i++) {
    const inp = player.input(t);
    if (inp.press) scene.onAction();
    if (!inp.press && !inp.hold) scene.onRelease();
    scene.update(STEP);
    if (inp.press && !inp.hold) scene.onRelease();
    t += STEP;
    if (i % render === 0) scene.render(ctx);
  }
}

describe('Beat Rush smoke test', () => {
  it('the hub opens, changes level, opens the shop and starts the game', () => {
    const app = fakeApp();
    const hub = new BeatHubScene(app);
    run(hub, 120, 0);
    hub.onKey('right', true);
    hub.onAction(); // level 2 is locked: stays
    expect(app.scene).toBeNull();
    hub.onKey('left', true);
    hub.onPointerDown(40 + 89, 562 + 30); // shop
    expect(app.scene).not.toBeNull();
    run(app.scene!, 60, 0);
    const hub2 = new BeatHubScene(app);
    hub2.onPointerDown(232 + 89, 562 + 30); // practice on
    hub2.onPointerDown(232 + 89, 562 + 30); // practice off
    hub2.onAction();
    expect(app.scene).toBeInstanceOf(BeatScene);
    hub2.onBack();
    expect(app.scene).toBeInstanceOf(GameSelectScene);
  });

  it('every level runs with random presses, crashes and restarts', () => {
    for (const l of LEVELS) {
      const app = fakeApp();
      unlockAll(app);
      const scene = new BeatScene(app, l.n);
      run(scene, 2400, 37, 20);
      expect(app.save.beat.progress[`level-${l.n}`]).toBe(100);
      expect(app.save.pilotCoins + app.save.stackCoins).toBe(0);
    }
  });

  it('level 1 played with its solution is completed and pays out', () => {
    const app = fakeApp();
    const scene = new BeatScene(app, 1);
    playSolution(scene, 1, fakeCtx());
    expect(app.save.beat.progress['level-1']).toBe(100);
    expect(app.save.beat.progress['coin-1-0']).toBe(1);
    expect(app.save.beat.coins).toBeGreaterThanOrEqual(15 + 10);
    // celebration, then Space = once more
    run(scene, 200, 0);
    scene.onAction();
    run(scene, 60, 0);
    scene.onBack();
    expect(app.scene).toBeInstanceOf(BeatHubScene);
    run(app.scene!, 30, 0);
  });

  it('every level can be won through the scene (renders the whole level)', () => {
    for (const l of LEVELS) {
      const app = fakeApp();
      unlockAll(app);
      app.save.beat.progress[`level-${l.n}`] = 0;
      const scene = new BeatScene(app, l.n);
      playSolution(scene, l.n, fakeCtx(), 3);
      expect(app.save.beat.progress[`level-${l.n}`], l.name).toBe(100);
      for (let i = 0; i < 3; i++) expect(app.save.beat.progress[`coin-${l.n}-${i}`]).toBe(1);
      run(scene, 240, 0);
    }
  });

  it('practice mode uses checkpoints and never saves progress or coins', () => {
    const app = fakeApp();
    const scene = new BeatScene(app, 1, true);
    run(scene, 6000, 29, 10);
    expect(app.save.beat.coins).toBe(0);
    expect(app.save.beat.progress['level-1'] ?? 0).toBe(0);
    const solved = new BeatScene(app, 1, true);
    playSolution(solved, 1, fakeCtx());
    expect(app.save.beat.coins).toBe(0);
  });

  it('every design draws in every mode (cube, jet, arrow, ball, wings)', () => {
    const ctx = fakeCtx();
    for (const s of SKINS) {
      // odd steps, so blinking, lightning and other short moments are hit too
      for (let t = 0; t < 6; t += 0.07) {
        drawSkin(ctx, s.id, 100, 100, 32, t, t, Math.sin(t), t % 1);
        drawSkin(ctx, s.id, 100, 100, 32, t, t, 0, t % 1, false);
        drawJet(ctx, s.id, 100, 100, 40, t, t, 1, 0.5);
        drawArrowShip(ctx, s.id, 100, 100, 30, t, t, t % 1);
        drawBall(ctx, s.id, 100, 100, 32, t, t, t % 1);
        drawWings(ctx, s.id, 100, 100, 34, t, t, t % 1, t % 1);
      }
      const app = fakeApp();
      app.save.beat.owned.push(s.id);
      app.save.beat.selected = s.id;
      run(new BeatScene(app, 1), 900, 40);
      run(new BeatHubScene(app), 30, 0);
    }
  });

  it('the shop spends only pink coins', () => {
    const app = fakeApp();
    app.save.beat.coins = 10_000;
    app.save.pilotCoins = 50;
    app.save.stackCoins = 60;
    app.save.spin.coins = 70;
    app.save.hop.coins = 80;
    const shop = beatShop(app);
    buyEverything(shop);
    expect(app.save.beat.owned.length).toBe(SKINS.length);
    expect(app.save.beat.coins).toBe(10_000 - SKINS.reduce((sum, s) => sum + s.price, 0));
    expect(app.save.pilotCoins).toBe(50);
    expect(app.save.stackCoins).toBe(60);
    expect(app.save.spin.coins).toBe(70);
    expect(app.save.hop.coins).toBe(80);
    expect(SKINS.length).toBeGreaterThanOrEqual(12);
    expect(SKINS[0]).toMatchObject({ id: 'classic', price: 0 });
  });

  it('has 41 designs: the old 16 unchanged, the new 25 from 50 to 700 coins', () => {
    const old = [
      ['classic', 0],
      ['lime', 5],
      ['frost', 8],
      ['magma', 10],
      ['speaker', 12],
      ['kitty', 14],
      ['ghost', 16],
      ['shades', 18],
      ['neon', 20],
      ['melon', 22],
      ['byte', 24],
      ['cyclops', 26],
      ['cosmo', 28],
      ['rainbow', 30],
      ['pumpkin', 35],
      ['royal', 40],
    ];
    expect(SKINS.length).toBe(41);
    expect(SKINS.slice(0, 16).map((s) => [s.id, s.price])).toEqual(old);
    expect(new Set(SKINS.map((s) => s.id)).size).toBe(SKINS.length);
    expect(new Set(SKINS.map((s) => s.name)).size).toBe(SKINS.length);
    const added = SKINS.slice(16);
    expect(added[0].price).toBe(50);
    expect(added[added.length - 1].price).toBe(700);
    for (let i = 1; i < SKINS.length; i++) expect(SKINS[i].price).toBeGreaterThan(SKINS[i - 1].price);
    // prices climb faster the higher they get (a curve, not a straight line)
    const steps = added.slice(1).map((s, i) => s.price - added[i].price);
    expect(steps[steps.length - 1]).toBeGreaterThan(steps[0]);
    for (const s of SKINS) {
      expect(s.color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(s.color2).toMatch(/^#[0-9a-f]{6}$/i);
      expect(s.name.length).toBeLessThanOrEqual(14);
    }
  });

  it('the shop turns pages with the arrow keys and the dots', () => {
    const app = fakeApp();
    const shop = beatShop(app);
    const ctx = fakeCtx();
    for (let i = 0; i < 7; i++) {
      shop.onKey('right', true);
      shop.render(ctx);
    }
    // tap the last dot: page 7 shows Taktkaiser at the bottom left
    app.save.beat.coins = 700;
    shop.onPointerDown(450 / 2 + 3 * 26, 726);
    shop.onPointerDown(30 + 90, 122 + 2 * 186 + 80);
    expect(app.save.beat.owned).toContain('beatking');
    expect(app.save.beat.coins).toBe(0);
  });

  it('the card shows the stars and draws its preview in both sizes', () => {
    const save = defaultSave();
    expect(beatCard.stat(save)).toBe('⭐ 0 / 16');
    expect(beatCard.isNew(save)).toBe(true);
    save.beat.progress['level-1'] = 100;
    save.beat.progress['level-2'] = 40;
    save.beat.progress.sel = 200;
    expect(beatCard.stat(save)).toBe('⭐ 1 / 16');
    const ctx = fakeCtx();
    for (let t = 0; t < 4; t += 0.1) {
      beatCard.preview(ctx, save, { x: 10, y: 10, w: 186, h: 176 }, t);
      beatCard.preview(ctx, save, { x: 10, y: 10, w: 177, h: 92 }, t);
    }
  });
});

/** Clicks every card of a shop on every page. */
function buyEverything(shop: ShopScene): void {
  const ctx = fakeCtx();
  for (let page = 0; page < Math.ceil(SKINS.length / 6); page++) {
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 2; col++) {
        shop.onPointerDown(30 + col * 210 + 90, 122 + row * 186 + 80);
        shop.update(0.5);
        shop.render(ctx);
      }
    }
    shop.onPointerDown(450 - 70, 720);
  }
}
