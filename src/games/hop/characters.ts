import { shade } from '../../core/color';
import { drawCircle, fillRoundRect } from '../../core/ui';

export interface Character {
  id: string;
  name: string;
  price: number;
  color: string;
}

/** All Hop Town characters. 'classic' is free. Looks only, never changes the rules. */
export const CHARACTERS: Character[] = [
  { id: 'classic', name: 'Hoppel', price: 0, color: '#fff3e4' },
  { id: 'fox', name: 'Flinki', price: 10, color: '#ff8a3d' },
  { id: 'penguin', name: 'Pingo', price: 20, color: '#2d3a5c' },
  { id: 'frog', name: 'Quaki', price: 30, color: '#5bcf5a' },
  { id: 'panda', name: 'Bambus', price: 40, color: '#f6f6f6' },
  { id: 'cat', name: 'Mauz', price: 50, color: '#a3acbd' },
  { id: 'bee', name: 'Summsi', price: 60, color: '#ffd23f' },
  { id: 'hedgehog', name: 'Stachel', price: 75, color: '#b07a48' },
  { id: 'robot', name: 'Robo', price: 90, color: '#a9b7c6' },
  { id: 'owl', name: 'Uhu', price: 110, color: '#8f6fa6' },
  { id: 'ghost', name: 'Buh', price: 130, color: '#eef3ff' },
  { id: 'dino', name: 'Rexi', price: 150, color: '#3fcf8e' },
  { id: 'knight', name: 'Sir Hops', price: 175, color: '#c3ccd8' },
  { id: 'alien', name: 'Blip', price: 200, color: '#9cff57' },
  { id: 'astronaut', name: 'Kosmo', price: 250, color: '#f2f5fa' },
  { id: 'gold', name: 'Goldhase', price: 300, color: '#ffc93d' },
];

export function findCharacter(id: string): Character {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

export type Facing = 'up' | 'down' | 'left' | 'right';

export interface CharOpts {
  t?: number;
  facing?: Facing;
  /** > 0 squashed (landing), < 0 stretched (take-off). */
  squash?: number;
  /** Height above the ground (hop arc). */
  lift?: number;
  alpha?: number;
  /** Flattened by a car. */
  flat?: boolean;
  /** Eyes closed (blinking). */
  blink?: boolean;
}

interface Geo {
  w: number;
  d: number;
  h: number;
  /** Back edge of the top face. */
  top: number;
  /** Top edge of the front face. */
  front: number;
  bottom: number;
  /** Pupil shift for the looking direction. */
  lx: number;
  ly: number;
  blink: boolean;
}

function eye(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, g: Geo, pupil = '#1b1d2e'): void {
  if (g.blink) {
    line(ctx, x - r * 0.9, y + 0.5, x + r * 0.9, y + 0.5, '#1b1d2e', 1.6);
    return;
  }
  drawCircle(ctx, x, y, r, '#ffffff');
  drawCircle(ctx, x + g.lx * r * 0.35, y + g.ly * r * 0.35, r * 0.58, pupil);
  drawCircle(ctx, x + g.lx * r * 0.35 - r * 0.22, y + g.ly * r * 0.35 - r * 0.25, r * 0.2, '#ffffff');
}

function eyes(ctx: CanvasRenderingContext2D, g: Geo, y: number, spread = 0.22, r = 3.6, pupil?: string): void {
  const sx = g.lx * 2.5;
  eye(ctx, -g.w * spread + sx, y, r, g, pupil);
  eye(ctx, g.w * spread + sx, y, r, g, pupil);
}

function cheeks(ctx: CanvasRenderingContext2D, g: Geo, y: number): void {
  drawCircle(ctx, -g.w * 0.36 + g.lx * 2, y, 2.6, 'rgba(255,110,140,0.45)');
  drawCircle(ctx, g.w * 0.36 + g.lx * 2, y, 2.6, 'rgba(255,110,140,0.45)');
}

function tri(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, c: string): void {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.closePath();
  ctx.fill();
}

function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, c: string, w: number): void {
  ctx.strokeStyle = c;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function smile(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c = '#1b1d2e'): void {
  ctx.strokeStyle = c;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y - r, r, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
}

/** Side tail that wags. */
function tail(ctx: CanvasRenderingContext2D, g: Geo, t: number, color: string, tip?: string, len = 10): void {
  const wag = Math.sin(t * 8) * 2;
  const x = g.w / 2 - 2;
  const y = g.front + g.h * 0.35;
  fillRoundRect(ctx, x, y - 3 + wag, len, 7, 3.5, shade(color, -0.1));
  if (tip) fillRoundRect(ctx, x + len - 5, y - 3 + wag, 5, 7, 3, tip);
}

/** Draws a block body: darker front face, lighter top face. */
function body(ctx: CanvasRenderingContext2D, g: Geo, color: string, top = shade(color, 0.16), r = 7): void {
  fillRoundRect(ctx, -g.w / 2, g.front - r, g.w, g.h + r, r, shade(color, -0.2));
  const fg = ctx.createLinearGradient(0, g.front, 0, g.bottom);
  fg.addColorStop(0, color);
  fg.addColorStop(1, shade(color, -0.16));
  fillRoundRect(ctx, -g.w / 2 + 1, g.front, g.w - 2, g.h - 2, r - 1, fg);
  fillRoundRect(ctx, -g.w / 2, g.top, g.w, g.d, r, top);
  fillRoundRect(ctx, -g.w / 2 + 4, g.top + 3, g.w * 0.45, 4, 2, 'rgba(255,255,255,0.35)');
}

/**
 * Draws a character standing at x/y (center of its footprint on the ground).
 * scale 1 is the in-game size (32 px wide).
 */
export function drawCharacter(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, scale: number, o: CharOpts = {}): void {
  const ch = findCharacter(id);
  const t = o.t ?? 0;
  const lift = o.lift ?? 0;
  const sq = o.flat ? 2.6 : (o.squash ?? 0);
  const facing = o.facing ?? 'down';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (o.alpha !== undefined) ctx.globalAlpha = Math.max(0, Math.min(1, o.alpha));

  // soft shadow, smaller while in the air
  const sh = 1 - Math.min(0.45, lift / 40);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 18 * sh, 8 * sh, 0, 0, Math.PI * 2);
  ctx.fill();

  let float = 0;
  if (ch.id === 'ghost') float = 4 + Math.sin(t * 3) * 2;
  ctx.translate(0, -lift - float);
  const w = 32 * (1 + 0.16 * sq);
  const h = Math.max(5, 26 * (1 - 0.28 * sq));
  const d = 18;
  const g: Geo = {
    w,
    d,
    h,
    top: d / 2 - h - d,
    front: d / 2 - h,
    bottom: d / 2,
    lx: facing === 'left' ? -1 : facing === 'right' ? 1 : 0,
    ly: facing === 'up' ? -1 : facing === 'down' ? 0.4 : 0,
    blink: o.blink === true && !o.flat,
  };
  const c = ch.color;
  const fy = g.front + g.h * 0.36; // eye line on the front face

  // ---------------------------------------------------------- behind / on top (before the body)
  switch (ch.id) {
    case 'classic':
    case 'gold': {
      const ear = ch.id === 'gold' ? '#ffd86b' : '#ffffff';
      const flop = Math.sin(t * 5) * 1.5;
      for (const s of [-1, 1]) {
        fillRoundRect(ctx, s * 7 - 4, g.top - 14 + (s > 0 ? flop : 0), 8, 22, 4, shade(ear, -0.08));
        fillRoundRect(ctx, s * 7 - 2, g.top - 11 + (s > 0 ? flop : 0), 4, 15, 2, ch.id === 'gold' ? '#ffb02e' : '#ffb3c6');
      }
      break;
    }
    case 'fox':
      tail(ctx, g, t, c, '#ffffff', 13);
      for (const s of [-1, 1]) {
        tri(ctx, s * 13, g.top + 6, s * 4, g.top + 6, s * 10, g.top - 9, shade(c, -0.05));
        tri(ctx, s * 11, g.top + 5, s * 6, g.top + 5, s * 10, g.top - 3, '#3a2418');
      }
      break;
    case 'cat':
      tail(ctx, g, t, c, shade(c, -0.3), 12);
      for (const s of [-1, 1]) {
        tri(ctx, s * 14, g.top + 6, s * 4, g.top + 6, s * 11, g.top - 8, shade(c, -0.05));
        tri(ctx, s * 12, g.top + 5, s * 7, g.top + 5, s * 11, g.top - 3, '#ffb3c6');
      }
      break;
    case 'panda':
      drawCircle(ctx, -11, g.top + 3, 6, '#22232b');
      drawCircle(ctx, 11, g.top + 3, 6, '#22232b');
      break;
    case 'robot': {
      line(ctx, 0, g.top + 6, 0, g.top - 8, '#6b7787', 2);
      const blink = 0.5 + 0.5 * Math.sin(t * 6);
      drawCircle(ctx, 0, g.top - 10, 3.5, `rgba(255,${Math.floor(70 + 90 * blink)},90,1)`);
      break;
    }
    case 'dino':
      tail(ctx, g, t * 0.6, c, undefined, 11);
      break;
    case 'alien':
      for (const s of [-1, 1]) {
        line(ctx, s * 6, g.top + 6, s * 10, g.top - 8, '#5fb82e', 2);
        drawCircle(ctx, s * 10, g.top - 9, 3.2, '#e8ff7a');
      }
      break;
    case 'owl':
      for (const s of [-1, 1]) tri(ctx, s * 15, g.top + 5, s * 6, g.top + 5, s * 14, g.top - 8, shade(c, -0.2));
      break;
    case 'astronaut':
      fillRoundRect(ctx, -g.w / 2 - 4, g.front - 4, 6, g.h * 0.8, 3, '#c9d2de');
      fillRoundRect(ctx, g.w / 2 - 2, g.front - 4, 6, g.h * 0.8, 3, '#c9d2de');
      break;
    case 'bee': {
      const flap = Math.abs(Math.sin(t * 30)) * 0.6 + 0.4;
      ctx.fillStyle = 'rgba(220,240,255,0.75)';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(s * 12, g.top - 2, 9, 6 * flap, s * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }

  // ---------------------------------------------------------- body
  if (ch.id === 'ghost') {
    ctx.globalAlpha *= 0.9;
    body(ctx, g, c, '#ffffff', 9);
    for (let i = 0; i < 4; i++) {
      const bx = -g.w / 2 + 4 + i * (g.w - 8) / 3;
      drawCircle(ctx, bx, g.bottom - 1 + Math.sin(t * 6 + i) * 1.2, 4.2, shade(c, -0.16));
    }
  } else if (ch.id === 'gold') {
    body(ctx, g, c, '#ffe27a');
  } else {
    body(ctx, g, c);
  }

  // ---------------------------------------------------------- top face details
  switch (ch.id) {
    case 'frog':
      for (const s of [-1, 1]) {
        drawCircle(ctx, s * 8, g.top + 4, 6.5, shade(c, 0.1));
        eye(ctx, s * 8 + g.lx * 1.5, g.top + 2, 4.5, g);
      }
      break;
    case 'dino':
      for (let i = 0; i < 4; i++) tri(ctx, -3, g.top + 4 + i * 5, 3, g.top + 4 + i * 5, 0, g.top - 3 + i * 5, '#ff9f43');
      break;
    case 'hedgehog':
      for (let r = 0; r < 3; r++) {
        for (let i = 0; i < 5; i++) {
          const sx = -12 + i * 6 + (r % 2) * 3;
          const sy = g.top + 4 + r * 6;
          tri(ctx, sx - 3, sy + 3, sx + 3, sy + 3, sx, sy - 6, r % 2 ? '#5a3a20' : '#6e4728');
        }
      }
      break;
    case 'cat':
      for (let i = 0; i < 3; i++) fillRoundRect(ctx, -9 + i * 7, g.top + 4, 3, g.d - 8, 1.5, shade(c, -0.22));
      break;
    case 'bee':
      for (let i = 0; i < 2; i++) fillRoundRect(ctx, -g.w / 2, g.top + 6 + i * 7, g.w, 3.5, 1.5, '#2a2320');
      break;
    case 'knight': {
      const wave = Math.sin(t * 6) * 1.5;
      fillRoundRect(ctx, -3, g.top - 10 + wave, 6, 18, 3, '#ff4d5e');
      fillRoundRect(ctx, -2, g.top - 12 + wave, 9, 6, 3, '#ff7a86');
      break;
    }
    case 'penguin':
      fillRoundRect(ctx, -g.w / 2 + 3, g.top + 2, g.w - 6, g.d - 4, 6, shade(c, 0.08));
      break;
    case 'gold': {
      const k = (t * 1.5) % 3;
      if (k < 1) {
        const sx = -10 + k * 22;
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(sx - 0.8, g.top + 2, 1.6, 9);
        ctx.fillRect(sx - 4.5, g.top + 5.7, 9, 1.6);
      }
      break;
    }
  }

  // ---------------------------------------------------------- front face (the face)
  switch (ch.id) {
    case 'classic':
    case 'gold':
      eyes(ctx, g, fy, 0.22, 3.6);
      drawCircle(ctx, g.lx * 2.5, fy + 5, 2, '#ff7a9a');
      cheeks(ctx, g, fy + 6);
      break;
    case 'fox':
      fillRoundRect(ctx, -9 + g.lx * 2, fy + 2, 18, g.bottom - fy - 4, 5, '#fff4e8');
      eyes(ctx, g, fy, 0.24, 3.4);
      drawCircle(ctx, g.lx * 2.5, fy + 5, 2.2, '#2a1a12');
      break;
    case 'penguin':
      fillRoundRect(ctx, -10 + g.lx * 2, g.front + 2, 20, g.h - 4, 8, '#ffffff');
      eyes(ctx, g, fy, 0.17, 3.2);
      tri(ctx, -3 + g.lx * 3, fy + 4, 3 + g.lx * 3, fy + 4, g.lx * 3, fy + 9, '#ff9f1c');
      fillRoundRect(ctx, -11, g.bottom - 3, 8, 4, 2, '#ff9f1c');
      fillRoundRect(ctx, 3, g.bottom - 3, 8, 4, 2, '#ff9f1c');
      break;
    case 'frog':
      smile(ctx, g.lx * 2.5, fy + 6, 7);
      cheeks(ctx, g, fy + 3);
      break;
    case 'panda':
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#22232b';
        ctx.beginPath();
        ctx.ellipse(s * 7 + g.lx * 2.5, fy, 5.5, 4.5, s * -0.4, 0, Math.PI * 2);
        ctx.fill();
        eye(ctx, s * 7 + g.lx * 2.5, fy, 2.4, g);
      }
      drawCircle(ctx, g.lx * 2.5, fy + 6, 1.8, '#22232b');
      fillRoundRect(ctx, -g.w / 2 + 1, g.bottom - 6, g.w - 2, 5, 3, '#22232b');
      break;
    case 'cat':
      eyes(ctx, g, fy, 0.22, 3.4, '#2f6b2a');
      drawCircle(ctx, g.lx * 2.5, fy + 5, 1.6, '#ff8fab');
      for (const s of [-1, 1]) {
        line(ctx, s * 5 + g.lx * 2.5, fy + 6, s * 15 + g.lx * 2.5, fy + 4, 'rgba(40,40,50,0.6)', 0.8);
        line(ctx, s * 5 + g.lx * 2.5, fy + 7, s * 15 + g.lx * 2.5, fy + 8, 'rgba(40,40,50,0.6)', 0.8);
      }
      break;
    case 'bee':
      fillRoundRect(ctx, -g.w / 2 + 1, fy + 5, g.w - 2, 4, 2, '#2a2320');
      eyes(ctx, g, fy - 1, 0.22, 3.4);
      line(ctx, -5, g.top + 1, -8, g.top - 7, '#2a2320', 1.5);
      line(ctx, 5, g.top + 1, 8, g.top - 7, '#2a2320', 1.5);
      break;
    case 'hedgehog':
      fillRoundRect(ctx, -11 + g.lx * 2, g.front + 2, 22, g.h - 5, 7, '#f1d3a8');
      eyes(ctx, g, fy, 0.16, 2.8);
      drawCircle(ctx, g.lx * 3, fy + 5, 2.4, '#2a1a12');
      break;
    case 'robot': {
      fillRoundRect(ctx, -g.w / 2 + 3, fy - 5, g.w - 6, 10, 4, '#1d2533');
      const scan = Math.sin(t * 3) * 4 + g.lx * 3;
      drawCircle(ctx, -6 + scan, fy, 2.6, '#4dfcff');
      drawCircle(ctx, 6 + scan, fy, 2.6, '#4dfcff');
      for (const s of [-1, 1]) drawCircle(ctx, s * (g.w / 2 - 4), g.bottom - 5, 1.4, '#6b7787');
      fillRoundRect(ctx, -5, fy + 7, 10, 2, 1, '#6b7787');
      break;
    }
    case 'owl':
      fillRoundRect(ctx, -12, g.front + 1, 24, g.h - 4, 9, shade(c, 0.35));
      for (const s of [-1, 1]) {
        drawCircle(ctx, s * 6 + g.lx * 2, fy, 5.5, '#ffb02e');
        eye(ctx, s * 6 + g.lx * 2, fy, 4, g);
      }
      tri(ctx, -2 + g.lx * 2, fy + 4, 2 + g.lx * 2, fy + 4, g.lx * 2, fy + 9, '#ffb02e');
      break;
    case 'ghost':
      ctx.fillStyle = '#26284a';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(s * 6 + g.lx * 3, fy - 1 + g.ly, 2.8, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      drawCircle(ctx, g.lx * 3, fy + 6, 2.4 + Math.sin(t * 4) * 0.6, '#26284a');
      break;
    case 'dino':
      eyes(ctx, g, fy - 1, 0.24, 3.4);
      for (let i = 0; i < 4; i++) tri(ctx, -7 + i * 4.5, fy + 6, -4 + i * 4.5, fy + 6, -5.5 + i * 4.5, fy + 9, '#ffffff');
      break;
    case 'knight':
      fillRoundRect(ctx, -g.w / 2 + 4, fy - 3, g.w - 8, 5, 2, '#1f2430');
      for (let i = 0; i < 3; i++) drawCircle(ctx, -6 + i * 6, fy + 7, 1.2, '#1f2430');
      fillRoundRect(ctx, -g.w / 2 + 1, g.bottom - 4, g.w - 2, 3, 1.5, '#ffcf4d');
      break;
    case 'alien':
      eye(ctx, -9 + g.lx * 2.5, fy + 1, 3, g);
      eye(ctx, g.lx * 2.5, fy - 2, 3.8, g);
      eye(ctx, 9 + g.lx * 2.5, fy + 1, 3, g);
      smile(ctx, g.lx * 2.5, fy + 8, 4);
      break;
    case 'astronaut': {
      const vg = ctx.createLinearGradient(0, g.front + 2, 0, g.bottom - 4);
      vg.addColorStop(0, '#2b3f7a');
      vg.addColorStop(1, '#0f1733');
      fillRoundRect(ctx, -g.w / 2 + 4, g.front + 2, g.w - 8, g.h * 0.62, 7, vg);
      fillRoundRect(ctx, -g.w / 2 + 7, g.front + 4, 7, 4, 2, 'rgba(255,255,255,0.6)');
      drawCircle(ctx, -4 + g.lx * 3, fy, 1.6, '#8fe3ff');
      drawCircle(ctx, 4 + g.lx * 3, fy, 1.6, '#8fe3ff');
      break;
    }
  }
  ctx.restore();
}
