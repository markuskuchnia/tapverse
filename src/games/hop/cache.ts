/**
 * Offscreen canvases for art that does not move (meadow rows, roads, rails, vehicle bodies).
 * Drawing a cached picture is one drawImage instead of hundreds of small shapes, so the
 * game stays at 60 fps on tablets. Without a DOM (tests in node) everything is drawn directly.
 */

const HAS_DOM = typeof document !== 'undefined';

/** A picture of a logical rectangle: (ox, oy) is the anchor inside it. */
export interface Layer {
  canvas: HTMLCanvasElement;
  ox: number;
  oy: number;
  w: number;
  h: number;
}

let scale = 2;
/** Changes whenever cached pictures must be drawn again (new pixel scale). */
let generation = 0;

export function cacheGeneration(): number {
  return generation;
}

export function cacheScale(): number {
  return scale;
}

/** Call once per frame with the main context: picks the pixel density of the cache. */
export function updateCacheScale(ctx: CanvasRenderingContext2D): void {
  let s = 2;
  try {
    const m = typeof ctx.getTransform === 'function' ? ctx.getTransform() : undefined;
    if (m && typeof m.a === 'number' && m.a > 0) s = m.a;
  } catch {
    // keep the default
  }
  s = Math.min(2.5, Math.max(1, Math.round(s * 2) / 2));
  if (s !== scale) {
    scale = s;
    generation++;
    sprites.clear();
  }
}

/** Draws `draw` once into a new canvas; null when there is no DOM or no 2D context. */
export function makeLayer(w: number, h: number, ox: number, oy: number, draw: (c: CanvasRenderingContext2D) => void): Layer | null {
  if (!HAS_DOM) return null;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w * scale));
  canvas.height = Math.max(1, Math.ceil(h * scale));
  let c: CanvasRenderingContext2D | null = null;
  try {
    c = canvas.getContext('2d');
  } catch {
    c = null;
  }
  if (!c) return null;
  c.scale(scale, scale);
  c.translate(ox, oy);
  draw(c);
  return { canvas, ox, oy, w, h };
}

/** Draws a layer with its anchor at x/y, snapped to device pixels so it stays sharp. */
export function drawLayer(ctx: CanvasRenderingContext2D, layer: Layer, x: number, y: number): void {
  const px = Math.round((x - layer.ox) * scale) / scale;
  const py = Math.round((y - layer.oy) * scale) / scale;
  ctx.drawImage(layer.canvas, px, py, layer.w, layer.h);
}

const sprites = new Map<string, Layer | null>();
const MAX_SPRITES = 260;

/**
 * Draws a cached sprite. `draw` paints it with the anchor at 0/0 inside the box
 * [-ox, -oy, w, h]. Falls back to drawing directly.
 */
export function sprite(
  ctx: CanvasRenderingContext2D,
  key: string,
  x: number,
  y: number,
  w: number,
  h: number,
  ox: number,
  oy: number,
  draw: (c: CanvasRenderingContext2D) => void,
): void {
  let layer = sprites.get(key);
  if (layer === undefined) {
    if (sprites.size >= MAX_SPRITES) sprites.clear();
    layer = makeLayer(w, h, ox, oy, draw);
    sprites.set(key, layer);
  }
  if (layer) {
    drawLayer(ctx, layer, x, y);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  draw(ctx);
  ctx.restore();
}
