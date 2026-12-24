/** Pure rules of Rico Shot: geometry for bullets, stars, coins and progress. */
import { RICO } from './config';

export interface Vec {
  x: number;
  y: number;
}

/** A ray hit: distance along the ray and the surface normal (pointing against the ray). */
export interface RayHit {
  t: number;
  nx: number;
  ny: number;
}

/** Direction of an angle in degrees: 0 = right, 90 = down (screen coordinates). */
export function dirOf(deg: number): Vec {
  const a = (deg * Math.PI) / 180;
  return { x: Math.cos(a), y: Math.sin(a) };
}

/** Angle in (-180, 180]. */
export function normalizeDeg(deg: number): number {
  let a = deg % 360;
  if (a <= -180) a += 360;
  if (a > 180) a -= 360;
  return a;
}

/**
 * Ray against an axis-aligned box (top-left x/y). Returns null when the ray starts inside,
 * misses, or the hit is farther than maxT.
 */
export function rayAabb(
  px: number,
  py: number,
  dx: number,
  dy: number,
  maxT: number,
  x: number,
  y: number,
  w: number,
  h: number,
): RayHit | null {
  let tmin = -Infinity;
  let tmax = Infinity;
  let nx = 0;
  let ny = 0;
  if (Math.abs(dx) < 1e-12) {
    if (px <= x || px >= x + w) return null;
  } else {
    let t1 = (x - px) / dx;
    let t2 = (x + w - px) / dx;
    let n = -1;
    if (t1 > t2) {
      [t1, t2] = [t2, t1];
      n = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      nx = n;
      ny = 0;
    }
    tmax = Math.min(tmax, t2);
  }
  if (Math.abs(dy) < 1e-12) {
    if (py <= y || py >= y + h) return null;
  } else {
    let t1 = (y - py) / dy;
    let t2 = (y + h - py) / dy;
    let n = -1;
    if (t1 > t2) {
      [t1, t2] = [t2, t1];
      n = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      nx = 0;
      ny = n;
    }
    tmax = Math.min(tmax, t2);
  }
  if (tmax < tmin || tmin < 0 || tmin > maxT) return null;
  return { t: tmin, nx, ny };
}

/** Ray against a line segment a-b. The normal faces the incoming ray. */
export function raySegment(
  px: number,
  py: number,
  dx: number,
  dy: number,
  maxT: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): RayHit | null {
  const ex = x2 - x1;
  const ey = y2 - y1;
  const denom = dx * ey - dy * ex;
  if (Math.abs(denom) < 1e-12) return null;
  const wx = x1 - px;
  const wy = y1 - py;
  const t = (wx * ey - wy * ex) / denom;
  const s = (wx * dy - wy * dx) / denom;
  if (t <= 1e-6 || t > maxT || s < 0 || s > 1) return null;
  const len = Math.hypot(ex, ey);
  let nx = -ey / len;
  let ny = ex / len;
  if (nx * dx + ny * dy > 0) {
    nx = -nx;
    ny = -ny;
  }
  return { t, nx, ny };
}

/** Mirror a direction on a surface with unit normal n. */
export function reflect(dx: number, dy: number, nx: number, ny: number): Vec {
  const d = dx * nx + dy * ny;
  const rx = dx - 2 * d * nx;
  const ry = dy - 2 * d * ny;
  const len = Math.hypot(rx, ry) || 1;
  return { x: rx / len, y: ry / len };
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Strict overlap of two boxes given by center and size (touching does not count). */
export function overlapCentered(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  const e = 0.01;
  return Math.abs(ax - bx) < (aw + bw) / 2 - e && Math.abs(ay - by) < (ah + bh) / 2 - e;
}

/** Distance from a point to a box (0 inside). */
export function pointBoxDistance(px: number, py: number, b: Box): number {
  const dx = Math.max(b.x - px, 0, px - (b.x + b.w));
  const dy = Math.max(b.y - py, 0, py - (b.y + b.h));
  return Math.hypot(dx, dy);
}

/** Distance from a point to the segment a-b. */
export function pointSegmentDistance(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const ex = x2 - x1;
  const ey = y2 - y1;
  const len2 = ex * ex + ey * ey;
  const k = len2 > 0 ? Math.max(0, Math.min(1, ((px - x1) * ex + (py - y1) * ey) / len2)) : 0;
  return Math.hypot(px - (x1 + ex * k), py - (y1 + ey * k));
}

// ------------------------------------------------------------ stars, coins, progress

/** par shots or fewer: 3 stars, one more: 2 stars, else 1 star. */
export function starsFor(par: number, used: number): number {
  if (used <= par) return 3;
  if (used === par + 1) return 2;
  return 1;
}

/** Coins for a cleared level: every new star, plus a bonus for each shot left over. */
export function coinsFor(previousStars: number, stars: number, shotsLeft: number): number {
  return Math.max(0, stars - previousStars) * RICO.coinsPerStar + Math.max(0, shotsLeft) * RICO.coinsPerSpareShot;
}

export function starKey(n: number): string {
  return `stars-${n}`;
}

/** Sum of the best stars of every level (same rule as the home card). */
export function totalStars(progress: Record<string, number>): number {
  return Object.entries(progress)
    .filter(([k]) => k.startsWith('stars-'))
    .reduce((sum, [, v]) => sum + v, 0);
}

/** Highest unlocked level after clearing level n. */
export function unlockAfter(current: number, cleared: number, count: number): number {
  return Math.min(count, Math.max(current, cleared + 1));
}

/** Level for "Los geht's!": the first unlocked level without stars, else the first one below 3 stars. */
export function nextLevelToPlay(progress: Record<string, number>, unlocked: number, count: number): number {
  const top = Math.max(1, Math.min(unlocked, count));
  for (let n = 1; n <= top; n++) if ((progress[starKey(n)] ?? 0) === 0) return n;
  for (let n = 1; n <= top; n++) if ((progress[starKey(n)] ?? 0) < 3) return n;
  return top;
}

/**
 * Turns a drag into an aim change: moving the pointer along the laser's sideways direction
 * turns it. Slow drags turn finely, fast drags turn quickly.
 */
export function aimFromDrag(deg: number, dx: number, dy: number, speed: number): number {
  const a = (deg * Math.PI) / 180;
  const along = dx * -Math.sin(a) + dy * Math.cos(a);
  const k = Math.max(0, Math.min(1, (speed - 150) / 700));
  const radius = 340 - 220 * k;
  return normalizeDeg(deg + (along / radius) * (180 / Math.PI));
}

/**
 * Turns the aim with arrow keys: the laser tip moves in the pressed direction.
 * Returns the sign of the angle change (+1, -1 or 0 when already pointing that way).
 */
export function keyTurnSign(deg: number, dir: 'left' | 'right' | 'up' | 'down'): number {
  const d = dirOf(deg);
  const want = dir === 'left' ? { x: -1, y: 0 } : dir === 'right' ? { x: 1, y: 0 } : dir === 'up' ? { x: 0, y: -1 } : { x: 0, y: 1 };
  // tangent of increasing angle
  const along = -d.y * want.x + d.x * want.y;
  // pointing exactly the other way: just start turning
  if (Math.abs(along) < 0.02) return d.x * want.x + d.y * want.y < 0 ? 1 : 0;
  return along > 0 ? 1 : -1;
}
