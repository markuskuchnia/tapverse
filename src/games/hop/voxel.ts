import { hash } from '../../core/math';
import { fillRoundRect } from '../../core/ui';
import { mixHex } from './palette';

/** Lighter (amount > 0) or darker (amount < 0) hex color; returns hex, so it can be chained. */
export function tone(hex: string, amount: number): string {
  return amount < 0 ? mixHex(hex, '#000000', -amount) : mixHex(hex, '#ffffff', amount);
}

/**
 * A block in the slight 3/4 view: footprint (x, y, w, d) on the ground, height h,
 * raised by e. Darker front face, lighter top face, a thin light rim on the top edge
 * and a darker foot, so blocks read like little voxel toys.
 */
export function drawBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  top: string | CanvasGradient,
  front: string | CanvasGradient,
  r = 6,
  e = 0,
): void {
  const yy = y - e;
  fillRoundRect(ctx, x, yy + d - h - r, w, h + r, r, front);
  fillRoundRect(ctx, x, yy - h, w, d, r, top);
}

/** Like drawBox, with extra shading: rim light on the top face and a dark foot on the front face. */
export function drawBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  color: string,
  r = 6,
  e = 0,
  topLight = 0.16,
  frontDark = -0.24,
): void {
  const yy = y - e;
  const front = tone(color, frontDark);
  fillRoundRect(ctx, x, yy + d - h - r, w, h + r, r, front);
  if (h > 6) fillRoundRect(ctx, x + 1, yy + d - Math.min(5, h * 0.3), w - 2, Math.min(5, h * 0.3), Math.min(r, 3), tone(color, frontDark - 0.1));
  fillRoundRect(ctx, x, yy - h, w, d, r, tone(color, topLight));
  if (w > 10 && d > 8) fillRoundRect(ctx, x + r * 0.6, yy - h + 1.5, w - r * 1.2, 2, 1, 'rgba(255,255,255,0.32)');
}

/** Soft shadow on the ground, falling to the lower right. */
export function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, r = 8, off = 5): void {
  fillRoundRect(ctx, x + off - 1, y + off - 2, w + 4, d + 3, r + 2, 'rgba(0,0,0,0.07)');
  fillRoundRect(ctx, x + off, y + off, w, d, r, 'rgba(0,0,0,0.15)');
}

/** Scattered tiny squares (pixel texture) inside a rectangle. Deterministic by seed. */
export function speckle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  count: number,
  color: string,
  seed: number,
  size = 2,
): void {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const px = x + hash(seed + i * 3.17) * (w - size);
    const py = y + hash(seed * 1.31 + i * 7.73) * (h - size);
    ctx.fillRect(Math.round(px), Math.round(py), size, size);
  }
}

export function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2);
  ctx.fill();
}

export function poly(ctx: CanvasRenderingContext2D, pts: number[], color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fill();
}

export function stroke(ctx: CanvasRenderingContext2D, pts: number[], color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
}
