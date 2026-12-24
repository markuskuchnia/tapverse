/** Runs Hop Town's screens with a fake canvas: catches crashes without a browser. */
import { describe, expect, it } from 'vitest';
import { silentAudio, type AudioApi, type SfxName } from '../../audio/types';
import type { AppContext, Scene } from '../../core/scene';
import { defaultSave } from '../../core/storage';
import { ShopScene } from '../../scenes/shop';
import { hopCard } from './card';
import { CHARACTERS } from './characters';
import { HOP } from './config';
import { HopHubScene } from './hub';
import { HopScene } from './scene';
import { drawFloaters, drawGround, drawLights, drawObjects, rowY } from './draw';
import { World } from './world';
import { hopShop } from './shop';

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

function fakeApp(): AppContext & { scene: Scene | null; sounds: SfxName[] } {
  const sounds: SfxName[] = [];
  const audio: AudioApi = { ...silentAudio, sfx: (name) => void sounds.push(name) };
  const app = {
    save: defaultSave(),
    isTouch: false,
    audio,
    sounds,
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

function tap(scene: Scene, x = 225, y = 450): void {
  scene.onPointerDown?.(x, y);
  scene.onPointerUp?.(x, y);
}

function swipe(scene: Scene, dx: number, dy: number): void {
  scene.onPointerDown?.(225, 450);
  scene.onPointerMove?.(225 + dx / 2, 450 + dy / 2);
  scene.onPointerMove?.(225 + dx, 450 + dy);
  scene.onPointerUp?.(225 + dx, 450 + dy);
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

const HOP_FRAMES = Math.ceil(HOP.hopTime * 120) + 2;

describe('Hop Town smoke test', () => {
  it('the hub starts the game with Space and with the button', () => {
    const app = fakeApp();
    const hub = new HopHubScene(app);
    step(hub, 60);
    hub.onAction?.();
    expect(app.scene).toBeInstanceOf(HopScene);
    const hub2 = new HopHubScene(app);
    app.scene = null;
    hub2.onPointerDown(225, 690);
    expect(app.scene).toBeInstanceOf(HopScene);
    hub2.onPointerDown(225, 590);
    expect(app.scene as Scene | null).toBeInstanceOf(ShopScene);
  });

  it('moves forward, left and right, but never back', () => {
    const app = fakeApp();
    const scene = new HopScene(app, 1234);
    step(scene, 30);
    expect(scene.phase).toBe('ready');

    tap(scene);
    expect(scene.hopping).toBe(true);
    step(scene, HOP_FRAMES);
    expect(scene.playerRow).toBe(1);
    expect(scene.phase).toBe('playing');
    expect(app.sounds).toContain('hop');

    // a tap only hops once
    const before = scene.playerRow;
    scene.onPointerDown(225, 450);
    scene.onPointerUp(225, 450);
    scene.onPointerUp(225, 450);
    step(scene, HOP_FRAMES * 3);
    expect(scene.playerRow).toBe(before + 1);

    scene.onKey('left', true);
    step(scene, HOP_FRAMES);
    const x = scene.playerX;
    scene.onKey('right', true);
    step(scene, HOP_FRAMES);
    expect(scene.playerX).toBeGreaterThan(x);

    swipe(scene, -80, 5);
    step(scene, HOP_FRAMES);
    expect(scene.playerX).toBe(x);
    swipe(scene, 80, -5);
    step(scene, HOP_FRAMES);
    expect(scene.playerX).toBeGreaterThan(x);

    const row = scene.playerRow;
    const px = scene.playerX;
    scene.onKey('down', true);
    swipe(scene, 0, 120);
    step(scene, HOP_FRAMES * 2);
    expect(scene.playerRow).toBe(row);
    expect(scene.playerX).toBe(px);
    expect(scene.hopping).toBe(false);

    scene.onAction();
    step(scene, HOP_FRAMES);
    expect(scene.playerRow).toBe(row + 1);
  });

  it('buffers one fast tap during a hop', () => {
    const app = fakeApp();
    const scene = new HopScene(app, 99);
    scene.onAction();
    step(scene, 4);
    scene.onAction();
    step(scene, HOP_FRAMES * 3);
    expect(scene.playerRow).toBe(2);
  });

  it('runs many games with random moves until game over, with every character', () => {
    CHARACTERS.forEach((ch, i) => {
      const app = fakeApp();
      app.save.hop.owned.push(ch.id);
      app.save.hop.selected = ch.id;
      const scene = new HopScene(app, 1000 + i);
      const ctx = fakeCtx();
      let overs = 0;
      for (let f = 0; f < 6000 && overs < 2; f++) {
        if (f % 9 === 0) {
          const r = Math.random();
          if (r < 0.65) scene.onAction();
          else if (r < 0.8) scene.onKey('left', true);
          else if (r < 0.95) scene.onKey('right', true);
          else scene.onKey('down', true);
        }
        scene.update(1 / 120);
        if (f % 5 === 0) scene.render(ctx);
        if (scene.phase === 'over') {
          overs++;
          step(scene, 80, ctx);
          scene.onAction();
          expect(scene.phase).toBe('ready');
        }
      }
      expect(app.save.pilotCoins).toBe(0);
      expect(app.save.stackCoins).toBe(0);
    });
  });

  it('the storm catches a player who waits', () => {
    const app = fakeApp();
    const scene = new HopScene(app, 5);
    scene.onAction();
    step(scene, 120 * 30);
    expect(['dead', 'over']).toContain(scene.phase);
  });

  it('the game over screen saves the record and goes back to the hub', () => {
    const app = fakeApp();
    const scene = new HopScene(app, 7);
    for (let i = 0; i < 3; i++) {
      scene.onAction();
      step(scene, HOP_FRAMES);
    }
    step(scene, 120 * 40);
    expect(scene.phase).toBe('over');
    expect(app.save.hop.best).toBeGreaterThanOrEqual(1);
    scene.onPointerDown(225, 630); // Menü
    expect(app.scene).toBeInstanceOf(HopHubScene);
  });

  it('the shop spends only green coins', () => {
    const app = fakeApp();
    app.save.hop.coins = 10_000;
    app.save.pilotCoins = 50;
    app.save.beat.coins = 7;
    app.save.spin.coins = 8;
    buyEverything(hopShop(app));
    expect(app.save.hop.owned.length).toBe(CHARACTERS.length);
    expect(app.save.hop.coins).toBe(10_000 - CHARACTERS.reduce((sum, c) => sum + c.price, 0));
    expect(app.save.pilotCoins).toBe(50);
    expect(app.save.beat.coins).toBe(7);
    expect(app.save.spin.coins).toBe(8);
  });

  it('has at least 12 characters and the free default is classic', () => {
    expect(CHARACTERS.length).toBeGreaterThanOrEqual(12);
    expect(CHARACTERS[0]).toMatchObject({ id: 'classic', price: 0 });
    expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(CHARACTERS.length);
  });

  it('the card preview renders in both sizes', () => {
    const ctx = fakeCtx();
    const save = defaultSave();
    for (let t = 0; t < 5; t += 0.1) {
      hopCard.preview(ctx, save, { x: 10, y: 10, w: 186, h: 176 }, t);
      hopCard.preview(ctx, save, { x: 10, y: 10, w: 177, h: 92 }, t);
    }
    expect(hopCard.stat(save)).toBe('🏆 0');
    expect(hopCard.isNew(save)).toBe(true);
  });

  it('draws every kind of row in every zone without crashing', () => {
    const ctx = fakeCtx();
    const w = new World(4242);
    for (let r = -10; r < 260; r++) {
      const y = rowY(r, r);
      for (const t of [0.3, 2.7, 4.9]) {
        drawGround(ctx, w.get(r), y, t, w.get(r + 1), w.get(r - 1));
        drawFloaters(ctx, w.get(r), y, t);
        drawObjects(ctx, w.get(r), y, t, r > 120);
        drawLights(ctx, w.get(r), y, t, 0.8);
      }
    }
  });
});
