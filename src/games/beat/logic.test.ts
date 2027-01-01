import { describe, expect, it } from 'vitest';
import { defaultGameSave } from '../../core/storage';
import { BEAT, REWARDS, STEP } from './config';
import {
  SpanPlayer,
  collectSecretCoin,
  completedCount,
  isUnlocked,
  newRun,
  progressPercent,
  recordAttempt,
  simulate,
  stepRun,
  type LevelData,
  type LevelObj,
  type RunEvent,
  type RunState,
} from './logic';

const S = BEAT.block;
const SPEED = 320;

function level(objects: LevelObj[], length = 5000): LevelData {
  return { bpm: 120, speed: SPEED, length, objects };
}

/** Steps a run with a constant input until a condition or a time limit. */
function runFor(lv: LevelData, s: RunState, seconds: number, hold = false, firstPress = false): RunEvent[] {
  const events: RunEvent[] = [];
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) events.push(...stepRun(lv, s, { hold, press: firstPress && i === 0 }));
  return events;
}

/** x where the player's center is after a number of seconds. */
const xAt = (seconds: number) => seconds * SPEED;

describe('Beat Rush physics', () => {
  it('the cube runs at constant speed and stays on the ground', () => {
    const s = newRun();
    runFor(level([]), s, 1);
    expect(s.x).toBeCloseTo(SPEED, 0);
    expect(s.y).toBe(0);
    expect(s.onGround).toBe(true);
  });

  it('a jump is about 2.3 blocks high and lands after about 0.42 s', () => {
    const s = newRun();
    const lv = level([]);
    const events = runFor(lv, s, STEP, false, true);
    expect(events.map((e) => e.type)).toContain('jump');
    let top = 0;
    let time = 0;
    while (!s.onGround) {
      stepRun(lv, s, { hold: false, press: false });
      top = Math.max(top, s.y);
      time += STEP;
    }
    expect(top / S).toBeGreaterThan(2.1);
    expect(top / S).toBeLessThan(2.5);
    expect(time).toBeGreaterThan(0.38);
    expect(time).toBeLessThan(0.46);
  });

  it('holding the button keeps jumping on every landing', () => {
    const s = newRun();
    const events = runFor(level([]), s, 2, true, true);
    expect(events.filter((e) => e.type === 'jump').length).toBeGreaterThanOrEqual(4);
  });

  it('a press shortly before landing still jumps (press buffer)', () => {
    const s = newRun();
    const lv = level([]);
    runFor(lv, s, STEP, false, true);
    // wait until just before landing
    while (s.y > 8 || s.vy > 0) stepRun(lv, s, { hold: false, press: false });
    const events = runFor(lv, s, 0.1, false, true);
    expect(events.filter((e) => e.type === 'jump').length).toBe(1);
  });

  it('a press just after running off an edge still jumps (coyote time)', () => {
    // a block ends at x = 0.5 s; the cube runs off it and presses a moment later
    const block: LevelObj = { kind: 'block', x: -200, y: 0, w: 200 + xAt(0.5), h: S };
    const lv = level([block]);
    const s = newRun();
    s.y = S;
    runFor(lv, s, 0.5 + 16 / SPEED + 0.05);
    expect(s.onGround).toBe(false);
    const events = runFor(lv, s, STEP, false, true);
    expect(events.map((e) => e.type)).toContain('jump');
    // much later it is too late: the press is only buffered for the landing
    const late = newRun();
    late.y = S;
    runFor(lv, late, 0.5 + 16 / SPEED + 0.12);
    expect(runFor(lv, late, STEP, false, true).map((e) => e.type)).not.toContain('jump');
  });

  it('the jet turns around softly: holding while sinking brakes faster than it speeds up', () => {
    const portal: LevelObj = { kind: 'portal', x: 10, y: 50, mode: 'jet', roof: S * 12 };
    const lv = level([portal]);
    const s = newRun();
    runFor(lv, s, 0.05);
    runFor(lv, s, 0.6, true);
    s.y = S * 6;
    runFor(lv, s, 0.4, false);
    expect(s.vy).toBeCloseTo(-BEAT.jetMaxSpeed);
    const vy0 = s.vy;
    runFor(lv, s, 0.05, true);
    expect(s.vy - vy0).toBeCloseTo(BEAT.jetBrake * 0.05, -1);
    expect(BEAT.jetMaxSpeed).toBeLessThanOrEqual(320);
  });

  it('hitboxes are smaller than the drawings (near misses are fine)', () => {
    // the cube touches the spike triangle's edge, but not its deadly core
    const spike: LevelObj = { kind: 'spike', x: 0, y: 0, dir: 1, size: 1 };
    const lv = level([spike], 100000);
    const s = newRun();
    s.shift = 9 - S / 2 - STEP * SPEED; // after one step the cube's right edge is 9 px inside the spike
    stepRun(lv, s, { hold: false, press: false });
    expect(s.x + S / 2).toBeCloseTo(9);
    expect(s.dead).toBe(false);
    // 20 px inside is too far
    const t = newRun();
    t.shift = 20 - S / 2 - STEP * SPEED;
    stepRun(lv, t, { hold: false, press: false });
    expect(t.dead).toBe(true);
  });

  it('running into a spike crashes, jumping over it does not', () => {
    const spike: LevelObj = { kind: 'spike', x: xAt(1), y: 0, dir: 1, size: 1 };
    const a = newRun();
    runFor(level([spike]), a, 1.5);
    expect(a.dead).toBe(true);
    const b = newRun();
    const lv = level([spike]);
    runFor(lv, b, 1 - 0.2 + 0.05);
    runFor(lv, b, STEP, false, true);
    runFor(lv, b, 1);
    expect(b.dead).toBe(false);
  });

  it('landing on a block is fine, running into its side crashes', () => {
    const block: LevelObj = { kind: 'block', x: xAt(1) + S / 2, y: 0, w: 400, h: S };
    const a = newRun();
    runFor(level([block]), a, 1.2);
    expect(a.dead).toBe(true);
    const b = newRun();
    const lv = level([block]);
    runFor(lv, b, 0.8);
    runFor(lv, b, STEP, false, true);
    runFor(lv, b, 0.6);
    expect(b.dead).toBe(false);
    expect(b.y).toBe(S);
    expect(b.onGround).toBe(true);
  });

  it('a cube that hits the underside of a block crashes', () => {
    const roof: LevelObj = { kind: 'block', x: 0, y: S * 1.6, w: 2000, h: S };
    const s = newRun();
    runFor(level([roof]), s, 0.5, false, true);
    expect(s.dead).toBe(true);
  });

  it('a jump pad launches higher than a jump', () => {
    const pad: LevelObj = { kind: 'pad', x: xAt(0.5), y: 0, dir: 1 };
    const s = newRun();
    const lv = level([pad]);
    let top = 0;
    const events: RunEvent[] = [];
    for (let i = 0; i < 150; i++) {
      events.push(...stepRun(lv, s, { hold: false, press: false }));
      top = Math.max(top, s.y);
    }
    expect(events.some((e) => e.type === 'pad')).toBe(true);
    expect(top / S).toBeGreaterThan(4);
  });

  it('a jump ring only works with a press while touching it', () => {
    const ring: LevelObj = { kind: 'ring', x: xAt(0.2), y: S * 2.5 };
    const lv = level([ring]);
    const a = newRun();
    runFor(lv, a, STEP, false, true);
    let ev: RunEvent[] = [];
    for (let i = 0; i < 40; i++) ev.push(...stepRun(lv, a, { hold: false, press: false }));
    expect(ev.some((e) => e.type === 'ring')).toBe(false);

    const b = newRun();
    runFor(lv, b, STEP, false, true);
    ev = [];
    for (let i = 0; i < 40; i++) {
      const near = Math.abs(b.x - ring.x) < 6;
      ev.push(...stepRun(lv, b, { hold: near, press: near }));
    }
    expect(ev.some((e) => e.type === 'ring')).toBe(true);
  });

  it('the jet rises while holding and sinks when released, with smooth speed', () => {
    const portal: LevelObj = { kind: 'portal', x: 10, y: 50, mode: 'jet', roof: S * 9 };
    const lv = level([portal]);
    const s = newRun();
    runFor(lv, s, 0.1);
    expect(s.mode).toBe('jet');
    runFor(lv, s, 0.05, true);
    expect(s.vy).toBeGreaterThan(0);
    expect(s.vy).toBeLessThan(BEAT.jetMaxSpeed);
    runFor(lv, s, 0.5, true);
    expect(s.vy).toBeCloseTo(BEAT.jetMaxSpeed);
    const high = s.y;
    expect(high).toBeGreaterThan(S * 3);
    runFor(lv, s, 0.6, false);
    expect(s.y).toBeLessThan(high);
    // floor and roof are safe
    runFor(lv, s, 2, false);
    expect(s.y).toBe(0);
    runFor(lv, s, 3, true);
    expect(s.y).toBe(S * 9 - S);
    expect(s.dead).toBe(false);
  });

  it('a gravity portal turns the cube upside down onto the ceiling', () => {
    const portal: LevelObj = { kind: 'portal', x: 10, y: 50, grav: -1, roof: S * 7 };
    const lv = level([portal]);
    const s = newRun();
    runFor(lv, s, 0.6);
    expect(s.grav).toBe(-1);
    expect(s.onGround).toBe(true);
    expect(s.y + S).toBe(S * 7);
    // jumping goes down now
    runFor(lv, s, STEP, false, true);
    runFor(lv, s, 0.1);
    expect(s.y + S).toBeLessThan(S * 7);
  });

  it('saws are deadly around their center', () => {
    const saw: LevelObj = { kind: 'saw', x: xAt(0.5), y: 0, r: S * 0.9 };
    const s = newRun();
    runFor(level([saw]), s, 1);
    expect(s.dead).toBe(true);
  });

  it('collects a coin once and finishes at the end', () => {
    const coin: LevelObj = { kind: 'coin', x: xAt(0.3), y: S / 2, index: 1 };
    const s = newRun();
    const events = runFor(level([coin], xAt(1)), s, 1.2);
    expect(events.filter((e) => e.type === 'coin').length).toBe(1);
    expect(s.coins).toEqual([1]);
    expect(s.finished).toBe(true);
  });

  it('plays back recorded inputs exactly', () => {
    const player = new SpanPlayer([{ from: 1, to: 1.05 }, { from: 2, to: 3 }], 120);
    const seen: string[] = [];
    for (let t = 0; t < 2; t += STEP) {
      const i = player.input(t);
      if (i.press) seen.push(`press@${(t * 2).toFixed(2)}`);
    }
    expect(seen.length).toBe(2);
    const spike: LevelObj = { kind: 'spike', x: xAt(1), y: 0, dir: 1, size: 1 };
    expect(simulate(level([spike], xAt(2)), [{ from: 1.6, to: 1.65 }]).state.finished).toBe(true);
  });
});

describe('Beat Rush progress and rewards', () => {
  it('level 1 is open, the next opens when the previous is completed', () => {
    const p: Record<string, number> = {};
    expect(isUnlocked(p, 1)).toBe(true);
    expect(isUnlocked(p, 2)).toBe(false);
    p['level-1'] = 99;
    expect(isUnlocked(p, 2)).toBe(false);
    p['level-1'] = 100;
    expect(isUnlocked(p, 2)).toBe(true);
    expect(completedCount(p, 6)).toBe(1);
  });

  it('pays milestones once, the first clear once and less for repeats', () => {
    const save = defaultGameSave();
    let r = recordAttempt(save, 1, 30, 6);
    expect(r.milestones).toEqual([25]);
    expect(save.progress['level-1']).toBe(30);
    r = recordAttempt(save, 1, 20, 6);
    expect(r.coins).toBe(0);
    expect(save.progress['level-1']).toBe(30);
    r = recordAttempt(save, 1, 100, 6);
    expect(r.firstClear).toBe(true);
    expect(r.unlocked).toBe(2);
    expect(r.coins).toBe(REWARDS.firstClear[0] + 2 * REWARDS.milestone);
    r = recordAttempt(save, 1, 100, 6);
    expect(r.firstClear).toBe(false);
    expect(r.coins).toBe(REWARDS.repeatClear[0]);
    expect(save.level).toBe(2);
    expect(save.best).toBe(100);
  });

  it('pays more for replaying harder levels, but always less than the first clear', () => {
    expect(REWARDS.repeatClear.length).toBe(REWARDS.firstClear.length);
    for (let i = 0; i < REWARDS.repeatClear.length; i++) {
      expect(REWARDS.repeatClear[i]).toBeGreaterThanOrEqual(3);
      expect(REWARDS.repeatClear[i]).toBeLessThan(REWARDS.firstClear[i]);
      if (i > 0) expect(REWARDS.repeatClear[i]).toBeGreaterThanOrEqual(REWARDS.repeatClear[i - 1]);
    }
    const save = defaultGameSave();
    save.progress['level-16'] = 100;
    for (const mark of REWARDS.milestones) save.progress[`mark-16-${mark}`] = 1;
    expect(recordAttempt(save, 16, 100, 16).coins).toBe(REWARDS.repeatClear[15]);
  });

  it('all one-time coins together are enough for the most expensive design (700)', () => {
    const levels = REWARDS.firstClear.length;
    const once =
      REWARDS.firstClear.reduce((a, b) => a + b, 0) + levels * 3 * REWARDS.secretCoin + levels * REWARDS.milestones.length * REWARDS.milestone;
    expect(once).toBeGreaterThanOrEqual(700);
  });

  it('a secret coin pays only the first time', () => {
    const save = defaultGameSave();
    expect(collectSecretCoin(save, 3, 1)).toBe(true);
    expect(collectSecretCoin(save, 3, 1)).toBe(false);
    expect(save.coins).toBe(REWARDS.secretCoin);
  });

  it('progress is shown in whole percent', () => {
    expect(progressPercent(0, 1000)).toBe(0);
    expect(progressPercent(505, 1000)).toBe(50);
    expect(progressPercent(2000, 1000)).toBe(100);
  });
});

describe('Beat Rush new modes', () => {
  const portal = (x: number, change: Partial<Extract<LevelObj, { kind: 'portal' }>>): LevelObj => ({ kind: 'portal', x, y: 48, ...change });

  it('the arrow flies diagonally at 45 degrees: up while held, down when released', () => {
    const lv = level([portal(10, { mode: 'arrow', roof: 8 * S })]);
    const s = newRun();
    runFor(lv, s, 0.1);
    expect(s.mode).toBe('arrow');
    const y0 = s.y;
    runFor(lv, s, 0.25, true);
    expect(s.y - y0).toBeCloseTo(SPEED * 0.25, -1);
    expect(s.vy).toBeCloseTo(SPEED);
    const y1 = s.y;
    runFor(lv, s, 0.1, false);
    expect(y1 - s.y).toBeCloseTo(SPEED * 0.1, -1);
    expect(s.vy).toBeCloseTo(-SPEED);
  });

  it('the arrow slides safely along floor and ceiling, holding keeps it up there', () => {
    const lv = level([portal(10, { mode: 'arrow', roof: 6 * S })]);
    const s = newRun();
    runFor(lv, s, 1.5, true);
    expect(s.dead).toBe(false);
    expect(s.y).toBe(6 * S - S);
    runFor(lv, s, 1.5, false);
    expect(s.dead).toBe(false);
    expect(s.y).toBe(0);
  });

  it('the arrow crashes into blocks (no landing on them) and has a small hitbox', () => {
    const wall: LevelObj = { kind: 'block', x: xAt(0.5), y: 0, w: S * 4, h: S * 2 };
    const s = newRun();
    runFor(level([portal(10, { mode: 'arrow', roof: 8 * S }), wall]), s, 0.6, false);
    expect(s.dead).toBe(true);
    // the same block just below the arrow's box edge is no crash: the dart is thinner than its box
    const low: LevelObj = { kind: 'block', x: xAt(0.5), y: 0, w: S * 4, h: BEAT.arrowInset - 2 };
    const t = newRun();
    const lv = level([portal(10, { mode: 'arrow', roof: 8 * S }), low]);
    runFor(lv, t, 1, false);
    expect(t.dead).toBe(false);
    expect(t.y).toBe(0);
    expect(BEAT.arrowInset).toBeGreaterThan(BEAT.hazardInset);
  });

  it('the ball turns gravity around on every tap, but only on a surface', () => {
    const lv = level([portal(10, { mode: 'ball', roof: 5 * S })]);
    const s = newRun();
    runFor(lv, s, 0.1);
    expect(s.mode).toBe('ball');
    const events = runFor(lv, s, 0.5, false, true);
    expect(events.filter((e) => e.type === 'flip')).toHaveLength(1);
    expect(s.grav).toBe(-1);
    expect(s.onGround).toBe(true);
    expect(s.y).toBe(5 * S - S);
    // a tap in the air does nothing (after the press buffer runs out)
    runFor(lv, s, STEP, false, true);
    expect(s.grav).toBe(1);
    runFor(lv, s, 0.08, false, false);
    const mid = stepRun(lv, s, { hold: false, press: true });
    expect(mid.some((e) => e.type === 'flip')).toBe(false);
    runFor(lv, s, 0.5);
    expect(s.onGround).toBe(true);
    expect(s.y).toBe(0);
  });

  it('holding does not make the ball flip again and again', () => {
    const lv = level([portal(10, { mode: 'ball', roof: 5 * S })]);
    const s = newRun();
    runFor(lv, s, 0.1);
    const events = runFor(lv, s, 1.5, true, true);
    expect(events.filter((e) => e.type === 'flip')).toHaveLength(1);
  });

  it('wings: every tap is one wing beat upwards, without taps they sink slowly', () => {
    const lv = level([portal(10, { mode: 'flap', roof: 8 * S })]);
    const s = newRun();
    runFor(lv, s, 0.1);
    expect(s.mode).toBe('flap');
    const events = runFor(lv, s, 0.25, false, true);
    expect(events.filter((e) => e.type === 'flap')).toHaveLength(1);
    const top = s.y;
    expect(top).toBeGreaterThan(S * 1.5);
    runFor(lv, s, 2);
    expect(s.y).toBe(0);
    expect(s.dead).toBe(false);
    // falling is limited, so it stays steerable
    const t = newRun();
    runFor(lv, t, 0.1);
    for (let i = 0; i < 6; i++) runFor(lv, t, 0.15, false, true);
    let fastest = 0;
    for (let i = 0; i < 120; i++) {
      stepRun(lv, t, { hold: false, press: false });
      fastest = Math.min(fastest, t.vy);
    }
    expect(fastest).toBeGreaterThanOrEqual(-BEAT.flapMaxFall);
    // holding is not a wing beat
    const u = newRun();
    runFor(lv, u, 0.1);
    expect(runFor(lv, u, 0.5, true).some((e) => e.type === 'flap')).toBe(false);
  });

  it('speed portals change the speed from the portal on, without a jump in position', () => {
    const lv = level([portal(xAt(0.5), { speed: BEAT.speeds.turbo })]);
    const s = newRun();
    runFor(lv, s, 0.5 + STEP);
    const x0 = s.x;
    expect(s.speedMul).toBe(BEAT.speeds.turbo);
    runFor(lv, s, 1);
    expect(s.x - x0).toBeCloseTo(SPEED * BEAT.speeds.turbo, 0);
    expect(BEAT.speeds.slow).toBeLessThan(1);
    expect(BEAT.speeds.fast).toBeGreaterThan(1);
  });

  it('a drum wall stops the player; enough taps in time break it and the run goes on at the next beat', () => {
    const wall: LevelObj = { kind: 'gate', x: xAt(0.5) + S / 2, y: 0, taps: 10, seconds: 3 };
    const lv = level([wall]);
    const s = newRun();
    const events: RunEvent[] = [];
    for (let i = 0; i < 300 && !s.gate; i++) events.push(...stepRun(lv, s, { hold: false, press: false }));
    expect(s.gate).not.toBeNull();
    expect(s.x).toBeCloseTo(xAt(0.5));
    // standing still while the music goes on
    for (let i = 0; i < 24; i++) stepRun(lv, s, { hold: false, press: false });
    expect(s.x).toBeCloseTo(xAt(0.5));
    // taps: 10 in about 1.5 s
    let broke = -1;
    for (let k = 0; k < 10; k++) {
      for (let i = 0; i < 18; i++) {
        const ev = stepRun(lv, s, { hold: false, press: i === 0 });
        if (ev.some((e) => e.type === 'gateBreak')) broke = s.time;
      }
    }
    expect(broke).toBeGreaterThan(0);
    while (s.gate) stepRun(lv, s, { hold: false, press: false });
    // went on exactly on a beat (120 bpm: every 0.5 s)
    expect((s.anchorT * 2) % 1).toBeCloseTo(0);
    expect(s.anchorT).toBeGreaterThanOrEqual(broke);
    expect(s.anchorT - broke).toBeLessThan(0.5 + 1e-9);
    runFor(lv, s, 0.5);
    expect(s.x).toBeGreaterThan(xAt(0.5) + SPEED * 0.4);
    expect(s.dead).toBe(false);
  });

  it('a drum wall crashes the player when the time runs out', () => {
    const wall: LevelObj = { kind: 'gate', x: xAt(0.2) + S / 2, y: 0, taps: 10, seconds: 2 };
    const lv = level([wall]);
    const s = newRun();
    const events: RunEvent[] = [];
    for (let i = 0; i < 600 && !s.dead; i++) events.push(...stepRun(lv, s, { hold: false, press: i % 40 === 0 }));
    expect(s.dead).toBe(true);
    expect(events).toContainEqual({ type: 'death', cause: 'gate' });
    const taps = events.filter((e) => e.type === 'gateTap').length;
    expect(taps).toBeLessThan(10);
  });

  it('holding through the end of a drum wall does not jump at once', () => {
    const wall: LevelObj = { kind: 'gate', x: xAt(0.2) + S / 2, y: 0, taps: 3, seconds: 3 };
    const lv = level([wall]);
    const s = newRun();
    let seen = false;
    for (let i = 0; i < 600 && !(seen && !s.gate); i++) {
      stepRun(lv, s, { hold: !!s.gate, press: !!s.gate && i % 10 === 0 });
      seen ||= !!s.gate;
    }
    expect(seen).toBe(true);
    const events = runFor(lv, s, 0.3, true);
    expect(events.some((e) => e.type === 'jump')).toBe(false);
    // let go and hold again: jumps
    runFor(lv, s, STEP, false);
    expect(runFor(lv, s, 0.1, true).some((e) => e.type === 'jump')).toBe(true);
  });
});
