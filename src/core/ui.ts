import { shade } from './color';
import { hash } from './math';

/** Logical game size. Everything is drawn in these units and scaled to the screen. */
export const W = 450;
export const H = 800;

const FONT_FAMILY =
  'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", system-ui, -apple-system, sans-serif';

export function font(size: number, weight = 800): string {
  return `${weight} ${size}px ${FONT_FAMILY}`;
}

export function tapHint(isTouch: boolean): string {
  return isTouch ? 'Tippen' : 'Leertaste drücken';
}

export interface TextOptions {
  size?: number;
  color?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  weight?: number;
  outline?: string;
  outlineWidth?: number;
  alpha?: number;
}

export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  o: TextOptions = {},
): void {
  ctx.save();
  ctx.font = font(o.size ?? 24, o.weight ?? 800);
  ctx.textAlign = o.align ?? 'center';
  ctx.textBaseline = o.baseline ?? 'middle';
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  if (o.outline) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = o.outlineWidth ?? 6;
    ctx.strokeStyle = o.outline;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = o.color ?? '#ffffff';
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
): void {
  if (w <= 0 || h <= 0) return;
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
}

export function drawCircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string | CanvasGradient,
): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------- buttons

export interface Button {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sub?: string;
  /** Hex color (#rrggbb). */
  color?: string;
  textColor?: string;
  size?: number;
  disabled?: boolean;
  onClick: () => void;
  /** Custom drawing instead of the default look. */
  draw?: (ctx: CanvasRenderingContext2D, b: Button) => void;
}

export function hitButton(buttons: Button[], x: number, y: number): Button | undefined {
  return buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
}

/** Calls the button under the pointer. Returns false if no button was hit. */
export function clickButtons(buttons: Button[], x: number, y: number): boolean {
  const b = hitButton(buttons, x, y);
  if (!b) return false;
  if (!b.disabled) b.onClick();
  return true;
}

export function drawButton(ctx: CanvasRenderingContext2D, b: Button): void {
  if (b.draw) {
    b.draw(ctx, b);
    return;
  }
  const color = b.disabled ? '#5a5f78' : (b.color ?? '#ffcc33');
  const r = Math.min(18, b.h / 2);
  fillRoundRect(ctx, b.x, b.y + 5, b.w, b.h, r, shade(color, -0.4));
  fillRoundRect(ctx, b.x, b.y, b.w, b.h, r, color);
  fillRoundRect(ctx, b.x + 6, b.y + 5, b.w - 12, b.h * 0.38, r * 0.7, 'rgba(255,255,255,0.2)');
  const textColor = b.textColor ?? (b.disabled ? '#c9cbe0' : '#1d1240');
  const size = b.size ?? 28;
  if (b.sub) {
    drawText(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 - 11, { size, color: textColor });
    drawText(ctx, b.sub, b.x + b.w / 2, b.y + b.h / 2 + 20, {
      size: 16,
      weight: 700,
      color: textColor,
      alpha: 0.75,
    });
  } else {
    drawText(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, { size, color: textColor });
  }
}

export function backButton(onClick: () => void): Button {
  return {
    x: 16,
    y: 18,
    w: 52,
    h: 52,
    label: '✕',
    size: 26,
    color: '#3a3360',
    textColor: '#ffffff',
    onClick,
  };
}

// ---------------------------------------------------------------- shared visuals

export function drawPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  fillRoundRect(ctx, x, y + 6, w, h, 26, 'rgba(0,0,0,0.35)');
  fillRoundRect(ctx, x, y, w, h, 26, 'rgba(24,16,64,0.92)');
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 26);
  ctx.stroke();
}

/** A spinning coin. */
export function drawCoin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  t = 0,
): void {
  const sx = Math.max(0.2, Math.abs(Math.cos(t * 3)));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, 1);
  drawCircle(ctx, 0, 0, r, '#d98e00');
  drawCircle(ctx, 0, 0, r * 0.8, '#ffd23f');
  fillRoundRect(ctx, -r * 0.18, -r * 0.45, r * 0.36, r * 0.9, r * 0.18, '#f0a800');
  drawCircle(ctx, -r * 0.35, -r * 0.35, r * 0.18, 'rgba(255,255,255,0.7)');
  ctx.restore();
}

export function drawCoinCounter(
  ctx: CanvasRenderingContext2D,
  coins: number,
  right: number,
  y: number,
): void {
  const text = String(coins);
  ctx.font = font(22);
  const w = ctx.measureText(text).width + 56;
  const x = right - w;
  fillRoundRect(ctx, x, y - 21, w, 42, 21, 'rgba(0,0,0,0.38)');
  drawCoin(ctx, x + 21, y, 12);
  drawText(ctx, text, x + 40, y + 1, { size: 22, align: 'left', color: '#ffe27a' });
}

export function drawMenuBackground(ctx: CanvasRenderingContext2D, t: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1a1052');
  g.addColorStop(1, '#4a1d73');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 18; i++) {
    const size = 14 + hash(i + 3) * 40;
    const speed = 18 + hash(i + 11) * 40;
    const x = hash(i + 29) * W;
    const y = H + 60 - ((t * speed + hash(i + 47) * (H + 120)) % (H + 120));
    const hue = Math.floor(hash(i + 71) * 360);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 0.4 * (i % 2 === 0 ? 1 : -1) + i);
    fillRoundRect(ctx, -size / 2, -size / 2, size, size, size * 0.2, `hsla(${hue}, 85%, 65%, 0.16)`);
    ctx.restore();
  }
}

export function drawLogo(ctx: CanvasRenderingContext2D, y: number, t: number, size = 64): void {
  const text = 'TAPVERSE';
  ctx.font = font(size, 900);
  const widths = text.split('').map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + (text.length - 1) * 2;
  let x = W / 2 - total / 2;
  text.split('').forEach((c, i) => {
    const hue = (i * 40 + t * 40) % 360;
    const dy = Math.sin(t * 3 + i * 0.6) * 5;
    drawText(ctx, c, x + widths[i] / 2, y + dy, {
      size,
      weight: 900,
      color: `hsl(${hue}, 90%, 66%)`,
      outline: '#140b3a',
      outlineWidth: 10,
    });
    x += widths[i] + 2;
  });
}
