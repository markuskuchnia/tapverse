/** Runs every Rico Shot screen with a fake canvas: catches crashes without a browser. */
import { describe, expect, it } from 'vitest';
import { silentAudio } from '../../audio/types';
import type { AppContext, Scene } from '../../core/scene';
import { defaultSave } from '../../core/storage';
import { GAMES } from '../registry';
import { GameSelectScene, tileBox } from '../../scenes/gameSelect';
import { ShopScene } from '../../scenes/shop';
import { ricoCard } from './card';
import { RicoHubScene } from './hub';
import { RicoLevelScene } from './levelSelect';
import { LEVELS } from './levels';
import { starKey, totalStars } from './logic';
import { OUTFITS } from './rico';
import { RicoScene } from './scene';
import { ricoShop } from './shop';
import type { World } from './world';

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

function fakeApp(isTouch = false): AppContext & { scene: Scene | null } {
  const app = {
    save: defaultSave(),
    isTouch,
    audio: silentAudio,
    scene: null as Scene | null,
    persist: () => undefined,
    setScene: (s: Scene) => {
      app.scene = s;
    },
  };
  return app;
}

interface Inside {
  world: World;
  aim: number;
  state: 'play' | 'won' | 'lost';
  lostReason: string;
}

function otherCoins(app: AppContext): number {
  const s = app.save;
  return s.pilotCoins + s.stackCoins + s.beat.coins + s.spin.coins + s.hop.coins + s.dash.coins + s.thumb.coins;
}

/** Runs a scene with mouse drags, arrow keys, Space and button taps. */
function play(scene: Scene, steps: number): void {
  const ctx = fakeCtx();
  for (let i = 1; i <= steps; i++) {
    scene.update(1 / 120);
    const phase = i % 600;
    if (phase === 10) scene.onPointerDown?.(200, 400);
    if (phase > 10 && phase < 60) scene.onPointerMove?.(200 + (phase - 10) * 0.7, 400 - (phase - 10) * 1.6);
    if (phase === 60) scene.onPointerUp?.(235, 320);
    if (phase === 200) scene.onKey?.('up', true);
    if (phase === 290) scene.onKey?.('up', false);
    if (phase === 300) scene.onKey?.('right', true);
    if (phase === 330) scene.onKey?.('right', false);
    if (phase === 340) scene.onAction?.();
    if (phase === 450) scene.onPointerDown?.(450 - 52, 769); // fire button
    if (phase === 452) scene.onPointerUp?.(450 - 52, 769);
    if (phase === 520) scene.onPointerDown?.(-40, 300); // tap next to the canvas
    if (phase === 521) scene.onPointerUp?.(-40, 300);
    if (i % 4 === 0) scene.render(ctx);
  }
}

/** Plays a level like the solution: aims exactly and presses Space at the right moments. */
function solve(app: AppContext & { scene: Scene | null }, n: number): RicoScene {
  const scene = new RicoScene(app, n);
  app.scene = scene;
  const s = scene as unknown as Inside;
  const ctx = fakeCtx();
  const spec = LEVELS[n - 1];
  let shot = 0;
  let idle = 0;
  for (let i = 0; i < 120 * 40 && s.state === 'play'; i++) {
    const w = s.world;
    if (!w.bullet && shot < spec.solution.length) {
      idle += 1 / 120;
      const next = spec.solution[shot];
      const ready = next.t !== undefined ? w.t >= next.t - 1e-9 : w.isSettled() || idle > 3;
      if (ready) {
        s.aim = next.a;
        scene.onAction();
        shot++;
        idle = 0;
      }
    }
    scene.update(1 / 120);
    if (i % 10 === 0) scene.render(ctx);
  }
  for (let i = 0; i < 240; i++) {
    scene.update(1 / 120);
    if (i % 10 === 0) scene.render(ctx);
  }
  return scene;
}

describe('Rico Shot smoke test', () => {
  it('the home screen opens the hub, and the hub opens the level, the levels and the shop', () => {
    const app = fakeApp();
    const select = new GameSelectScene(app);
    select.update(0.1);
    const box = tileBox(GAMES.findIndex((g) => g.id === 'rico'));
    select.onPointerDown(box.x + box.w / 2, box.y + box.h / 2);
    expect(app.scene).toBeInstanceOf(RicoHubScene);
    expect(app.save.lastGame).toBe('rico');
    const hub = app.scene as RicoHubScene;
    play(hub, 240);
    hub.onAction();
    expect(app.scene).toBeInstanceOf(RicoScene);
    expect((app.scene as RicoScene).level).toBe(1);
    hub.onPointerDown(34 + 90, 494 + 30);
    expect(app.scene).toBeInstanceOf(RicoLevelScene);
    hub.onPointerDown(232 + 90, 494 + 30);
    expect(app.scene).toBeInstanceOf(ShopScene);
    hub.onBack();
    expect(app.scene).toBeInstanceOf(GameSelectScene);
  });

  it('every level runs with drags, keys, taps and shots and renders without crashing', () => {
    for (const l of LEVELS) {
      const app = fakeApp(l.n % 2 === 0);
      app.save.rico.level = LEVELS.length;
      const scene = new RicoScene(app, l.n);
      app.scene = scene;
      play(scene, 1_800);
      expect(otherCoins(app), `level ${l.n}`).toBe(0);
    }
  }, 60_000);

  it('the stored solutions clear every level through the scene with 3 stars and pay red coins', () => {
    const app = fakeApp();
    let coins = 0;
    for (const l of LEVELS) {
      const scene = solve(app, l.n);
      const s = scene as unknown as Inside;
      expect(s.state, `level ${l.n}`).toBe('won');
      expect(app.save.rico.progress[starKey(l.n)], `level ${l.n}`).toBe(3);
      expect(app.save.rico.coins).toBeGreaterThan(coins);
      coins = app.save.rico.coins;
      expect(app.save.rico.level).toBe(Math.min(LEVELS.length, l.n + 1));
      // Space goes on to the next level
      scene.update(1);
      scene.onAction();
      if (l.n < LEVELS.length) expect((app.scene as RicoScene).level).toBe(l.n + 1);
      else expect(app.scene).toBeInstanceOf(RicoLevelScene);
    }
    expect(app.save.rico.best).toBe(LEVELS.length * 3);
    expect(totalStars(app.save.rico.progress)).toBe(LEVELS.length * 3);
    expect(ricoCard.stat(app.save)).toBe(`⭐ ${LEVELS.length * 3}`);
    expect(otherCoins(app)).toBe(0);
  }, 60_000);

  it('a replay with more shots keeps the best stars', () => {
    const app = fakeApp();
    solve(app, 1);
    const scene = new RicoScene(app, 1);
    const s = scene as unknown as Inside;
    s.aim = -80;
    scene.onAction();
    for (let i = 0; i < 120 * 4; i++) scene.update(1 / 120);
    s.aim = LEVELS[0].solution[0].a;
    scene.onAction();
    for (let i = 0; i < 120 * 3; i++) scene.update(1 / 120);
    expect(s.state).toBe('won');
    expect(app.save.rico.progress[starKey(1)]).toBe(3);
  });

  it('out of shots and hitting a hostage both lose; Space and the button retry', () => {
    const app = fakeApp();
    const scene = new RicoScene(app, 3);
    app.scene = scene;
    const s = scene as unknown as Inside;
    for (let k = 0; k < 5; k++) {
      s.aim = 90;
      scene.onAction();
      for (let i = 0; i < 120 * 4; i++) scene.update(1 / 120);
    }
    for (let i = 0; i < 120 * 5 && s.state === 'play'; i++) scene.update(1 / 120);
    expect(s.state).toBe('lost');
    scene.render(fakeCtx());
    scene.update(1);
    scene.onAction();
    expect(s.state).toBe('play');
    expect(s.world.shotsLeft).toBe(5);

    const h = new RicoScene(app, 21);
    const hs = h as unknown as Inside;
    hs.aim = (Math.atan2(716 - 696, 200 - 50) * 180) / Math.PI;
    h.onAction();
    for (let i = 0; i < 120 * 3; i++) h.update(1 / 120);
    expect(hs.state).toBe('lost');
    expect(hs.lostReason).toBe('hostage');
    h.render(fakeCtx());
    h.onPointerDown(225, 470 + 37); // "Nochmal"
    expect(hs.state).toBe('play');
    h.onBack();
  });

  it('renders every outfit in the game, the hub and the card', () => {
    for (const o of OUTFITS) {
      const app = fakeApp();
      app.save.rico.owned.push(o.id);
      app.save.rico.selected = o.id;
      play(new RicoScene(app, 1 + (OUTFITS.indexOf(o) % LEVELS.length)), 200);
      play(new RicoHubScene(app), 60);
      ricoCard.preview(fakeCtx(), app.save, { x: 8, y: 8, w: 181, h: 70 }, 1.2);
    }
  });

  it('the level select opens unlocked levels only and switches chapters', () => {
    const app = fakeApp();
    app.save.rico.level = 3;
    const scene = new RicoLevelScene(app);
    app.scene = scene;
    play(scene, 120);
    // tile 4 (row 2, right column) is locked
    scene.onPointerDown(225 + 100, 196 + 102 + 45);
    expect(app.scene).toBe(scene);
    // tile 3 (row 2, left column) is open
    scene.onPointerDown(30 + 96, 196 + 102 + 45);
    expect(app.scene).toBeInstanceOf(RicoScene);
    expect((app.scene as RicoScene).level).toBe(3);
    scene.onKey('right', true);
    scene.onPointerDown(420 - 30, 750);
    scene.render(fakeCtx());
    scene.onAction();
    expect((app.scene as RicoScene).level).toBe(1);
    scene.onBack();
    expect(app.scene).toBeInstanceOf(RicoHubScene);
  });

  it('the shop spends only red coins', () => {
    const app = fakeApp();
    app.save.rico.coins = 10_000;
    app.save.pilotCoins = 50;
    app.save.stackCoins = 50;
    app.save.beat.coins = 50;
    app.save.hop.coins = 50;
    const shop: ShopScene = ricoShop(app);
    const ctx = fakeCtx();
    for (let page = 0; page < 4; page++) {
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 2; col++) {
          shop.onPointerDown(30 + col * 210 + 90, 122 + row * 186 + 80);
          shop.update(0.5);
          shop.render(ctx);
        }
      }
      shop.onPointerDown(450 - 70, 720);
    }
    expect(new Set(app.save.rico.owned)).toEqual(new Set(OUTFITS.map((o) => o.id)));
    const spent = OUTFITS.reduce((s, o) => s + o.price, 0);
    expect(app.save.rico.coins).toBe(10_000 - spent);
    expect([app.save.pilotCoins, app.save.stackCoins, app.save.beat.coins, app.save.hop.coins]).toEqual([50, 50, 50, 50]);
    shop.onBack();
    expect(app.scene).toBeInstanceOf(RicoHubScene);
  });

  it('has at least 12 outfits with a free classic one', () => {
    expect(OUTFITS.length).toBeGreaterThanOrEqual(12);
    expect(OUTFITS[0]).toMatchObject({ id: 'classic', price: 0 });
    expect(new Set(OUTFITS.map((o) => o.id)).size).toBe(OUTFITS.length);
  });

  it('the home card shows its preview and stats', () => {
    const save = defaultSave();
    const ctx = fakeCtx();
    for (let t = 0; t < 6; t += 0.05) {
      ricoCard.preview(ctx, save, { x: 30, y: 134, w: 181, h: 70 }, t);
      ricoCard.preview(ctx, save, { x: 10, y: 10, w: 186, h: 176 }, t);
    }
    expect(ricoCard.stat(save)).toBe('⭐ 0');
    expect(ricoCard.isNew(save)).toBe(true);
  });
});
