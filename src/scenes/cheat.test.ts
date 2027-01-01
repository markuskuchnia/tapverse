/** The secret cheat menu: hidden button, amount, code, coins set only with the right code. */
import { describe, expect, it } from 'vitest';
import { silentAudio } from '../audio/types';
import type { AppContext, Scene } from '../core/scene';
import { defaultSave } from '../core/storage';
import { GAMES } from '../games/registry';
import { CHEAT_CODE, CHEAT_HOTSPOT, CHEAT_HOTSPOT_START, CheatScene, applyCheat, setGameCoins } from './cheat';
import { DeviceSelectScene } from './deviceSelect';
import { GameSelectScene } from './gameSelect';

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

function fakeApp(): AppContext & { scene: Scene | null; saves: number } {
  const app = {
    save: defaultSave(),
    isTouch: true,
    audio: silentAudio,
    scene: null as Scene | null,
    saves: 0,
    persist() {
      app.saves++;
    },
    setScene(s: Scene) {
      app.scene = s;
    },
  };
  return app;
}

function type(scene: CheatScene, digits: string): void {
  for (const d of digits) scene.onKeyCode(`Digit${d}`);
}

describe('cheat menu', () => {
  it('opens from the invisible button on the last E of the logo', () => {
    const app = fakeApp();
    const home = new GameSelectScene(app);
    home.render(fakeCtx());
    home.onPointerDown(CHEAT_HOTSPOT.x + 30, CHEAT_HOTSPOT.y + 30);
    expect(app.scene).toBeInstanceOf(CheatScene);
  });

  it('opens from the invisible button on the T of the logo on the first screen', () => {
    const app = fakeApp();
    const first = new DeviceSelectScene(app);
    first.render(fakeCtx());
    first.onPointerDown(CHEAT_HOTSPOT_START.x + 35, CHEAT_HOTSPOT_START.y + 40);
    expect(app.scene).toBeInstanceOf(CheatScene);
    // leaving the cheat menu goes back to the first screen
    (app.scene as CheatScene).onBack();
    expect(app.scene).toBeInstanceOf(DeviceSelectScene);
  });

  it('sets the coins of the chosen game with the right code', () => {
    const app = fakeApp();
    let exited = false;
    const s = new CheatScene(app, () => (exited = true));
    const ctx = fakeCtx();
    s.render(ctx);
    // Street Dash is in the list; tap its row
    const i = GAMES.findIndex((g) => g.id === 'dash');
    s.onPointerDown(100, 150 + i * 62 + 20);
    expect(s.currentStep).toBe('amount');
    type(s, '1000000');
    s.onKeyCode('Enter');
    expect(s.currentStep).toBe('code');
    type(s, CHEAT_CODE);
    s.render(ctx);
    s.onKeyCode('Enter');
    expect(s.currentStep).toBe('done');
    expect(app.save.dash.coins).toBe(1_000_000);
    expect(app.saves).toBe(1);
    s.update(0.5);
    s.render(ctx);
    s.onKeyCode('Enter');
    expect(exited).toBe(true);
  });

  it('a wrong code changes nothing and lets you try again', () => {
    const app = fakeApp();
    app.save.slam.coins = 50;
    const s = new CheatScene(app, () => undefined);
    const i = GAMES.findIndex((g) => g.id === 'slam');
    s.onPointerDown(100, 150 + i * 62 + 20);
    type(s, '999');
    s.onKeyCode('Enter');
    type(s, '11111');
    s.onKeyCode('Enter');
    s.render(fakeCtx());
    expect(s.currentStep).toBe('code');
    expect(app.save.slam.coins).toBe(50);
    expect(app.saves).toBe(0);
    type(s, CHEAT_CODE);
    s.onKeyCode('Enter');
    // plus is the default: 50 + 999
    expect(app.save.slam.coins).toBe(1049);
  });

  it('can take coins away (never below 0) or set them', () => {
    const app = fakeApp();
    app.save.dash.coins = 800_000;
    const i = GAMES.findIndex((g) => g.id === 'dash');
    // minus by tapping the "− WEG" button (middle of the row above the keypad)
    const s1 = new CheatScene(app, () => undefined);
    s1.onPointerDown(100, 150 + i * 62 + 20);
    s1.render(fakeCtx());
    s1.onPointerDown(225, 292 + 26);
    expect(s1.currentOp).toBe('minus');
    type(s1, '500000');
    s1.onKeyCode('Enter');
    type(s1, CHEAT_CODE);
    s1.onKeyCode('Enter');
    expect(app.save.dash.coins).toBe(300_000);
    // minus more than there is: 0
    const s2 = new CheatScene(app, () => undefined);
    s2.onPointerDown(100, 150 + i * 62 + 20);
    s2.onKeyCode('NumpadSubtract');
    type(s2, '999999');
    s2.onKeyCode('Enter');
    type(s2, CHEAT_CODE);
    s2.onKeyCode('Enter');
    expect(app.save.dash.coins).toBe(0);
    // set with the "= SETZEN" button
    const s3 = new CheatScene(app, () => undefined);
    s3.onPointerDown(100, 150 + i * 62 + 20);
    s3.onPointerDown(350, 292 + 26);
    expect(s3.currentOp).toBe('set');
    type(s3, '1234');
    s3.onKeyCode('Enter');
    type(s3, CHEAT_CODE);
    s3.onKeyCode('Enter');
    expect(app.save.dash.coins).toBe(1234);
  });

  it('applyCheat adds, takes away and sets', () => {
    expect(applyCheat(100, 'plus', 50)).toBe(150);
    expect(applyCheat(100, 'minus', 30)).toBe(70);
    expect(applyCheat(100, 'minus', 500)).toBe(0);
    expect(applyCheat(100, 'set', 7)).toBe(7);
  });

  it('erase, back and the amount limit work', () => {
    const app = fakeApp();
    let exited = false;
    const s = new CheatScene(app, () => (exited = true));
    s.onPointerDown(100, 150 + 20);
    type(s, '1234567890123');
    s.onKeyCode('Backspace');
    s.onKeyCode('Enter');
    type(s, CHEAT_CODE);
    s.onKeyCode('Enter');
    expect(GAMES[0].coins(app.save)).toBe(12_345_678);
    const t = new CheatScene(app, () => (exited = true));
    t.onPointerDown(100, 150 + 20);
    t.onBack();
    expect(t.currentStep).toBe('game');
    t.onBack();
    expect(exited).toBe(true);
  });

  it('setGameCoins covers every game', () => {
    const save = defaultSave();
    for (const [i, g] of GAMES.entries()) {
      setGameCoins(save, g.id, 100 + i);
      expect(g.coins(save)).toBe(100 + i);
    }
  });
});
