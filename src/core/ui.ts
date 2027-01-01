import type { AudioApi } from '../audio/types';
import { shade } from './color';
import { hash } from './math';

/** Logical game size. Everything is drawn in these units and scaled to the screen. */
export const W = 450;
export const H = 800;

/** Colors of the "Midnight Aurora" look of the menus. */
export const THEME = {
  ink: '#06101c',
  deep: '#0a1a2b',
  surface: '#16263a',
  surfaceOff: '#101b2a',
  text: '#eaf6ff',
  textSoft: '#9fb8cc',
  teal: '#2ee6c5',
  sky: '#3fb0ff',
  lime: '#c4ff4d',
  coral: '#ff7a6b',
} as const;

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
  const textColor = b.textColor ?? (b.disabled ? '#c9cbe0' : '#0b1a2a');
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
    color: THEME.surface,
    textColor: '#ffffff',
    onClick,
  };
}

// ---------------------------------------------------------------- shared visuals

/**
 * Glass card of the menus: dark frosted glass, tinted with the accent color.
 * strong = highlighted (glow and brighter border).
 */
export function drawGlassCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  accent: string,
  strong = false,
): void {
  if (strong) {
    ctx.save();
    ctx.shadowColor = accent;
    ctx.shadowBlur = 28;
    fillRoundRect(ctx, x, y, w, h, r, 'rgba(6,16,28,0.9)');
    ctx.restore();
  } else {
    fillRoundRect(ctx, x, y + 6, w, h, r, 'rgba(0,0,0,0.35)');
  }
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, shade(accent, -0.55));
  g.addColorStop(0.5, 'rgba(14,30,48,0.92)');
  g.addColorStop(1, 'rgba(8,18,32,0.95)');
  fillRoundRect(ctx, x, y, w, h, r, g);
  const sheen = ctx.createLinearGradient(0, y, 0, y + h * 0.5);
  sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  fillRoundRect(ctx, x, y, w, h * 0.5, r, sheen);
  const border = ctx.createLinearGradient(x, y, x + w, y + h);
  border.addColorStop(0, strong ? accent : shade(accent, -0.1));
  border.addColorStop(1, 'rgba(255,255,255,0.08)');
  ctx.strokeStyle = border;
  ctx.lineWidth = strong ? 2.5 : 1.5;
  roundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r);
  ctx.stroke();
}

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
  g.addColorStop(0, 'rgba(26,48,74,0.95)');
  g.addColorStop(1, 'rgba(8,18,32,0.97)');
  fillRoundRect(ctx, x, y, w, h, 28, g);
  fillRoundRect(ctx, x + 10, y + 6, w - 20, 40, 20, 'rgba(255,255,255,0.06)');
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 28);
  ctx.stroke();
}

/**
 * Every game has its own coins: gold = Pixel Pilot, blue = Sky Stack, pink = Beat Rush,
 * orange = Spin Drop, green = Hop Town, red = Rico Shot, silver = Street Dash, bronze = Slam Hop,
 * cyan (türkis) = Kick Flick, violet (lila) = Nose Up.
 */
export type CoinKind = 'gold' | 'blue' | 'pink' | 'orange' | 'green' | 'red' | 'silver' | 'bronze' | 'cyan' | 'violet';

const COIN_COLORS: Record<CoinKind, { rim: string; face: string; mark: string; text: string }> = {
  gold: { rim: '#d98e00', face: '#ffd23f', mark: '#f0a800', text: '#ffe27a' },
  blue: { rim: '#1f5fd1', face: '#5cc8ff', mark: '#2f8de0', text: '#a8e6ff' },
  pink: { rim: '#c2187a', face: '#ff6bcf', mark: '#e0349f', text: '#ffb8ea' },
  orange: { rim: '#c94f0c', face: '#ffa13d', mark: '#e8701c', text: '#ffcf9e' },
  green: { rim: '#17904a', face: '#6cf08f', mark: '#27b85a', text: '#b8ffca' },
  red: { rim: '#b3122e', face: '#ff4d5e', mark: '#d9243d', text: '#ffb1b9' },
  silver: { rim: '#7d8ea3', face: '#e4edf7', mark: '#a9b9cc', text: '#e8f1fb' },
  bronze: { rim: '#8a4b1c', face: '#e0955a', mark: '#b86a32', text: '#f5c9a0' },
  cyan: { rim: '#0e8f8a', face: '#4ff0e0', mark: '#14b8ac', text: '#a8fff5' },
  violet: { rim: '#6a2fd0', face: '#b88cff', mark: '#8a4ff0', text: '#dcc8ff' },
};

/** Text color that matches a coin kind (for prices and counters). */
export function coinTextColor(kind: CoinKind): string {
  return COIN_COLORS[kind].text;
}

/** A spinning coin. */
export function drawCoin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  t = 0,
  kind: CoinKind = 'gold',
): void {
  const sx = Math.max(0.2, Math.abs(Math.cos(t * 3)));
  const { rim, face, mark } = COIN_COLORS[kind];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, 1);
  drawCircle(ctx, 0, 0, r, rim);
  drawCircle(ctx, 0, 0, r * 0.8, face);
  ctx.fillStyle = mark;
  switch (kind) {
    case 'gold':
      fillRoundRect(ctx, -r * 0.18, -r * 0.45, r * 0.36, r * 0.9, r * 0.18, mark);
      break;
    case 'blue':
      fillRoundRect(ctx, -r * 0.42, -r * 0.1, r * 0.84, r * 0.4, r * 0.08, mark);
      fillRoundRect(ctx, -r * 0.28, -r * 0.48, r * 0.56, r * 0.34, r * 0.08, mark);
      break;
    case 'pink': {
      // a lightning bolt
      ctx.beginPath();
      ctx.moveTo(r * 0.12, -r * 0.55);
      ctx.lineTo(-r * 0.3, r * 0.08);
      ctx.lineTo(-r * 0.02, r * 0.08);
      ctx.lineTo(-r * 0.14, r * 0.55);
      ctx.lineTo(r * 0.3, -r * 0.1);
      ctx.lineTo(r * 0.02, -r * 0.1);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'orange':
      // a spiral ring
      ctx.strokeStyle = mark;
      ctx.lineWidth = r * 0.18;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.4, 0.3, Math.PI * 1.75);
      ctx.stroke();
      drawCircle(ctx, 0, 0, r * 0.14, mark);
      break;
    case 'green':
      // a clover leaf
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        drawCircle(ctx, Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22, r * 0.22, mark);
      }
      break;
    case 'red':
      // a crosshair
      ctx.strokeStyle = mark;
      ctx.lineWidth = r * 0.14;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
      ctx.moveTo(-r * 0.6, 0);
      ctx.lineTo(r * 0.6, 0);
      ctx.moveTo(0, -r * 0.6);
      ctx.lineTo(0, r * 0.6);
      ctx.stroke();
      break;
    case 'silver':
      // a speed arrow
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 0.4);
      ctx.lineTo(r * 0.05, -r * 0.4);
      ctx.lineTo(r * 0.5, 0);
      ctx.lineTo(r * 0.05, r * 0.4);
      ctx.lineTo(-r * 0.45, r * 0.4);
      ctx.lineTo(-r * 0.05, 0);
      ctx.closePath();
      ctx.fill();
      break;
    case 'bronze':
      // a basketball: ring with its seams
      ctx.strokeStyle = mark;
      ctx.lineWidth = r * 0.13;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
      ctx.moveTo(-r * 0.5, 0);
      ctx.lineTo(r * 0.5, 0);
      ctx.moveTo(0, -r * 0.5);
      ctx.lineTo(0, r * 0.5);
      ctx.moveTo(-r * 0.3, -r * 0.4);
      ctx.quadraticCurveTo(-r * 0.08, 0, -r * 0.3, r * 0.4);
      ctx.moveTo(r * 0.3, -r * 0.4);
      ctx.quadraticCurveTo(r * 0.08, 0, r * 0.3, r * 0.4);
      ctx.stroke();
      break;
    case 'violet':
      // two chevrons pointing up (jump higher!)
      ctx.strokeStyle = mark;
      ctx.lineWidth = r * 0.18;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, -r * 0.02);
      ctx.lineTo(0, -r * 0.4);
      ctx.lineTo(r * 0.38, -r * 0.02);
      ctx.moveTo(-r * 0.38, r * 0.36);
      ctx.lineTo(0, -r * 0.02);
      ctx.lineTo(r * 0.38, r * 0.36);
      ctx.stroke();
      break;
    case 'cyan': {
      // a football: a pentagon with five spokes
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        ctx.lineTo(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = mark;
      ctx.lineWidth = r * 0.12;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        ctx.moveTo(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24);
        ctx.lineTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
      }
      ctx.stroke();
      break;
    }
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
  format: (n: number) => string = String,
): void {
  const text = format(coins);
  ctx.font = font(22);
  const w = ctx.measureText(text).width + 56;
  const x = right - w;
  fillRoundRect(ctx, x, y - 21, w, 42, 21, 'rgba(0,0,0,0.38)');
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y - 21, w, 42, 21);
  ctx.stroke();
  drawCoin(ctx, x + 21, y, 12, 0, kind);
  drawText(ctx, text, x + 40, y + 1, { size: 22, align: 'left', color: coinTextColor(kind) });
}

// Pre-rendered sprites make the animated menu background cheap on tablets.
// Without a DOM (tests) everything is drawn directly instead.
const spriteCache = new Map<string, HTMLCanvasElement | null>();

function sprite(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  if (spriteCache.has(key)) return spriteCache.get(key) ?? null;
  let canvas: HTMLCanvasElement | null = null;
  if (typeof document !== 'undefined') {
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    if (c) paint(c);
    else canvas = null;
  }
  spriteCache.set(key, canvas);
  return canvas;
}

function ribbonSprite([r, g, b]: number[]): HTMLCanvasElement | null {
  return sprite(`ribbon:${r},${g},${b}`, 2, 128, (c) => {
    const band = c.createLinearGradient(0, 0, 0, 128);
    band.addColorStop(0, `rgba(${r},${g},${b},0)`);
    band.addColorStop(0.75, `rgba(${r},${g},${b},0.16)`);
    band.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = band;
    c.fillRect(0, 0, 2, 128);
  });
}

/** Like drawGlow, but with a cached sprite. rgb as 'r,g,b'. */
function menuGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, alpha: number): void {
  const img = sprite(`glow:${rgb}`, 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, `rgba(${rgb},1)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  if (!img) {
    drawGlow(ctx, x, y, r, `rgba(${rgb},${alpha})`);
    return;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** Menu background "Midnight Aurora": night sky with slowly waving northern lights. */
export function drawMenuBackground(ctx: CanvasRenderingContext2D, t: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#040a14');
  g.addColorStop(0.55, '#0a1a2b');
  g.addColorStop(1, '#062a2e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // soft color pools
  menuGlow(ctx, W * 0.15 + Math.sin(t * 0.21) * 60, 140 + Math.cos(t * 0.17) * 40, 300, '46,230,197', 0.16);
  menuGlow(ctx, W * 0.9 + Math.sin(t * 0.18 + 2) * 50, 420 + Math.cos(t * 0.2) * 80, 320, '63,176,255', 0.14);
  menuGlow(ctx, W * 0.4 + Math.sin(t * 0.15 + 4) * 90, H - 60, 280, '255,122,107', 0.1);

  // stars
  for (let i = 0; i < 70; i++) {
    const x = hash(i * 7 + 1) * W;
    const y = hash(i * 7 + 2) * H * 0.85;
    const a = 0.25 + 0.6 * Math.abs(Math.sin(t * (0.6 + hash(i) * 1.4) + i));
    drawCircle(ctx, x, y, 0.6 + hash(i * 7 + 3) * 1.2, `rgba(220,240,255,${a})`);
  }

  // northern light ribbons
  const ribbons = [
    { y: 210, amp: 46, color: [46, 230, 197], speed: 0.35, width: 120 },
    { y: 300, amp: 60, color: [63, 176, 255], speed: 0.27, width: 150 },
    { y: 250, amp: 36, color: [196, 255, 77], speed: 0.45, width: 70 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [k, r] of ribbons.entries()) {
    const [cr, cg, cb] = r.color;
    const sprite = ribbonSprite(r.color);
    const step = sprite ? 6 : 5;
    for (let x = -10; x <= W + 10; x += step) {
      const wave =
        Math.sin(x * 0.012 + t * r.speed + k * 1.7) * r.amp + Math.sin(x * 0.027 - t * r.speed * 0.7 + k) * r.amp * 0.4;
      const top = r.y + wave - r.width;
      const strength = 0.55 + 0.45 * Math.sin(x * 0.02 + t * 0.8 + k * 2);
      if (sprite) {
        ctx.globalAlpha = strength;
        ctx.drawImage(sprite, x, top, step, r.width);
        continue;
      }
      const band = ctx.createLinearGradient(0, top, 0, top + r.width);
      band.addColorStop(0, `rgba(${cr},${cg},${cb},0)`);
      band.addColorStop(0.75, `rgba(${cr},${cg},${cb},${0.16 * strength})`);
      band.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      ctx.fillStyle = band;
      ctx.fillRect(x, top, step, r.width);
    }
  }
  ctx.restore();

  // rising light particles
  for (let i = 0; i < 26; i++) {
    const speed = 12 + hash(i + 11) * 26;
    const x = hash(i + 29) * W + Math.sin(t * 0.5 + i) * 12;
    const y = H + 20 - ((t * speed + hash(i + 47) * (H + 40)) % (H + 40));
    const c = i % 3 === 0 ? '196,255,77' : i % 3 === 1 ? '46,230,197' : '63,176,255';
    menuGlow(ctx, x, y, 8 + hash(i + 5) * 6, c, 0.5);
    drawCircle(ctx, x, y, 1.4, `rgba(${c},0.95)`);
  }

  // perspective grid floor
  ctx.save();
  const horizon = H - 150;
  const floor = ctx.createLinearGradient(0, horizon, 0, H);
  floor.addColorStop(0, 'rgba(46,230,197,0)');
  floor.addColorStop(1, 'rgba(46,230,197,0.22)');
  ctx.strokeStyle = floor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -10; i <= 10; i++) {
    ctx.moveTo(W / 2 + i * 14, horizon);
    ctx.lineTo(W / 2 + i * 120, H);
  }
  for (let i = 0; i < 7; i++) {
    const k = (i + ((t * 0.4) % 1)) / 7;
    const y = horizon + (H - horizon) * k * k;
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  ctx.restore();
}

/** The TAPVERSE logo: white letters with a moving aurora gradient and soft glow. */
export function drawLogo(ctx: CanvasRenderingContext2D, y: number, t: number, size = 64): void {
  const text = 'TAPVERSE';
  ctx.save();
  ctx.font = font(size, 900);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(text).width;
  const shift = Math.sin(t * 0.6) * width * 0.35;
  const grad = ctx.createLinearGradient(W / 2 - width / 2 + shift, 0, W / 2 + width / 2 + shift, 0);
  grad.addColorStop(0, THEME.teal);
  grad.addColorStop(0.35, '#ffffff');
  grad.addColorStop(0.65, THEME.sky);
  grad.addColorStop(1, THEME.lime);
  // glow
  ctx.shadowColor = 'rgba(46,230,197,0.7)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = grad;
  ctx.fillText(text, W / 2, y);
  ctx.shadowBlur = 0;
  // crisp top layer with a light sweep
  ctx.fillText(text, W / 2, y);
  const sweep = ((t * 0.35) % 1.6) - 0.3;
  const shine = ctx.createLinearGradient(W / 2 - width / 2, 0, W / 2 + width / 2, 0);
  const at = Math.max(0, Math.min(1, sweep));
  shine.addColorStop(Math.max(0, at - 0.08), 'rgba(255,255,255,0)');
  shine.addColorStop(at, 'rgba(255,255,255,0.85)');
  shine.addColorStop(Math.min(1, at + 0.08), 'rgba(255,255,255,0)');
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = shine;
  ctx.fillText(text, W / 2, y);
  ctx.restore();
}
