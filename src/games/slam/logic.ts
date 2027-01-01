/**
 * Rules and physics of Slam Hop as pure functions. A run is plain data; stepRun() moves it
 * forward by one game step and reports what happened (for sounds and effects).
 */
import { clamp, clamp01, lerp } from '../../core/math';
import { SLAM } from './config';

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Turning speed (rad/s) and angle, only for the look. */
  spin: number;
  rot: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Hoop {
  /** 1 = hoop on the right, -1 = on the left. Taps fly the ball this way. */
  side: 1 | -1;
  /** Middle of the rim. */
  cx: number;
  baseY: number;
  /** Up and down movement (0 = still). */
  amp: number;
  speed: number;
  phase: number;
  /** Distance from the rim's middle to each rim edge. */
  half: number;
  bumper: Point | null;
  coin: Point | null;
}

export interface Run {
  /** Random state (mulberry32). */
  rng: number;
  /** Game time in seconds. */
  t: number;
  ball: Ball;
  hoop: Hoop;
  dunks: number;
  score: number;
  /** Swishes in a row. */
  streak: number;
  bestStreak: number;
  swishes: number;
  fire: boolean;
  coins: number;
  /** Seconds left on the timer. */
  time: number;
  /** The timer runs from the first dunk on. */
  timerOn: boolean;
  started: boolean;
  over: boolean;
  /** Rim or board touched during this attempt (no swish). */
  touched: boolean;
  /** The ball came up through the hoop from below: no dunk until it leaves. */
  blocked: boolean;
  /** Ball height relative to the rim at the last substep. */
  prevRel: number;
}

export type SlamEvent =
  | { kind: 'tap' }
  | { kind: 'rim'; speed: number; x: number; y: number }
  | { kind: 'board'; speed: number; x: number; y: number }
  | { kind: 'floor'; speed: number }
  | { kind: 'bumper'; x: number; y: number }
  | { kind: 'coin'; x: number; y: number; amount: number }
  | {
      kind: 'dunk';
      swish: boolean;
      points: number;
      coins: number;
      fire: boolean;
      streak: number;
      big: boolean;
      /** The hoop that was scored (already replaced in the run). */
      hoop: Hoop;
      rimY: number;
    }
  | { kind: 'fire' }
  | { kind: 'fireOut' }
  | { kind: 'timeUp' };

// ---------------------------------------------------------------- random

/** Next random number in [0, 1); advances the run's random state. */
export function random(run: { rng: number }): number {
  run.rng = (run.rng + 0x6d2b79f5) | 0;
  let x = run.rng;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------- hoops

export function rimY(hoop: Hoop, t: number): number {
  return hoop.baseY + hoop.amp * Math.sin(hoop.phase + hoop.speed * t);
}

/** Vertical speed of a moving hoop. */
export function hoopVy(hoop: Hoop, t: number): number {
  return hoop.amp * hoop.speed * Math.cos(hoop.phase + hoop.speed * t);
}

/** x of the backboard's middle line. */
export function boardX(hoop: Hoop): number {
  return hoop.cx + hoop.side * (hoop.half + SLAM.boardGap);
}

/** Top of the backboard for a rim at height ry: never higher than the ceiling (below the score). */
export function boardTopY(ry: number): number {
  return Math.max(ry - SLAM.boardTop, SLAM.ceilingY);
}

/** Highest and lowest rim height for the n-th hoop (n = dunks so far). */
export function heightRange(n: number): [number, number] {
  const k = clamp01(n / SLAM.rampDunks);
  return [lerp(430, 240, k), lerp(560, SLAM.rimMaxY, k)];
}

/** The n-th hoop (n = dunks so far) on the given side. Gets harder with n, always fair. */
export function makeHoop(n: number, side: 1 | -1, r: () => number): Hoop {
  const [lo, hi] = heightRange(n);
  let baseY = lo + r() * (hi - lo);
  let amp = 0;
  let speed = 0;
  let phase = 0;
  if (n >= SLAM.movingFrom && r() < Math.min(0.6, 0.2 + (n - SLAM.movingFrom) * 0.015)) {
    const k = clamp01((n - SLAM.movingFrom) / 40);
    amp = 28 + 42 * k;
    speed = 1.1 + 0.9 * k;
    phase = r() * Math.PI * 2;
    baseY = clamp(baseY, SLAM.rimMinY + amp, SLAM.rimMaxY - amp);
  }
  const narrow = n >= SLAM.narrowFrom && r() < Math.min(0.5, 0.25 + (n - SLAM.narrowFrom) * 0.01);
  const half = narrow ? SLAM.rimHalfNarrow : SLAM.rimHalf;
  const cx = side > 0 ? SLAM.width - SLAM.hoopInset : SLAM.hoopInset;
  let bumper: Point | null = null;
  if (n >= SLAM.bumperFrom && r() < Math.min(0.5, 0.25 + (n - SLAM.bumperFrom) * 0.01)) {
    bumper = { x: SLAM.width / 2 + (r() - 0.5) * 50, y: clamp(baseY - 60 - r() * 120, 200, 600) };
  }
  let coin: Point | null = null;
  if (n >= 2 && r() < SLAM.floatingCoinChance) {
    coin = { x: SLAM.width / 2 + side * r() * 70, y: clamp(baseY - 70 - r() * 110, 150, 600) };
    if (bumper && Math.hypot(coin.x - bumper.x, coin.y - bumper.y) < 60) coin.y = Math.max(150, bumper.y - 75);
  }
  return { side, cx, baseY, amp, speed, phase, half, bumper, coin };
}

// ---------------------------------------------------------------- scoring

/** Timer value a dunk fills up to: 8 s at the start, 5 s from 60 dunks on. */
export function fullTime(dunks: number): number {
  return Math.max(SLAM.timeMin, SLAM.timeStart - SLAM.timeShrink * dunks);
}

/** Points of a dunk. streak = swishes in a row including this one (0 if no swish). */
export function dunkPoints(swish: boolean, streak: number, fire: boolean): number {
  if (!swish) return 1;
  const base = 1 + Math.min(streak, SLAM.maxStreakBonus);
  return fire ? base * SLAM.fireMultiplier : base;
}

export function dunkCoins(swish: boolean, fire: boolean): number {
  return SLAM.coinsDunk + (swish ? SLAM.coinsSwish : 0) + (swish && fire ? SLAM.coinsFire : 0);
}

// ---------------------------------------------------------------- run

export const BALL_START = { x: 150, y: SLAM.floorY - SLAM.ballR };

export function newRun(seed: number): Run {
  const run: Run = {
    rng: seed | 0,
    t: 0,
    ball: { ...BALL_START, vx: 0, vy: 0, spin: 0, rot: 0 },
    hoop: null as unknown as Hoop,
    dunks: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    swishes: 0,
    fire: false,
    coins: 0,
    time: SLAM.timeStart,
    timerOn: false,
    started: false,
    over: false,
    touched: false,
    blocked: false,
    prevRel: 0,
  };
  run.hoop = { ...makeHoop(0, 1, () => random(run)), baseY: 480 };
  run.prevRel = run.ball.y - rimY(run.hoop, 0);
  return run;
}

export function cloneRun(run: Run): Run {
  const h = run.hoop;
  return {
    ...run,
    ball: { ...run.ball },
    hoop: { ...h, bumper: h.bumper && { ...h.bumper }, coin: h.coin && { ...h.coin } },
  };
}

/** A tap: the ball jumps up and flies towards the hoop's side. */
export function tap(run: Run, events: SlamEvent[] = []): void {
  if (run.over) return;
  run.started = true;
  const b = run.ball;
  b.vy = -SLAM.tapVy;
  b.vx = run.hoop.side * SLAM.tapVx;
  b.spin = run.hoop.side * 7;
  events.push({ kind: 'tap' });
}

/** Bounces the ball off a round contact point (rim edge, bumper ends of the board). */
function bounceOff(
  b: Ball,
  px: number,
  py: number,
  minD: number,
  bounce: number,
  grip: number,
  surfaceVy: number,
): number {
  const dx = b.x - px;
  const dy = b.y - py;
  const d = Math.hypot(dx, dy);
  if (d >= minD) return -1;
  const nx = d > 1e-6 ? dx / d : 0;
  const ny = d > 1e-6 ? dy / d : -1;
  b.x = px + nx * minD;
  b.y = py + ny * minD;
  const rvx = b.vx;
  const rvy = b.vy - surfaceVy;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return 0;
  const tx = rvx - vn * nx;
  const ty = rvy - vn * ny;
  b.vx = tx * grip - vn * bounce * nx;
  b.vy = ty * grip - vn * bounce * ny + surfaceVy;
  // roll along the surface: tangent speed / radius
  b.spin = (tx * -ny + ty * nx) / SLAM.ballR;
  return -vn;
}

function substep(run: Run, h: number, events: SlamEvent[]): void {
  const b = run.ball;
  const R = SLAM.ballR;
  const W = SLAM.width;
  b.vy = Math.min(SLAM.maxFall, b.vy + SLAM.gravity * h);
  b.vx *= Math.max(0, 1 - SLAM.airDrag * h);
  b.x += b.vx * h;
  b.y += b.vy * h;
  b.rot += b.spin * h;
  // leaving one side of the screen brings the ball back on the other side
  if (b.x < 0) b.x += W;
  else if (b.x >= W) b.x -= W;

  // floor and ceiling
  if (b.y > SLAM.floorY - R) {
    b.y = SLAM.floorY - R;
    if (b.vy > 0) {
      if (b.vy > 140) events.push({ kind: 'floor', speed: b.vy });
      b.vy = b.vy < 90 ? 0 : -b.vy * SLAM.floorBounce;
      b.vx *= SLAM.floorGrip;
      b.spin = b.vx / R;
    }
    b.vx *= Math.max(0, 1 - 2.5 * h);
  }
  if (b.y < SLAM.ceilingY + R) {
    b.y = SLAM.ceilingY + R;
    if (b.vy < 0) b.vy = -b.vy * 0.3;
  }

  const hoop = run.hoop;
  const ry = rimY(hoop, run.t);
  const hvy = hoopVy(hoop, run.t);

  // rim edges
  for (const ex of [hoop.cx - hoop.half, hoop.cx + hoop.half]) {
    const hit = bounceOff(b, ex, ry, R + SLAM.rimR, SLAM.rimBounce, SLAM.rimGrip, hvy);
    if (hit >= 0) {
      run.touched = true;
      if (hit > 60) events.push({ kind: 'rim', speed: hit, x: ex, y: ry });
    }
  }
  // backboard: a vertical bar with round ends
  const bx = boardX(hoop);
  const top = boardTopY(ry);
  const bottom = ry + SLAM.boardBottom;
  const py = clamp(b.y, top, bottom);
  const hitBoard = bounceOff(b, bx, py, R + SLAM.boardHalfThick, SLAM.boardBounce, 0.9, hvy);
  if (hitBoard >= 0) {
    run.touched = true;
    if (hitBoard > 60) events.push({ kind: 'board', speed: hitBoard, x: bx, y: py });
  }
  // bumper
  if (hoop.bumper) {
    const k = hoop.bumper;
    const dx = b.x - k.x;
    const dy = b.y - k.y;
    const d = Math.hypot(dx, dy);
    const minD = R + SLAM.bumperR;
    if (d < minD) {
      const nx = d > 1e-6 ? dx / d : 0;
      const ny = d > 1e-6 ? dy / d : -1;
      b.x = k.x + nx * minD;
      b.y = k.y + ny * minD;
      const v = Math.max(SLAM.bumperKick, Math.hypot(b.vx, b.vy) * 0.9);
      b.vx = nx * v;
      b.vy = ny * v;
      events.push({ kind: 'bumper', x: k.x, y: k.y });
    }
  }
  // floating coin
  if (hoop.coin && Math.hypot(b.x - hoop.coin.x, b.y - hoop.coin.y) < R + SLAM.floatingCoinR) {
    run.coins += SLAM.coinsFloating;
    events.push({ kind: 'coin', x: hoop.coin.x, y: hoop.coin.y, amount: SLAM.coinsFloating });
    hoop.coin = null;
  }

  // new attempt: far away from the hoop or well below it
  const rel = b.y - ry;
  if (Math.hypot(b.x - hoop.cx, rel) > SLAM.attemptReset || rel > SLAM.attemptBelow) run.touched = false;

  // dunk: the ball's middle passes the rim line downwards, inside the opening
  const inside = Math.abs(b.x - hoop.cx) < hoop.half - SLAM.rimR;
  if (inside && run.prevRel >= 0 && rel < 0) run.blocked = true;
  if (run.blocked && (Math.abs(b.x - hoop.cx) > hoop.half + R || rel > SLAM.netDepth + R)) run.blocked = false;
  if (inside && !run.blocked && run.prevRel < 0 && rel >= 0 && b.vy - hvy > 0) {
    scoreDunk(run, ry, events);
    return;
  }
  run.prevRel = rel;
}

function scoreDunk(run: Run, ry: number, events: SlamEvent[]): void {
  const swish = !run.touched;
  const wasFire = run.fire;
  run.streak = swish ? run.streak + 1 : 0;
  run.bestStreak = Math.max(run.bestStreak, run.streak);
  if (swish) run.swishes++;
  run.fire = run.streak >= SLAM.fireStreak;
  const points = dunkPoints(swish, run.streak, run.fire);
  const coins = dunkCoins(swish, run.fire);
  run.score += points;
  run.coins += coins;
  run.dunks++;
  const bonus = swish ? SLAM.swishBonusTime : 0;
  run.time = Math.min(SLAM.timeStart, Math.max(run.time, fullTime(run.dunks)) + bonus);
  run.timerOn = true;
  const old = run.hoop;
  events.push({
    kind: 'dunk',
    swish,
    points,
    coins,
    fire: run.fire,
    streak: run.streak,
    big: run.ball.vy > SLAM.bigDunkSpeed || run.fire,
    hoop: old,
    rimY: ry,
  });
  if (run.fire && !wasFire) events.push({ kind: 'fire' });
  if (!run.fire && wasFire) events.push({ kind: 'fireOut' });
  run.hoop = makeHoop(run.dunks, old.side > 0 ? -1 : 1, () => random(run));
  run.touched = false;
  run.blocked = false;
  run.prevRel = run.ball.y - rimY(run.hoop, run.t);
}

/** One game step (1/120 s). tapped = a tap happened since the last step. */
export function stepRun(run: Run, dt: number, tapped = false): SlamEvent[] {
  const events: SlamEvent[] = [];
  if (run.over) return events;
  if (tapped) tap(run, events);
  if (!run.started) return events;
  const n = SLAM.substeps;
  for (let i = 0; i < n; i++) {
    run.t += dt / n;
    substep(run, dt / n, events);
  }
  if (run.timerOn) {
    run.time -= dt;
    if (run.time <= 0) {
      run.time = 0;
      run.over = true;
      events.push({ kind: 'timeUp' });
    }
  }
  return events;
}

/** Share of the timer that is left (0..1), for the bar. */
export function timeShare(run: Run): number {
  return clamp01(run.time / SLAM.timeStart);
}

/** Court by dunks in this run: 0 Dachplatz, 1 Neon-Halle, 2 Sonnenstrand, 3 Sternen-Arena. */
export const ZONE_STARTS = [0, 15, 35, 60] as const;

export function zoneFor(dunks: number): number {
  let z = 0;
  for (let i = 0; i < ZONE_STARTS.length; i++) if (dunks >= ZONE_STARTS[i]) z = i;
  return z;
}
