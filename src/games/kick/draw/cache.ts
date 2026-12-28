/**
 * Offscreen canvases for pictures that do not change (props, figures in a pose, crowd).
 * Each sprite is painted at a resolution that fits how big it is drawn right now (the canvas
 * transform including the device pixel ratio), so near things stay sharp and far things stay cheap.
 * Without a DOM (tests) nothing is cached and the paint function draws directly.
 */
const cache = new Map<string, { canvas: HTMLCanvasElement | null; px: number }>();
/** Pixel budget of all cached sprites (about 4 bytes each). */
const BUDGET = 14_000_000;
let used = 0;

/** Resolution steps of cached sprites (texture px per logical px). */
const BUCKETS = [1, 1.5, 2, 3, 4, 6, 8];

export const SPRITE_SCALE = 2;

export function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** Device px per logical px of the current transform (2 when unknown). */
export function scaleOf(ctx: CanvasRenderingContext2D): number {
  const m = typeof ctx.getTransform === 'function' ? ctx.getTransform() : undefined;
  if (!m || typeof m.a !== 'number') return SPRITE_SCALE;
  return Math.max(0.1, Math.hypot(m.a, m.b));
}

export function bucketFor(scale: number): number {
  for (const b of BUCKETS) if (b >= scale * 0.9) return b;
  return BUCKETS[BUCKETS.length - 1];
}

/** A cached picture of w x h logical px at the given resolution; paint draws into (0, 0, w, h). */
export function sprite(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void, scale = SPRITE_SCALE): HTMLCanvasElement | null {
  const hit = cache.get(key);
  if (hit !== undefined) {
    // most recently used goes to the end
    cache.delete(key);
    cache.set(key, hit);
    return hit.canvas;
  }
  let canvas = makeCanvas(w * scale, h * scale);
  if (canvas) {
    const c = canvas.getContext('2d');
    if (c) {
      c.scale(scale, scale);
      paint(c);
    } else canvas = null;
  }
  const px = canvas ? canvas.width * canvas.height : 0;
  cache.set(key, { canvas, px });
  used += px;
  while (used > BUDGET && cache.size > 1) {
    const [oldKey, old] = cache.entries().next().value as [string, { px: number }];
    cache.delete(oldKey);
    used -= old.px;
  }
  return canvas;
}

/**
 * Draws a cached sprite with its anchor (ax, ay inside the sprite) at x, y, painted at a
 * resolution that matches the current transform. Without a DOM it paints directly.
 */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  key: string,
  w: number,
  h: number,
  ax: number,
  ay: number,
  x: number,
  y: number,
  paint: (c: CanvasRenderingContext2D) => void,
): void {
  const b = bucketFor(scaleOf(ctx));
  const img = sprite(`${key}@${b}`, w, h, paint, b);
  if (img) {
    ctx.drawImage(img, x - ax, y - ay, w, h);
    return;
  }
  ctx.save();
  ctx.translate(x - ax, y - ay);
  paint(ctx);
  ctx.restore();
}

/** A tiny seeded random generator (for decoration only). */
export function rng(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}
