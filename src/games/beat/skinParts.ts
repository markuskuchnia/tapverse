/** Small drawing helpers shared by all Beat Rush designs (faces, lines, stars, sparkles). */
import { drawCircle, drawGlow } from '../../core/ui';

export interface Skin {
  id: string;
  name: string;
  price: number;
  /** Main body color (hex). Also used for the trail and crash particles. */
  color: string;
  /** Second color (hex): details, jet hull, trail. */
  color2: string;
}

export const INK = '#1a1a2e';

export function eye(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, look = 0.35): void {
  drawCircle(ctx, x, y, r, '#ffffff');
  drawCircle(ctx, x + r * look, y, r * 0.55, INK);
  drawCircle(ctx, x + r * look + r * 0.18, y - r * 0.22, r * 0.18, '#ffffff');
}

/** An eye that closes to a curved line while blinking. */
export function blinkEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  closed: boolean,
  look = 0.35,
  color = INK,
): void {
  if (!closed) {
    eye(ctx, x, y, r, look);
    return;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, r * 0.35);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y - r * 0.5, r * 0.8, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
}

/** True for a short moment every few seconds. seed shifts the moment. */
export function blinking(t: number, seed = 0, every = 3.2): boolean {
  return (t + seed * 1.37) % every < 0.13;
}

export function mouth(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, color = INK, width = 0): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width || Math.max(1.5, w * 0.28);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y - w * 0.55, w, Math.PI * 0.22, Math.PI * 0.78);
  ctx.stroke();
}

/** Open laughing mouth (half circle), optional tongue. */
export function openMouth(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, tongue = '#ff6f91'): void {
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.arc(x, y, w, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  drawCircle(ctx, x, y + w * 0.9, w * 0.6, tongue);
  ctx.restore();
}

export function line(ctx: CanvasRenderingContext2D, pts: number[], color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
}

export function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

/** A four-pointed twinkle with a soft glow. */
export function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color = '#ffffff', alpha = 1): void {
  if (alpha <= 0.02 || r <= 0) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, alpha);
  drawGlow(ctx, x, y, r * 1.6, color, 0.5);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
  ctx.restore();
}

/** A six-armed snowflake. */
export function snowflake(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, r * 0.22);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const c = Math.cos(a);
    const s = Math.sin(a);
    ctx.moveTo(0, 0);
    ctx.lineTo(c * r, s * r);
    // little side twigs
    const bx = c * r * 0.55;
    const by = s * r * 0.55;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a + 0.8) * r * 0.3, by + Math.sin(a + 0.8) * r * 0.3);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a - 0.8) * r * 0.3, by + Math.sin(a - 0.8) * r * 0.3);
  }
  ctx.stroke();
  ctx.restore();
}

/** A music note (eighth note). */
export function note(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.75, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.35);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + r * 0.85, y - r * 0.2);
  ctx.lineTo(x + r * 0.85, y - r * 2.6);
  ctx.quadraticCurveTo(x + r * 1.9, y - r * 2.1, x + r * 1.7, y - r * 1.3);
  ctx.stroke();
  ctx.restore();
}

/** A flame tongue pointing up from (x, y). */
export function flame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string | CanvasGradient,
  lean = 0,
): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.bezierCurveTo(x - w * 0.6, y - h * 0.45, x + lean - w * 0.15, y - h * 0.7, x + lean, y - h);
  ctx.bezierCurveTo(x + lean + w * 0.2, y - h * 0.6, x + w * 0.65, y - h * 0.4, x + w / 2, y);
  ctx.closePath();
  ctx.fill();
}
