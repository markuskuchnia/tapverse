/**
 * Cheap light effects for Beat Rush. Big gradient fills are slow on some tablets, so gradients,
 * glows and light beams are painted once into tiny offscreen canvases and then only stretched
 * with drawImage. Without a DOM (tests) everything falls back to plain canvas calls.
 */
import { rgba } from '../../core/color';
import { H, W } from '../../core/ui';

type Ctx = CanvasRenderingContext2D;
type Paint = (c: Ctx) => void;

/** Offscreen canvases are painted at twice the logical size so they stay sharp on tablets. */
const RES = 2;

export interface Layer {
  w: number;
  h: number;
  img: HTMLCanvasElement | null;
  paint: Paint;
  painted: boolean;
}

const hasDom = (): boolean => typeof document !== 'undefined' && typeof document.createElement === 'function';

/** Paints into an offscreen canvas. Without a DOM (tests) the layer is drawn directly, once. */
export function makeLayer(w: number, h: number, paint: Paint, res = RES): Layer {
  let img: HTMLCanvasElement | null = null;
  if (hasDom()) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * res));
    c.height = Math.max(1, Math.ceil(h * res));
    const x = c.getContext('2d');
    if (x) {
      x.scale(res, res);
      paint(x);
      img = c;
    }
  }
  return { w, h, img, paint, painted: false };
}

export function drawSprite(ctx: Ctx, L: Layer, x: number, y: number, w = L.w, h = L.h): void {
  if (L.img) {
    ctx.drawImage(L.img, x, y, w, h);
  } else if (!L.painted) {
    L.painted = true;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w / L.w, h / L.h);
    L.paint(ctx);
    ctx.restore();
  }
}

export type Stops = readonly (readonly [number, string])[];

const grads = new Map<string, Layer>();

function gradLayer(stops: Stops, vertical: boolean): Layer {
  const key = `${vertical ? 'v' : 'h'}${stops.map(([o, c]) => `${o}:${c}`).join('|')}`;
  let L = grads.get(key);
  if (!L) {
    const len = 128;
    L = makeLayer(vertical ? 2 : len, vertical ? len : 2, (c) => {
      const g = vertical ? c.createLinearGradient(0, 0, 0, len) : c.createLinearGradient(0, 0, len, 0);
      for (const [o, col] of stops) g.addColorStop(o, col);
      c.fillStyle = g;
      c.fillRect(0, 0, vertical ? 2 : len, vertical ? len : 2);
    }, 1);
    grads.set(key, L);
  }
  return L;
}

function directGrad(ctx: Ctx, x: number, y: number, w: number, h: number, stops: Stops, vertical: boolean): void {
  const g = vertical ? ctx.createLinearGradient(0, y, 0, y + h) : ctx.createLinearGradient(x, 0, x + w, 0);
  for (const [o, col] of stops) g.addColorStop(o, col);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

/** A rectangle filled with a vertical gradient. Stops must not change every frame (use alpha for that). */
export function vgrad(ctx: Ctx, x: number, y: number, w: number, h: number, stops: Stops, alpha = 1): void {
  if (w <= 0 || h <= 0 || alpha <= 0) return;
  const L = gradLayer(stops, true);
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * alpha;
  if (L.img) ctx.drawImage(L.img, x, y, w, h);
  else directGrad(ctx, x, y, w, h, stops, true);
  ctx.globalAlpha = a;
}

/** A rectangle filled with a horizontal gradient. */
export function hgrad(ctx: Ctx, x: number, y: number, w: number, h: number, stops: Stops, alpha = 1): void {
  if (w <= 0 || h <= 0 || alpha <= 0) return;
  const L = gradLayer(stops, false);
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * alpha;
  if (L.img) ctx.drawImage(L.img, x, y, w, h);
  else directGrad(ctx, x, y, w, h, stops, false);
  ctx.globalAlpha = a;
}

/** A soft band of light or fog: transparent, color in the middle, transparent. */
export function band(ctx: Ctx, y: number, h: number, color: string, alpha: number, x = 0, w = W): void {
  vgrad(ctx, x, y, w, h, [
    [0, rgba(color, 0)],
    [0.5, rgba(color, 1)],
    [1, rgba(color, 0)],
  ], alpha);
}

const glows = new Map<string, Layer>();

/** A soft round light (additive). color = #rrggbb, alpha = strength. */
export function glow(ctx: Ctx, x: number, y: number, r: number, color: string, alpha = 1): void {
  if (r <= 0 || alpha <= 0) return;
  let L = glows.get(color);
  if (!L) {
    L = makeLayer(32, 32, (c) => {
      const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, rgba(color, 1));
      g.addColorStop(0.35, rgba(color, 0.45));
      g.addColorStop(1, rgba(color, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, 32, 32);
    });
    glows.set(color, L);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha *= Math.min(1, alpha);
  if (L.img) {
    ctx.drawImage(L.img, x - r, y - r, r * 2, r * 2);
  } else {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, 1));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
}

const beams = new Map<string, Layer>();

/** A cone of light from (x, y) in direction angle (additive). spread = half opening angle. */
export function beam(ctx: Ctx, x: number, y: number, angle: number, length: number, spread: number, color: string, alpha: number): void {
  if (alpha <= 0) return;
  let L = beams.get(color);
  if (!L) {
    L = makeLayer(128, 64, (c) => {
      const g = c.createLinearGradient(0, 0, 128, 0);
      g.addColorStop(0, rgba(color, 1));
      g.addColorStop(1, rgba(color, 0));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, 32);
      c.lineTo(128, 0);
      c.lineTo(128, 64);
      c.closePath();
      c.fill();
    });
    beams.set(color, L);
  }
  const half = Math.tan(spread) * length;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha *= Math.min(1, alpha);
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (L.img) {
    ctx.drawImage(L.img, 0, -half, length, half * 2);
  } else {
    ctx.fillStyle = rgba(color, 0.5);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(length, -half);
    ctx.lineTo(length, half);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

let vignetteLayer: Layer | null = null;

/** Darker corners, like a camera lens. */
export function vignette(ctx: Ctx, strength: number): void {
  if (!vignetteLayer) {
    vignetteLayer = makeLayer(W / 4, H / 4, (c) => {
      const g = c.createRadialGradient(W / 8, H * 0.11, 50, W / 8, H * 0.11, 160);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
      c.fillStyle = g;
      c.fillRect(0, 0, W / 4, H / 4);
    }, 1);
  }
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * strength;
  if (vignetteLayer.img) ctx.drawImage(vignetteLayer.img, 0, 0, W, H);
  ctx.globalAlpha = a;
}
