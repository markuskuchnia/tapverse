/** Street Dash rules: pure functions and plain data, no drawing. */
import { clamp, clamp01 } from '../../core/math';
import { DASH } from './config';

// ---------------------------------------------------------------- random

/** Small deterministic random generator (mulberry32): same seed, same track. */
export function makeRng(seed: number): () => number {
  let a = (Math.floor(seed) ^ 0x2c1b3c6d) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- distance based values

/**
 * Running speed at a distance. Only depends on the distance, so the track can plan for it.
 * Grows evenly at the start (14 -> 26 until 3000 m), then keeps growing forever: a little slower
 * the further you get, but it never stops (about 29 at 4000 m, 38 at 8000 m, 43 at 12000 m, 49 at 20000 m).
 */
export function speedAt(z: number): number {
  const d = Math.max(0, z);
  if (d <= DASH.speedBend) return DASH.speedStart + d * DASH.speedGain;
  const bend = DASH.speedStart + DASH.speedBend * DASH.speedGain;
  return bend + DASH.speedGain * DASH.speedLate * Math.log(1 + (d - DASH.speedBend) / DASH.speedLate);
}

/** Time of one lane switch: a little quicker at high speed, so dodging stays possible. */
export function switchDuration(speed: number): number {
  if (speed <= DASH.switchRefSpeed) return DASH.switchTime;
  return Math.max(DASH.switchMin, DASH.switchTime * Math.sqrt(DASH.switchRefSpeed / speed));
}

export const WORLD_COUNT = DASH.worldStarts.length; // 11: ten worlds and the endless world
export const ENDLESS = WORLD_COUNT - 1;

/** World at a distance: 0..9 are the ten worlds, 10 is the endless world. */
export function worldAt(z: number): number {
  const starts = DASH.worldStarts;
  for (let i = starts.length - 1; i > 0; i--) if (z >= starts[i]) return i;
  return 0;
}

/** Start of a "zone": a world, or one color variation of the endless world. Counts up forever. */
export function zoneCount(z: number): number {
  const w = worldAt(z);
  if (w < ENDLESS) return w;
  return ENDLESS + Math.floor((z - DASH.worldStarts[ENDLESS]) / DASH.endlessLength);
}

/** Where zone n starts. */
export function zoneStart(n: number): number {
  if (n <= 0) return 0;
  if (n < ENDLESS) return DASH.worldStarts[n];
  return DASH.worldStarts[ENDLESS] + (n - ENDLESS) * DASH.endlessLength;
}

/** Where the zone after the one at z starts. */
export function nextZoneStart(z: number): number {
  return zoneStart(zoneCount(z) + 1);
}

/** Endless color variation at z (0 in the normal worlds). */
export function endlessVariant(z: number): number {
  return Math.max(0, zoneCount(z) - ENDLESS);
}

/** Music of each world (existing tracks from audio/music.ts). */
export const WORLD_MUSIC: readonly string[] = [
  'dash-1',
  'dash-3',
  'pilot-desert',
  'dash-2',
  'pilot-jungle',
  'pilot-candy',
  'pilot-volcano',
  'beat-5',
  'beat-2',
  'pilot-space',
  'beat-4',
];

/** Music by distance: every world has its own track. */
export function musicAt(z: number): string {
  return WORLD_MUSIC[worldAt(z)];
}

export function laneX(lane: number): number {
  return lane * DASH.laneW;
}

// ---------------------------------------------------------------- obstacles

export type ObstacleKind = 'hurdle' | 'barrier' | 'bar' | 'block' | 'vehicle' | 'ramp';

export interface Obstacle {
  kind: ObstacleKind;
  /** -1, 0 or 1. */
  lane: number;
  /** Front z. For oncoming vehicles: where the runner meets the front. */
  z: number;
  /** Depth along z. */
  len: number;
  /** Drives towards the runner. */
  moving: boolean;
  /** Looks only (paint job, variant). Never changes the rules. */
  style: number;
  /** Stands on a roof: height of its lowest point (undefined = on the ground). */
  base?: number;
}

/** Front z of an obstacle while the runner is at playerZ (oncoming vehicles move with the runner's progress). */
export function frontAt(o: Obstacle, playerZ: number): number {
  return o.moving ? o.z + (o.z - playerZ) * DASH.movingRatio : o.z;
}

/** Stretch of runner positions in which the runner is next to / inside the obstacle's lane extent. */
export function blockedSpan(o: Obstacle): { from: number; to: number } {
  return { from: o.z, to: o.z + (o.moving ? o.len / (1 + DASH.movingRatio) : o.len) };
}

/** Top height at a depth inside the obstacle (0..len), including the roof it may stand on. */
export function topAt(o: Obstacle, depth: number): number {
  return (o.base ?? 0) + ownTop(o, depth);
}

function ownTop(o: Obstacle, depth: number): number {
  switch (o.kind) {
    case 'hurdle':
      return DASH.hurdleH;
    case 'barrier':
      return DASH.barrierH;
    case 'bar':
      return DASH.barTop;
    case 'block':
      return DASH.blockH;
    case 'vehicle':
      return DASH.vehicleH;
    case 'ramp':
      return DASH.vehicleH * clamp01(depth / o.len);
  }
}

/** Lower edge: bars and hurdles are raised and leave a gap to roll through. */
export function bottomOf(o: Obstacle): number {
  return (o.base ?? 0) + (o.kind === 'bar' ? DASH.barBottom : o.kind === 'hurdle' ? DASH.hurdleBottom : 0);
}

/** Can be stood on. */
export function hasSurface(o: Obstacle): boolean {
  return o.kind === 'barrier' || o.kind === 'block' || o.kind === 'vehicle' || o.kind === 'ramp';
}

/**
 * Is the runner in the air above an obstacle (or just off its top)? Then one double jump is possible.
 * Ramps count too; bars only from above their top (a normal jump never gets that high).
 */
export function aboveObstacle(r: Runner, obstacles: readonly Obstacle[]): boolean {
  const lane = runnerLane(r);
  const reach = DASH.doubleJumpReach;
  for (const ob of obstacles) {
    if (ob.lane !== lane) continue;
    const front = frontAt(ob, r.z);
    if (r.z < front - reach || r.z > front + ob.len + reach) continue;
    const top = Math.max(topAt(ob, 0), topAt(ob, ob.len));
    if (r.y >= top - 0.3) return true;
  }
  return false;
}

export function obstacleDepth(kind: ObstacleKind): number {
  switch (kind) {
    case 'hurdle':
      return DASH.hurdleD;
    case 'barrier':
      return DASH.barrierD;
    case 'bar':
      return DASH.barD;
    case 'block':
      return DASH.blockD;
    case 'ramp':
      return DASH.rampLen;
    case 'vehicle':
      return 12;
  }
}

/** How fast the slope of a ramp rises under a runner at this speed (units per second). */
export function rampRise(speed: number): number {
  return (speed * DASH.vehicleH) / DASH.rampLen;
}

// ---------------------------------------------------------------- pickups

export interface Coin {
  lane: number;
  z: number;
  y: number;
  taken: boolean;
  /** Pulled by the magnet: 0 = no, then grows to 1 while it flies to the runner. */
  pull: number;
  /** Coins of a jetpack trail appear with a short fade (seconds since they appeared); undefined = always there. */
  born?: number;
  /** Lies on the roof of an oncoming train and moves with it (z is where the runner meets it). */
  moving?: boolean;
}

/** Where a coin is in the world while the runner is at playerZ (coins on oncoming trains move with them). */
export function coinZ(c: Coin, playerZ: number): number {
  return c.moving ? c.z + (c.z - playerZ) * DASH.movingRatio : c.z;
}

/**
 * Power-ups. Most lie on the track; 'pogo' is the pogo stick (Sprungstab, also on the track) and
 * 'hover' is the bought hoverboard (double tap). Both show their timer like the others.
 */
export type PowerKind = 'magnet' | 'jump' | 'shield' | 'double' | 'jetpack' | 'pogo' | 'hover';
export const POWER_KINDS: readonly PowerKind[] = ['magnet', 'jump', 'shield', 'double', 'jetpack', 'pogo', 'hover'];
/** Power-ups that can appear as a gift after a pogo stick landing. */
export const GIFT_KINDS: readonly PowerKind[] = ['magnet', 'jump', 'shield', 'double'];

export interface PowerItem {
  kind: PowerKind;
  lane: number;
  z: number;
  y: number;
  taken: boolean;
  /** Gift after a pogo landing: fades in (seconds since it appeared); undefined = part of the track. */
  born?: number;
}

/** Height of the feet on the pogo stick, t seconds after the start (y0 = where it started). */
export function pogoHeight(t: number, y0: number): number {
  const top = DASH.pogoTop;
  if (t <= DASH.pogoRise) {
    const k = clamp01(t / DASH.pogoRise);
    return y0 + (top - y0) * (1 - (1 - k) * (1 - k));
  }
  // bounces up there: each one a small parabola from top down to low and up again
  const p = ((t - DASH.pogoRise) / DASH.pogoBounce) % 1;
  const arc = (2 * p - 1) * (2 * p - 1);
  return DASH.pogoLow + (top - DASH.pogoLow) * arc;
}

/** Can the runner at lane/z/y pick up a thing at lane/z/y? */
export function touches(runner: Runner, lane: number, z: number, y: number): boolean {
  if (runnerLane(runner) !== lane) return false;
  if (Math.abs(z - runner.z) > DASH.coinReachZ) return false;
  const h = runner.roll > 0 ? DASH.rollH : DASH.runnerH;
  return y > runner.y - DASH.coinReachY * 0.5 && y < runner.y + h + DASH.coinReachY * 0.5;
}

// ---------------------------------------------------------------- runner

export type Action = 'left' | 'right' | 'jump' | 'roll';

export interface Runner {
  z: number;
  /** Sideways position in world units. */
  x: number;
  /** Target lane. */
  lane: number;
  fromLane: number;
  /** Lane switch progress, 1 = done. */
  switchT: number;
  y: number;
  vy: number;
  grounded: boolean;
  /** Time since leaving the ground. */
  airTime: number;
  /** Remaining roll time (> 0 = rolling). */
  roll: number;
  /** Rolling started in the air: keeps rolling until the landing. */
  rollHold: boolean;
  /** Pause after a roll before the next roll can start. */
  rollCool: number;
  /** > 0 while running up a ramp: how fast the ground rises (units per second). */
  slope: number;
  /** Coming down slowly after a jetpack flight. */
  glide: boolean;
  /** The double jump of this jump is used (back to false on landing). */
  doubled: boolean;
  buffered: Action | null;
  bufferAge: number;
}

export function newRunner(z = 0, lane = 0): Runner {
  return {
    z,
    x: laneX(lane),
    lane,
    fromLane: lane,
    switchT: 1,
    y: 0,
    vy: 0,
    grounded: true,
    airTime: 0,
    roll: 0,
    rollHold: false,
    rollCool: 0,
    slope: 0,
    glide: false,
    doubled: false,
    buffered: null,
    bufferAge: 0,
  };
}

export function cloneRunner(r: Runner): Runner {
  return { ...r };
}

/** Lane the runner is in right now (nearest lane to its x). */
export function runnerLane(r: Runner): number {
  return clamp(Math.round(r.x / DASH.laneW), -1, 1);
}

export interface StepOptions {
  speed: number;
  superJump: boolean;
  /** Flying with the jetpack: high above the track, no jumping or rolling. */
  fly?: boolean;
  /** On the pogo stick: the feet are at exactly this height at the end of the step (also no jumping or rolling). */
  rideY?: number;
  /** false: no double jump (the fairness tests check that the track never needs it). Default: allowed. */
  doubleJump?: boolean;
}

export interface StepResult {
  jumped: boolean;
  /** The jump was a double jump above an obstacle. */
  doubled: boolean;
  landed: boolean;
  /** Fall height of the landing. */
  landSpeed: number;
  /** Height of the surface landed on (> 0 = a roof, a block ...). */
  landY: number;
  rolled: boolean;
  switched: boolean;
  /** Tried to switch beyond the outer lane. */
  edge: boolean;
  /** Bumped into the side of something: bounced back, stumbles. */
  bumped: Obstacle | null;
  /** Ran into the front of an obstacle (any kind, hurdles too): game over unless protected. */
  crashed: Obstacle | null;
}

function emptyResult(): StepResult {
  return {
    jumped: false,
    doubled: false,
    landed: false,
    landSpeed: 0,
    landY: 0,
    rolled: false,
    switched: false,
    edge: false,
    bumped: null,
    crashed: null,
  };
}

/** Stores an input; it runs in the next step (or later, if it cannot run yet). */
export function pushAction(r: Runner, a: Action): void {
  r.buffered = a;
  r.bufferAge = 0;
}

/** Start speed of a jump. On a ramp the jump follows the slope, so the runner never sinks into it. */
export function jumpSpeed(r: Runner, superJump: boolean): number {
  const base = superJump ? DASH.superJumpV : DASH.jumpV;
  if (r.slope <= 0) return base;
  // like a normal jump measured from the roof: the same height above the roof as a jump from the roof
  const toRoof = Math.max(0, DASH.vehicleH - r.y);
  const fromRoof = Math.sqrt(base * base + 2 * DASH.gravity * toRoof);
  return Math.max(base, Math.min(base + r.slope, fromRoof));
}

/**
 * Tries an input. fresh: the input came just now (a double jump only starts from a fresh swipe, so a jump
 * meant for the landing never turns into a double jump on the way down).
 */
function tryAction(r: Runner, a: Action, o: StepOptions, res: StepResult, obstacles: readonly Obstacle[], fresh: boolean): boolean {
  switch (a) {
    case 'left':
    case 'right': {
      if (r.switchT < 1) return false;
      const target = r.lane + (a === 'left' ? -1 : 1);
      if (target < -1 || target > 1) {
        res.edge = true;
        return true;
      }
      r.fromLane = r.lane;
      r.lane = target;
      r.switchT = 0;
      res.switched = true;
      return true;
    }
    case 'jump': {
      if (o.fly || o.rideY !== undefined || r.glide) return true; // nothing to do in the air with the jetpack or the pogo stick
      if (!r.grounded && r.airTime > DASH.coyote) {
        // in the air: one double jump, but only above an obstacle
        if (!fresh || o.doubleJump === false || r.doubled || !aboveObstacle(r, obstacles)) return false;
        r.vy = DASH.doubleJumpV;
        r.doubled = true;
        r.roll = 0;
        r.rollHold = false;
        res.jumped = true;
        res.doubled = true;
        return true;
      }
      r.vy = jumpSpeed(r, o.superJump);
      r.doubled = false;
      r.grounded = false;
      r.slope = 0;
      r.airTime = DASH.coyote + 1;
      r.roll = 0;
      r.rollHold = false;
      res.jumped = true;
      return true;
    }
    case 'roll': {
      if (o.fly || o.rideY !== undefined) return true;
      // one roll at a time: a new one only after the last one ended and a short pause
      if (r.roll > 0 || r.rollCool > 0) return false;
      r.roll = DASH.rollTime;
      if (!r.grounded) {
        r.vy = Math.min(r.vy, -DASH.fastDrop);
        r.rollHold = true;
        r.glide = false;
      }
      res.rolled = true;
      return true;
    }
  }
}

function easeSwitch(t: number): number {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
}

/**
 * Advances the runner by dt. Does not change the obstacles: the caller reacts to
 * bumped / crashed (e.g. smashes the obstacle when protected).
 * At high speed one step is split into smaller moves, so even the thinnest hurdle is never skipped.
 */
export function stepRunner(r: Runner, obstacles: readonly Obstacle[], o: StepOptions, dt: number): StepResult {
  const n = Math.max(1, Math.ceil((o.speed * dt) / DASH.maxStepDist - 1e-9));
  if (n === 1) return stepOnce(r, obstacles, o, dt, dt);
  const res = emptyResult();
  const y0 = r.y;
  for (let i = 0; i < n; i++) {
    const sub = o.rideY === undefined ? o : { ...o, rideY: y0 + ((o.rideY - y0) * (i + 1)) / n };
    const part = stepOnce(r, obstacles, sub, dt / n, i === 0 ? dt : 0);
    res.jumped ||= part.jumped;
    res.doubled ||= part.doubled;
    res.rolled ||= part.rolled;
    res.switched ||= part.switched;
    res.edge ||= part.edge;
    if (part.landed && !res.landed) {
      res.landed = true;
      res.landSpeed = part.landSpeed;
      res.landY = part.landY;
    }
    res.bumped ??= part.bumped;
    res.crashed ??= part.crashed;
    if (res.crashed || res.bumped) break;
  }
  return res;
}

/** One move. inputDt: time for the input buffer (0 = no input handling in this move). */
function stepOnce(r: Runner, obstacles: readonly Obstacle[], o: StepOptions, dt: number, inputDt: number): StepResult {
  const res = emptyResult();
  const riding = o.fly || o.rideY !== undefined;

  // input
  if (r.buffered && inputDt > 0) {
    if (tryAction(r, r.buffered, o, res, obstacles, r.bufferAge === 0)) {
      r.buffered = null;
    } else {
      r.bufferAge += inputDt;
      if (r.bufferAge > DASH.bufferTime) r.buffered = null;
    }
  }

  const prevLane = runnerLane(r);

  // sideways
  if (r.switchT < 1) r.switchT = Math.min(1, r.switchT + dt / switchDuration(o.speed));
  r.x = (r.fromLane + (r.lane - r.fromLane) * easeSwitch(r.switchT)) * DASH.laneW;

  // forward
  r.z += o.speed * dt;

  // up and down
  if (o.rideY !== undefined) {
    // pogo stick: the bounces follow a fixed curve
    r.grounded = false;
    r.slope = 0;
    r.roll = 0;
    r.rollHold = false;
    r.glide = true;
    r.airTime = DASH.coyote + 1;
    r.vy = dt > 0 ? (o.rideY - r.y) / dt : 0;
    r.y = o.rideY;
  } else if (o.fly) {
    // jetpack: rise smoothly to the flight height and stay there
    r.grounded = false;
    r.slope = 0;
    r.roll = 0;
    r.rollHold = false;
    r.glide = true;
    r.airTime = DASH.coyote + 1;
    const target = (DASH.flyY - r.y) * (2.2 / DASH.flyRise);
    r.vy += (target - r.vy) * Math.min(1, dt * 10);
    r.y += r.vy * dt;
  } else if (!r.grounded) {
    // after a flight: a slow glide down (until a roll makes it fast)
    const g = r.glide ? DASH.gravity * 0.32 : DASH.gravity;
    r.vy -= g * dt;
    if (r.glide) r.vy = Math.max(r.vy, -7);
    r.y += r.vy * dt;
    r.airTime += dt;
  }
  if (r.roll > 0 && (r.grounded || !r.rollHold)) {
    r.roll = Math.max(0, r.roll - dt);
    if (r.roll === 0) r.rollCool = DASH.rollCooldown;
  } else if (r.roll === 0 && r.rollCool > 0) {
    r.rollCool = Math.max(0, r.rollCool - dt);
  }

  // collisions in the current lane
  const lane = runnerLane(r);
  const h = r.roll > 0 ? DASH.rollH : DASH.runnerH;
  let support = 0;
  let onRamp = false;
  for (const ob of obstacles) {
    if (ob.lane !== lane) continue;
    const front = frontAt(ob, r.z);
    if (r.z < front || r.z > front + ob.len) continue;
    const depth = r.z - front;
    const top = topAt(ob, depth);
    const bottom = bottomOf(ob);
    if (ob.kind === 'ramp') {
      // A ramp is a slope: running or flying into it from behind always lifts the runner onto it.
      // Only from the side, with the slope much higher than the feet, it is a wall.
      if (prevLane === lane || r.y >= top - DASH.rampSideLift) {
        support = Math.max(support, top);
        if (r.y < top) r.y = top;
        onRamp = true;
        continue;
      }
      res.bumped = ob;
      r.fromLane = r.lane;
      r.lane = prevLane;
      r.switchT = 1 - r.switchT;
      return res;
    }
    if (hasSurface(ob) && r.y >= top - DASH.stepUp) {
      support = Math.max(support, top);
      continue;
    }
    if (r.y + h <= bottom || r.y >= top) continue;
    if (prevLane === lane) {
      res.crashed = ob;
      return res;
    }
    // came in from the side: bounce back from where we are now
    res.bumped = ob;
    r.fromLane = r.lane;
    r.lane = prevLane;
    r.switchT = 1 - r.switchT;
    return res;
  }

  // standing, stepping up, falling, landing
  const rise = onRamp ? rampRise(o.speed) : 0;
  if (riding) {
    // flying: nothing to stand on
  } else if (r.grounded) {
    if (support < r.y - 0.02) {
      r.grounded = false;
      r.vy = onRamp ? 0 : Math.min(0, r.vy);
      r.airTime = 0;
    } else {
      r.y = support;
    }
  } else if (r.y <= support && r.vy <= rise) {
    // Landing. On a ramp this also catches a runner whose jump was slower than the rising slope.
    res.landed = true;
    res.landSpeed = Math.max(0, -r.vy);
    res.landY = support;
    r.y = support;
    r.vy = 0;
    r.grounded = true;
    r.glide = false;
    r.doubled = false;
    if (r.rollHold) {
      r.rollHold = false;
      r.roll = DASH.rollTime;
    }
  }
  r.slope = r.grounded && onRamp && support < DASH.vehicleH ? rise : 0;
  return res;
}

// ---------------------------------------------------------------- score

/** Points for a stretch of distance. */
export function distancePoints(units: number, multiplier: number): number {
  return units * multiplier;
}

/** Second stumble within the window: caught. */
export function isCaught(timeSinceLastStumble: number): boolean {
  return timeSinceLastStumble < DASH.stumbleWindow;
}

/** Fog: 1 = fully visible, 0 = hidden. dist = distance from the camera to the nearest visible point. */
export function fogAlpha(dist: number): number {
  return 1 - clamp01((dist - (DASH.far - DASH.fogLength)) / DASH.fogLength);
}
