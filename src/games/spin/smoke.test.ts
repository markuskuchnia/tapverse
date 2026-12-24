/** Runs every Spin Drop screen with a fake canvas: catches crashes without a browser. */
import { describe, expect, it } from 'vitest';
import { silentAudio } from '../../audio/types';
import type { AppContext, Scene } from '../../core/scene';
import { defaultSave } from '../../core/storage';
import type { ShopScene } from '../../scenes/shop';
import { GameSelectScene, tileBox } from '../../scenes/gameSelect';
import { GAMES } from '../registry';
import { BALLS } from './balls';
import { spinCard } from './card';
import { SPIN } from './config';
import { SpinHubScene } from './hub';
import { arcCenter, type Ball, type Level } from './logic';
import { PALETTES } from './palettes';
import { SpinScene } from './scene';
import { spinShop } from './shop';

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

/** Runs a scene with keyboard turns, mouse drags and Space presses. */
function play(scene: Scene, steps: number): void {
  const ctx = fakeCtx();
  for (let i = 1; i <= steps; i++) {
    scene.update(1 / 120);
    const phase = i % 400;
    if (phase === 1) scene.onKey?.('left', true);
    if (phase === 90) scene.onKey?.('left', false);
    if (phase === 150) scene.onKey?.('right', true);
    if (phase === 200) scene.onKey?.('right', false);
    if (phase === 250) scene.onPointerDown?.(200, 600);
    if (phase > 250 && phase < 300) scene.onPointerMove?.(200 + (phase - 250) * 4, 600);
    if (phase === 300) scene.onPointerUp?.(400, 600);
    if (phase === 350) scene.onAction?.();
    if (i % 4 === 0) scene.render(ctx);
  }
}

interface Inside {
  rot: number;
  ball: Ball;
  level: Level;
  state: string;
}

/** Steers perfectly: always puts a gap of the next ring under the ball. */
function autopilot(scene: SpinScene, steps: number): void {
  const ctx = fakeCtx();
  const s = scene as unknown as Inside;
  for (let i = 0; i < steps; i++) {
    const ring = s.level.rings[s.ball.ring];
    if (ring && ring.spin === 0) s.rot = SPIN.ballAngle - arcCenter(ring.gaps[0]);
    scene.update(1 / 120);
    if (i % 6 === 0) scene.render(ctx);
  }
}

describe('Spin Drop smoke test', () => {
  it('the home screen opens the hub, and the hub starts the game', () => {
    const app = fakeApp();
    app.save.lastGame = 'spin';
    const select = new GameSelectScene(app);
    select.update(0.1);
    const tile = tileBox(GAMES.findIndex((g) => g.id === 'spin'));
    select.onPointerDown(tile.x + tile.w / 2, tile.y + tile.h / 2);
    expect(app.scene).toBeInstanceOf(SpinHubScene);
    const hub = app.scene as SpinHubScene;
    play(hub, 240);
    hub.onAction();
    expect(app.scene).toBeInstanceOf(SpinScene);
    hub.onBack();
    expect(app.scene).toBeInstanceOf(GameSelectScene);
  });

  it('runs many levels with turning, dying and restarting', () => {
    for (let level = 1; level <= 26; level++) {
      const app = fakeApp();
      app.save.spin.level = level;
      const scene = new SpinScene(app);
      play(scene, 2_400);
      expect(app.save.pilotCoins + app.save.stackCoins + app.save.beat.coins + app.save.hop.coins).toBe(0);
    }
  }, 30_000);

  it('renders every ball', () => {
    for (const ball of BALLS) {
      const app = fakeApp();
      app.save.spin.owned.push(ball.id);
      app.save.spin.selected = ball.id;
      play(new SpinScene(app), 500);
      play(new SpinHubScene(app), 60);
    }
  });

  it('a perfect player clears levels, earns coins and keeps the score', () => {
    const app = fakeApp();
    const scene = new SpinScene(app);
    autopilot(scene, 120 * 60);
    expect(app.save.spin.level).toBeGreaterThan(3);
    expect(app.save.spin.coins).toBeGreaterThan(0);
    expect(app.save.spin.best).toBeGreaterThan(0);
    expect(PALETTES.length).toBeGreaterThanOrEqual(8);
  });

  it('game over offers "Nochmal" and "Menü"', () => {
    const app = fakeApp();
    app.save.spin.level = 12;
    const scene = new SpinScene(app);
    app.scene = scene;
    const s = scene as unknown as Inside;
    // just fall without turning until the ball dies or the level is done
    for (let i = 0; i < 120 * 60 && s.state !== 'over'; i++) {
      s.rot += 0.013;
      scene.update(1 / 120);
    }
    expect(s.state).toBe('over');
    scene.render(fakeCtx());
    scene.update(1);
    scene.onAction(); // Space = again
    expect(s.state).toBe('playing');
    expect(app.scene).toBe(scene);
    scene.onBack();
    expect(app.scene).toBeInstanceOf(SpinHubScene);
  });

  it('the shop spends only orange coins', () => {
    const app = fakeApp();
    app.save.spin.coins = 10_000;
    app.save.pilotCoins = 50;
    app.save.stackCoins = 50;
    app.save.beat.coins = 50;
    app.save.hop.coins = 50;
    const shop: ShopScene = spinShop(app);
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
    expect(new Set(app.save.spin.owned)).toEqual(new Set(BALLS.map((b) => b.id)));
    const spent = BALLS.reduce((s, b) => s + b.price, 0);
    expect(app.save.spin.coins).toBe(10_000 - spent);
    expect([app.save.pilotCoins, app.save.stackCoins, app.save.beat.coins, app.save.hop.coins]).toEqual([50, 50, 50, 50]);
    shop.onBack();
    expect(app.scene).toBeInstanceOf(SpinHubScene);
  });

  it('has at least 12 balls with a free classic one', () => {
    expect(BALLS.length).toBeGreaterThanOrEqual(12);
    expect(BALLS[0]).toMatchObject({ id: 'classic', price: 0 });
    expect(new Set(BALLS.map((b) => b.id)).size).toBe(BALLS.length);
  });

  it('the home card shows its preview in both sizes', () => {
    const save = defaultSave();
    const ctx = fakeCtx();
    for (let t = 0; t < 5; t += 0.1) {
      spinCard.preview(ctx, save, { x: 10, y: 10, w: 186, h: 176 }, t);
      spinCard.preview(ctx, save, { x: 10, y: 10, w: 181, h: 70 }, t);
    }
    expect(spinCard.stat(save)).toBe('🏁 Level 1');
    expect(spinCard.isNew(save)).toBe(true);
  });
});
