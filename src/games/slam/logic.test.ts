import { describe, expect, it } from 'vitest';
import { SLAM } from './config';
import {
  boardX,
  dunkCoins,
  dunkPoints,
  fullTime,
  makeHoop,
  newRun,
  random,
  rimY,
  stepRun,
  tap,
  zoneFor,
  type Run,
  type SlamEvent,
} from './logic';

const DT = 1 / 120;

/** Runs for the given seconds without taps and collects all events. */
function steps(run: Run, seconds: number): SlamEvent[] {
  const all: SlamEvent[] = [];
  for (let i = 0; i < Math.round(seconds * 120); i++) all.push(...stepRun(run, DT));
  return all;
}

/** A still hoop in the middle height, and the ball held dx from the rim middle, h above it. */
function setup(dx: number, h: number, vx = 0, vy = 0): Run {
  const run = newRun(1);
  run.hoop = { ...run.hoop, baseY: 480, amp: 0, bumper: null, coin: null };
  run.started = true;
  run.ball = { x: run.hoop.cx + dx, y: 480 - h, vx, vy, spin: 0, rot: 0 };
  run.prevRel = -h;
  return run;
}

const dunks = (ev: SlamEvent[]) => ev.filter((e): e is Extract<SlamEvent, { kind: 'dunk' }> => e.kind === 'dunk');

describe('Slam Hop ball physics', () => {
  it('starts with the ball on the floor, the first hoop on the right and the timer off', () => {
    const run = newRun(5);
    expect(run.ball.y).toBe(SLAM.floorY - SLAM.ballR);
    expect(run.hoop.side).toBe(1);
    expect(run.hoop.cx).toBeGreaterThan(SLAM.width / 2);
    steps(run, 1);
    expect(run.ball.y).toBe(SLAM.floorY - SLAM.ballR);
    expect(run.timerOn).toBe(false);
    expect(run.time).toBe(SLAM.timeStart);
  });

  it('a tap makes the ball jump up and fly towards the hoop side', () => {
    const run = newRun(1);
    stepRun(run, DT, true);
    expect(run.ball.vy).toBeLessThan(-SLAM.tapVy * 0.9);
    expect(run.ball.vx).toBeGreaterThan(SLAM.tapVx * 0.9);
    const left = newRun(1);
    left.hoop = makeHoop(0, -1, () => random(left));
    tap(left);
    expect(left.ball.vx).toBe(-SLAM.tapVx);
  });

  it('jumps about tapVy² / 2g high and gravity brings it back down', () => {
    const run = newRun(1);
    const y0 = run.ball.y;
    stepRun(run, DT, true);
    let top = y0;
    for (let i = 0; i < 200; i++) {
      stepRun(run, DT);
      top = Math.min(top, run.ball.y);
    }
    const expected = (SLAM.tapVy * SLAM.tapVy) / (2 * SLAM.gravity);
    expect(y0 - top).toBeGreaterThan(expected * 0.9);
    expect(y0 - top).toBeLessThan(expected * 1.05);
    expect(run.ball.y).toBeGreaterThan(y0 - 40);
  });

  it('leaves the screen on one side and comes back on the other', () => {
    const run = setup(0, 300);
    run.ball.x = SLAM.width - 2;
    run.ball.y = 120;
    run.ball.vx = 300;
    run.ball.vy = 0;
    stepRun(run, DT);
    expect(run.ball.x).toBeLessThan(10);
  });

  it('bounces off the backboard', () => {
    const run = setup(0, 60, 400, 0);
    const bx = boardX(run.hoop);
    run.ball.x = bx - 60;
    const ev = steps(run, 0.3);
    expect(ev.some((e) => e.kind === 'board')).toBe(true);
    expect(run.ball.vx).toBeLessThan(0);
    expect(run.touched || run.dunks > 0).toBe(true);
  });

  it('bounces off a rim edge and can roll off it without getting stuck', () => {
    const run = setup(-SLAM.rimHalf - 2, 80);
    const ev = steps(run, 0.5);
    expect(ev.some((e) => e.kind === 'rim')).toBe(true);
    steps(run, 2);
    // after 2.5 s the ball is either in (dunk) or has fallen off the rim
    expect(run.dunks > 0 || run.ball.y > rimY(run.hoop, run.t) + 30).toBe(true);
  });

  it('a bumper kicks the ball away', () => {
    const run = setup(0, 300);
    run.hoop.bumper = { x: 225, y: 300 };
    run.ball = { x: 225, y: 240, vx: 0, vy: 200, spin: 0, rot: 0 };
    run.prevRel = 240 - 480;
    const ev = steps(run, 0.1);
    expect(ev.some((e) => e.kind === 'bumper')).toBe(true);
    expect(run.ball.vy).toBeLessThan(-SLAM.bumperKick * 0.8);
  });

  it('a floating coin is collected when the ball touches it', () => {
    const run = setup(0, 300);
    run.hoop.coin = { x: 225, y: 300 };
    run.ball = { x: 225, y: 260, vx: 0, vy: 100, spin: 0, rot: 0 };
    const ev = steps(run, 0.2);
    expect(ev.some((e) => e.kind === 'coin')).toBe(true);
    expect(run.coins).toBe(SLAM.coinsFloating);
    expect(run.hoop.coin).toBeNull();
  });
});

describe('Slam Hop dunks', () => {
  it('a ball falling through the rim from above is a dunk, and clean = swish', () => {
    const run = setup(0, 80);
    const ev = dunks(steps(run, 1));
    expect(ev).toHaveLength(1);
    expect(ev[0].swish).toBe(true);
    expect(ev[0].points).toBe(2);
    expect(run.dunks).toBe(1);
    expect(run.score).toBe(2);
    expect(run.coins).toBe(SLAM.coinsDunk + SLAM.coinsSwish);
    // the next hoop is on the other side
    expect(run.hoop.side).toBe(-1);
  });

  it('never counts a ball coming up through the hoop from below', () => {
    const run = setup(0, -80, 0, -700);
    run.prevRel = 80;
    const ev = steps(run, 1.5);
    expect(dunks(ev)).toHaveLength(0);
    expect(run.dunks).toBe(0);
    // the same ball dropped from the side above does count
    const fromAbove = setup(0, 150);
    expect(dunks(steps(fromAbove, 1))).toHaveLength(1);
  });

  it('counts again after the ball left the hoop above it sideways', () => {
    const run = setup(0, -80, 0, -700);
    run.prevRel = 80;
    steps(run, 0.25);
    expect(run.blocked).toBe(true);
    run.ball.x = run.hoop.cx - 120;
    run.ball.vy = 0;
    stepRun(run, DT);
    expect(run.blocked).toBe(false);
  });

  it('a dunk after touching the rim is no swish and gives 1 point', () => {
    const run = setup(0, 80);
    run.streak = 2;
    run.touched = true;
    const ev = dunks(steps(run, 1));
    expect(ev[0].swish).toBe(false);
    expect(ev[0].points).toBe(1);
    expect(run.streak).toBe(0);
    expect(run.coins).toBe(SLAM.coinsDunk);
  });

  it('a real rim bounce that still goes in is no swish', () => {
    // drop onto the inner side of the front rim edge: it bounces in
    let found = false;
    for (let dx = -20; dx >= -34 && !found; dx -= 1) {
      const run = setup(dx, 60);
      const ev = steps(run, 1.5);
      const d = dunks(ev);
      if (d.length && ev.some((e) => e.kind === 'rim')) {
        expect(d[0].swish).toBe(false);
        found = true;
      }
    }
    expect(found).toBe(true);
  });

  it('three swishes in a row set the ball on fire: double points until a rim dunk', () => {
    const run = setup(0, 80);
    const points: number[] = [];
    const kinds: string[] = [];
    for (let i = 0; i < 4; i++) {
      const h = run.hoop;
      run.hoop = { ...h, baseY: 480, amp: 0, bumper: null, coin: null };
      run.ball = { x: h.cx, y: 400, vx: 0, vy: 0, spin: 0, rot: 0 };
      run.prevRel = -80;
      const ev = steps(run, 1);
      points.push(...dunks(ev).map((e) => e.points));
      kinds.push(...ev.filter((e) => e.kind === 'fire').map((e) => e.kind));
    }
    expect(points).toEqual([2, 3, 8, 10]);
    expect(kinds).toEqual(['fire']);
    expect(run.fire).toBe(true);
    // a rim dunk puts the fire out
    const h = run.hoop;
    run.hoop = { ...h, baseY: 480, amp: 0, bumper: null, coin: null };
    run.ball = { x: h.cx, y: 400, vx: 0, vy: 0, spin: 0, rot: 0 };
    run.prevRel = -80;
    run.touched = true;
    const ev = steps(run, 1);
    expect(dunks(ev)[0].points).toBe(1);
    expect(ev.some((e) => e.kind === 'fireOut')).toBe(true);
    expect(run.fire).toBe(false);
    expect(run.bestStreak).toBe(4);
  });

  it('points and coins follow the rules', () => {
    expect(dunkPoints(false, 0, false)).toBe(1);
    expect(dunkPoints(true, 1, false)).toBe(2);
    expect(dunkPoints(true, 3, true)).toBe(8);
    expect(dunkPoints(true, 50, true)).toBe((1 + SLAM.maxStreakBonus) * 2);
    expect(dunkCoins(false, false)).toBe(1);
    expect(dunkCoins(true, false)).toBe(2);
    expect(dunkCoins(true, true)).toBe(3);
  });
});

describe('Slam Hop timer', () => {
  it('starts with the first dunk, runs down and a dunk fills it up again', () => {
    const run = setup(0, 80);
    steps(run, 1);
    expect(run.timerOn).toBe(true);
    const full = run.time;
    expect(full).toBeGreaterThan(fullTime(1) - 1.1);
    steps(run, 2);
    expect(run.time).toBeCloseTo(full - 2, 1);
    // another dunk fills it to at least fullTime again
    const h = run.hoop;
    run.hoop = { ...h, baseY: 480, amp: 0, bumper: null, coin: null };
    run.ball = { x: h.cx, y: 400, vx: 0, vy: 0, spin: 0, rot: 0 };
    run.prevRel = -80;
    steps(run, 1);
    expect(run.time).toBeGreaterThanOrEqual(fullTime(2) - 1);
  });

  it('game over when the time is up; taps do nothing then', () => {
    const run = setup(0, 80);
    steps(run, 1);
    const ev = steps(run, SLAM.timeStart + 1);
    expect(ev.some((e) => e.kind === 'timeUp')).toBe(true);
    expect(run.over).toBe(true);
    const y = run.ball.y;
    stepRun(run, DT, true);
    expect(run.ball.y).toBe(y);
  });

  it('refill shrinks with the dunks but never below the minimum', () => {
    expect(fullTime(0)).toBe(SLAM.timeStart);
    expect(fullTime(20)).toBeLessThan(fullTime(10));
    expect(fullTime(1000)).toBe(SLAM.timeMin);
  });
});

describe('Slam Hop hoops are always fair', () => {
  it('rims stay on screen, openings fit the ball, obstacles come later and never block the hoop', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rng = { rng: seed };
      for (let n = 0; n < 160; n++) {
        const side = n % 2 === 0 ? 1 : -1;
        const h = makeHoop(n, side, () => random(rng));
        expect(h.side).toBe(side);
        expect(h.baseY - h.amp).toBeGreaterThanOrEqual(SLAM.rimMinY - 1e-6);
        expect(h.baseY + h.amp).toBeLessThanOrEqual(SLAM.rimMaxY + 1e-6);
        expect(2 * (h.half - SLAM.rimR)).toBeGreaterThanOrEqual(2 * SLAM.ballR + 16);
        if (n < SLAM.movingFrom) expect(h.amp).toBe(0);
        if (n < SLAM.bumperFrom) expect(h.bumper).toBeNull();
        if (n < SLAM.narrowFrom) expect(h.half).toBe(SLAM.rimHalf);
        if (h.bumper) {
          // the bumper sits in the middle, far from rim and board
          expect(Math.abs(h.bumper.x - h.cx)).toBeGreaterThan(h.half + SLAM.bumperR + 2 * SLAM.ballR);
          expect(h.bumper.y).toBeGreaterThanOrEqual(200);
        }
        if (h.coin) {
          expect(h.coin.y).toBeGreaterThanOrEqual(150);
          expect(h.coin.x).toBeGreaterThan(0);
          expect(h.coin.x).toBeLessThan(SLAM.width);
          if (h.bumper) expect(Math.hypot(h.coin.x - h.bumper.x, h.coin.y - h.bumper.y)).toBeGreaterThan(SLAM.bumperR + SLAM.floatingCoinR);
        }
        // the ball cannot slip between board and wall: it bounces off the board
        const bx = h.cx + side * (h.half + SLAM.boardGap);
        const wallGap = side > 0 ? SLAM.width - bx : bx;
        expect(wallGap - SLAM.boardHalfThick).toBeLessThan(2 * SLAM.ballR);
      }
    }
  });

  it('gets harder: later hoops move, some rims are narrow, bumpers appear', () => {
    const rng = { rng: 3 };
    const late = Array.from({ length: 200 }, (_, i) => makeHoop(40 + i, 1, () => random(rng)));
    expect(late.some((h) => h.amp > 0)).toBe(true);
    expect(late.some((h) => h.half === SLAM.rimHalfNarrow)).toBe(true);
    expect(late.some((h) => h.bumper)).toBe(true);
    expect(late.some((h) => h.amp === 0 && !h.bumper)).toBe(true);
  });

  it('the court changes with the dunks', () => {
    expect(zoneFor(0)).toBe(0);
    expect(zoneFor(15)).toBe(1);
    expect(zoneFor(35)).toBe(2);
    expect(zoneFor(500)).toBe(3);
  });
});
