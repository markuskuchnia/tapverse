/**
 * Runs every screen for a while with a fake canvas: catches crashes in update/render
 * without needing a browser.
 */
import { describe, expect, it } from 'vitest';
import { silentAudio } from './audio/types';
import type { AppContext, Scene } from './core/scene';
import { defaultSave } from './core/storage';
import { PilotHubScene } from './games/pilot/hub';
import { PilotScene } from './games/pilot/scene';
import { pilotShop } from './games/pilot/shop';
import { SKINS } from './games/pilot/skins';
import { WORLDS } from './games/pilot/worlds';
import { StackHubScene } from './games/stack/hub';
import { MATERIALS } from './games/stack/materials';
import { StackScene } from './games/stack/scene';
import { stackShop } from './games/stack/shop';
import { DeviceSelectScene } from './scenes/deviceSelect';
import { GAMES } from './games/registry';
import { GameSelectScene, tileBox } from './scenes/gameSelect';
import type { ShopScene } from './scenes/shop';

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

function run(scene: Scene, steps: number, actionEvery: number): void {
  const ctx = fakeCtx();
  for (let i = 1; i <= steps; i++) {
    scene.update(1 / 120);
    if (actionEvery > 0 && i % actionEvery === 0) scene.onAction?.();
    if (i % 4 === 0) scene.render(ctx);
  }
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
    shop.onPointerDown(W_NEXT, 720);
  }
}
const W_NEXT = 450 - 70;

describe('smoke test of all screens', () => {
  it('device select leads to the game select', () => {
    const app = fakeApp();
    const scene = new DeviceSelectScene(app);
    run(scene, 60, 0);
    scene.onPointerDown(225, 440);
    expect(app.save.device).toBe('computer');
    expect(app.scene).toBeInstanceOf(GameSelectScene);
  });

  it('game select opens every game from its tile and remembers it', () => {
    GAMES.forEach((game, i) => {
      const app = fakeApp();
      const scene = new GameSelectScene(app);
      run(scene, 60, 0);
      const box = tileBox(i);
      scene.onPointerDown(box.x + box.w / 2, box.y + box.h / 2);
      expect(app.scene, game.id).toBeInstanceOf(game.open(app).constructor);
      expect(app.save.lastGame).toBe(game.id);
      run(app.scene!, 120, 0);
      // space opens the last played game
      new GameSelectScene(app).onAction?.();
      expect(app.scene, game.id).toBeInstanceOf(game.open(app).constructor);
    });
    const app = fakeApp();
    const scene = new GameSelectScene(app);
    const stack = tileBox(GAMES.findIndex((g) => g.id === 'stack'));
    scene.onPointerDown(stack.x + 20, stack.y + 20);
    expect(app.scene).toBeInstanceOf(StackHubScene);
    const pilot = tileBox(GAMES.findIndex((g) => g.id === 'pilot'));
    scene.onPointerDown(pilot.x + 20, pilot.y + 20);
    expect(app.scene).toBeInstanceOf(PilotHubScene);
  });

  it('Sky Stack runs many rounds with every block material', () => {
    for (const m of MATERIALS) {
      const app = fakeApp();
      app.save.ownedBlocks.push(m.id);
      app.save.selectedBlock = m.id;
      run(new StackScene(app), 6_000, 23);
      expect(app.save.stackBest, m.id).toBeGreaterThan(0);
      expect(app.save.pilotCoins).toBe(0);
    }
  });

  it('Pixel Pilot runs in every world with every character', () => {
    WORLDS.forEach((world, i) => {
      const app = fakeApp();
      app.save.selectedSkin = SKINS[i % SKINS.length].id;
      run(new PilotScene(app, world), 3_000, 28);
      expect(app.save.stackCoins).toBe(0);
    });
    for (const skin of SKINS) {
      const app = fakeApp();
      app.save.selectedSkin = skin.id;
      run(new PilotScene(app, WORLDS[0]), 300, 28);
    }
  });

  it('the hubs start their games', () => {
    const app = fakeApp();
    const pilotHub = new PilotHubScene(app);
    run(pilotHub, 30, 0);
    pilotHub.onAction();
    expect(app.scene).toBeInstanceOf(PilotScene);
    const stackHub = new StackHubScene(app);
    run(stackHub, 30, 0);
    stackHub.onAction();
    expect(app.scene).toBeInstanceOf(StackScene);
  });

  it('the Pixel Pilot shop spends only gold coins', () => {
    const app = fakeApp();
    app.save.pilotCoins = 10_000;
    app.save.stackCoins = 50;
    buyEverything(pilotShop(app));
    expect(app.save.ownedSkins.length).toBe(SKINS.length);
    expect(app.save.pilotCoins).toBe(10_000 - SKINS.reduce((sum, s) => sum + s.price, 0));
    expect(app.save.stackCoins).toBe(50);
  });

  it('the Sky Stack shop spends only blue coins', () => {
    const app = fakeApp();
    app.save.stackCoins = 10_000;
    app.save.pilotCoins = 50;
    buyEverything(stackShop(app));
    expect(app.save.ownedBlocks.length).toBe(MATERIALS.length);
    expect(app.save.stackCoins).toBe(10_000 - MATERIALS.reduce((sum, m) => sum + m.price, 0));
    expect(app.save.pilotCoins).toBe(50);
  });

  it('a shop refuses to sell without enough coins', () => {
    const app = fakeApp();
    app.save.stackCoins = 5;
    buyEverything(stackShop(app));
    expect(app.save.ownedBlocks).toEqual(['classic']);
    expect(app.save.stackCoins).toBe(5);
  });
});
