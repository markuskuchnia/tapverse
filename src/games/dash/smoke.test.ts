/** Runs Street Dash's screens with a fake canvas: catches crashes without a browser. */
import { describe, expect, it } from 'vitest';
import { silentAudio, type AudioApi, type SfxName } from '../../audio/types';
import type { AppContext, Scene } from '../../core/scene';
import { defaultSave } from '../../core/storage';
import { GAMES } from '../registry';
import { GameSelectScene, tileBox } from '../../scenes/gameSelect';
import { dashCard } from './card';
import { DASH } from './config';
import { DRONES } from './drones';
import { DashHubScene } from './hub';
import { WORLD_MUSIC, worldAt } from './logic';
import { PETS } from './pets';
import { QUESTS, questDone } from './quests';
import { RUNNERS, drawRunner } from './runners';
import { DashScene } from './scene';
import { HOVERBOARD, OLD_HOVERBOARD, hoverStock } from './extras';
import { DashShopScene, chooseItem, dashShop, formatCoins, isOwned, shopItems } from './shop';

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

/** Clicks every card of the open shop tab on every page. */
function buyEverything(shop: DashShopScene, pages: number): void {
  const ctx = fakeCtx();
  for (let page = 0; page < pages; page++) {
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 2; col++) {
        shop.onPointerDown(21 + col * 208 + 98, 160 + row * 178 + 80);
        shop.update(0.5);
        shop.render(ctx);
      }
    }
    shop.onPointerDown(450 - 70, 730);
  }
}

const TAB_X = { runner: 55, drone: 140, pet: 225, extra: 310, quests: 395 };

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
    hub.onPointerDown(225, 696);
    expect(app.scene).toBeInstanceOf(DashScene);
    hub.onPointerDown(129, 610);
    expect(app.scene as Scene | null).toBeInstanceOf(DashShopScene);
    hub.onPointerDown(321, 610);
    expect(app.scene as Scene | null).toBeInstanceOf(DashShopScene);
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

  it('renders a long run with all power-ups at once, the jetpack included', () => {
    const app = fakeApp();
    const scene = new DashScene(app, 9);
    scene.onAction();
    const ctx = fakeCtx();
    for (let f = 0; f < 120 * 60 * 4; f++) {
      const sim = scene.sim;
      // keep the runner alive: no obstacles, all power-ups on
      sim.obstacles.length = 0;
      if (f % 1200 === 0) {
        sim.active.magnet = 9;
        sim.active.jump = 9;
        sim.active.shield = 9;
        sim.active.double = 9;
      }
      if (f % 2400 === 600) sim.active.jetpack = 5;
      if (f % 50 === 0) scene.onAction();
      scene.update(1 / 120);
      if (f % 30 === 0) scene.render(ctx);
    }
    expect(scene.sim.runner.z).toBeGreaterThan(DASH.worldStarts[4]);
    expect(app.music).toEqual(expect.arrayContaining(['dash-1', 'dash-3']));
    expect(app.save.dash.coins).toBeGreaterThan(100);
  });

  it('goes through all ten worlds into the endless world, each with its music, never back to world 1', () => {
    const app = fakeApp();
    const ctx = fakeCtx();
    const worlds = new Set<number>();
    for (let w = 1; w <= DASH.worldStarts.length; w++) {
      const startZ = (w < DASH.worldStarts.length ? DASH.worldStarts[w] : DASH.worldStarts[10] + DASH.endlessLength) - 40;
      const scene = new DashScene(app, 30 + w, startZ);
      scene.onAction();
      for (let f = 0; f < 120 * 4; f++) {
        scene.sim.obstacles.length = 0;
        scene.update(1 / 120);
        if (f % 20 === 0) scene.render(ctx);
      }
      expect(scene.sim.runner.z).toBeGreaterThan(startZ + 45);
      worlds.add(worldAt(scene.sim.runner.z));
      expect(worldAt(scene.sim.runner.z)).toBeGreaterThan(0);
    }
    expect(worlds.size).toBe(10);
    for (const track of WORLD_MUSIC) expect(app.music).toContain(track);
    expect(app.sounds).toContain('unlock');
  });

  it('pauses with the back key, continues after a countdown and can end the run', () => {
    const app = fakeApp();
    const scene = new DashScene(app, 12);
    scene.onAction();
    step(scene, 120);
    const z = scene.sim.runner.z;
    scene.onBack();
    expect(scene.state).toBe('paused');
    step(scene, 240);
    expect(scene.sim.runner.z).toBe(z);
    scene.onBack();
    expect(scene.state).toBe('playing');
    step(scene, 60);
    expect(scene.sim.runner.z).toBe(z); // still counting down
    step(scene, 200);
    expect(scene.sim.runner.z).toBeGreaterThan(z);
    // the pause button, then "Lauf beenden"
    scene.onPointerDown(42, 44);
    expect(scene.state).toBe('paused');
    scene.onPointerDown(225, 524);
    expect(app.scene).toBeInstanceOf(DashHubScene);
    expect(app.save.dash.progress.runs).toBe(1);
  });

  it('the game over screen saves the record and goes back to the hub', () => {
    const app = fakeApp();
    const scene = new DashScene(app, 11);
    scene.onAction();
    step(scene, 120 * 60);
    expect(scene.state).toBe('over');
    expect(app.save.dash.best).toBeGreaterThan(0);
    expect(app.save.dash.best).toBe(Math.floor(scene.sim.score));
    expect(app.save.dash.progress.runs).toBe(1);
    expect(app.save.dash.progress['stat-jumps'] ?? 0).toBeGreaterThanOrEqual(0);
    scene.onPointerDown(225, 723); // Menü
    expect(app.scene).toBeInstanceOf(DashHubScene);
  });

  it('a finished quest unlocks its runner and pays coins', () => {
    const app = fakeApp();
    app.save.dash.progress.distance = 2500; // old save: already ran far
    const shop = dashShop(app);
    expect(questDone(app.save.dash, 'run-2000')).toBe(true);
    expect(app.save.dash.owned).toContain('tomo');
    expect(app.save.dash.coins).toBe(QUESTS.find((q) => q.id === 'run-2000')!.coins);
    shop.render(fakeCtx());
  });

  it('the shop spends only silver coins, in all three tabs; quest items cannot be bought', () => {
    const app = fakeApp();
    app.save.dash.coins = 10_000_000;
    app.save.pilotCoins = 50;
    app.save.beat.coins = 7;
    app.save.hop.coins = 8;
    const shop = dashShop(app);
    let spent = 0;
    for (const tab of ['runner', 'drone', 'pet'] as const) {
      shop.onPointerDown(TAB_X[tab], 119);
      const items = shopItems(tab);
      buyEverything(shop, Math.ceil(items.length / 6));
      for (const item of items) {
        if (item.quest) expect(isOwned(app.save.dash, item)).toBe(false);
        else {
          expect(isOwned(app.save.dash, item)).toBe(true);
          spent += item.price;
        }
      }
    }
    shop.onPointerDown(TAB_X.quests, 119);
    shop.render(fakeCtx());
    expect(app.save.dash.coins).toBe(10_000_000 - spent);
    expect(app.save.dash.picks.drone).toBeDefined();
    expect(app.save.dash.picks.pet).toBeDefined();
    expect(app.save.pilotCoins).toBe(50);
    expect(app.save.beat.coins).toBe(7);
    expect(app.save.hop.coins).toBe(8);
    const questRunner = shopItems('runner').find((i) => i.quest)!;
    expect(chooseItem(app.save.dash, 'runner', questRunner)).toBe('quest');
  });

  it('hoverboards are bought one by one in the extras tab, 800 coins each, and counted', () => {
    const app = fakeApp();
    app.save.dash.coins = 700;
    const shop = dashShop(app);
    shop.onPointerDown(TAB_X.extra, 119);
    shop.render(fakeCtx());
    shop.onPointerDown(225, 300);
    expect(hoverStock(app.save.dash)).toBe(0);
    expect(app.sounds).toContain('denied');
    app.save.dash.coins = 2000;
    shop.onPointerDown(225, 300);
    expect(hoverStock(app.save.dash)).toBe(1);
    expect(HOVERBOARD.price).toBe(800);
    expect(app.save.dash.coins).toBe(1200);
    shop.onPointerDown(225, 300);
    expect(hoverStock(app.save.dash)).toBe(2);
    expect(app.save.dash.coins).toBe(400);
    shop.onPointerDown(225, 300);
    expect(hoverStock(app.save.dash)).toBe(2);
    shop.update(0.5);
    shop.render(fakeCtx());
    // the hub shows them
    const hub = new DashHubScene(app);
    step(hub, 4);
  });

  it('players of the old hoverboard get 3 boards when they open Street Dash', () => {
    const app = fakeApp();
    app.save.dash.owned.push(OLD_HOVERBOARD);
    new DashHubScene(app);
    expect(hoverStock(app.save.dash)).toBe(3);
    new DashHubScene(app);
    dashShop(app);
    new DashScene(app, 1);
    expect(hoverStock(app.save.dash)).toBe(3);
  });

  it('double tap starts a hoverboard from the stock; a swipe never counts as a tap; key H works too; several per run', () => {
    const tap = (scene: DashScene): void => {
      scene.onPointerDown(225, 450);
      scene.onPointerUp(226, 451);
    };
    const app = fakeApp();
    app.save.dash.progress.hoverboards = 3;
    const scene = new DashScene(app, 41);
    // the tap that starts the run does not count
    tap(scene);
    expect(scene.state).toBe('playing');
    step(scene, 2);
    tap(scene);
    step(scene, 60);
    expect(scene.sim.active.hover).toBe(0);
    // swipe, then a tap: no hoverboard
    swipe(scene, 0, -60);
    step(scene, 4);
    tap(scene);
    step(scene, 60);
    expect(scene.sim.active.hover).toBe(0);
    expect(hoverStock(app.save.dash)).toBe(3);
    // two quick taps: hoverboard, one less in the stock
    tap(scene);
    step(scene, 10);
    tap(scene);
    expect(scene.sim.active.hover).toBeGreaterThan(0);
    expect(hoverStock(app.save.dash)).toBe(2);
    // while riding, another double tap does not waste one
    step(scene, 30);
    tap(scene);
    step(scene, 10);
    tap(scene);
    expect(hoverStock(app.save.dash)).toBe(2);
    // after it ended: the next one in the same run
    scene.sim.active.hover = 0;
    step(scene, 2);
    tap(scene);
    step(scene, 10);
    tap(scene);
    expect(scene.sim.active.hover).toBeGreaterThan(0);
    expect(hoverStock(app.save.dash)).toBe(1);
    expect(scene.sim.stats.hovers).toBe(2);
    // key H in a new run
    const scene2 = new DashScene(app, 42);
    scene2.onAction();
    step(scene2, 30);
    scene2.onKeyCode('KeyH');
    expect(scene2.sim.active.hover).toBeGreaterThan(0);
    expect(hoverStock(app.save.dash)).toBe(0);
    // stock empty: nothing happens
    scene2.sim.active.hover = 0;
    scene2.onKeyCode('KeyH');
    expect(scene2.sim.active.hover).toBe(0);
    const poor = fakeApp();
    const scene3 = new DashScene(poor, 43);
    scene3.onAction();
    step(scene3, 30);
    tap(scene3);
    step(scene3, 10);
    tap(scene3);
    scene3.onKeyCode('KeyH');
    expect(scene3.sim.active.hover).toBe(0);
    step(scene3, 30);
  });

  it('a jump on the hoverboard and a double jump render (board trick, spin)', () => {
    const app = fakeApp();
    app.save.dash.progress.hoverboards = 1;
    app.save.dash.owned.push('board:cloud');
    app.save.dash.picks.board = 'cloud';
    const scene = new DashScene(app, 45);
    scene.onAction();
    step(scene, 10);
    scene.onKeyCode('KeyH');
    const ctx = fakeCtx();
    const sim = scene.sim;
    for (let f = 0; f < 120 * 3; f++) {
      sim.obstacles.length = 0;
      if (f === 30) {
        // a barrier right ahead: jump, then double jump above it
        sim.obstacles.push({ kind: 'barrier', lane: 0, z: sim.runner.z + 4, len: DASH.barrierD, moving: false, style: 0 });
      }
      if (f === 20) scene.onKey('up', true);
      scene.update(1 / 120);
      if (f % 3 === 0) scene.render(ctx);
    }
    expect(scene.sim.stats.jumps).toBeGreaterThanOrEqual(1);
  });

  it('renders the pogo stick ride, the hoverboard and the jetpack pose', () => {
    const app = fakeApp();
    app.save.dash.progress.hoverboards = 1;
    const scene = new DashScene(app, 44, 1500);
    scene.onAction();
    const ctx = fakeCtx();
    scene.onKeyCode('KeyH');
    scene.sim.powers.push({ kind: 'pogo', lane: 0, z: scene.sim.runner.z + 6, y: 1, taken: false });
    for (let f = 0; f < 120 * 12; f++) {
      if (f === 120 * 10) scene.sim.active.jetpack = 3;
      scene.update(1 / 120);
      if (f % 6 === 0) scene.render(ctx);
      if (scene.state !== 'playing') break;
    }
    expect(scene.sim.stats.pogos).toBe(1);
  });

  it('formats big prices with dots', () => {
    expect(formatCoins(800)).toBe('800');
    expect(formatCoins(20000)).toBe('20.000');
    expect(formatCoins(1_000_000)).toBe('1.000.000');
  });

  it('old saves without picks still work and get the defaults', () => {
    const app = fakeApp();
    app.save.dash.owned = ['classic', 'mila'];
    app.save.dash.selected = 'mila';
    app.save.dash.picks = {};
    const hub = new DashHubScene(app);
    step(hub, 10);
    const scene = new DashScene(app, 3);
    scene.onAction();
    step(scene, 600);
    const shop = dashShop(app, 'pet');
    shop.render(fakeCtx());
    expect(app.save.dash.selected).toBe('mila');
  });

  it('has many runners, drones and pets with expensive late items and quest unlocks', () => {
    expect(RUNNERS.length).toBeGreaterThanOrEqual(41);
    expect(DRONES.length).toBeGreaterThanOrEqual(15);
    expect(PETS.length).toBeGreaterThanOrEqual(15);
    expect(RUNNERS.filter((r) => r.quest).length).toBeGreaterThanOrEqual(6);
    expect(Math.max(...RUNNERS.map((r) => r.price))).toBe(1_000_000);
    // a price ladder up to the most expensive runner
    const prices = RUNNERS.map((r) => r.price).filter((p) => p >= 20_000);
    expect(prices.length).toBeGreaterThanOrEqual(11);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
    for (const list of [RUNNERS, DRONES, PETS]) {
      for (const item of list) if (item.quest) expect(QUESTS.some((q) => q.id === item.quest)).toBe(true);
    }
  });

  it('has at least 12 runners, the free default is classic', () => {
    expect(RUNNERS.length).toBeGreaterThanOrEqual(12);
    expect(RUNNERS[0]).toMatchObject({ id: 'classic', price: 0 });
    expect(new Set(RUNNERS.map((r) => r.id)).size).toBe(RUNNERS.length);
    const ctx = fakeCtx();
    for (const r of RUNNERS) {
      for (const pose of ['run', 'jump', 'roll', 'idle', 'fly', 'pogo', 'board'] as const) {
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
