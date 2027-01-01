/** Runs every Slam Hop screen with a fake canvas: catches crashes without a browser. */
import { describe, expect, it } from 'vitest';
import { silentAudio } from '../../audio/types';
import type { AppContext, Scene } from '../../core/scene';
import { defaultSave } from '../../core/storage';
import { GameSelectScene, tileBox } from '../../scenes/gameSelect';
import type { ShopScene } from '../../scenes/shop';
import { GAMES } from '../registry';
import { BALLS } from './balls';
import { botWantsTap } from './bot';
import { slamCard } from './card';
import { ZONES, drawCourt } from './court';
import { SlamHubScene } from './hub';
import type { Run } from './logic';
import { DEMO_TAPS, demoPath } from './preview';
import { SlamScene } from './scene';
import { slamShop } from './shop';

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

interface Inside {
  run: Run;
  state: string;
  paused: boolean;
}

/** Plays with the test bot (taps through onPointerDown and Space), rendering every 4th step. */
function play(scene: SlamScene, steps: number, smart = true): void {
  const ctx = fakeCtx();
  const s = scene as unknown as Inside;
  for (let i = 0; i < steps; i++) {
    if (s.state !== 'over' && (smart ? botWantsTap(s.run, i, { every: 12 }) : i % 40 === 0)) {
      if (i % 2) scene.onAction();
      else scene.onPointerDown(225, 500);
    }
    scene.update(1 / 120);
    if (i % 4 === 0) scene.render(ctx);
  }
}

function otherCoins(app: AppContext): number {
  const s = app.save;
  return s.pilotCoins + s.stackCoins + s.beat.coins + s.spin.coins + s.hop.coins + s.rico.coins + s.dash.coins + s.kick.coins;
}

describe('Slam Hop smoke test', () => {
  it('sits in the old Daumen-Duell tile; the home screen opens the hub, the hub starts the game', () => {
    expect(GAMES.length).toBe(10);
    expect(GAMES[5].id).toBe('slam');
    const app = fakeApp();
    const select = new GameSelectScene(app);
    select.update(0.1);
    select.render(fakeCtx());
    const tile = tileBox(5);
    select.onPointerDown(tile.x + tile.w / 2, tile.y + tile.h / 2);
    expect(app.scene).toBeInstanceOf(SlamHubScene);
    expect(app.save.lastGame).toBe('slam');
    const hub = app.scene as SlamHubScene;
    for (let i = 0; i < 240; i++) {
      hub.update(1 / 120);
      if (i % 4 === 0) hub.render(fakeCtx());
    }
    hub.onPointerDown(225, 590); // balls
    expect(app.scene).toBeTruthy();
    hub.onAction();
    expect(app.scene).toBeInstanceOf(SlamScene);
    hub.onBack();
    expect(app.scene).toBeInstanceOf(GameSelectScene);
  });

  it('a played run earns coins and a record, and game over offers "Nochmal" and "Menü"', () => {
    const app = fakeApp();
    const scene = new SlamScene(app, 3);
    app.scene = scene;
    const s = scene as unknown as Inside;
    play(scene, 120 * 20);
    expect(s.run.dunks).toBeGreaterThan(5);
    expect(app.save.slam.progress.played).toBe(1);
    // stop tapping: the time runs out
    for (let i = 0; i < 120 * 12 && s.state !== 'over'; i++) scene.update(1 / 120);
    expect(s.state).toBe('over');
    expect(app.save.slam.best).toBe(s.run.score);
    expect(app.save.slam.coins).toBe(s.run.coins);
    expect(app.save.slam.coins).toBeGreaterThan(0);
    expect(otherCoins(app)).toBe(0);
    for (let i = 0; i < 100; i++) {
      scene.update(1 / 120);
      scene.render(fakeCtx());
    }
    scene.onAction(); // Space = again
    expect(app.scene).toBeInstanceOf(SlamScene);
    expect(app.scene).not.toBe(scene);
    scene.onBack();
    expect(app.scene).toBeInstanceOf(SlamHubScene);
  });

  it('pauses: the time stands still, "Weiter" goes on, "Beenden" keeps the coins', () => {
    const app = fakeApp();
    const scene = new SlamScene(app, 4);
    app.scene = scene;
    const s = scene as unknown as Inside;
    play(scene, 120 * 6);
    scene.onBack();
    expect(s.paused).toBe(true);
    const t = s.run.t;
    for (let i = 0; i < 240; i++) scene.update(1 / 120);
    scene.render(fakeCtx());
    expect(s.run.t).toBe(t);
    scene.onAction();
    expect(s.paused).toBe(false);
    scene.onBack();
    const coins = s.run.coins;
    scene.onPointerDown(225, 515); // Beenden
    expect(app.scene).toBeInstanceOf(SlamHubScene);
    expect(app.save.slam.coins).toBe(coins);
  });

  it('plays and renders with every ball, in every court', () => {
    for (const ball of BALLS) {
      const app = fakeApp();
      app.save.slam.owned.push(ball.id);
      app.save.slam.selected = ball.id;
      const scene = new SlamScene(app, 9);
      const s = scene as unknown as Inside;
      s.run.streak = 2;
      play(scene, 360);
      const hub = new SlamHubScene(app);
      hub.update(0.5);
      hub.render(fakeCtx());
      slamCard.preview(fakeCtx(), app.save, { x: 10, y: 10, w: 118, h: 112 }, 1.3);
    }
    for (let z = 0; z < ZONES.length; z++) for (let t = 0; t < 3; t += 0.37) drawCourt(fakeCtx(), z, t);
  });

  it('the shop spends only bronze coins', () => {
    const app = fakeApp();
    app.save.slam.coins = 100_000;
    app.save.kick.coins = 50;
    app.save.pilotCoins = 50;
    const shop: ShopScene = slamShop(app);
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
    expect(new Set(app.save.slam.owned)).toEqual(new Set(BALLS.map((b) => b.id)));
    expect(app.save.slam.coins).toBe(100_000 - BALLS.reduce((s, b) => s + b.price, 0));
    expect([app.save.kick.coins, app.save.pilotCoins]).toEqual([50, 50]);
    shop.onBack();
    expect(app.scene).toBeInstanceOf(SlamHubScene);
  });

  it('has 18 balls from free to 15000, each dearer than the one before', () => {
    expect(BALLS).toHaveLength(18);
    expect(BALLS[0]).toMatchObject({ id: 'classic', price: 0 });
    expect(BALLS[BALLS.length - 1].price).toBe(15_000);
    for (let i = 1; i < BALLS.length; i++) expect(BALLS[i].price).toBeGreaterThan(BALLS[i - 1].price);
    expect(new Set(BALLS.map((b) => b.id)).size).toBe(BALLS.length);
  });

  it('the demo loop swishes, and the home card shows stats and the NEU badge', () => {
    expect(DEMO_TAPS.length).toBeGreaterThan(0);
    expect(demoPath().dunk).toBeGreaterThan(0);
    expect(demoPath().frames.every((f) => f.y > 400)).toBe(true);
    const save = defaultSave();
    expect(slamCard.stat(save)).toBe('🏆 0');
    expect(slamCard.isNew(save)).toBe(true);
    save.slam.best = 42;
    save.slam.progress.played = 1;
    expect(slamCard.stat(save)).toBe('🏆 42');
    expect(slamCard.isNew(save)).toBe(false);
  });
});
