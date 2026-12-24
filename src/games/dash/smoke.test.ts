/** Runs Street Dash's screens with a fake canvas: catches crashes without a browser. */
import { describe, expect, it } from 'vitest';
import { silentAudio, type AudioApi, type SfxName } from '../../audio/types';
import type { AppContext, Scene } from '../../core/scene';
import { defaultSave } from '../../core/storage';
import { GAMES } from '../registry';
import { GameSelectScene, tileBox } from '../../scenes/gameSelect';
import { ShopScene } from '../../scenes/shop';
import { dashCard } from './card';
import { DASH } from './config';
import { DashHubScene } from './hub';
import { RUNNERS, drawRunner } from './runners';
import { DashScene } from './scene';
import { dashShop } from './shop';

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

function fakeApp(): AppContext & { scene: Scene | null; sounds: SfxName[]; music: string[] } {
  const sounds: SfxName[] = [];
  const music: string[] = [];
  const audio: AudioApi = {
    ...silentAudio,
    sfx: (name) => void sounds.push(name),
    playMusic: (id) => void (id && music.push(id)),
  };
  const app = {
    save: defaultSave(),
    isTouch: true,
    audio,
    sounds,
    music,
    scene: null as Scene | null,
    persist: () => undefined,
    setScene: (s: Scene) => {
      app.scene = s;
    },
  };
  return app;
}

function step(scene: Scene, frames: number, ctx = fakeCtx()): void {
  for (let i = 0; i < frames; i++) {
    scene.update(1 / 120);
    if (i % 4 === 0) scene.render(ctx);
  }
}

function swipe(scene: Scene, dx: number, dy: number): void {
  scene.onPointerDown?.(225, 450);
  scene.onPointerMove?.(225 + dx * 0.4, 450 + dy * 0.4);
  scene.onPointerMove?.(225 + dx, 450 + dy);
  scene.onPointerMove?.(225 + dx * 2, 450 + dy * 2);
  scene.onPointerUp?.(225 + dx * 2, 450 + dy * 2);
}

/** Clicks every card of a shop on every page. */
function buyEverything(shop: ShopScene): void {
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
}

describe('Street Dash smoke test', () => {
  it('opens from its tile on the home screen', () => {
    const app = fakeApp();
    const home = new GameSelectScene(app);
    step(home, 30);
    const box = tileBox(GAMES.findIndex((g) => g.id === 'dash'));
    home.onPointerDown(box.x + box.w / 2, box.y + box.h / 2);
    expect(app.scene).toBeInstanceOf(DashHubScene);
    expect(app.save.lastGame).toBe('dash');
  });

  it('the hub starts with Space and with the button, opens the shop and goes back', () => {
    const app = fakeApp();
    const hub = new DashHubScene(app);
    step(hub, 60);
    hub.onAction();
    expect(app.scene).toBeInstanceOf(DashScene);
    app.scene = null;
    hub.onPointerDown(225, 690);
    expect(app.scene).toBeInstanceOf(DashScene);
    hub.onPointerDown(225, 597);
    expect(app.scene as Scene | null).toBeInstanceOf(ShopScene);
    hub.onBack();
    expect(app.scene as Scene | null).toBeInstanceOf(GameSelectScene);
    expect(app.music).toContain('dash-1');
  });

  it('swipes and keys move the runner, one swipe is one move', () => {
    const app = fakeApp();
    const scene = new DashScene(app, 77);
    step(scene, 20);
    expect(scene.state).toBe('ready');
    swipe(scene, -60, 4);
    expect(scene.state).toBe('playing');
    step(scene, 30);
    expect(scene.sim.runner.lane).toBe(-1);
    // a long swipe is still only one lane
    swipe(scene, 200, 0);
    step(scene, 30);
    expect(scene.sim.runner.lane).toBe(0);
    scene.onKey('right', true);
    scene.onKey('right', false);
    step(scene, 30);
    expect(scene.sim.runner.lane).toBe(1);
    // a small finger movement is no swipe
    scene.onPointerDown(225, 450);
    scene.onPointerMove(235, 455);
    scene.onPointerUp(235, 455);
    step(scene, 30);
    expect(scene.sim.runner.lane).toBe(1);
    swipe(scene, 0, -60);
    step(scene, 3);
    expect(scene.sim.runner.grounded).toBe(false);
    swipe(scene, 0, 60);
    step(scene, 12);
    expect(scene.sim.runner.roll).toBeGreaterThan(0);
    expect(app.sounds).toContain('whoosh');
    expect(app.sounds).toContain('jump');
    expect(app.sounds).toContain('slide');
  });

  it('runs many games with random moves until game over, with every runner', () => {
    RUNNERS.forEach((runner, i) => {
      const app = fakeApp();
      app.save.dash.owned.push(runner.id);
      app.save.dash.selected = runner.id;
      const scene = new DashScene(app, 500 + i);
      const ctx = fakeCtx();
      let overs = 0;
      for (let f = 0; f < 7000 && overs < 2; f++) {
        if (f % 15 === 0) {
          const r = Math.random();
          if (r < 0.25) scene.onKey('left', true);
          else if (r < 0.5) scene.onKey('right', true);
          else if (r < 0.75) scene.onAction();
          else scene.onKey('down', true);
        }
        scene.update(1 / 120);
        if (f % 5 === 0) scene.render(ctx);
        if (scene.state === 'over') {
          overs++;
          step(scene, 60, ctx);
          scene.onAction();
          expect(scene.state).toBe('ready');
        }
      }
      expect(app.save.pilotCoins).toBe(0);
      expect(app.save.hop.coins).toBe(0);
      expect(app.save.dash.progress.runs ?? 0).toBeGreaterThanOrEqual(overs);
    });
  });

  it('renders a long run through every world with all power-ups', () => {
    const app = fakeApp();
    const scene = new DashScene(app, 9);
    scene.onAction();
    const ctx = fakeCtx();
    for (let f = 0; f < 120 * 60 * 4; f++) {
      const sim = scene.sim;
      // keep the runner alive: no obstacles, all power-ups on
      sim.obstacles.length = 0;
      if (f % 600 === 0) {
        sim.active.magnet = 5;
        sim.active.jump = 5;
        sim.active.shield = 5;
        sim.active.double = 5;
      }
      if (f % 50 === 0) scene.onAction();
      scene.update(1 / 120);
      if (f % 30 === 0) scene.render(ctx);
    }
    expect(scene.sim.runner.z).toBeGreaterThan(DASH.zoneLength * 4);
    expect(app.music).toEqual(expect.arrayContaining(['dash-1', 'dash-2', 'dash-3']));
    expect(app.save.dash.coins).toBeGreaterThan(100);
  });

  it('the game over screen saves the record and goes back to the hub', () => {
    const app = fakeApp();
    const scene = new DashScene(app, 11);
    scene.onAction();
    step(scene, 120 * 60);
    expect(scene.state).toBe('over');
    expect(app.save.dash.best).toBeGreaterThan(0);
    expect(app.save.dash.best).toBe(Math.floor(scene.sim.score));
    scene.onPointerDown(225, 667); // Menü
    expect(app.scene).toBeInstanceOf(DashHubScene);
  });

  it('the shop spends only silver coins', () => {
    const app = fakeApp();
    app.save.dash.coins = 100_000;
    app.save.pilotCoins = 50;
    app.save.beat.coins = 7;
    app.save.hop.coins = 8;
    buyEverything(dashShop(app));
    expect(app.save.dash.owned.length).toBe(RUNNERS.length);
    expect(app.save.dash.coins).toBe(100_000 - RUNNERS.reduce((sum, r) => sum + r.price, 0));
    expect(app.save.pilotCoins).toBe(50);
    expect(app.save.beat.coins).toBe(7);
    expect(app.save.hop.coins).toBe(8);
  });

  it('has at least 12 runners, the free default is classic', () => {
    expect(RUNNERS.length).toBeGreaterThanOrEqual(12);
    expect(RUNNERS[0]).toMatchObject({ id: 'classic', price: 0 });
    expect(new Set(RUNNERS.map((r) => r.id)).size).toBe(RUNNERS.length);
    const ctx = fakeCtx();
    for (const r of RUNNERS) {
      for (const pose of ['run', 'jump', 'roll', 'idle'] as const) {
        for (const facing of ['back', 'front'] as const) drawRunner(ctx, r.id, 100, 100, 120, { phase: 1, pose, facing, t: 1, lean: 0.5 });
      }
    }
  });

  it('the card preview renders', () => {
    const ctx = fakeCtx();
    const save = defaultSave();
    for (let t = 0; t < 8; t += 0.1) {
      dashCard.preview(ctx, save, { x: 10, y: 10, w: 181, h: 70 }, t);
      dashCard.preview(ctx, save, { x: 10, y: 10, w: 186, h: 176 }, t);
    }
    expect(dashCard.stat(save)).toBe('🏆 0');
    expect(dashCard.isNew(save)).toBe(true);
    expect(dashCard.coinKind).toBe('silver');
  });
});
