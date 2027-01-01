/** Runs every Kick Flick screen with a fake canvas: catches crashes without a browser. */
import { describe, expect, it } from 'vitest';
import { silentAudio } from '../../audio/types';
import type { AppContext, Direction, Scene } from '../../core/scene';
import { defaultSave } from '../../core/storage';
import { GameSelectScene, tileBox } from '../../scenes/gameSelect';
import { ShopScene } from '../../scenes/shop';
import { GAMES } from '../registry';
import { BALLS } from './balls';
import { kickCard } from './card';
import { KickHubScene } from './hub';
import { KickMapScene, MAP_NODES } from './levelSelect';
import { LEVELS } from './levels';
import { starKey, totalStars } from './logic';
import { KickScene } from './scene';
import { kickShop } from './shop';
import type { Sim } from './sim';
import { decodeSolution } from './solution';
import { KICK, WORLD_STARS } from './config';
import { drawKickPreview } from './preview';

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
  sim: Sim;
  state: 'intro' | 'play' | 'end' | 'won' | 'failed';
  paused: boolean;
  stateT: number;
}

const inside = (s: KickScene): Inside => s as unknown as Inside;

function otherCoins(app: AppContext): number {
  const s = app.save;
  return s.pilotCoins + s.stackCoins + s.beat.coins + s.spin.coins + s.hop.coins + s.dash.coins + s.slam.coins + s.rico.coins;
}

/** Holds the arrow keys like the stored solution and presses Space at the right steps. */
function playSolution(app: AppContext & { scene: Scene | null }, n: number, render = 20): KickScene {
  const scene = new KickScene(app, n);
  app.scene = scene;
  const s = inside(scene);
  const ctx = fakeCtx();
  const steps = decodeSolution(LEVELS[n - 1].solution);
  const held: Record<Direction, boolean> = { up: false, down: false, left: false, right: false };
  const hold = (dir: Direction, on: boolean): void => {
    if (held[dir] !== on) scene.onKey(dir, on);
    held[dir] = on;
  };
  scene.onAction(); // skip the intro
  // power shots: Space goes down early enough to be held long
  const charge = Math.ceil(KICK.superHold * 120) + 2;
  const powerAt = steps.findIndex((k) => k.shoot && k.power);
  let shotAt = -1;
  const keys = (k: { dx: number; dy: number }): void => {
    hold('left', k.dx < 0);
    hold('right', k.dx > 0);
    hold('up', k.dy < 0);
    hold('down', k.dy > 0);
  };
  for (let i = 0; i < 120 * 120 && s.state === 'play'; i++) {
    const idx = Math.round(s.sim.t * 120);
    const k = steps[idx];
    if (!k) break;
    keys(k);
    if (powerAt >= 0 && idx === powerAt - charge) scene.onAction();
    if (k.shoot && shotAt !== idx) {
      shotAt = idx;
      if (!k.power) scene.onAction();
      // letting go of Space shoots (and lets go of all keys): press the arrows again
      scene.onRelease();
      for (const d of Object.keys(held) as Direction[]) held[d] = false;
      keys(k);
    }
    scene.update(1 / 120);
    if (i % render === 0) scene.render(ctx);
  }
  for (const d of Object.keys(held) as Direction[]) hold(d, false);
  for (let i = 0; i < 120 * 10 && s.state !== 'won' && s.state !== 'failed'; i++) {
    scene.update(1 / 120);
    if (i % render === 0) scene.render(ctx);
  }
  scene.update(0.6);
  scene.render(ctx);
  return scene;
}

/** Mouse drags, flicks, keys, Space and taps in a loop. */
function poke(scene: Scene, steps: number): void {
  const ctx = fakeCtx();
  for (let i = 1; i <= steps; i++) {
    scene.update(1 / 120);
    const phase = i % 480;
    if (phase === 10) scene.onPointerDown?.(220, 600);
    if (phase > 10 && phase < 120) scene.onPointerMove?.(220 + Math.sin(phase / 10) * 30, 600 - (phase - 10) * 1.5);
    if (phase === 120) scene.onPointerMove?.(240, 330);
    if (phase === 121) scene.onPointerUp?.(250, 250); // flick
    if (phase === 200) scene.onKey?.('up', true);
    if (phase === 260) scene.onKey?.('left', true);
    if (phase === 300) scene.onKey?.('left', false);
    if (phase === 320) scene.onAction?.();
    if (phase === 380) scene.onRelease?.();
    if (phase === 330) scene.onKey?.('up', false);
    if (phase === 400) scene.onPointerDown?.(-30, 300);
    if (phase === 401) scene.onPointerUp?.(-30, 300);
    if (i % 6 === 0) scene.render(ctx);
  }
}

describe('Kick Flick smoke test', () => {
  it('the home screen opens the hub, and the hub opens the game, the map and the shop', () => {
    const app = fakeApp();
    const select = new GameSelectScene(app);
    select.update(0.1);
    select.render(fakeCtx());
    // Kick Flick leads the 3 x 3 grid, below the wide tile of the newest game
    const i = GAMES.findIndex((g) => g.id === 'kick');
    expect(i).toBe(1);
    const box = tileBox(i);
    select.onPointerDown(box.x + box.w / 2, box.y + box.h / 2);
    expect(app.scene).toBeInstanceOf(KickHubScene);
    expect(app.save.lastGame).toBe('kick');
    const hub = app.scene as KickHubScene;
    poke(hub, 240);
    hub.onPointerDown(60 + 165, 640 + 43);
    expect(app.scene).toBeInstanceOf(KickScene);
    expect((app.scene as KickScene).level).toBe(1);
    hub.onPointerDown(34 + 92, 560 + 31);
    expect(app.scene).toBeInstanceOf(KickMapScene);
    hub.onPointerDown(232 + 92, 560 + 31);
    expect(app.scene).toBeInstanceOf(ShopScene);
    hub.onAction();
    expect(app.scene).toBeInstanceOf(KickScene);
    hub.onBack();
    expect(app.scene).toBeInstanceOf(GameSelectScene);
  });

  it('the stored solutions win every level through the scene, pay türkis coins and unlock the next level', () => {
    const app = fakeApp();
    let coins = 0;
    for (const l of LEVELS) {
      const scene = playSolution(app, l.n);
      const s = inside(scene);
      expect(s.state, `level ${l.n}: ${s.sim.reason}`).toBe('won');
      expect(app.save.kick.progress[starKey(l.n)], `level ${l.n}`).toBeGreaterThanOrEqual(1);
      expect(app.save.kick.coins).toBeGreaterThan(coins);
      coins = app.save.kick.coins;
      expect(app.save.kick.level).toBe(Math.min(LEVELS.length, l.n + 1));
      // Space goes on: to the next level, or to the map of the next world
      scene.onAction();
      if (l.n === LEVELS.length) expect(app.scene).toBeInstanceOf(KickMapScene);
      else if (l.n % 10 === 0) expect(app.scene).toBeInstanceOf(KickMapScene);
      else expect((app.scene as KickScene).level).toBe(l.n + 1);
    }
    expect(app.save.kick.best).toBe(totalStars(app.save.kick.progress));
    expect(kickCard.stat(app.save)).toBe(`⭐ ${app.save.kick.best}`);
    expect(otherCoins(app)).toBe(0);
  }, 120_000);

  it('a replay never loses stars or coins it already has', () => {
    const app = fakeApp();
    playSolution(app, 2);
    const stars = app.save.kick.progress[starKey(2)];
    const coins = app.save.kick.coins;
    playSolution(app, 2);
    expect(app.save.kick.progress[starKey(2)]).toBe(stars);
    expect(app.save.kick.coins).toBeGreaterThanOrEqual(coins);
  });

  it('pause stops the game; Weiter goes on, Aufgeben opens the map', () => {
    const app = fakeApp();
    const scene = new KickScene(app, 3);
    app.scene = scene;
    const s = inside(scene);
    scene.onKey('up', true);
    for (let i = 0; i < 60; i++) scene.update(1 / 120);
    // shoot, then pause while the ball flies
    scene.onAction();
    scene.onRelease();
    scene.update(1 / 120);
    expect(s.sim.ball.shooting).toBe(true);
    scene.onBack();
    expect(s.paused).toBe(true);
    const y = s.sim.ball.y;
    const t = s.sim.t;
    for (let i = 0; i < 240; i++) scene.update(1 / 120);
    scene.render(fakeCtx());
    expect(s.sim.ball.y).toBe(y);
    expect(s.sim.t).toBe(t);
    // a flick while paused does nothing
    scene.onPointerDown(220, 700);
    scene.onPointerMove(220, 500);
    scene.onPointerUp(220, 300);
    scene.onPointerDown(75 + 150, 390 + 38); // Weiter
    expect(s.paused).toBe(false);
    scene.update(1 / 120);
    expect(s.sim.t).toBeGreaterThan(t);
    scene.onBack();
    scene.onAction(); // Space goes on as well
    expect(s.paused).toBe(false);
    scene.onBack();
    scene.onPointerDown(75 + 150, 486 + 29); // Aufgeben
    expect(app.scene).toBeInstanceOf(KickMapScene);
    expect(app.save.kick.coins).toBe(0);
  });

  it('running into a defender fails; Space and the button try again', () => {
    const app = fakeApp();
    const scene = new KickScene(app, 2);
    app.scene = scene;
    const s = inside(scene);
    scene.onKey('up', true);
    for (let i = 0; i < 120 * 12 && s.state !== 'failed'; i++) {
      scene.update(1 / 120);
      if (i % 30 === 0) scene.render(fakeCtx());
    }
    scene.onKey('up', false);
    expect(s.state).toBe('failed');
    expect(s.sim.reason).toBe('tackle');
    scene.render(fakeCtx());
    scene.update(0.5);
    scene.onAction();
    expect(s.state).toBe('play');
    expect(s.sim.t).toBe(0);
    // fail again and use the button
    scene.onKey('up', true);
    for (let i = 0; i < 120 * 12 && s.state !== 'failed'; i++) scene.update(1 / 120);
    scene.onKey('up', false);
    scene.onPointerDown(75 + 150, 470 + 40); // Nochmal
    expect(s.state).toBe('play');
    scene.onBack();
    scene.onPointerDown(75 + 150, 486 + 29);
    expect(app.scene).toBeInstanceOf(KickMapScene);
  });

  it('every level runs with drags, flicks, keys and taps and renders without crashing', () => {
    for (const l of LEVELS) {
      const app = fakeApp(l.n % 2 === 0);
      app.save.kick.level = LEVELS.length;
      const scene = new KickScene(app, l.n);
      app.scene = scene;
      poke(scene, 900);
      expect(otherCoins(app), `level ${l.n}`).toBe(0);
    }
  }, 120_000);

  it('the ball stays playable at the field borders', () => {
    const app = fakeApp();
    for (const dir of ['left', 'right'] as const) {
      const scene = new KickScene(app, 1);
      const s = inside(scene);
      scene.onAction();
      scene.onKey(dir, true);
      for (let i = 0; i < 120 * 3; i++) scene.update(1 / 120);
      scene.render(fakeCtx());
      expect(s.state).toBe('play');
      scene.onKey(dir, false);
    }
  });

  it('the map opens unlocked levels only and switches worlds', () => {
    const app = fakeApp();
    app.save.kick.level = 3;
    const map = new KickMapScene(app, 0);
    app.scene = map;
    poke(map, 120);
    app.scene = map;
    const [x4, y4] = MAP_NODES[3];
    map.onPointerDown(x4, y4);
    expect(app.scene).toBe(map);
    const [x3, y3] = MAP_NODES[2];
    map.onPointerDown(x3, y3);
    expect((app.scene as KickScene).level).toBe(3);
    // the next world is locked
    map.onKey('right', true);
    app.scene = map;
    map.render(fakeCtx());
    map.onPointerDown(MAP_NODES[0][0], MAP_NODES[0][1]);
    expect(app.scene).toBe(map);
    map.onPointerDown(450 - 56, 767);
    map.onPointerDown(24 + 32, 767);
    map.onAction();
    expect((app.scene as KickScene).level).toBe(1);
    map.onBack();
    expect(app.scene).toBeInstanceOf(KickHubScene);
  });

  it('a world needs enough stars: the map shows the lock and Space plays the last open level', () => {
    const app = fakeApp();
    app.save.kick.level = 11;
    app.save.kick.progress = { gates: 1 };
    for (let n = 1; n <= 10; n++) app.save.kick.progress[starKey(n)] = 1;
    const map = new KickMapScene(app);
    app.scene = map;
    map.render(fakeCtx());
    map.onKey('right', true);
    map.render(fakeCtx());
    map.onPointerDown(MAP_NODES[0][0], MAP_NODES[0][1]);
    expect(app.scene).toBe(map);
    map.onAction();
    expect((app.scene as KickScene).level).toBe(10);
    // the hub shows the lock too and starts level 10
    const hub = new KickHubScene(app);
    hub.render(fakeCtx());
    hub.onAction();
    expect((app.scene as KickScene).level).toBe(10);
    // with enough stars world 2 opens and stays open
    for (let n = 1; n <= 10; n++) app.save.kick.progress[starKey(n)] = 3;
    expect(WORLD_STARS[1]).toBeLessThanOrEqual(30);
    const map2 = new KickMapScene(app);
    app.scene = map2;
    map2.onAction();
    expect((app.scene as KickScene).level).toBe(11);
    expect(app.save.kick.progress['open-1']).toBe(1);
  });

  it('old saves keep the worlds they had already opened', () => {
    const app = fakeApp();
    app.save.kick.level = 25;
    app.save.kick.progress = { [starKey(1)]: 1 };
    const map = new KickMapScene(app);
    app.scene = map;
    map.onAction();
    expect((app.scene as KickScene).level).toBe(2);
    expect(app.save.kick.progress['open-2']).toBe(1);
  });

  it('a long swipe is a slow-motion power shot, a short flick a normal one', () => {
    for (const long of [false, true]) {
      const app = fakeApp(true);
      const scene = new KickScene(app, 1);
      app.scene = scene;
      const s = inside(scene) as Inside & { superOn: boolean };
      scene.onPointerDown(225, 700);
      for (let i = 0; i < 30; i++) scene.update(1 / 120);
      const len = long ? 300 : 90;
      const n = 12;
      for (let i = 1; i <= n; i++) {
        scene.onPointerMove(225, 700 - (len * i) / n);
        scene.update(1 / 120);
      }
      scene.onPointerUp(225, 700 - len);
      scene.update(1 / 120);
      expect(s.sim.ball.shooting).toBe(true);
      expect(s.sim.ball.superShot).toBe(long);
      expect(s.superOn).toBe(long);
      const t0 = s.sim.t;
      for (let i = 0; i < 60; i++) scene.update(1 / 120);
      scene.render(fakeCtx());
      // slow motion: the simulation runs slower than real time
      if (long) expect(s.sim.t - t0).toBeLessThan(0.3);
      else expect(s.sim.t - t0).toBeGreaterThan(0.45);
    }
  });

  it('holding Space charges a power shot', () => {
    const app = fakeApp();
    const scene = new KickScene(app, 1);
    app.scene = scene;
    const s = inside(scene);
    scene.onAction();
    scene.onKey('up', true);
    for (let i = 0; i < 30; i++) scene.update(1 / 120);
    scene.onAction();
    for (let i = 0; i < 60; i++) scene.update(1 / 120);
    scene.render(fakeCtx());
    expect(s.sim.ball.shooting).toBe(false);
    scene.onRelease();
    scene.update(1 / 120);
    expect(s.sim.ball.shooting).toBe(true);
    expect(s.sim.ball.superShot).toBe(true);
  });

  it('the shop spends only türkis coins and every ball can be chosen', () => {
    const app = fakeApp();
    app.save.kick.coins = 100_000;
    app.save.rico.coins = 50;
    app.save.hop.coins = 50;
    const shop: ShopScene = kickShop(app);
    const ctx = fakeCtx();
    for (let page = 0; page < 3; page++) {
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 2; col++) {
          shop.onPointerDown(30 + col * 210 + 90, 122 + row * 186 + 80);
          shop.update(0.5);
          shop.render(ctx);
        }
      }
      shop.onPointerDown(450 - 70, 720);
    }
    expect(new Set(app.save.kick.owned)).toEqual(new Set(BALLS.map((b) => b.id)));
    const spent = BALLS.reduce((sum, b) => sum + b.price, 0);
    expect(app.save.kick.coins).toBe(100_000 - spent);
    expect([app.save.rico.coins, app.save.hop.coins]).toEqual([50, 50]);
    shop.onBack();
    expect(app.scene).toBeInstanceOf(KickHubScene);
  });

  it('has at least 16 balls with a free classic one and rising prices', () => {
    expect(BALLS.length).toBeGreaterThanOrEqual(16);
    expect(BALLS[0]).toMatchObject({ id: 'classic', price: 0 });
    expect(new Set(BALLS.map((b) => b.id)).size).toBe(BALLS.length);
    for (let i = 1; i < BALLS.length; i++) expect(BALLS[i].price).toBeGreaterThan(BALLS[i - 1].price);
    expect(BALLS[1].price).toBeGreaterThanOrEqual(300);
    expect(BALLS[BALLS.length - 1].price).toBeGreaterThanOrEqual(15_000);
  });

  it('renders every ball in the game, the hub and the card', () => {
    for (const b of BALLS) {
      const app = fakeApp();
      app.save.kick.owned.push(b.id);
      app.save.kick.selected = b.id;
      const i = BALLS.indexOf(b);
      poke(new KickScene(app, 1 + ((i * 7) % LEVELS.length)), 200);
      poke(new KickHubScene(app), 40);
      kickCard.preview(fakeCtx(), app.save, { x: 8, y: 8, w: 118, h: 104 }, i * 0.4);
    }
  });

  it('the home card shows its preview at every size and its stats', () => {
    const save = defaultSave();
    const ctx = fakeCtx();
    for (let t = 0; t < 6; t += 0.05) {
      kickCard.preview(ctx, save, { x: 7, y: 7, w: 118, h: 112 }, t);
      kickCard.preview(ctx, save, { x: 30, y: 134, w: 181, h: 70 }, t);
      kickCard.preview(ctx, save, { x: 30, y: 200, w: 390, h: 300 }, t);
    }
    for (let w = 0; w < 6; w++) drawKickPreview(ctx, { x: 0, y: 0, w: 390, h: 280 }, w * 0.7, 'classic', w);
    expect(kickCard.stat(save)).toBe('⭐ 0');
    expect(kickCard.isNew(save)).toBe(true);
  });
});
