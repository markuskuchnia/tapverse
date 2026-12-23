/**
 * Runs every screen for a while with a fake canvas: catches crashes in update/render
 * without needing a browser.
 */
import { describe, expect, it } from 'vitest';
import type { AppContext, Scene } from './core/scene';
import { defaultSave } from './core/storage';
import { PilotHubScene } from './games/pilot/hub';
import { PilotScene } from './games/pilot/scene';
import { ShopScene } from './games/pilot/shop';
import { SKINS } from './games/pilot/skins';
import { WORLDS } from './games/pilot/worlds';
import { StackScene } from './games/stack/scene';
import { DeviceSelectScene } from './scenes/deviceSelect';
import { GameSelectScene } from './scenes/gameSelect';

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
    scene: null as Scene | null,
    persist: () => undefined,
    setScene: (s: Scene) => {
      app.scene = s;
    },
  };
  return app;
}

function run(scene: Scene, steps: number, actionEvery: number): void {
  const ctx = fakeCtx();
  for (let i = 1; i <= steps; i++) {
    scene.update(1 / 120);
    if (actionEvery > 0 && i % actionEvery === 0) scene.onAction?.();
    if (i % 4 === 0) scene.render(ctx);
  }
}

describe('smoke test of all screens', () => {
  it('device select leads to the game select', () => {
    const app = fakeApp();
    const scene = new DeviceSelectScene(app);
    run(scene, 60, 0);
    scene.onPointerDown(225, 440);
    expect(app.save.device).toBe('computer');
    expect(app.scene).toBeInstanceOf(GameSelectScene);
  });

  it('game select opens both games', () => {
    const app = fakeApp();
    const scene = new GameSelectScene(app);
    run(scene, 60, 0);
    scene.onPointerDown(225, 340);
    expect(app.scene).toBeInstanceOf(StackScene);
    scene.onPointerDown(225, 560);
    expect(app.scene).toBeInstanceOf(PilotHubScene);
  });

  it('Sky Stack runs many rounds without crashing', () => {
    const app = fakeApp();
    const scene = new StackScene(app);
    run(scene, 20_000, 23);
    expect(app.save.stackBest).toBeGreaterThan(0);
  });

  it('Pixel Pilot runs in every world without crashing', () => {
    for (const world of WORLDS) {
      const app = fakeApp();
      run(new PilotScene(app, world), 6_000, 28);
    }
  });

  it('the hub starts the game only in unlocked worlds', () => {
    const app = fakeApp();
    const hub = new PilotHubScene(app);
    run(hub, 30, 0);
    hub.onAction();
    expect(app.scene).toBeInstanceOf(PilotScene);
  });

  it('the shop buys and selects characters', () => {
    const app = fakeApp();
    app.save.coins = 1000;
    const shop = new ShopScene(app);
    run(shop, 30, 0);
    // second card in the first row
    shop.onPointerDown(330, 190);
    expect(app.save.ownedSkins).toContain(SKINS[1].id);
    expect(app.save.selectedSkin).toBe(SKINS[1].id);
    expect(app.save.coins).toBe(1000 - SKINS[1].price);
  });
});
