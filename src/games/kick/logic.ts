/** Rules of Kick Flick as pure functions (tested in logic.test.ts). */
import { KICK, WORLD_STARS, type Surface } from './config';
import type { DefSpec, LevelSpec, Move, ZoneSpec } from './types';

export interface Vec {
  x: number;
  y: number;
}

// ---------------------------------------------------------------- input

/** One pointer position with the scene time it was seen at. */
export interface PointerSample {
  t: number;
  x: number;
  y: number;
}

export interface Shot {
  /** Unit direction. */
  dx: number;
  dy: number;
  power: number;
  /** Power shot: flies in slow motion, a bit stronger and harder to save. */
  super?: boolean;
}

/**
 * Turns the end of a drag into a shot, or null for a slow drag.
 * Uses the finger way over the last flickWindow seconds before letting go;
 * the shot must go at least a bit forward (towards the goal, -y).
 */
export function flickShot(samples: readonly PointerSample[], upT: number): Shot | null {
  if (samples.length < 2) return null;
  const last = samples[samples.length - 1];
  // samples that arrive in the same frame share a time: measure at least one frame
  let first = last;
  for (let i = samples.length - 1; i >= 0; i--) {
    if (upT - samples[i].t > KICK.flickWindow + 1e-9) break;
    first = samples[i];
  }
  if (first === last) return null;
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const dist = Math.hypot(dx, dy);
  const span = Math.max(upT - first.t, 1 / 60);
  const speed = dist / span;
  if (dist < KICK.flickMinDist || speed < KICK.flickMinSpeed) return null;
  if (dy > -0.2 * dist) return null;
  const k = clamp01((speed - KICK.flickMinSpeed) / (KICK.flickFullSpeed - KICK.flickMinSpeed));
  return { dx: dx / dist, dy: dy / dist, power: KICK.shotMin + (KICK.shotMax - KICK.shotMin) * Math.sqrt(k) };
}

/**
 * Length of the last fast finger stroke before letting go (px): walks back from the end while the
 * finger moved at least strokeSpeed and kept its direction. A long stroke = power shot.
 */
export function strokeLength(samples: readonly PointerSample[], upT: number): number {
  let len = 0;
  let dirX = 0;
  let dirY = 0;
  for (let i = samples.length - 1; i > 0; i--) {
    const a = samples[i - 1];
    const b = samples[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-6) {
      if (upT - a.t > 0.05 && len === 0) break;
      continue;
    }
    const span = Math.max(b.t - a.t, 1 / 240);
    if (d / span < KICK.strokeSpeed) break;
    if (len > 0 && (dx * dirX + dy * dirY) / d < 0.6) break;
    if (len === 0) {
      dirX = dx / d;
      dirY = dy / d;
    }
    len += d;
  }
  return len;
}

/** A flick turned into a power shot when the stroke was long. */
export function swipeShot(samples: readonly PointerSample[], upT: number): Shot | null {
  const shot = flickShot(samples, upT);
  if (!shot) return null;
  if (strokeLength(samples, upT) >= KICK.superStroke) return superShot(shot);
  return shot;
}

export function superShot(s: Shot): Shot {
  return { ...s, power: Math.min(KICK.shotMax * KICK.superPower, s.power * KICK.superPower), super: true };
}

/** The joystick anchor follows the finger on a leash. */
export function followAnchor(anchor: Vec, finger: Vec): Vec {
  const dx = finger.x - anchor.x;
  const dy = finger.y - anchor.y;
  const d = Math.hypot(dx, dy);
  if (d <= KICK.joyLeash) return anchor;
  const k = (d - KICK.joyLeash) / d;
  return { x: anchor.x + dx * k, y: anchor.y + dy * k };
}

/** Wanted ball speed for a finger pushed from its anchor; null inside the dead zone. */
export function joystickDesired(anchor: Vec, finger: Vec): Vec | null {
  const dx = finger.x - anchor.x;
  const dy = finger.y - anchor.y;
  const d = Math.hypot(dx, dy);
  if (d <= KICK.joyDead) return null;
  const k = clamp01((d - KICK.joyDead) / (KICK.joyLeash - KICK.joyDead)) ** KICK.joyCurve;
  return { x: (dx / d) * KICK.maxDribble * k, y: (dy / d) * KICK.maxDribble * k };
}

/** Wanted ball speed from the arrow keys (dx, dy in -1..1). */
export function keyDesired(dx: number, dy: number): Vec | null {
  if (dx === 0 && dy === 0) return null;
  const len = Math.hypot(dx, dy);
  return { x: (dx / len) * KICK.maxDribble, y: (dy / len) * KICK.maxDribble };
}

/**
 * Space bar shot: aims at the goal, moving left or right aims at that corner.
 * dirX is the sideways key direction (or ball movement) -1, 0 or 1.
 */
export function keyShot(ball: Vec, dirX: number, goalX: number, goalW: number): Shot {
  const tx = goalX + Math.sign(dirX) * (goalW / 2) * KICK.keyAimSide;
  const ty = -KICK.goalDepth * 0.5;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  return { dx: dx / d, dy: dy / d, power: KICK.keyShot };
}

/** Space bar: a short press shoots, holding it at least superHold seconds is a power shot. */
export function keyShotFor(ball: Vec, dirX: number, goalX: number, goalW: number, held: number): Shot {
  const s = keyShot(ball, dirX, goalX, goalW);
  return held >= KICK.superHold ? superShot(s) : s;
}

// ---------------------------------------------------------------- movement

export interface SurfaceParams {
  accel: number;
  friction: number;
  max: number;
}

export function surfaceParams(s: Surface): SurfaceParams {
  switch (s) {
    case 'ice':
      return KICK.ice;
    case 'sand':
      return KICK.sand;
    case 'mud':
      return KICK.mud;
    default:
      return { accel: KICK.dribbleAccel, friction: KICK.friction, max: 1 };
  }
}

/** Moves the velocity towards the wanted velocity (inertia). Returns the new velocity. */
export function steer(v: Vec, desired: Vec, accel: number, dt: number): Vec {
  const k = Math.min(1, accel * dt);
  return { x: v.x + (desired.x - v.x) * k, y: v.y + (desired.y - v.y) * k };
}

/** Slows a rolling ball by decel px/s² without reversing it. */
export function applyFriction(v: Vec, decel: number, dt: number): Vec {
  const speed = Math.hypot(v.x, v.y);
  if (speed === 0) return { x: 0, y: 0 };
  const next = Math.max(0, speed - decel * dt);
  return { x: (v.x / speed) * next, y: (v.y / speed) * next };
}

/** Velocity after bouncing off a surface with normal n (unit, pointing out of the surface). */
export function reflect(v: Vec, nx: number, ny: number, e: number): Vec {
  const vn = v.x * nx + v.y * ny;
  if (vn >= 0) return v;
  return { x: v.x - (1 + e) * vn * nx, y: v.y - (1 + e) * vn * ny };
}

export interface Push {
  nx: number;
  ny: number;
  depth: number;
}

/** Overlap of a circle (x, y, r) with a circle; null if apart. Normal points from the obstacle to the ball. */
export function circleVsCircle(x: number, y: number, r: number, cx: number, cy: number, cr: number): Push | null {
  const dx = x - cx;
  const dy = y - cy;
  const d2 = dx * dx + dy * dy;
  const rr = r + cr;
  if (d2 >= rr * rr) return null;
  const d = Math.sqrt(d2);
  if (d < 1e-6) return { nx: 0, ny: 1, depth: rr };
  return { nx: dx / d, ny: dy / d, depth: rr - d };
}

/** Overlap of a circle with an axis-aligned box. */
export function circleVsRect(x: number, y: number, r: number, rx: number, ry: number, rw: number, rh: number): Push | null {
  const px = Math.max(rx, Math.min(x, rx + rw));
  const py = Math.max(ry, Math.min(y, ry + rh));
  const dx = x - px;
  const dy = y - py;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return null;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    return { nx: dx / d, ny: dy / d, depth: r - d };
  }
  // center inside the box: push out along the shortest side
  const left = x - rx;
  const right = rx + rw - x;
  const top = y - ry;
  const bottom = ry + rh - y;
  const m = Math.min(left, right, top, bottom);
  if (m === left) return { nx: -1, ny: 0, depth: left + r };
  if (m === right) return { nx: 1, ny: 0, depth: right + r };
  if (m === top) return { nx: 0, ny: -1, depth: top + r };
  return { nx: 0, ny: 1, depth: bottom + r };
}

/** Overlap of a circle with a thick segment (capsule) from a to b with half thickness hw. */
export function circleVsSegment(x: number, y: number, r: number, ax: number, ay: number, bx: number, by: number, hw: number): Push | null {
  const abx = bx - ax;
  const aby = by - ay;
  const len2 = abx * abx + aby * aby;
  const k = len2 > 0 ? clamp01(((x - ax) * abx + (y - ay) * aby) / len2) : 0;
  return circleVsCircle(x, y, r, ax + abx * k, ay + aby * k, hw);
}

/** Offset of a moving obstacle at time t. */
export function moveOffset(m: Move | undefined, t: number): Vec {
  if (!m) return { x: 0, y: 0 };
  const p = t / m.period + (m.phase ?? 0);
  if (m.loop) {
    const f = p - Math.floor(p);
    return { x: m.dx * f, y: m.dy * f };
  }
  const k = 0.5 - 0.5 * Math.cos(p * Math.PI * 2);
  return { x: m.dx * k, y: m.dy * k };
}

/** Speed of a moving obstacle at time t (for pushing the ball). */
export function moveVelocity(m: Move | undefined, t: number): Vec {
  if (!m) return { x: 0, y: 0 };
  if (m.loop) return { x: m.dx / m.period, y: m.dy / m.period };
  const p = t / m.period + (m.phase ?? 0);
  const k = (Math.PI / m.period) * Math.sin(p * Math.PI * 2);
  return { x: m.dx * k, y: m.dy * k };
}

export function zoneContains(z: ZoneSpec, x: number, y: number): boolean {
  if (z.round) {
    const rx = z.w / 2;
    const ry = z.h / 2;
    const dx = (x - (z.x + rx)) / rx;
    const dy = (y - (z.y + ry)) / ry;
    return dx * dx + dy * dy <= 1;
  }
  return x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
}

/** Angle of a bar at time t. */
export function barAngle(b: { spin?: number; swing?: number; period?: number; angle0: number }, t: number): number {
  if (b.swing !== undefined) return b.angle0 + b.swing * Math.sin((t / (b.period ?? 2)) * Math.PI * 2);
  return b.angle0 + (b.spin ?? 0) * t;
}

export function laserOn(l: { period: number; duty: number; phase: number }, t: number): boolean {
  const p = t / l.period + l.phase;
  return p - Math.floor(p) < l.duty;
}

// ---------------------------------------------------------------- defenders

/** Smallest angle between two directions (radians, 0..PI). */
export function angleDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d < -Math.PI) d += Math.PI * 2;
  if (d > Math.PI) d -= Math.PI * 2;
  return Math.abs(d);
}

/** Is point (x, y) inside the view cone of someone at (cx, cy) looking towards face? */
export function inCone(cx: number, cy: number, face: number, x: number, y: number, range: number, half: number): boolean {
  const dx = x - cx;
  const dy = y - cy;
  if (dx * dx + dy * dy > range * range) return false;
  return angleDiff(Math.atan2(dy, dx), face) <= half;
}

/**
 * Ankle break: the ball came close to a reacting defender and went around him.
 * enter and exit are the directions (radians) from the defender to the ball when it came within
 * and left the break distance.
 */
export function isAnkleBreak(engaged: boolean, enter: number, exit: number, exitSpeed: number): boolean {
  return engaged && exitSpeed >= KICK.breakSpeed && angleDiff(enter, exit) >= KICK.breakAngle;
}

/** Distance (center to center) below which a pass counts for an ankle break. */
export function breakDistance(defR: number): number {
  return defR + KICK.ballR + KICK.breakGap;
}

/** Combo after a break at time t: goes up if the last break was recent, otherwise starts at 1. */
export function nextCombo(combo: number, lastBreakT: number, t: number): number {
  if (combo > 0 && t - lastBreakT <= KICK.comboWindow) return Math.min(KICK.comboMax, combo + 1);
  return 1;
}

export function breakPoints(boss: boolean, combo: number, close: boolean): number {
  return (boss ? KICK.bossPoints : KICK.breakPoints) * combo + (close ? KICK.closeBonus : 0);
}

/** Points for a goal; long shots give a bonus. */
export function goalPoints(shotDistance: number): number {
  const extra = Math.max(0, Math.min(KICK.longShotMax, shotDistance - KICK.longShotFrom));
  return KICK.goalPoints + Math.round(extra);
}

/** Point needs for 2 and 3 stars. A goal alone always gives 1 star. */
export function starThresholds(defs: readonly DefSpec[]): [number, number] {
  let base = 0;
  for (const d of defs) base += d.kind === 'boss' ? KICK.bossPoints * (d.hp ?? 2) : KICK.breakPoints;
  const round = (v: number): number => Math.round(v / 50) * 50;
  return [round(KICK.goalPoints + base * KICK.starTwo), round(KICK.goalPoints + base * KICK.starThree)];
}

export function starsFor(goal: boolean, points: number, thresholds: readonly [number, number]): number {
  if (!goal) return 0;
  if (points >= thresholds[1]) return 3;
  if (points >= thresholds[0]) return 2;
  return 1;
}

export interface CoinInput {
  stars: number;
  previousStars: number;
  breaks: number;
  firstClear: boolean;
  boss: boolean;
}

export function coinsFor(c: CoinInput): number {
  if (c.stars === 0) return 0;
  const newStars = Math.max(0, c.stars - c.previousStars);
  return (
    KICK.coinsGoal +
    c.breaks * KICK.coinsPerBreak +
    newStars * KICK.coinsPerNewStar +
    (c.firstClear ? (c.boss ? KICK.coinsFirstBoss : KICK.coinsFirstClear) : 0)
  );
}

// ---------------------------------------------------------------- goalkeeper

/** Where a ball moving up crosses the line y = lineY (null if it does not move up). */
export function crossingX(x: number, y: number, vx: number, vy: number, lineY: number): number | null {
  if (vy >= -1e-6 || y <= lineY) return null;
  return x + (vx * (y - lineY)) / -vy;
}

export interface KeeperStats {
  speed: number;
  reaction: number;
  dive: number;
  reach: number;
  follow: number;
}

/** Goalkeeper values for a skill 0..1. */
export function keeperStats(skill: number): KeeperStats {
  const s = clamp01(skill);
  return {
    speed: 105 + 85 * s,
    reaction: 0.17 - 0.08 * s,
    dive: 250 + 190 * s,
    reach: 20 + 7 * s,
    follow: 0.5 + 0.3 * s,
  };
}

/**
 * Does the keeper catch a shot (true, the level is lost) or only parry it back into play (false)?
 * side = how far from his middle the ball reaches him, flight = seconds since the shot (long shots are
 * always held). Power shots are harder to hold.
 */
export function keeperCatches(speed: number, side: number, superShot: boolean, skill: number, flight = 0): boolean {
  if (flight > KICK.catchTime) return true;
  const s = clamp01(skill);
  const body = KICK.keeperR * 0.9;
  const limit = side <= body ? KICK.catchSpeed + KICK.catchSkill * s : KICK.stretchCatch + KICK.stretchSkill * s;
  return speed < limit * (superShot ? KICK.superCatch : 1);
}

// ---------------------------------------------------------------- progress

export function starKey(n: number): string {
  return `stars-${n}`;
}

export function pointsKey(n: number): string {
  return `points-${n}`;
}

export function totalStars(progress: Record<string, number>): number {
  return Object.entries(progress)
    .filter(([k]) => k.startsWith('stars-'))
    .reduce((sum, [, v]) => sum + v, 0);
}

export function starsOf(progress: Record<string, number>, levels: readonly LevelSpec[]): number {
  return levels.reduce((s, l) => s + (progress[starKey(l.n)] ?? 0), 0);
}

/** Highest unlocked level after clearing level n. */
export function unlockAfter(current: number, cleared: number, count: number): number {
  return Math.min(count, Math.max(current, cleared + 1));
}

/** The first unlocked level without a clear; if all are cleared, the highest unlocked one. */
export function nextLevelToPlay(progress: Record<string, number>, unlocked: number, count: number): number {
  const top = Math.max(1, Math.min(unlocked, count));
  for (let n = 1; n <= top; n++) if ((progress[starKey(n)] ?? 0) === 0) return n;
  return top;
}

// ---------------------------------------------------------------- worlds

/** First level of world w (0-based worlds, 10 levels each). */
export function firstLevelOf(w: number): number {
  return w * 10 + 1;
}

/** Stars still missing to open world w. */
export function starsMissing(w: number, progress: Record<string, number>): number {
  return Math.max(0, (WORLD_STARS[w] ?? 0) - totalStars(progress));
}

/**
 * Is world w open? It needs the boss before it beaten (the level is unlocked) and enough stars.
 * Once open it stays open ("open-w" in the progress), so old saves and lost stars never lock it again.
 */
export function worldOpen(w: number, progress: Record<string, number>, unlocked: number): boolean {
  if (w <= 0) return true;
  if (progress[`open-${w}`] === 1) return true;
  return unlocked >= firstLevelOf(w) && starsMissing(w, progress) === 0;
}

/**
 * Brings the world locks up to date and returns true if something changed. Saves from before the
 * star locks (no "gates" mark) keep every world they had already reached.
 */
export function syncWorlds(progress: Record<string, number>, unlocked: number, worlds: number): boolean {
  let changed = false;
  if (progress.gates !== 1) {
    for (let w = 1; w < worlds; w++) if (unlocked >= firstLevelOf(w)) progress[`open-${w}`] = 1;
    progress.gates = 1;
    changed = true;
  }
  for (let w = 1; w < worlds; w++) {
    if (progress[`open-${w}`] !== 1 && worldOpen(w, progress, unlocked)) {
      progress[`open-${w}`] = 1;
      changed = true;
    }
  }
  return changed;
}

/** Can level n be played? */
export function levelPlayable(n: number, progress: Record<string, number>, unlocked: number): boolean {
  return n <= unlocked && worldOpen(Math.floor((n - 1) / 10), progress, unlocked);
}

/** The next level to play that is open: the first open one without a clear, else the highest open one. */
export function nextOpenLevel(progress: Record<string, number>, unlocked: number, count: number): number {
  const top = Math.max(1, Math.min(unlocked, count));
  let best = 1;
  for (let n = 1; n <= top; n++) {
    if (!levelPlayable(n, progress, unlocked)) break;
    best = n;
    if ((progress[starKey(n)] ?? 0) === 0) return n;
  }
  return best;
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
