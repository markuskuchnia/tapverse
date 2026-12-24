import type { AudioApi } from '../audio/types';
import { shade } from './color';
import { hash } from './math';

/** Logical game size. Everything is drawn in these units and scaled to the screen. */
export const W = 450;
export const H = 800;

const FONT_FAMILY =
  'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", system-ui, -apple-system, sans-serif';

/** Time in seconds, set by the app every frame (used for UI animations). */
let clock = 0;
let pressed: { x: number; y: number; at: number } | null = null;

export function setUiClock(t: number): void {
  clock = t;
}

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
  /** Soft colored glow behind the text. */
  glow?: string;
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
  if (o.alpha !== undefined) ctx.globalAlpha = Math.max(0, Math.min(1, o.alpha));
  if (o.outline) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = o.outlineWidth ?? 6;
    ctx.strokeStyle = o.outline;
    ctx.strokeText(text, x, y);
  }
  if (o.glow) {
    ctx.shadowColor = o.glow;
    ctx.shadowBlur = 16;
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

/** A soft radial light. */
export function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'lighter';
  drawCircle(ctx, x, y, r, g);
  ctx.restore();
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
export function clickButtons(buttons: Button[], x: number, y: number, audio?: AudioApi): boolean {
  const b = hitButton(buttons, x, y);
  if (!b) return false;
  pressed = { x: b.x, y: b.y, at: clock };
  if (b.disabled) {
    audio?.sfx('denied');
  } else {
    audio?.sfx('click');
    b.onClick();
  }
  return true;
}

/** Scale for the "pressed" animation of a button. */
export function pressScale(b: Button): number {
  if (!pressed || pressed.x !== b.x || pressed.y !== b.y) return 1;
  const k = (clock - pressed.at) / 0.18;
  return k >= 1 || k < 0 ? 1 : 1 - 0.07 * Math.sin(k * Math.PI);
}

export function drawButton(ctx: CanvasRenderingContext2D, b: Button): void {
  const s = pressScale(b);
  ctx.save();
  if (s !== 1) {
    ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
    ctx.scale(s, s);
    ctx.translate(-(b.x + b.w / 2), -(b.y + b.h / 2));
  }
  if (b.draw) {
    b.draw(ctx, b);
    ctx.restore();
    return;
  }
  const color = b.disabled ? '#5a5f78' : (b.color ?? '#ffcc33');
  const r = Math.min(20, b.h / 2);
  fillRoundRect(ctx, b.x, b.y + 6, b.w, b.h, r, shade(color, -0.45));
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  g.addColorStop(0, shade(color, 0.22));
  g.addColorStop(0.55, color);
  g.addColorStop(1, shade(color, -0.12));
  fillRoundRect(ctx, b.x, b.y, b.w, b.h, r, g);
  fillRoundRect(ctx, b.x + 7, b.y + 4, b.w - 14, b.h * 0.36, r * 0.7, 'rgba(255,255,255,0.22)');
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, b.x + 0.75, b.y + 0.75, b.w - 1.5, b.h - 1.5, r);
  ctx.stroke();
  const textColor = b.textColor ?? (b.disabled ? '#c9cbe0' : '#1d1240');
  const size = b.size ?? 28;
  if (b.sub) {
    drawText(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 - 11, { size, color: textColor });
    drawText(ctx, b.sub, b.x + b.w / 2, b.y + b.h / 2 + 20, {
      size: 15,
      weight: 700,
      color: textColor,
      alpha: 0.7,
    });
  } else {
    drawText(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, { size, color: textColor });
  }
  ctx.restore();
}

export function backButton(onClick: () => void): Button {
  return {
    x: 16,
    y: 18,
    w: 52,
    h: 52,
    label: '✕',
    size: 24,
    color: '#3a3360',
    textColor: '#ffffff',
    onClick,
  };
}

// ---------------------------------------------------------------- shared visuals

/** Frosted-glass panel. */
export function drawPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  fillRoundRect(ctx, x, y + 8, w, h, 28, 'rgba(0,0,0,0.35)');
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(52,36,120,0.94)');
  g.addColorStop(1, 'rgba(20,12,52,0.96)');
  fillRoundRect(ctx, x, y, w, h, 28, g);
  fillRoundRect(ctx, x + 10, y + 6, w - 20, 40, 20, 'rgba(255,255,255,0.06)');
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 28);
  ctx.stroke();
}

export type CoinKind = 'gold' | 'blue';

/** A spinning coin. Gold = Pixel Pilot, blue = Sky Stack. */
export function drawCoin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  t = 0,
  kind: CoinKind = 'gold',
): void {
  const sx = Math.max(0.2, Math.abs(Math.cos(t * 3)));
  const [rim, face, mark] =
    kind === 'gold' ? ['#d98e00', '#ffd23f', '#f0a800'] : ['#1f5fd1', '#5cc8ff', '#2f8de0'];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, 1);
  drawCircle(ctx, 0, 0, r, rim);
  drawCircle(ctx, 0, 0, r * 0.8, face);
  if (kind === 'gold') {
    fillRoundRect(ctx, -r * 0.18, -r * 0.45, r * 0.36, r * 0.9, r * 0.18, mark);
  } else {
    fillRoundRect(ctx, -r * 0.42, -r * 0.1, r * 0.84, r * 0.4, r * 0.08, mark);
    fillRoundRect(ctx, -r * 0.28, -r * 0.48, r * 0.56, r * 0.34, r * 0.08, mark);
  }
  drawCircle(ctx, -r * 0.35, -r * 0.35, r * 0.18, 'rgba(255,255,255,0.75)');
  ctx.restore();
}

export function drawCoinCounter(
  ctx: CanvasRenderingContext2D,
  coins: number,
  right: number,
  y: number,
  kind: CoinKind = 'gold',
): void {
  const text = String(coins);
  ctx.font = font(22);
  const w = ctx.measureText(text).width + 56;
  const x = right - w;
  fillRoundRect(ctx, x, y - 21, w, 42, 21, 'rgba(0,0,0,0.38)');
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y - 21, w, 42, 21);
  ctx.stroke();
  drawCoin(ctx, x + 21, y, 12, 0, kind);
  drawText(ctx, text, x + 40, y + 1, { size: 22, align: 'left', color: kind === 'gold' ? '#ffe27a' : '#a8e6ff' });
}

export function drawMenuBackground(ctx: CanvasRenderingContext2D, t: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#140c45');
  g.addColorStop(0.6, '#33186b');
  g.addColorStop(1, '#5a1f7a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // drifting lights
  const lights = [
    { c: 'rgba(255,90,200,0.35)', r: 260 },
    { c: 'rgba(60,180,255,0.3)', r: 300 },
    { c: 'rgba(255,200,60,0.18)', r: 220 },
  ];
  lights.forEach((l, i) => {
    const x = W / 2 + Math.sin(t * 0.25 + i * 2.1) * 170;
    const y = H / 2 + Math.cos(t * 0.2 + i * 1.7) * 280;
    drawGlow(ctx, x, y, l.r, l.c);
  });
  for (let i = 0; i < 18; i++) {
    const size = 14 + hash(i + 3) * 40;
    const speed = 18 + hash(i + 11) * 40;
    const x = hash(i + 29) * W;
    const y = H + 60 - ((t * speed + hash(i + 47) * (H + 120)) % (H + 120));
    const hue = Math.floor(hash(i + 71) * 360);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 0.4 * (i % 2 === 0 ? 1 : -1) + i);
    fillRoundRect(ctx, -size / 2, -size / 2, size, size, size * 0.22, `hsla(${hue}, 85%, 65%, 0.14)`);
    ctx.strokeStyle = `hsla(${hue}, 90%, 75%, 0.25)`;
    ctx.lineWidth = 1.5;
    roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.22);
    ctx.stroke();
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
      color: `hsl(${hue}, 95%, 68%)`,
      outline: '#140b3a',
      outlineWidth: 10,
      glow: `hsla(${hue}, 100%, 60%, 0.8)`,
    });
    x += widths[i] + 2;
  });
}
