/** Runs every Daumen-Duell screen with a fake canvas and a fake network (never the real one). */
import { describe, expect, it } from 'vitest';
import { silentAudio } from '../../audio/types';
import type { AppContext, Scene } from '../../core/scene';
import { defaultSave } from '../../core/storage';
import { GAMES } from '../registry';
import { GameSelectScene, tileBox } from '../../scenes/gameSelect';
import type { ShopScene } from '../../scenes/shop';
import { thumbCard } from './card';
import { BOT_LEVELS, REWARDS } from './config';
import { drawHandIcon, thumbPose } from './hands';
import { ThumbHubScene } from './hub';
import { fakeProvider } from './net';
import { ThumbOnlineScene, setNetProvider } from './online';
import { ThumbMatchScene } from './scene';
import { thumbShop } from './shop';
import { SKINS } from './skins';

const net = fakeProvider();
setNetProvider(net);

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

function run(scene: Scene, steps: number, ctx = fakeCtx(), each?: (i: number) => void): void {
  for (let i = 1; i <= steps; i++) {
    each?.(i);
    scene.update(1 / 120);
    if (i % 6 === 0) scene.render(ctx);
  }
}

/** Plays until the match is over. Player 1 taps now and then, player 2 (local) too. */
function playToEnd(scene: ThumbMatchScene, local: boolean): number {
  const ctx = fakeCtx();
  let steps = 0;
  while (scene.duel.phase !== 'over' && steps < 120 * 400) {
    steps++;
    if (steps % 53 === 0) scene.onAction();
    if (local && steps % 71 === 0) scene.onPointerDown(225, 200);
    if (local && steps % 97 === 0) scene.onKey('up', true);
    if (steps % 89 === 0) scene.onPointerDown(300, 600);
    scene.update(1 / 120);
    if (steps % 5 === 0) scene.render(ctx);
  }
  run(scene, 120, ctx);
  return steps;
}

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

/** Taps keys on the number pad of the online screen. */
function typeCode(scene: ThumbOnlineScene, keys: string): void {
  const order = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'];
  for (const k of keys) {
    const i = order.indexOf(k === '<' ? '⌫' : k === '!' ? 'OK' : k);
    scene.onPointerDown(75 + (i % 3) * 104 + 46, 330 + Math.floor(i / 3) * 78 + 33);
  }
}

describe('Daumen-Duell smoke test', () => {
  it('opens from its home tile and from the last-game shortcut', () => {
    const app = fakeApp();
    const home = new GameSelectScene(app);
    run(home, 30);
    const box = tileBox(GAMES.findIndex((g) => g.id === 'thumb'));
    home.onPointerDown(box.x + box.w / 2, box.y + box.h / 2);
    expect(app.scene).toBeInstanceOf(ThumbHubScene);
    expect(app.save.lastGame).toBe('thumb');
    run(app.scene!, 120);
    new GameSelectScene(app).onAction?.();
    expect(app.scene).toBeInstanceOf(ThumbHubScene);
  });

  it('the hub picks a bot level, starts every mode and opens the shop', () => {
    const app = fakeApp();
    const hub = new ThumbHubScene(app);
    run(hub, 120);
    hub.onPointerDown(40 + 2 * 126 + 50, 428 + 24); // Schwer
    expect(app.save.thumb.progress.botLevel).toBe(2);
    hub.onPointerDown(225, 528); // Gegen Bot
    expect(app.scene).toBeInstanceOf(ThumbMatchScene);
    expect((app.scene as ThumbMatchScene).bot?.level.id).toBe('hard');
    hub.onPointerDown(130, 612); // Zu zweit
    expect((app.scene as ThumbMatchScene).mode.kind).toBe('local');
    hub.onPointerDown(320, 612); // Gegen Freund
    expect(app.scene).toBeInstanceOf(ThumbOnlineScene);
    run(app.scene!, 60);
    hub.onPointerDown(225, 686); // shop
    expect(app.scene).not.toBeInstanceOf(ThumbHubScene);
    run(app.scene!, 60);
    hub.onAction();
    expect(app.scene).toBeInstanceOf(ThumbMatchScene);
    hub.onBack();
    expect(app.scene).toBeInstanceOf(GameSelectScene);
  });

  it('bot matches of every level are played to the end and pay out bronze coins', () => {
    for (const level of BOT_LEVELS) {
      const app = fakeApp();
      const scene = new ThumbMatchScene(app, { kind: 'bot', level });
      playToEnd(scene, false);
      expect(scene.duel.phase, level.id).toBe('over');
      const won = scene.duel.winner === 0;
      const expected = won ? level.coins : scene.duel.score[0] * REWARDS.pointOnLoss;
      expect(app.save.thumb.coins).toBe(expected);
      expect(app.save.thumb.best).toBe(won ? 1 : 0);
      expect(app.save.pilotCoins + app.save.stackCoins + app.save.beat.coins + app.save.rico.coins).toBe(0);
      // Space = once more
      scene.onAction();
      expect(app.scene).toBeInstanceOf(ThumbMatchScene);
      expect(app.scene).not.toBe(scene);
      run(app.scene!, 300);
      (app.scene as ThumbMatchScene).onBack();
      expect(app.scene).toBeInstanceOf(ThumbHubScene);
    }
  });

  it('a local match for two is played to the end', () => {
    const app = fakeApp();
    const scene = new ThumbMatchScene(app, { kind: 'local' });
    playToEnd(scene, true);
    expect(scene.duel.phase).toBe('over');
    expect(app.save.thumb.coins).toBe(REWARDS.localWin);
    expect(app.save.thumb.best).toBe(0);
    // the menu button on the end screen
    scene.onPointerDown(225, 598);
    expect(app.scene).toBeInstanceOf(ThumbHubScene);
  });

  it('every design draws in the match, in the hub and as an icon', () => {
    const ctx = fakeCtx();
    for (const s of SKINS) {
      const app = fakeApp();
      app.save.thumb.owned.push(s.id);
      app.save.thumb.selected = s.id;
      const match = new ThumbMatchScene(app, { kind: 'local' });
      run(match, 900, ctx, (i) => {
        if (i % 40 === 0) match.onAction();
        if (i % 57 === 0) match.onKey('up', true);
      });
      run(new ThumbHubScene(app), 30, ctx);
      for (const pose of ['idle', 'windup', 'down', 'back', 'stun', 'pinned', 'pinning'] as const) {
        for (const k of [0, 0.5, 1]) drawHandIcon(ctx, s.id, 100, 100, 0.5, k, thumbPose(pose, k, 225, k, 1, 0.9));
      }
    }
  });

  it('the shop sells all designs for bronze coins only', () => {
    const app = fakeApp();
    app.save.thumb.coins = 10_000;
    app.save.pilotCoins = 50;
    app.save.stackCoins = 60;
    app.save.beat.coins = 70;
    app.save.rico.coins = 80;
    app.save.dash.coins = 90;
    const shop = thumbShop(app);
    run(shop, 30);
    buyEverything(shop);
    expect(app.save.thumb.owned.length).toBe(SKINS.length);
    expect(app.save.thumb.coins).toBe(10_000 - SKINS.reduce((sum, s) => sum + s.price, 0));
    expect(app.save.pilotCoins).toBe(50);
    expect(app.save.stackCoins).toBe(60);
    expect(app.save.beat.coins).toBe(70);
    expect(app.save.rico.coins).toBe(80);
    expect(app.save.dash.coins).toBe(90);
    expect(SKINS.length).toBeGreaterThanOrEqual(12);
    expect(SKINS[0]).toMatchObject({ id: 'classic', price: 0 });
    expect(new Set(SKINS.map((s) => s.id)).size).toBe(SKINS.length);
    shop.onBack();
    expect(app.scene).toBeInstanceOf(ThumbHubScene);
  });

  it('the card shows the wins and draws its preview', () => {
    const save = defaultSave();
    expect(thumbCard.stat(save)).toBe('🏆 0 Siege');
    expect(thumbCard.isNew(save)).toBe(true);
    save.thumb.best = 1;
    expect(thumbCard.stat(save)).toBe('🏆 1 Sieg');
    save.thumb.best = 7;
    expect(thumbCard.stat(save)).toBe('🏆 7 Siege');
    expect(thumbCard.isNew(save)).toBe(false);
    const ctx = fakeCtx();
    for (let t = 0; t < 6; t += 0.05) {
      thumbCard.preview(ctx, save, { x: 22, y: 200, w: 181, h: 70 }, t);
      thumbCard.preview(ctx, save, { x: 10, y: 10, w: 186, h: 176 }, t);
    }
  });

  it('online: one creates a game, the other types the code, both play, one leaves', () => {
    const appA = fakeApp();
    appA.save.thumb.owned.push('gold');
    appA.save.thumb.selected = 'gold';
    const lobbyA = new ThumbOnlineScene(appA);
    run(lobbyA, 30);
    lobbyA.onPointerDown(225, 373); // Spiel erstellen
    expect(lobbyA.view.kind).toBe('hosting');
    const code = lobbyA.view.kind === 'hosting' ? lobbyA.view.code : '';
    run(lobbyA, 30);

    const appB = fakeApp();
    const lobbyB = new ThumbOnlineScene(appB);
    lobbyB.onPointerDown(225, 483); // Code eingeben
    expect(lobbyB.view.kind).toBe('entering');
    // a wrong code first
    const wrong = code === '11111' ? '22222' : '11111';
    typeCode(lobbyB, `${wrong}!`);
    expect(lobbyB.view).toMatchObject({ kind: 'error', title: 'Code nicht gefunden' });
    run(lobbyB, 30);
    lobbyB.onPointerDown(225, 505); // Nochmal
    expect(lobbyB.view.kind).toBe('entering');
    typeCode(lobbyB, `0${code.slice(0, 4)}9<${code[4]}!`); // a leading 0 is ignored, 9 is deleted again
    expect(appA.scene).toBeInstanceOf(ThumbMatchScene);
    expect(appB.scene).toBeInstanceOf(ThumbMatchScene);
    const a = appA.scene as ThumbMatchScene;
    const b = appB.scene as ThumbMatchScene;
    expect(a.me).toBe(0);
    expect(b.me).toBe(1);
    const ctx = fakeCtx();
    for (let i = 1; i <= 120 * 20; i++) {
      if (i % 61 === 0) a.onAction();
      if (i % 47 === 0) b.onPointerDown(200, 500);
      a.update(1 / 120);
      b.update(1 / 120);
      if (i % 6 === 0) {
        a.render(ctx);
        b.render(ctx);
      }
    }
    expect(a.duel.round).toBeGreaterThan(1);
    expect(b.duel.score).toEqual(a.duel.score);
    if (a.mode.kind === 'online') expect(a.mode.session.friendSkin).toBe('classic');
    if (b.mode.kind === 'online') expect(b.mode.session.friendSkin).toBe('gold');
    b.onBack();
    expect(appB.scene).toBeInstanceOf(ThumbHubScene);
    run(a, 30, ctx);
    if (a.mode.kind === 'online') expect(a.mode.session.status).toBe('left');
    a.onPointerDown(225, 503); // Zurück
    expect(appA.scene).toBeInstanceOf(ThumbHubScene);
    expect(net.hosts.size).toBe(0);
  });

  it('online: cancelling while waiting frees the code', () => {
    const app = fakeApp();
    const lobby = new ThumbOnlineScene(app);
    lobby.onPointerDown(225, 373);
    expect(net.hosts.size).toBe(1);
    lobby.onBack();
    expect(lobby.view.kind).toBe('menu');
    expect(net.hosts.size).toBe(0);
    lobby.onBack();
    expect(app.scene).toBeInstanceOf(ThumbHubScene);
  });
});
