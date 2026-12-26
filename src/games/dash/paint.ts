/**
 * Painter's order for the pseudo-3D street: which object must be drawn first so that nearer
 * things always hide farther things, like in reality.
 *
 * Every object is described by its box in the world (x0..x1 sideways, z0..z1 in depth, y0 = lowest
 * point) and its rectangle on the screen. Rules for two objects whose screen rectangles overlap:
 * 1. Side by side (x ranges do not overlap): the one farther away sideways from the camera is drawn
 *    first. It can never hide the other one, because every view ray to the nearer one stays on the
 *    camera's side. This is what keeps long vehicles in the next lanes correct, side faces included.
 * 2. One behind the other (x ranges overlap, z ranges do not): the farther one first.
 * 3. Both overlap (e.g. a coin above a roof, the runner on a ramp): the lower one first, sprites last.
 * The rules are not a simple sort key, so the order is found with a topological sort.
 */

export interface Paintable {
  /** World box. */
  x0: number;
  x1: number;
  y0: number;
  z0: number;
  z1: number;
  /** Figures and pickups standing on/above things (drawn after the surface they are on). */
  sprite?: boolean;
  /** Screen rectangle. */
  sx0: number;
  sy0: number;
  sx1: number;
  sy1: number;
}

function lateralDistance(p: Paintable, camX: number): number {
  if (camX < p.x0) return p.x0 - camX;
  if (camX > p.x1) return camX - p.x1;
  return 0;
}

/** -1: a must be drawn before b. 1: b before a. 0: no rule (they cannot hide each other). */
export function paintRule(a: Paintable, b: Paintable, camX: number): number {
  const eps = 1e-6;
  if (a.x1 <= b.x0 + eps || b.x1 <= a.x0 + eps) {
    // side by side
    // on opposite sides of the camera: neither can hide the other
    const leftA = a.x1 <= camX;
    const leftB = b.x1 <= camX;
    const rightA = a.x0 >= camX;
    const rightB = b.x0 >= camX;
    if ((leftA && rightB) || (rightA && leftB)) return 0;
    const da = lateralDistance(a, camX);
    const db = lateralDistance(b, camX);
    if (Math.abs(da - db) < eps) return 0;
    return da > db ? -1 : 1;
  }
  // one behind the other
  if (a.z1 <= b.z0 + eps) return 1;
  if (b.z1 <= a.z0 + eps) return -1;
  // overlapping
  if (!!a.sprite !== !!b.sprite) return a.sprite ? 1 : -1;
  if (Math.abs(a.y0 - b.y0) > eps) return a.y0 < b.y0 ? -1 : 1;
  if (Math.abs(a.z0 - b.z0) > eps) return a.z0 > b.z0 ? -1 : 1;
  return 0;
}

function screensOverlap(a: Paintable, b: Paintable): boolean {
  return a.sx0 < b.sx1 && b.sx0 < a.sx1 && a.sy0 < b.sy1 && b.sy0 < a.sy1;
}

/**
 * Returns the items in drawing order (first = drawn first). Items whose screens do not overlap
 * keep a far-to-near order. If the rules ever contradict each other (a cycle), the farthest
 * remaining item is drawn next.
 */
export function paintOrder<T extends Paintable>(items: readonly T[], camX: number): T[] {
  const n = items.length;
  // default order: far to near
  const list = [...items].sort((a, b) => b.z0 - a.z0);
  const after: number[][] = list.map(() => []);
  const blockers = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (!screensOverlap(list[i], list[j])) continue;
      const rule = paintRule(list[i], list[j], camX);
      if (rule < 0) {
        after[i].push(j);
        blockers[j]++;
      } else if (rule > 0) {
        after[j].push(i);
        blockers[i]++;
      }
    }
  }
  const done = new Uint8Array(n);
  const out: T[] = [];
  for (let k = 0; k < n; k++) {
    // the farthest item that has nothing left to wait for (list is sorted far to near)
    let pick = -1;
    for (let i = 0; i < n; i++) {
      if (!done[i] && blockers[i] === 0) {
        pick = i;
        break;
      }
    }
    if (pick < 0) {
      // a cycle: fall back to far-to-near
      for (let i = 0; i < n; i++) {
        if (!done[i]) {
          pick = i;
          break;
        }
      }
    }
    done[pick] = 1;
    out.push(list[pick]);
    for (const j of after[pick]) blockers[j]--;
  }
  return out;
}
