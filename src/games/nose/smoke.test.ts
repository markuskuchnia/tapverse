/** Runs every Nose Up screen with a fake canvas: catches crashes without a browser. */
import { describe, expect, it } from 'vitest';
import { silentAudio } from '../../audio/types';
import type { AppContext, Scene } from '../../core/scene';
import { defaultSave } from '../../core/storage';
import { H, W } from '../../core/ui';
import { GameSelectScene, tileBox } from '../../scenes/gameSelect';
import type { ShopScene } from '../../scenes/shop';
import { GAMES } from '../registry';
import { drawSky } from './backdrop';
import { botInput } from './bot';
import { noseCard } from './card';
import { drawMonster, drawPlatform, drawItem } from './draw';
import { DEFAULT_POSE, drawHero, SKINS } from './hero';
import { NoseHubScene } from './hub';
import { score, type Input, type ItemKind, type MonsterKind, type PlatformKind, type Run } from './logic';
import { drawPreview } from './preview';
import { NoseScene, SHOOT_BUTTON } from './scene';
import { noseShop } from './shop';
import { ZONES } from './zones';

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
  run: Run;
  state: string;
  paused: boolean;
  mode: string;
  touchSteer: number;
  input(): Input;
}

function inside(scene: NoseScene): Inside {
  return scene as unknown as Inside;
}

/** Plays with the test bot through the keys (steer) and Space / clicks (shoot), rendering every 4th step. */
function play(scene: NoseScene, steps: number): void {
  const ctx = fakeCtx();
  const s = inside(scene);
  for (let i = 0; i < steps && s.state === 'play'; i++) {
    const want = botInput(s.run);
    scene.onKey('left', want.steer < -0.3);
    scene.onKey('right', want.steer > 0.3);
    if (want.shoot !== null) {
      if (i % 2) scene.onAction();
      else scene.onPointerDown(s.run.hero.x + Math.sin(want.shoot) * 200, 200);
    }
    scene.update(1 / 120);
    if (i % 4 === 0) scene.render(ctx);
  }
}

function otherCoins(app: AppContext): number {
  const s = app.save;
  return s.pilotCoins + s.stackCoins + s.beat.coins + s.spin.coins + s.hop.coins + s.rico.coins + s.dash.coins + s.kick.coins + s.slam.coins;
}

describe('Nose Up smoke test', () => {
  it('is the wide tile on top of the home screen; the hub starts the game', () => {
    expect(GAMES.length).toBe(10);
    expect(GAMES[0].id).toBe('nose');
    const app = fakeApp();
    const select = new GameSelectScene(app);
    select.update(0.1);
    select.render(fakeCtx());
    const tile = tileBox(0);
    expect(tile.w).toBeGreaterThan(W * 0.85);
    // the wide tile and the 3x3 grid do not overlap and fit on the screen
    for (let i = 1; i < 10; i++) {
      const b = tileBox(i);
      expect(b.y).toBeGreaterThanOrEqual(tile.y + tile.h);
      expect(b.y + b.h).toBeLessThan(H - 60);
      expect(b.x + b.w).toBeLessThanOrEqual(W);
    }
    select.onPointerDown(tile.x + tile.w / 2, tile.y + tile.h / 2);
    expect(app.scene).toBeInstanceOf(NoseHubScene);
    expect(app.save.lastGame).toBe('nose');
    const hub = app.scene as NoseHubScene;
    expect(hub.isMenu).toBe(true);
    for (let i = 0; i < 240; i++) {
      hub.update(1 / 120);
      if (i % 4 === 0) hub.render(fakeCtx());
    }
    hub.onPointerDown(225, 566 + 30); // Figuren
    expect(app.scene).not.toBe(hub);
    (app.scene as ShopScene).onBack();
    expect(app.scene).toBeInstanceOf(NoseHubScene);
    hub.onAction();
    expect(app.scene).toBeInstanceOf(NoseScene);
    expect((app.scene as Scene).isMenu).toBeFalsy();
    expect(inside(app.scene as NoseScene).mode).toBe('keys');
    hub.onBack();
    expect(app.scene).toBeInstanceOf(GameSelectScene);
  });

  it('on a phone the hub saves the steering choice; without tilt it switches to tapping', async () => {
    const app = fakeApp(true);
    const hub = new NoseHubScene(app);
    hub.render(fakeCtx());
    hub.onPointerDown(75 + 154 + 70, 606 + 22); // Tippen
    expect(app.save.nose.picks.steer).toBe('touch');
    hub.onPointerDown(75 + 70, 606 + 22); // Neigen
    expect(app.save.nose.picks.steer).toBe('tilt');
    // no orientation sensor here: the start gesture finds none and switches to tapping
    app.scene = hub;
    hub.onPointerDown(225, 700);
    await Promise.resolve();
    await Promise.resolve();
    expect(app.scene).toBe(hub);
    expect(app.save.nose.picks.steer).toBe('touch');
    hub.update(0.1);
    hub.render(fakeCtx());
    hub.onPointerDown(225, 700);
    expect(app.scene).toBeInstanceOf(NoseScene);
    expect(inside(app.scene as NoseScene).mode).toBe('touch');
  });

  it('a played run scores height, earns lila coins and a record; game over offers "Nochmal" and "Menü"', () => {
    const app = fakeApp();
    const scene = new NoseScene(app, 11);
    app.scene = scene;
    const s = inside(scene);
    play(scene, 120 * 60);
    expect(score(s.run)).toBeGreaterThan(1500);
    expect(s.run.coinsGot).toBeGreaterThan(0);
    expect(app.save.nose.progress.played).toBe(1);
    // stop steering: the hero drops off the bottom
    scene.onKey('left', false);
    scene.onKey('right', false);
    for (let i = 0; i < 120 * 60 && s.state !== 'over'; i++) {
      // step aside from the platforms below
      scene.onKey('right', i % 240 < 60);
      scene.update(1 / 120);
      if (i % 8 === 0) scene.render(fakeCtx());
    }
    expect(s.state).toBe('over');
    expect(app.save.nose.best).toBe(score(s.run));
    expect(app.save.nose.coins).toBe(s.run.coinsGot);
    expect(otherCoins(app)).toBe(0);
    for (let i = 0; i < 100; i++) {
      scene.update(1 / 120);
      scene.render(fakeCtx());
    }
    scene.onAction(); // Space = again
    expect(app.scene).toBeInstanceOf(NoseScene);
    expect(app.scene).not.toBe(scene);
    scene.onPointerDown(225, 684 + 28); // Menü
    expect(app.scene).toBeInstanceOf(NoseHubScene);
  });

  it('pauses: the world stands still, "Weiter" goes on, "Beenden" keeps the coins', () => {
    const app = fakeApp();
    const scene = new NoseScene(app, 4);
    app.scene = scene;
    const s = inside(scene);
    play(scene, 120 * 12);
    scene.onBack();
    expect(s.paused).toBe(true);
    const t = s.run.t;
    for (let i = 0; i < 240; i++) scene.update(1 / 120);
    scene.render(fakeCtx());
    expect(s.run.t).toBe(t);
    scene.onAction();
    expect(s.paused).toBe(false);
    scene.onBack();
    const coins = s.run.coinsGot;
    scene.onPointerDown(225, 486 + 29); // Beenden
    expect(app.scene).toBeInstanceOf(NoseHubScene);
    expect(app.save.nose.coins).toBe(coins);
  });

  it('touch steering: hold a half to steer, the round button sneezes', () => {
    const app = fakeApp(true);
    app.save.nose.picks.steer = 'touch';
    const scene = new NoseScene(app, 5);
    const s = inside(scene);
    expect(s.mode).toBe('touch');
    scene.onPointerDown(60, 400);
    expect(s.input().steer).toBe(-1);
    scene.onPointerMove(400, 400);
    expect(s.input().steer).toBe(1);
    scene.onPointerUp();
    expect(s.input().steer).toBe(0);
    scene.onPointerDown(SHOOT_BUTTON.x, SHOOT_BUTTON.y);
    // two fingers: hold right to steer, tap the sneeze button with another finger
    scene.onPointerDown(400, 400, 1);
    scene.onPointerDown(SHOOT_BUTTON.x, SHOOT_BUTTON.y, 2);
    scene.onPointerUp(SHOOT_BUTTON.x, SHOOT_BUTTON.y, 2);
    expect(inside(scene).touchSteer).toBe(1);
    scene.onPointerUp(400, 400, 1);
    expect(inside(scene).touchSteer).toBe(0);
    expect(s.input()).toEqual({ steer: 0, shoot: 0 });
    for (let i = 0; i < 120; i++) {
      scene.update(1 / 120);
      if (i % 4 === 0) scene.render(fakeCtx());
    }
  });

  it('tilt steering without any sensor events falls back to holding', () => {
    const app = fakeApp(true);
    const scene = new NoseScene(app, 6, 'tilt');
    const s = inside(scene);
    expect(s.mode).toBe('tilt');
    // a tap shoots towards it in tilt mode
    scene.onPointerDown(300, 200);
    expect(s.input().shoot).toBeGreaterThan(0);
    for (let i = 0; i < 240; i++) scene.update(1 / 120);
    scene.render(fakeCtx());
    expect(s.mode).toBe('touch');
  });

  it('plays and renders with every skin; every zone, platform, item and monster draws', () => {
    for (const skin of SKINS) {
      const app = fakeApp();
      app.save.nose.owned.push(skin.id);
      app.save.nose.selected = skin.id;
      const scene = new NoseScene(app, 9);
      play(scene, 240);
      const hub = new NoseHubScene(app);
      hub.update(0.5);
      hub.render(fakeCtx());
      noseCard.preview(fakeCtx(), app.save, { x: 10, y: 10, w: 206, h: 104 }, 1.3);
      drawHero(fakeCtx(), skin.id, 100, 100, { ...DEFAULT_POSE, aim: 0.4, aimK: 1, sneeze: 1 }, 1);
    }
    const ctx = fakeCtx();
    for (const z of ZONES) for (let t = 0; t < 3; t += 0.7) drawSky(ctx, z.from * 4 + 100, t);
    drawPreview(ctx, { x: 0, y: 0, w: 118, h: 92 }, 2, 'classic');
    const kinds: PlatformKind[] = ['normal', 'moveX', 'moveY', 'break', 'vanish', 'bomb', 'ghost'];
    for (const k of kinds) {
      drawPlatform(ctx, k, 100, 100, 80, { t: 1, squish: 0.5, alpha: 0.5, fuse: 0.5, broken: 0 });
      drawPlatform(ctx, k, 100, 100, 80, { t: 1, squish: 0, alpha: 1, fuse: -1, broken: 0.7 });
    }
    const items: ItemKind[] = ['spring', 'trampoline', 'cap', 'rocket', 'shield', 'pepper'];
    for (const k of items) drawItem(ctx, k, 100, 100, 1);
    const monsters: MonsterKind[] = ['blob', 'flutter', 'brummi', 'spiky', 'ufo', 'vortex'];
    for (const k of monsters) drawMonster(ctx, k, 100, 100, 30, { t: 1, hit: 0.5, hp: 1, maxHp: 3, dead: false, beam: 1 });
  });

  it('the shop spends only lila coins', () => {
    const app = fakeApp();
    app.save.nose.coins = 100_000;
    app.save.kick.coins = 50;
    app.save.pilotCoins = 50;
    const shop: ShopScene = noseShop(app);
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
    expect(new Set(app.save.nose.owned)).toEqual(new Set(SKINS.map((b) => b.id)));
    expect(app.save.nose.coins).toBe(100_000 - SKINS.reduce((s, b) => s + b.price, 0));
    expect([app.save.kick.coins, app.save.pilotCoins]).toEqual([50, 50]);
    shop.onBack();
    expect(app.scene).toBeInstanceOf(NoseHubScene);
  });

  it('has 18 skins from free to 6500, each dearer than the one before', () => {
    expect(SKINS).toHaveLength(18);
    expect(SKINS[0]).toMatchObject({ id: 'classic', name: 'Niesel', price: 0 });
    expect(SKINS[SKINS.length - 1].price).toBe(6500);
    for (let i = 1; i < SKINS.length; i++) expect(SKINS[i].price).toBeGreaterThan(SKINS[i - 1].price);
    expect(new Set(SKINS.map((b) => b.id)).size).toBe(SKINS.length);
  });

  it('the home card shows the record and the NEU badge', () => {
    const save = defaultSave();
    expect(noseCard.stat(save)).toBe('🏆 0');
    expect(noseCard.isNew(save)).toBe(true);
    save.nose.best = 4242;
    save.nose.progress.played = 1;
    expect(noseCard.stat(save)).toBe('🏆 4242');
    expect(noseCard.isNew(save)).toBe(false);
  });
});
