/**
 * Offscreen canvases for things that never change (ground, props, crowd).
 * Without a DOM (tests) nothing is cached and the paint function draws directly.
 */
const cache = new Map<string, HTMLCanvasElement | null>();
const order: string[] = [];
const MAX = 260;

export const SPRITE_SCALE = 2;

export function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** A cached picture of w x h logical px; paint draws into (0, 0, w, h). */
export function sprite(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  let canvas = makeCanvas(w * SPRITE_SCALE, h * SPRITE_SCALE);
  if (canvas) {
    const c = canvas.getContext('2d');
    if (c) {
      c.scale(SPRITE_SCALE, SPRITE_SCALE);
      paint(c);
    } else canvas = null;
  }
  cache.set(key, canvas);
  order.push(key);
  if (order.length > MAX) cache.delete(order.shift()!);
  return canvas;
}

/**
 * Draws a cached sprite with its anchor (ax, ay inside the sprite) at x, y.
 * Without a DOM it paints directly, translated.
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
  const img = sprite(key, w, h, paint);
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
