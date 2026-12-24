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

/** Running speed at a distance. Only depends on the distance, so the track can plan for it. */
export function speedAt(z: number): number {
  return Math.min(DASH.speedMax, DASH.speedStart + Math.max(0, z) * DASH.speedGain);
}

/** Number of the world zone (counts up forever). */
export function zoneCount(z: number): number {
  return Math.max(0, Math.floor(z / DASH.zoneLength));
}

export const MUSIC = ['dash-1', 'dash-2', 'dash-3'] as const;

/** Music by distance: trap, then house, then electro, then again. */
export function musicAt(z: number): string {
  return MUSIC[zoneCount(z) % MUSIC.length];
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
}

/** Front z of an obstacle while the runner is at playerZ (oncoming vehicles move with the runner's progress). */
export function frontAt(o: Obstacle, playerZ: number): number {
  return o.moving ? o.z + (o.z - playerZ) * DASH.movingRatio : o.z;
}

/** Stretch of runner positions in which the runner is next to / inside the obstacle's lane extent. */
export function blockedSpan(o: Obstacle): { from: number; to: number } {
  return { from: o.z, to: o.z + (o.moving ? o.len / (1 + DASH.movingRatio) : o.len) };
}

/** Top height at a depth inside the obstacle (0..len). */
export function topAt(o: Obstacle, depth: number): number {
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

export function bottomOf(o: Obstacle): number {
  return o.kind === 'bar' ? DASH.barBottom : 0;
}

/** Can be stood on. */
export function hasSurface(o: Obstacle): boolean {
  return o.kind === 'barrier' || o.kind === 'block' || o.kind === 'vehicle' || o.kind === 'ramp';
}

/** Small things only make you stumble. */
export function isSmall(o: Obstacle): boolean {
  return o.kind === 'hurdle';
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

// ---------------------------------------------------------------- pickups

export interface Coin {
  lane: number;
  z: number;
  y: number;
  taken: boolean;
  /** Pulled by the magnet: 0 = no, then grows to 1 while it flies to the runner. */
  pull: number;
}

export type PowerKind = 'magnet' | 'jump' | 'shield' | 'double';
export const POWER_KINDS: readonly PowerKind[] = ['magnet', 'jump', 'shield', 'double'];

export interface PowerItem {
  kind: PowerKind;
  lane: number;
  z: number;
  y: number;
  taken: boolean;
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
}

export interface StepResult {
  jumped: boolean;
  landed: boolean;
  /** Fall height of the landing. */
  landSpeed: number;
  rolled: boolean;
  switched: boolean;
  /** Tried to switch beyond the outer lane. */
  edge: boolean;
  /** Bumped into the side of something: bounced back, stumbles. */
  bumped: Obstacle | null;
  /** Ran into something small: stumbles. */
  tripped: Obstacle | null;
  /** Ran into the front of something big. */
  crashed: Obstacle | null;
}

function emptyResult(): StepResult {
  return {
    jumped: false,
    landed: false,
    landSpeed: 0,
    rolled: false,
    switched: false,
    edge: false,
    bumped: null,
    tripped: null,
    crashed: null,
  };
}

/** Stores an input; it runs in the next step (or later, if it cannot run yet). */
export function pushAction(r: Runner, a: Action): void {
  r.buffered = a;
  r.bufferAge = 0;
}

function tryAction(r: Runner, a: Action, superJump: boolean, res: StepResult): boolean {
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
      if (!r.grounded && r.airTime > DASH.coyote) return false;
      r.vy = superJump ? DASH.superJumpV : DASH.jumpV;
      r.grounded = false;
      r.airTime = DASH.coyote + 1;
      r.roll = 0;
      r.rollHold = false;
      res.jumped = true;
      return true;
    }
    case 'roll': {
      r.roll = DASH.rollTime;
      if (!r.grounded) {
        r.vy = Math.min(r.vy, -DASH.fastDrop);
        r.rollHold = true;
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
 * tripped / bumped / crashed (e.g. knocks the hurdle over).
 */
export function stepRunner(r: Runner, obstacles: readonly Obstacle[], o: StepOptions, dt: number): StepResult {
  const res = emptyResult();

  // input
  if (r.buffered) {
    if (tryAction(r, r.buffered, o.superJump, res)) {
      r.buffered = null;
    } else {
      r.bufferAge += dt;
      if (r.bufferAge > DASH.bufferTime) r.buffered = null;
    }
  }

  const prevLane = runnerLane(r);

  // sideways
  if (r.switchT < 1) r.switchT = Math.min(1, r.switchT + dt / DASH.switchTime);
  r.x = (r.fromLane + (r.lane - r.fromLane) * easeSwitch(r.switchT)) * DASH.laneW;

  // forward
  r.z += o.speed * dt;

  // up and down
  if (!r.grounded) {
    r.vy -= DASH.gravity * dt;
    r.y += r.vy * dt;
    r.airTime += dt;
  }
  if (r.roll > 0 && (r.grounded || !r.rollHold)) r.roll = Math.max(0, r.roll - dt);

  // collisions in the current lane
  const lane = runnerLane(r);
  const h = r.roll > 0 ? DASH.rollH : DASH.runnerH;
  let support = 0;
  for (const ob of obstacles) {
    if (ob.lane !== lane) continue;
    const front = frontAt(ob, r.z);
    if (r.z < front || r.z > front + ob.len) continue;
    const depth = r.z - front;
    const top = topAt(ob, depth);
    const bottom = bottomOf(ob);
    if (hasSurface(ob) && r.y >= top - DASH.stepUp) {
      support = Math.max(support, top);
      continue;
    }
    if (r.y + h <= bottom || r.y >= top) continue;
    if (isSmall(ob)) {
      res.tripped = ob;
      continue;
    }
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
  if (r.grounded) {
    if (support < r.y - 0.02) {
      r.grounded = false;
      r.vy = 0;
      r.airTime = 0;
    } else {
      r.y = support;
    }
  } else if (r.vy <= 0 && r.y <= support) {
    res.landed = true;
    res.landSpeed = -r.vy;
    r.y = support;
    r.vy = 0;
    r.grounded = true;
    if (r.rollHold) {
      r.rollHold = false;
      r.roll = DASH.rollTime;
    }
  }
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
