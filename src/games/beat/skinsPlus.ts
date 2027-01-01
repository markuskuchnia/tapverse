/**
 * The 25 designs of the big update (50 to 700 pink coins). Each one has its own body paint,
 * face and extras; the expensive ones get an animated aura that shows in every mode.
 *
 * Layers of a design (all optional except paint and face):
 * - aura:  glow and particles behind the figure, not turning with it
 * - back:  things behind the body that turn with it (ears, fins, flames)
 * - paint: the body surface, also used for the jet hull, the arrow and the ball
 * - face:  face and accessories on the body
 * - front: particles in front of the figure (e.g. the front half of an orbit)
 */
import { shade } from '../../core/color';
import { hash } from '../../core/math';
import { drawCircle, drawGlow, fillRoundRect, roundRect } from '../../core/ui';
import {
  INK,
  blinkEye,
  blinking,
  eye,
  flame,
  line,
  mouth,
  note,
  openMouth,
  snowflake,
  sparkle,
  star,
  type Skin,
} from './skinParts';

type Ctx = CanvasRenderingContext2D;
export type BodyShape = 'round' | 'soft' | 'sharp' | 'gem';

export interface SkinArt {
  shape?: BodyShape;
  /** Shiny stripe on the top left of the body (default on). */
  sheen?: boolean;
  /** See-through body (0..1), may flicker. */
  alpha?(t: number): number;
  /** Fills the rectangle w × h around 0/0 (already clipped to the body). u = size of one pattern unit. */
  paint(ctx: Ctx, w: number, h: number, u: number, t: number, pulse: number): void;
  back?(ctx: Ctx, s: number, t: number, pulse: number): void;
  face(ctx: Ctx, s: number, t: number, pulse: number): void;
  /** r = half the size of the figure (or of the craft in other modes). */
  aura?(ctx: Ctx, r: number, t: number, pulse: number): void;
  front?(ctx: Ctx, r: number, t: number, pulse: number): void;
  /** Wing colors: inner, middle, outer. */
  feathers?: [string, string, string];
  /** Glow around the wings. */
  wingGlow?: string;
}

export const PLUS_SKINS: Skin[] = [
  { id: 'cactus', name: 'Stachli', price: 50, color: '#3fbf5a', color2: '#ff7ac8' },
  { id: 'donut', name: 'Krapfi', price: 60, color: '#e8a25a', color2: '#ff6fb5' },
  { id: 'ninja', name: 'Schatti', price: 70, color: '#2a2d3e', color2: '#ff3b3b' },
  { id: 'panda', name: 'Bambu', price: 80, color: '#f4f4f0', color2: '#7cc043' },
  { id: 'diver', name: 'Blubb', price: 90, color: '#1fb5c9', color2: '#ffd23f' },
  { id: 'punk', name: 'Punki', price: 100, color: '#7a3cff', color2: '#39ff88' },
  { id: 'bee', name: 'Summsi', price: 115, color: '#ffcf2e', color2: '#2b2118' },
  { id: 'astro', name: 'Orbi', price: 130, color: '#e8edf5', color2: '#ff7a2f' },
  { id: 'dragon', name: 'Funki', price: 150, color: '#3fae6a', color2: '#ffb347' },
  { id: 'prism', name: 'Prisma', price: 170, color: '#8fd8ff', color2: '#ff9cf2' },
  { id: 'glitch', name: 'Glitchi', price: 190, color: '#1a1f2e', color2: '#00ffa3' },
  { id: 'lava', name: 'Lavali', price: 210, color: '#ff3d7f', color2: '#ffd23f' },
  { id: 'pirate', name: "Käpt'n Kralle", price: 240, color: '#e0a877', color2: '#8b1e2e' },
  { id: 'disco', name: 'Disko', price: 270, color: '#b8c2d6', color2: '#ff4fd8' },
  { id: 'storm', name: 'Donni', price: 300, color: '#6f7f9c', color2: '#ffe14d' },
  { id: 'mecha', name: 'Mecha-Max', price: 330, color: '#8a96a8', color2: '#ff3344' },
  { id: 'bat', name: 'Graf Flatter', price: 360, color: '#4a2d6b', color2: '#d01e3c' },
  { id: 'wizard', name: 'Magnus', price: 400, color: '#3949ab', color2: '#ffd54f' },
  { id: 'holo', name: 'Holo', price: 440, color: '#34e7ff', color2: '#b36bff' },
  { id: 'angler', name: 'Glimmi', price: 480, color: '#143a7a', color2: '#5dfff0' },
  { id: 'phoenix', name: 'Phönix', price: 520, color: '#ff5a1f', color2: '#ffd23f' },
  { id: 'icecrown', name: 'Frostkrone', price: 560, color: '#9fdcff', color2: '#e8f8ff' },
  { id: 'swirl', name: 'Sternwirbel', price: 600, color: '#3a1478', color2: '#ff6ad5' },
  { id: 'sunheart', name: 'Sonnenherz', price: 650, color: '#ffb300', color2: '#fff176' },
  { id: 'beatking', name: 'Taktkaiser', price: 700, color: '#ff3fa4', color2: '#3ff0ff' },
];

// ---------------------------------------------------------------- small helpers

function vfill(ctx: Ctx, w: number, h: number, stops: string[]): void {
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2);
}

/** Outline of the body. */
export function bodyPath(ctx: Ctx, shape: BodyShape, x: number, y: number, w: number, h: number, s: number): void {
  if (shape === 'gem') {
    const c = s * 0.2;
    ctx.beginPath();
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w - c, y);
    ctx.lineTo(x + w, y + c);
    ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x + c, y + h);
    ctx.lineTo(x, y + h - c);
    ctx.lineTo(x, y + c);
    ctx.closePath();
    return;
  }
  const r = shape === 'soft' ? s * 0.36 : shape === 'sharp' ? s * 0.1 : s * 0.24;
  roundRect(ctx, x, y, w, h, r);
}

/** A moving diagonal shine band. */
function shine(ctx: Ctx, w: number, h: number, u: number, t: number, every: number, color = 'rgba(255,255,255,0.55)'): void {
  const k = (t % every) / every;
  const x = -w / 2 - u + k * (w + u * 2) * 1.6;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, 0);
  ctx.rotate(0.5);
  const g = ctx.createLinearGradient(-u * 0.18, 0, u * 0.18, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, color);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-u * 0.18, -h - u, u * 0.36, h * 2 + u * 2);
  ctx.restore();
}

/** Points on a tilted orbit: x, y and whether it is in front (lower half). */
function orbit(a: number, rx: number, ry: number, dy = 0): { x: number; y: number; front: boolean } {
  return { x: Math.cos(a) * rx, y: Math.sin(a) * ry + dy, front: Math.sin(a) > 0 };
}

function lighter(ctx: Ctx, draw: () => void): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  draw();
  ctx.restore();
}

function cheeks(ctx: Ctx, s: number, color: string, y = 0.14, dx = 0.3): void {
  drawCircle(ctx, -s * (dx - 0.02), s * y, s * 0.065, color);
  drawCircle(ctx, s * (dx + 0.02), s * y, s * 0.065, color);
}

// ---------------------------------------------------------------- the designs

const ART: Record<string, SkinArt> = {
  cactus: {
    shape: 'soft',
    paint(ctx, w, h, u) {
      vfill(ctx, w, h, ['#7ee896', '#3fbf5a', '#2a8f45']);
      for (let x = -w / 2 + u * 0.2; x < w / 2; x += u * 0.3) {
        line(ctx, [x, -h / 2, x, h / 2], 'rgba(10,70,30,0.3)', u * 0.05);
        for (let y = -h / 2 + u * 0.12; y < h / 2; y += u * 0.2) {
          line(ctx, [x - u * 0.045, y - u * 0.035, x, y, x + u * 0.045, y - u * 0.035], 'rgba(255,255,235,0.95)', u * 0.018);
        }
      }
    },
    back(ctx, s, t) {
      const h = s / 2;
      ctx.translate(s * 0.14, -h + s * 0.04);
      ctx.rotate(Math.sin(t * 2.2) * 0.18);
      line(ctx, [0, 0, 0, -s * 0.1], '#2a8f45', s * 0.05);
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        drawCircle(ctx, Math.cos(a) * s * 0.075, -s * 0.15 + Math.sin(a) * s * 0.075, s * 0.065, '#ff7ac8');
      }
      drawCircle(ctx, 0, -s * 0.15, s * 0.05, '#ffe14d');
    },
    face(ctx, s) {
      for (const x of [-0.13, 0.17]) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = s * 0.045;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(s * x, -s * 0.02, s * 0.075, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      cheeks(ctx, s, 'rgba(255,122,200,0.5)', 0.1);
      mouth(ctx, s * 0.02, s * 0.24, s * 0.09);
    },
  },

  donut: {
    paint(ctx, w, h, u, t) {
      vfill(ctx, w, h, ['#f6c487', '#e8a25a', '#c47a38']);
      const base = -h / 2 + Math.min(h * 0.5, u * 0.46) + Math.sin(t * 1.5) * u * 0.01;
      const g = ctx.createLinearGradient(0, -h / 2, 0, base + u * 0.15);
      g.addColorStop(0, '#ffa6d6');
      g.addColorStop(1, '#ff5fae');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-w / 2 - 1, -h / 2 - 1);
      ctx.lineTo(w / 2 + 1, -h / 2 - 1);
      const n = Math.max(12, Math.ceil(w / (u * 0.05)));
      for (let i = 0; i <= n; i++) {
        const x = w / 2 - (i * w) / n;
        const d = Math.max(0, Math.sin((x / u) * 8.5 + 1.2));
        ctx.lineTo(x, base + d * d * u * 0.14);
      }
      ctx.closePath();
      ctx.fill();
      const colors = ['#ffffff', '#ffe14d', '#3ff0ff', '#7cff6b', '#8b5cf6'];
      const count = Math.ceil(((w * (base + h / 2)) / (u * u)) * 26);
      for (let i = 0; i < count; i++) {
        const x = -w / 2 + hash(i * 7 + 1) * w;
        const y = -h / 2 + u * 0.04 + hash(i * 7 + 2) * (base + h / 2 - u * 0.08);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(hash(i * 7 + 3) * Math.PI);
        fillRoundRect(ctx, -u * 0.035, -u * 0.012, u * 0.07, u * 0.024, u * 0.012, colors[i % colors.length]);
        ctx.restore();
      }
    },
    face(ctx, s, t) {
      const closed = blinking(t, 1);
      blinkEye(ctx, -s * 0.13, -s * 0.12, s * 0.1, closed);
      blinkEye(ctx, s * 0.17, -s * 0.12, s * 0.1, closed);
      openMouth(ctx, s * 0.03, s * 0.15, s * 0.11);
    },
  },

  ninja: {
    paint(ctx, w, h, u) {
      vfill(ctx, w, h, ['#454a66', '#2a2d3e', '#181a26']);
      for (let x = -w / 2 - h; x < w / 2; x += u * 0.12) line(ctx, [x, h / 2, x + h, -h / 2], 'rgba(255,255,255,0.05)', u * 0.02);
    },
    back(ctx, s, t) {
      const h = s / 2;
      for (let k = 0; k < 2; k++) {
        const pts: number[] = [];
        for (let i = 0; i <= 8; i++) {
          const q = i / 8;
          pts.push(-h + s * 0.04 - q * s * (0.5 - k * 0.1), -s * 0.3 + k * s * 0.07 + q * s * 0.06 + Math.sin(t * 13 - i * 0.9 + k * 1.7) * s * 0.055 * q);
        }
        line(ctx, pts, k === 0 ? '#ff3b3b' : '#c91f2a', s * 0.075);
      }
    },
    face(ctx, s, t) {
      const h = s / 2;
      fillRoundRect(ctx, -s * 0.42, -s * 0.2, s * 0.84, s * 0.24, s * 0.1, '#f0c39b');
      const closed = blinking(t, 2);
      for (const x of [-0.15, 0.17]) {
        if (closed) {
          line(ctx, [s * (x - 0.07), -s * 0.08, s * (x + 0.07), -s * 0.08], INK, s * 0.035);
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(s * x, -s * 0.08, s * 0.085, s * 0.055, 0, 0, Math.PI * 2);
          ctx.fill();
          drawCircle(ctx, s * (x + 0.03), -s * 0.08, s * 0.04, INK);
        }
      }
      line(ctx, [-s * 0.25, -s * 0.17, -s * 0.07, -s * 0.13], INK, s * 0.04);
      line(ctx, [s * 0.27, -s * 0.17, s * 0.09, -s * 0.13], INK, s * 0.04);
      // headband with a metal plate and a knot on the left
      fillRoundRect(ctx, -h, -s * 0.37, s, s * 0.11, s * 0.03, '#ff3b3b');
      fillRoundRect(ctx, -h, -s * 0.29, s, s * 0.03, s * 0.015, '#c91f2a');
      fillRoundRect(ctx, -s * 0.1, -s * 0.365, s * 0.22, s * 0.1, s * 0.03, '#c8d0dc');
      line(ctx, [-s * 0.04, -s * 0.31, s * 0.06, -s * 0.31], '#7a8494', s * 0.02);
      drawCircle(ctx, -h + s * 0.03, -s * 0.31, s * 0.065, '#c91f2a');
    },
  },

  panda: {
    shape: 'soft',
    paint(ctx, w, h, u) {
      vfill(ctx, w, h, ['#ffffff', '#f4f4f0', '#d8d8d0']);
      ctx.fillStyle = '#1d1d24';
      ctx.fillRect(-w / 2, u * 0.3, w, h);
    },
    back(ctx, s) {
      for (const dx of [-1, 1]) {
        drawCircle(ctx, dx * s * 0.33, -s * 0.45, s * 0.15, '#1d1d24');
        drawCircle(ctx, dx * s * 0.33, -s * 0.45, s * 0.07, '#3c3c48');
      }
    },
    face(ctx, s, t) {
      const closed = blinking(t, 3);
      for (const [x, tilt] of [
        [-0.15, -0.5],
        [0.17, 0.5],
      ]) {
        ctx.fillStyle = '#1d1d24';
        ctx.beginPath();
        ctx.ellipse(s * x, -s * 0.05, s * 0.11, s * 0.14, tilt, 0, Math.PI * 2);
        ctx.fill();
        blinkEye(ctx, s * (x + 0.01), -s * 0.07, s * 0.06, closed, 0.35, '#ffffff');
      }
      ctx.fillStyle = '#1d1d24';
      ctx.beginPath();
      ctx.ellipse(s * 0.01, s * 0.1, s * 0.05, s * 0.035, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1d1d24';
      ctx.lineWidth = s * 0.03;
      ctx.beginPath();
      ctx.arc(-s * 0.03, s * 0.15, s * 0.04, 0, Math.PI);
      ctx.arc(s * 0.05, s * 0.15, s * 0.04, 0, Math.PI);
      ctx.stroke();
      cheeks(ctx, s, 'rgba(255,140,170,0.45)', 0.14, 0.31);
      // bamboo stick in the mouth
      line(ctx, [s * 0.04, s * 0.22, s * 0.58, s * 0.06], '#7cc043', s * 0.07);
      line(ctx, [s * 0.3, s * 0.1, s * 0.33, s * 0.18], '#4f8a22', s * 0.025);
      line(ctx, [s * 0.48, s * 0.05, s * 0.51, s * 0.13], '#4f8a22', s * 0.025);
      ctx.fillStyle = '#5fb030';
      ctx.beginPath();
      ctx.ellipse(s * 0.5, -s * 0.02, s * 0.1, s * 0.035, -0.9, 0, Math.PI * 2);
      ctx.fill();
    },
  },

  diver: {
    paint(ctx, w, h, u, t) {
      vfill(ctx, w, h, ['#6ff0fa', '#1fb5c9', '#0f7f99']);
      for (let k = 0; k < 4; k++) {
        const pts: number[] = [];
        const y0 = -h / 2 + ((k + 0.5) * h) / 4 + Math.sin(t * 2 + k) * u * 0.03;
        for (let x = -w / 2; x <= w / 2 + 1; x += u * 0.08) pts.push(x, y0 + Math.sin((x / u) * 9 + t * 3 + k * 2) * u * 0.035);
        line(ctx, pts, 'rgba(255,255,255,0.2)', u * 0.03);
      }
    },
    face(ctx, s) {
      fillRoundRect(ctx, -s * 0.39, -s * 0.27, s * 0.78, s * 0.31, s * 0.12, '#ffd23f');
      const g = ctx.createLinearGradient(0, -s * 0.23, 0, s * 0.0);
      g.addColorStop(0, 'rgba(210,248,255,0.95)');
      g.addColorStop(1, 'rgba(120,210,240,0.95)');
      fillRoundRect(ctx, -s * 0.34, -s * 0.23, s * 0.68, s * 0.23, s * 0.09, g);
      eye(ctx, -s * 0.13, -s * 0.11, s * 0.085);
      eye(ctx, s * 0.15, -s * 0.11, s * 0.085);
      line(ctx, [-s * 0.28, -s * 0.05, -s * 0.18, -s * 0.2], 'rgba(255,255,255,0.8)', s * 0.03);
      // snorkel
      line(ctx, [s * 0.08, s * 0.2, s * 0.42, s * 0.2, s * 0.42, -s * 0.5], '#ff7a2f', s * 0.075);
      fillRoundRect(ctx, s * 0.36, -s * 0.56, s * 0.12, s * 0.08, s * 0.03, '#ffd23f');
      drawCircle(ctx, s * 0.06, s * 0.2, s * 0.06, '#ff7a2f');
      drawCircle(ctx, s * 0.06, s * 0.2, s * 0.03, INK);
    },
    aura(ctx, r, t) {
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.7 + i / 3) % 1;
        ctx.strokeStyle = `rgba(230,250,255,${0.9 * (1 - k)})`;
        ctx.lineWidth = Math.max(1, r * 0.06);
        ctx.beginPath();
        ctx.arc(r * 0.85 + Math.sin(t * 3 + i) * r * 0.12, -r * 1.2 - k * r * 1.3, r * (0.08 + 0.07 * k), 0, Math.PI * 2);
        ctx.stroke();
      }
    },
  },

  punk: {
    paint(ctx, w, h, u) {
      vfill(ctx, w, h, ['#a877ff', '#7a3cff', '#5020c0']);
      const c = u * 0.09;
      for (let x = -w / 2, i = 0; x < w / 2; x += c, i++) {
        for (let y = u * 0.22, j = 0; y < h / 2; y += c, j++) {
          ctx.fillStyle = (i + j) % 2 ? '#15121f' : '#f4f0ff';
          ctx.fillRect(x, y, c, c);
        }
      }
    },
    back(ctx, s, _t, pulse) {
      const h = s / 2;
      for (let i = 0; i < 5; i++) {
        const x = -s * 0.24 + i * s * 0.12;
        const tall = s * (0.2 + (i === 2 ? 0.1 : i % 2 ? 0.06 : 0.02)) * (1 + pulse * 0.2);
        const g = ctx.createLinearGradient(0, -h, 0, -h - tall);
        g.addColorStop(0, '#39ff88');
        g.addColorStop(1, '#ff3fd0');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - s * 0.07, -h + s * 0.06);
        ctx.lineTo(x - s * 0.02, -h - tall);
        ctx.lineTo(x + s * 0.07, -h + s * 0.06);
        ctx.closePath();
        ctx.fill();
      }
    },
    face(ctx, s) {
      eye(ctx, -s * 0.14, -s * 0.08, s * 0.11);
      line(ctx, [s * 0.09, -s * 0.14, s * 0.22, -s * 0.08, s * 0.09, -s * 0.02], INK, s * 0.045);
      fillRoundRect(ctx, -s * 0.1, s * 0.04, s * 0.32, s * 0.11, s * 0.04, '#ffffff');
      ctx.strokeStyle = INK;
      ctx.lineWidth = s * 0.025;
      roundRect(ctx, -s * 0.1, s * 0.04, s * 0.32, s * 0.11, s * 0.04);
      ctx.stroke();
      for (const x of [-0.02, 0.06, 0.14]) line(ctx, [s * x, s * 0.05, s * x, s * 0.14], INK, s * 0.015);
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = s * 0.025;
      ctx.beginPath();
      ctx.arc(s * 0.2, s * 0.17, s * 0.035, 0, Math.PI * 2);
      ctx.stroke();
    },
  },

  bee: {
    paint(ctx, w, h, u) {
      vfill(ctx, w, h, ['#ffe680', '#ffcf2e', '#f0a800']);
      ctx.fillStyle = '#2b2118';
      ctx.fillRect(-w / 2, u * 0.06, w, u * 0.11);
      ctx.fillRect(-w / 2, u * 0.28, w, u * 0.11);
    },
    back(ctx, s, t) {
      const h = s / 2;
      // stinger on the left
      ctx.fillStyle = '#2b2118';
      ctx.beginPath();
      ctx.moveTo(-h + 2, s * 0.14);
      ctx.lineTo(-h - s * 0.16, s * 0.2);
      ctx.lineTo(-h + 2, s * 0.28);
      ctx.closePath();
      ctx.fill();
      // buzzing wings
      const f = 0.45 + 0.55 * Math.abs(Math.sin(t * 45));
      for (const [x, y, a] of [
        [-0.14, -0.56, -0.5],
        [0.06, -0.6, -0.15],
      ]) {
        ctx.save();
        ctx.translate(s * x, s * y);
        ctx.rotate(a);
        ctx.fillStyle = 'rgba(225,248,255,0.7)';
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = s * 0.02;
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 0.17, s * 0.1 * f, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // antennae
      const bob = Math.sin(t * 6) * s * 0.025;
      ctx.strokeStyle = '#2b2118';
      ctx.lineWidth = s * 0.03;
      ctx.beginPath();
      ctx.moveTo(-s * 0.08, -h + 2);
      ctx.quadraticCurveTo(-s * 0.12, -h - s * 0.12, -s * 0.2, -h - s * 0.2 + bob);
      ctx.moveTo(s * 0.16, -h + 2);
      ctx.quadraticCurveTo(s * 0.2, -h - s * 0.12, s * 0.3, -h - s * 0.2 - bob);
      ctx.stroke();
      drawCircle(ctx, -s * 0.2, -h - s * 0.2 + bob, s * 0.045, '#2b2118');
      drawCircle(ctx, s * 0.3, -h - s * 0.2 - bob, s * 0.045, '#2b2118');
    },
    face(ctx, s, t) {
      const closed = blinking(t, 4);
      blinkEye(ctx, -s * 0.13, -s * 0.2, s * 0.115, closed);
      blinkEye(ctx, s * 0.17, -s * 0.2, s * 0.115, closed);
      cheeks(ctx, s, 'rgba(255,120,60,0.45)', -0.05);
      mouth(ctx, s * 0.03, s * 0.03, s * 0.07);
    },
  },

  astro: {
    paint(ctx, w, h, u) {
      vfill(ctx, w, h, ['#ffffff', '#e8edf5', '#b9c3d3']);
      line(ctx, [-w / 2, u * 0.2, w / 2, u * 0.2], 'rgba(20,30,60,0.15)', u * 0.02);
      ctx.fillStyle = '#ff7a2f';
      ctx.fillRect(-w / 2, u * 0.27, w, u * 0.06);
    },
    back(ctx, s, t) {
      const h = s / 2;
      line(ctx, [s * 0.24, -h + 2, s * 0.28, -h - s * 0.2], '#9aa5b5', s * 0.035);
      const on = Math.sin(t * 4) > 0;
      if (on) drawGlow(ctx, s * 0.28, -h - s * 0.22, s * 0.2, '#ff3344', 0.8);
      drawCircle(ctx, s * 0.28, -h - s * 0.22, s * 0.05, on ? '#ff4455' : '#7a2030');
    },
    face(ctx, s, t) {
      fillRoundRect(ctx, -s * 0.4, -s * 0.35, s * 0.8, s * 0.46, s * 0.17, '#9aa5b5');
      const g = ctx.createLinearGradient(0, -s * 0.31, 0, s * 0.07);
      g.addColorStop(0, '#1a2a6c');
      g.addColorStop(1, '#4a1a6c');
      fillRoundRect(ctx, -s * 0.35, -s * 0.31, s * 0.7, s * 0.38, s * 0.14, g);
      for (let i = 0; i < 4; i++) drawCircle(ctx, -s * 0.28 + hash(i + 40) * s * 0.56, -s * 0.27 + hash(i + 50) * s * 0.3, s * 0.012, 'rgba(255,255,255,0.8)');
      const closed = blinking(t, 5);
      for (const x of [-0.12, 0.14]) {
        drawGlow(ctx, s * x, -s * 0.12, s * 0.1, '#7ff6ff', 0.6);
        fillRoundRect(ctx, s * (x - 0.035), closed ? -s * 0.125 : -s * 0.18, s * 0.07, closed ? s * 0.02 : s * 0.12, s * 0.035, '#bffbff');
      }
      mouth(ctx, s * 0.01, s * 0.02, s * 0.06, '#bffbff', s * 0.025);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = s * 0.03;
      ctx.beginPath();
      ctx.arc(-s * 0.1, -s * 0.05, s * 0.22, Math.PI * 1.1, Math.PI * 1.4);
      ctx.stroke();
      const lit = Math.floor(t * 3) % 3;
      ['#ff4455', '#4dff88', '#ffd23f'].forEach((c, i) => drawCircle(ctx, -s * 0.1 + i * s * 0.1, s * 0.19, s * 0.03, i === lit ? c : shade(c, -0.55)));
    },
  },

  dragon: {
    paint(ctx, w, h, u) {
      vfill(ctx, w, h, ['#72e39a', '#3fae6a', '#27804b']);
      ctx.strokeStyle = 'rgba(10,70,35,0.35)';
      ctx.lineWidth = u * 0.02;
      for (let row = 0, y = -h / 2; y < h / 2 + u * 0.1; y += u * 0.11, row++) {
        for (let x = -w / 2 + (row % 2) * u * 0.07; x < w / 2 + u * 0.1; x += u * 0.14) {
          ctx.beginPath();
          ctx.arc(x, y, u * 0.07, 0, Math.PI);
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.ellipse(u * 0.05, u * 0.34, u * 0.3, u * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
    },
    back(ctx, s) {
      const h = s / 2;
      ctx.fillStyle = '#fff1c9';
      for (const x of [-0.2, 0.12]) {
        ctx.beginPath();
        ctx.moveTo(s * (x - 0.06), -h + s * 0.05);
        ctx.lineTo(s * (x - 0.1), -h - s * 0.2);
        ctx.lineTo(s * (x + 0.07), -h + s * 0.05);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#ffb347';
      for (const y of [-0.26, 0, 0.24]) {
        ctx.beginPath();
        ctx.moveTo(-h + 2, s * (y - 0.08));
        ctx.lineTo(-h - s * 0.14, s * y);
        ctx.lineTo(-h + 2, s * (y + 0.08));
        ctx.closePath();
        ctx.fill();
      }
    },
    face(ctx, s, t) {
      const closed = blinking(t, 6);
      blinkEye(ctx, -s * 0.09, -s * 0.12, s * 0.115, closed, 0.4);
      blinkEye(ctx, s * 0.2, -s * 0.12, s * 0.115, closed, 0.4);
      drawCircle(ctx, s * 0.3, s * 0.06, s * 0.022, 'rgba(10,50,25,0.7)');
      drawCircle(ctx, s * 0.38, s * 0.06, s * 0.022, 'rgba(10,50,25,0.7)');
      mouth(ctx, s * 0.12, s * 0.24, s * 0.12);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(s * 0.18, s * 0.2);
      ctx.lineTo(s * 0.22, s * 0.27);
      ctx.lineTo(s * 0.25, s * 0.19);
      ctx.closePath();
      ctx.fill();
    },
    aura(ctx, r, t) {
      const p = (t % 2.4) / 0.7;
      if (p >= 1) return;
      lighter(ctx, () => {
        drawGlow(ctx, r * 0.9 + p * r * 0.5, r * 0.3, r * 0.5 * (1 - p), '#ff9a2f', 0.6);
        for (let i = 0; i < 6; i++) {
          const x = r * 0.7 + p * r * (0.6 + hash(i) * 0.9);
          const y = r * 0.35 - p * r * (hash(i + 3) - 0.2) * 0.9;
          drawCircle(ctx, x, y, Math.max(0.6, r * 0.09 * (1 - p)), i % 2 ? `rgba(255,210,63,${1 - p})` : `rgba(255,120,40,${1 - p})`);
        }
      });
    },
  },

  prism: {
    shape: 'gem',
    paint(ctx, w, h, u, t) {
      vfill(ctx, w, h, ['#e4f8ff', '#8fd8ff', '#5ab4ea']);
      const pts = [
        [-w / 2, -h / 2],
        [0, -h / 2],
        [w / 2, -h / 2],
        [w / 2, 0],
        [w / 2, h / 2],
        [0, h / 2],
        [-w / 2, h / 2],
        [-w / 2, 0],
      ];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        ctx.fillStyle = `rgba(255,255,255,${i % 2 ? 0.06 : 0.26})`;
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.06);
        ctx.lineTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.closePath();
        ctx.fill();
      }
      const k = (t * 0.45) % 1.4;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(-w / 2 - u * 0.4 + k * (w + u), 0);
      ctx.rotate(0.6);
      const g = ctx.createLinearGradient(-u * 0.22, 0, u * 0.22, 0);
      g.addColorStop(0, 'rgba(255,80,80,0)');
      g.addColorStop(0.25, 'rgba(255,200,60,0.45)');
      g.addColorStop(0.5, 'rgba(80,255,140,0.45)');
      g.addColorStop(0.75, 'rgba(90,140,255,0.45)');
      g.addColorStop(1, 'rgba(220,90,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-u * 0.22, -h - u, u * 0.44, h * 2 + u * 2);
      ctx.restore();
    },
    face(ctx, s, t) {
      const closed = blinking(t, 7);
      for (const x of [-0.13, 0.17]) {
        if (closed) {
          line(ctx, [s * (x - 0.08), -s * 0.06, s * (x + 0.08), -s * 0.06], '#2a3a6a', s * 0.035);
          continue;
        }
        const cx = s * x;
        const cy = -s * 0.06;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.11);
        ctx.lineTo(cx + s * 0.09, cy);
        ctx.lineTo(cx, cy + s * 0.11);
        ctx.lineTo(cx - s * 0.09, cy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#2a3a6a';
        ctx.beginPath();
        ctx.moveTo(cx + s * 0.025, cy - s * 0.055);
        ctx.lineTo(cx + s * 0.07, cy);
        ctx.lineTo(cx + s * 0.025, cy + s * 0.055);
        ctx.lineTo(cx - s * 0.02, cy);
        ctx.closePath();
        ctx.fill();
      }
      mouth(ctx, s * 0.02, s * 0.24, s * 0.07, '#2a3a6a');
    },
    aura(ctx, r, t) {
      const spots: [number, number][] = [
        [-0.9, -0.95],
        [1.05, -0.55],
        [0.8, 1.0],
      ];
      spots.forEach(([x, y], i) => {
        const a = Math.max(0, Math.sin(t * 3 + i * 2.1));
        sparkle(ctx, x * r, y * r, r * 0.22 * (0.6 + 0.4 * a), i === 1 ? '#ffc8f8' : '#ffffff', a);
      });
    },
  },

  glitch: {
    shape: 'sharp',
    sheen: false,
    paint(ctx, w, h, u, t) {
      vfill(ctx, w, h, ['#2a3150', '#1a1f2e', '#0e1119']);
      ctx.fillStyle = 'rgba(0,255,163,0.06)';
      for (let y = -h / 2; y < h / 2; y += u * 0.06) ctx.fillRect(-w / 2, y, w, u * 0.02);
      const g = Math.floor(t * 7);
      for (let k = 0; k < 3; k++) {
        if (hash(g * 3 + k) < 0.55) continue;
        ctx.fillStyle = k % 2 ? 'rgba(255,0,200,0.45)' : 'rgba(0,255,220,0.45)';
        ctx.fillRect(-w / 2 + (hash(g + k * 9) - 0.5) * u * 0.3, -h / 2 + hash(g * 5 + k) * h, w, u * 0.05);
      }
    },
    face(ctx, s, t) {
      const p = s * 0.07;
      const mood = Math.floor(t / 1.6) % 4;
      const blink = blinking(t, 8, 2.7);
      const drawFace = (dx: number, color: string): void => {
        ctx.fillStyle = color;
        for (const ex of [-0.25, 0.08]) {
          const x0 = s * ex + dx;
          const y0 = -s * 0.2;
          if (blink) ctx.fillRect(x0, y0 + p, p * 2, p * 0.6);
          else if (mood === 1) {
            ctx.fillRect(x0 - p * 0.5, y0 + p, p, p);
            ctx.fillRect(x0 + p * 0.5, y0, p, p);
            ctx.fillRect(x0 + p * 1.5, y0 + p, p, p);
          } else if (mood === 3) {
            ctx.fillRect(x0 + p * 0.5, y0 + p * 0.5, p, p);
          } else ctx.fillRect(x0, y0, p * 2, p * 2);
        }
        for (let i = 0; i < 5; i++) ctx.fillRect(-s * 0.15 + dx + i * p, s * 0.1 + (i === 0 || i === 4 ? -p : 0), p, p);
      };
      if (hash(Math.floor(t * 7) * 11) > 0.78) {
        lighter(ctx, () => {
          drawFace(-s * 0.05, 'rgba(255,0,200,0.8)');
          drawFace(s * 0.05, 'rgba(0,200,255,0.8)');
        });
      }
      drawFace(0, '#00ffa3');
      ctx.strokeStyle = 'rgba(0,255,163,0.5)';
      ctx.lineWidth = s * 0.03;
      roundRect(ctx, -s * 0.46, -s * 0.46, s * 0.92, s * 0.82, s * 0.08);
      ctx.stroke();
    },
    aura(ctx, r, t) {
      for (let i = 0; i < 4; i++) {
        const k = (t * 0.9 + i * 0.27) % 1;
        const size = r * 0.16 * (1 - k);
        ctx.fillStyle = `rgba(0,255,163,${1 - k})`;
        ctx.fillRect((i % 2 ? 1 : -1) * (r * 0.95 + k * r * 0.8) - size / 2, -r * 0.7 + hash(i + Math.floor(t * 0.9 + i * 0.27) * 4) * r * 1.4, size, size);
      }
    },
  },

  lava: {
    shape: 'soft',
    paint(ctx, w, h, u, t) {
      vfill(ctx, w, h, ['#ff5c9a', '#c2185b', '#4a0f6b']);
      for (let i = 0; i < 6; i++) {
        const bx = (hash(i * 4 + 1) - 0.5) * w * 0.8;
        const by = Math.sin(t * 0.8 * (0.7 + hash(i) * 0.6) + i * 1.9) * h * 0.32;
        const br = u * (0.06 + hash(i * 4 + 3) * 0.07);
        const wob = Math.sin(t * 2.2 + i) * 0.18;
        const g = ctx.createRadialGradient(bx, by, 0, bx, by, br * 1.2);
        g.addColorStop(0, '#fff2a0');
        g.addColorStop(0.5, '#ffd23f');
        g.addColorStop(1, '#ff7a2f');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(bx, by, br * (1 + wob), br * (1 - wob), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const metal = (y: number, hh: number): void => {
        const g = ctx.createLinearGradient(0, y, 0, y + hh);
        g.addColorStop(0, '#f4f6fa');
        g.addColorStop(0.5, '#9aa3b5');
        g.addColorStop(1, '#5d6678');
        ctx.fillStyle = g;
        ctx.fillRect(-w / 2, y, w, hh);
      };
      metal(-h / 2, u * 0.1);
      if (h > u * 0.6) metal(u * 0.32, u * 0.2);
    },
    face(ctx, s, t) {
      const closed = blinking(t, 9);
      blinkEye(ctx, -s * 0.12, -s * 0.1, s * 0.1, closed, 0.35, '#ffffff');
      blinkEye(ctx, s * 0.16, -s * 0.1, s * 0.1, closed, 0.35, '#ffffff');
      openMouth(ctx, s * 0.02, s * 0.12, s * 0.075);
    },
    aura(ctx, r, t, pulse) {
      drawGlow(ctx, 0, 0, r * 1.7, '#ff4fa0', 0.3 + 0.15 * Math.sin(t * 2) + pulse * 0.15);
    },
  },

  pirate: {
    paint(ctx, w, h, u) {
      vfill(ctx, w, h, ['#f4c79a', '#e0a877', '#b97c4c']);
      for (let i = 0; i < 26; i++) {
        drawCircle(ctx, -w / 2 + hash(i * 3 + 90) * w, u * 0.1 + hash(i * 3 + 91) * (h / 2 - u * 0.1), u * 0.013, 'rgba(70,35,10,0.4)');
      }
    },
    face(ctx, s, t) {
      const h = s / 2;
      // eye patch and strap
      line(ctx, [-h + 1, -s * 0.2, h - 1, -s * 0.33], INK, s * 0.035);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(-s * 0.14, -s * 0.07, s * 0.12, s * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      blinkEye(ctx, s * 0.18, -s * 0.07, s * 0.1, blinking(t, 10));
      line(ctx, [s * 0.08, -s * 0.23, s * 0.28, -s * 0.2], '#5a3418', s * 0.04);
      // curly moustache
      ctx.strokeStyle = '#5a3418';
      ctx.lineWidth = s * 0.05;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s * 0.04, s * 0.09);
      ctx.quadraticCurveTo(-s * 0.1, s * 0.03, -s * 0.16, s * 0.1);
      ctx.moveTo(s * 0.04, s * 0.09);
      ctx.quadraticCurveTo(s * 0.18, s * 0.03, s * 0.24, s * 0.1);
      ctx.stroke();
      // grin with a gold tooth
      fillRoundRect(ctx, -s * 0.08, s * 0.15, s * 0.28, s * 0.08, s * 0.03, '#ffffff');
      fillRoundRect(ctx, s * 0.07, s * 0.15, s * 0.06, s * 0.08, s * 0.015, '#ffcc33');
      ctx.strokeStyle = INK;
      ctx.lineWidth = s * 0.022;
      roundRect(ctx, -s * 0.08, s * 0.15, s * 0.28, s * 0.08, s * 0.03);
      ctx.stroke();
      sparkle(ctx, s * 0.11, s * 0.16, s * 0.09, '#ffffff', Math.pow(Math.max(0, Math.sin(t * 2.5)), 10));
      // earring
      ctx.strokeStyle = '#ffcc33';
      ctx.lineWidth = s * 0.03;
      ctx.beginPath();
      ctx.arc(h - s * 0.02, s * 0.12, s * 0.055, 0, Math.PI * 2);
      ctx.stroke();
      // three-cornered hat with gold trim
      const top = -h + s * 0.08;
      ctx.fillStyle = '#1c1c24';
      ctx.beginPath();
      ctx.moveTo(-s * 0.58, top);
      ctx.quadraticCurveTo(-s * 0.52, -h - s * 0.3, -s * 0.2, -h - s * 0.2);
      ctx.quadraticCurveTo(0, -h - s * 0.44, s * 0.2, -h - s * 0.2);
      ctx.quadraticCurveTo(s * 0.52, -h - s * 0.3, s * 0.58, top);
      ctx.quadraticCurveTo(0, top - s * 0.14, -s * 0.58, top);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffcc33';
      ctx.lineWidth = s * 0.035;
      ctx.beginPath();
      ctx.moveTo(-s * 0.56, top - s * 0.01);
      ctx.quadraticCurveTo(0, top - s * 0.15, s * 0.56, top - s * 0.01);
      ctx.stroke();
      // crossed bones
      line(ctx, [-s * 0.08, -h - s * 0.24, s * 0.08, -h - s * 0.1], '#ffffff', s * 0.035);
      line(ctx, [s * 0.08, -h - s * 0.24, -s * 0.08, -h - s * 0.1], '#ffffff', s * 0.035);
      drawCircle(ctx, 0, -h - s * 0.17, s * 0.05, '#ffffff');
    },
  },

  disco: {
    sheen: false,
    paint(ctx, w, h, u, t) {
      ctx.fillStyle = '#4a5166';
      ctx.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2);
      const c = u * 0.13;
      let i = 0;
      for (let x = -w / 2; x < w / 2; x += c) {
        let j = 0;
        for (let y = -h / 2; y < h / 2; y += c) {
          const k = hash(i * 31 + j * 17 + 5);
          const b = 0.5 + 0.5 * Math.sin(t * 4 + k * 6.28);
          const tint = k > 0.84;
          ctx.fillStyle = tint ? `hsl(${Math.floor(k * 900 + t * 80) % 360}, 90%, ${60 + b * 20}%)` : `hsl(225, 18%, ${48 + b * 44}%)`;
          ctx.fillRect(x + 0.6, y + 0.6, c - 1.2, c - 1.2);
          j++;
        }
        i++;
      }
    },
    face(ctx, s) {
      for (const x of [-0.14, 0.17]) {
        star(ctx, s * x, -s * 0.08, s * 0.16, '#ff4fd8');
        star(ctx, s * x, -s * 0.08, s * 0.1, '#2a0a2a');
        drawCircle(ctx, s * (x - 0.03), -s * 0.11, s * 0.02, '#ffffff');
      }
      line(ctx, [-s * 0.04, -s * 0.09, s * 0.07, -s * 0.09], '#ff4fd8', s * 0.035);
      openMouth(ctx, s * 0.02, s * 0.15, s * 0.12);
    },
    aura(ctx, r, t, pulse) {
      lighter(ctx, () => {
        ctx.rotate(t * 1.1);
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          const g = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.3);
          g.addColorStop(0, `hsla(${Math.floor(k * 90 + t * 40) % 360}, 95%, 65%, ${0.22 + pulse * 0.18})`);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a - 0.11) * r * 2.3, Math.sin(a - 0.11) * r * 2.3);
          ctx.lineTo(Math.cos(a + 0.11) * r * 2.3, Math.sin(a + 0.11) * r * 2.3);
          ctx.closePath();
          ctx.fill();
        }
      });
    },
    front(ctx, r, t) {
      for (let i = 0; i < 4; i++) {
        const a = Math.max(0, Math.sin(t * 5 + i * 1.7));
        sparkle(ctx, (hash(i + 7) - 0.5) * r * 1.8, (hash(i + 17) - 0.5) * r * 1.8, r * 0.2, '#ffffff', a * a);
      }
    },
  },

  storm: {
    shape: 'soft',
    paint(ctx, w, h, u) {
      vfill(ctx, w, h, ['#a3b0cc', '#6f7f9c', '#4d5a76']);
      ctx.strokeStyle = 'rgba(40,50,80,0.25)';
      ctx.lineWidth = u * 0.03;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(-w / 2 + hash(i + 60) * w, -h / 2 + hash(i + 70) * h, u * 0.12, 0.2, 2.6);
        ctx.stroke();
      }
    },
    back(ctx, s) {
      const puffs: [number, number, number][] = [
        [-0.42, -0.3, 0.2],
        [-0.18, -0.48, 0.22],
        [0.12, -0.5, 0.24],
        [0.38, -0.34, 0.2],
        [0.52, -0.05, 0.15],
        [-0.53, -0.02, 0.15],
      ];
      for (const [x, y, r] of puffs) drawCircle(ctx, s * x, s * y, s * r + 1.5, '#4d5a76');
      for (const [x, y, r] of puffs) drawCircle(ctx, s * x, s * y, s * r, '#a3b0cc');
      for (const [x, y, r] of puffs) drawCircle(ctx, s * (x - 0.04), s * (y - 0.05), s * r * 0.5, 'rgba(255,255,255,0.35)');
    },
    face(ctx, s, t) {
      line(ctx, [-s * 0.26, -s * 0.2, -s * 0.06, -s * 0.13], INK, s * 0.045);
      line(ctx, [s * 0.3, -s * 0.2, s * 0.1, -s * 0.13], INK, s * 0.045);
      const closed = blinking(t, 11);
      blinkEye(ctx, -s * 0.15, -s * 0.05, s * 0.09, closed);
      blinkEye(ctx, s * 0.19, -s * 0.05, s * 0.09, closed);
      ctx.strokeStyle = INK;
      ctx.lineWidth = s * 0.04;
      ctx.beginPath();
      ctx.arc(s * 0.02, s * 0.27, s * 0.08, Math.PI * 1.2, Math.PI * 1.8);
      ctx.stroke();
    },
    aura(ctx, r, t) {
      for (let i = 0; i < 6; i++) {
        const k = (t * 1.6 + hash(i + 3)) % 1;
        const x = (-0.6 + i * 0.24) * r;
        const y = r * 1.0 + k * r * 1.1;
        line(ctx, [x, y, x - r * 0.05, y + r * 0.18], `rgba(143,216,255,${0.9 * (1 - k)})`, Math.max(1, r * 0.06));
      }
      const p = t % 1.7;
      if (p < 0.16) {
        drawGlow(ctx, 0, r * 0.4, r * 2.2, '#ffe14d', 0.5 * (1 - p / 0.16));
        const bolt = [r * 0.25, r * 0.7, -r * 0.05, r * 1.25, r * 0.2, r * 1.3, -r * 0.1, r * 1.95];
        lighter(ctx, () => line(ctx, bolt, 'rgba(255,225,77,0.6)', r * 0.22));
        line(ctx, bolt, '#fffbe0', r * 0.09);
      }
    },
  },

  mecha: {
    shape: 'sharp',
    paint(ctx, w, h, u) {
      vfill(ctx, w, h, ['#dfe6f0', '#a8b3c4', '#6f7b8f', '#8a96a8']);
      line(ctx, [-w / 2, u * 0.16, w / 2, u * 0.16], 'rgba(0,0,0,0.25)', u * 0.02);
      for (let x = -w / 2 + u * 0.08; x < w / 2; x += u * 0.2) drawCircle(ctx, x, u * 0.22, u * 0.02, '#5d6678');
      ctx.save();
      ctx.beginPath();
      ctx.rect(-w / 2, u * 0.28, w, u * 0.14);
      ctx.clip();
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(-w / 2, u * 0.28, w, u * 0.14);
      ctx.fillStyle = '#1a1a2e';
      for (let x = -w / 2 - u * 0.2; x < w / 2; x += u * 0.14) {
        ctx.beginPath();
        ctx.moveTo(x, u * 0.42);
        ctx.lineTo(x + u * 0.07, u * 0.42);
        ctx.lineTo(x + u * 0.21, u * 0.28);
        ctx.lineTo(x + u * 0.14, u * 0.28);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    },
    back(ctx, s, t) {
      const h = s / 2;
      for (const dx of [-1, 1]) fillRoundRect(ctx, dx * h - s * 0.07, -s * 0.16, s * 0.14, s * 0.24, s * 0.04, '#5d6678');
      line(ctx, [0, -h + 2, 0, -h - s * 0.18], '#5d6678', s * 0.04);
      const on = Math.sin(t * 5) > 0;
      if (on) drawGlow(ctx, 0, -h - s * 0.2, s * 0.18, '#ff3344', 0.8);
      drawCircle(ctx, 0, -h - s * 0.2, s * 0.05, on ? '#ff5566' : '#7a2030');
    },
    face(ctx, s, t) {
      fillRoundRect(ctx, -s * 0.4, -s * 0.25, s * 0.8, s * 0.2, s * 0.06, '#10131a');
      const x = Math.sin(t * 3) * s * 0.27;
      const dir = Math.cos(t * 3) > 0 ? -1 : 1;
      ctx.save();
      ctx.beginPath();
      ctx.rect(-s * 0.4, -s * 0.25, s * 0.8, s * 0.2);
      ctx.clip();
      for (let k = 3; k >= 1; k--) fillRoundRect(ctx, x + dir * k * s * 0.05 - s * 0.05, -s * 0.2, s * 0.1, s * 0.1, s * 0.03, `rgba(255,51,68,${0.35 / k})`);
      drawGlow(ctx, x, -s * 0.15, s * 0.16, '#ff3344', 0.9);
      fillRoundRect(ctx, x - s * 0.06, -s * 0.2, s * 0.12, s * 0.1, s * 0.03, '#ff6677');
      ctx.restore();
      fillRoundRect(ctx, -s * 0.16, s * 0.02, s * 0.32, s * 0.13, s * 0.03, '#2a2f3a');
      for (let i = 0; i < 4; i++) fillRoundRect(ctx, -s * 0.12 + i * s * 0.075, s * 0.04, s * 0.03, s * 0.09, s * 0.012, '#8a96a8');
    },
    aura(ctx, r, t) {
      const p = t % 1.3;
      if (p > 0.14) return;
      const side = Math.floor(t / 1.3) % 2 ? 1 : -1;
      const seed = Math.floor(t / 1.3) * 7;
      const pts: number[] = [];
      for (let i = 0; i < 5; i++) pts.push(side * (r * 1.02 + hash(seed + i) * r * 0.35), -r * 0.6 + i * r * 0.3);
      lighter(ctx, () => line(ctx, pts, 'rgba(127,220,255,0.5)', r * 0.16));
      line(ctx, pts, '#e8fbff', r * 0.05);
    },
  },

  bat: {
    paint(ctx, w, h, u) {
      vfill(ctx, w, h, ['#6b4596', '#4a2d6b', '#2a1742']);
      ctx.fillStyle = '#f0ecf5';
      ctx.beginPath();
      ctx.moveTo(-u * 0.16, u * 0.26);
      ctx.lineTo(u * 0.16, u * 0.26);
      ctx.lineTo(0, u * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d01e3c';
      ctx.beginPath();
      ctx.moveTo(-u * 0.07, u * 0.29);
      ctx.lineTo(0, u * 0.33);
      ctx.lineTo(u * 0.07, u * 0.29);
      ctx.lineTo(u * 0.07, u * 0.37);
      ctx.lineTo(0, u * 0.33);
      ctx.lineTo(-u * 0.07, u * 0.37);
      ctx.closePath();
      ctx.fill();
    },
    back(ctx, s) {
      const h = s / 2;
      for (const dx of [-1, 1]) {
        // collar
        ctx.fillStyle = '#7a0f22';
        ctx.beginPath();
        ctx.moveTo(dx * (h - s * 0.05), s * 0.3);
        ctx.lineTo(dx * (h + s * 0.18), -s * 0.42);
        ctx.lineTo(dx * (h - s * 0.2), -s * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#d01e3c';
        ctx.beginPath();
        ctx.moveTo(dx * (h - s * 0.05), s * 0.22);
        ctx.lineTo(dx * (h + s * 0.12), -s * 0.32);
        ctx.lineTo(dx * (h - s * 0.16), -s * 0.04);
        ctx.closePath();
        ctx.fill();
        // pointed ears
        ctx.fillStyle = '#4a2d6b';
        ctx.beginPath();
        ctx.moveTo(dx * s * 0.42, -h + s * 0.12);
        ctx.lineTo(dx * s * 0.44, -h - s * 0.32);
        ctx.lineTo(dx * s * 0.08, -h + s * 0.03);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ff7ab0';
        ctx.beginPath();
        ctx.moveTo(dx * s * 0.36, -h + s * 0.06);
        ctx.lineTo(dx * s * 0.39, -h - s * 0.2);
        ctx.lineTo(dx * s * 0.18, -h + s * 0.02);
        ctx.closePath();
        ctx.fill();
      }
    },
    face(ctx, s, t, pulse) {
      const h = s / 2;
      ctx.save();
      bodyPath(ctx, 'round', -h, -h, s, s * 0.9, s);
      ctx.clip();
      ctx.fillStyle = '#1a0f26';
      ctx.beginPath();
      ctx.moveTo(-h, -h);
      ctx.lineTo(h, -h);
      ctx.lineTo(h, -s * 0.34);
      ctx.lineTo(0, -s * 0.2);
      ctx.lineTo(-h, -s * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      const closed = blinking(t, 12);
      for (const x of [-0.14, 0.17]) {
        drawGlow(ctx, s * x, -s * 0.06, s * 0.16, '#ff2040', 0.45 + pulse * 0.3);
        if (closed) {
          line(ctx, [s * (x - 0.07), -s * 0.06, s * (x + 0.07), -s * 0.06], '#1a0f26', s * 0.035);
          continue;
        }
        drawCircle(ctx, s * x, -s * 0.06, s * 0.09, '#ffffff');
        drawCircle(ctx, s * (x + 0.02), -s * 0.06, s * 0.055, '#d01e3c');
        drawCircle(ctx, s * (x + 0.025), -s * 0.06, s * 0.025, INK);
      }
      line(ctx, [-s * 0.26, -s * 0.17, -s * 0.06, -s * 0.2], '#1a0f26', s * 0.035);
      line(ctx, [s * 0.29, -s * 0.17, s * 0.09, -s * 0.2], '#1a0f26', s * 0.035);
      ctx.strokeStyle = '#1a0f26';
      ctx.lineWidth = s * 0.035;
      ctx.beginPath();
      ctx.moveTo(-s * 0.08, s * 0.13);
      ctx.quadraticCurveTo(s * 0.06, s * 0.19, s * 0.2, s * 0.1);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      for (const x of [-0.02, 0.1]) {
        ctx.beginPath();
        ctx.moveTo(s * (x - 0.03), s * 0.15);
        ctx.lineTo(s * x, s * 0.23);
        ctx.lineTo(s * (x + 0.03), s * 0.15);
        ctx.closePath();
        ctx.fill();
      }
    },
    aura(ctx, r, t) {
      drawGlow(ctx, 0, 0, r * 1.8, '#9b4dff', 0.25);
      batOrbit(ctx, r, t, false);
    },
    front(ctx, r, t) {
      batOrbit(ctx, r, t, true);
    },
  },

  wizard: {
    paint(ctx, w, h, u) {
      vfill(ctx, w, h, ['#5b6ce0', '#3949ab', '#232c7a']);
      for (let i = 0; i < 12; i++) star(ctx, -w / 2 + hash(i * 5 + 200) * w, -h / 2 + hash(i * 5 + 201) * h, u * 0.03, 'rgba(255,213,79,0.7)');
    },
    face(ctx, s, t) {
      const h = s / 2;
      // beard
      ctx.fillStyle = '#f4f4ff';
      ctx.beginPath();
      ctx.moveTo(-s * 0.37, s * 0.0);
      ctx.bezierCurveTo(-s * 0.4, s * 0.36, -s * 0.12, s * 0.44, s * 0.03, s * 0.52);
      ctx.bezierCurveTo(s * 0.18, s * 0.44, s * 0.44, s * 0.36, s * 0.41, s * 0.0);
      ctx.quadraticCurveTo(s * 0.02, s * 0.14, -s * 0.37, s * 0.0);
      ctx.closePath();
      ctx.fill();
      for (const x of [-0.15, 0.03, 0.2]) line(ctx, [s * x, s * 0.16, s * (x + 0.02), s * 0.36], 'rgba(150,150,190,0.45)', s * 0.02);
      const closed = blinking(t, 13);
      blinkEye(ctx, -s * 0.12, -s * 0.1, s * 0.085, closed);
      blinkEye(ctx, s * 0.17, -s * 0.1, s * 0.085, closed);
      ctx.fillStyle = '#ffffff';
      for (const [x, a] of [
        [-0.13, 0.25],
        [0.18, -0.25],
      ]) {
        ctx.save();
        ctx.translate(s * x, -s * 0.22);
        ctx.rotate(a);
        fillRoundRect(ctx, -s * 0.1, -s * 0.03, s * 0.2, s * 0.06, s * 0.03, '#ffffff');
        ctx.restore();
      }
      drawCircle(ctx, s * 0.03, s * 0.02, s * 0.06, '#f2b89a');
      ctx.strokeStyle = '#e6e6f5';
      ctx.lineWidth = s * 0.06;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s * 0.03, s * 0.09);
      ctx.quadraticCurveTo(-s * 0.1, s * 0.05, -s * 0.18, s * 0.12);
      ctx.moveTo(s * 0.03, s * 0.09);
      ctx.quadraticCurveTo(s * 0.16, s * 0.05, s * 0.24, s * 0.12);
      ctx.stroke();
      // wand
      line(ctx, [s * 0.32, s * 0.3, s * 0.62, -s * 0.06], '#8b5a2b', s * 0.05);
      const tw = 0.6 + 0.4 * Math.sin(t * 6);
      drawGlow(ctx, s * 0.64, -s * 0.09, s * 0.2 * tw, '#ffe066', 0.9);
      star(ctx, s * 0.64, -s * 0.09, s * 0.08, '#ffe066');
      // pointy hat
      const base = -h + s * 0.06;
      ctx.fillStyle = '#27308a';
      ctx.beginPath();
      ctx.ellipse(0, base, s * 0.56, s * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      const tip = Math.sin(t * 2) * s * 0.03;
      ctx.fillStyle = '#3949ab';
      ctx.beginPath();
      ctx.moveTo(-s * 0.36, base);
      ctx.quadraticCurveTo(-s * 0.1, -h - s * 0.3, s * 0.08, -h - s * 0.58);
      ctx.quadraticCurveTo(s * 0.26, -h - s * 0.62 + tip, s * 0.36, -h - s * 0.46 + tip);
      ctx.quadraticCurveTo(s * 0.18, -h - s * 0.4, s * 0.36, base);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-s * 0.34, base - s * 0.1, s * 0.69, s * 0.07);
      star(ctx, -s * 0.04, -h - s * 0.24, s * 0.06, '#ffd54f');
      star(ctx, s * 0.14, -h - s * 0.38, s * 0.04, '#ffd54f');
      drawCircle(ctx, s * 0.36, -h - s * 0.46 + tip, s * 0.04, '#ffd54f');
    },
    aura(ctx, r, t) {
      wizardOrbit(ctx, r, t, false);
    },
    front(ctx, r, t) {
      wizardOrbit(ctx, r, t, true);
    },
  },

  holo: {
    sheen: false,
    alpha(t) {
      return hash(Math.floor(t * 6)) > 0.85 ? 0.55 + 0.2 * Math.sin(t * 60) : 0.85;
    },
    paint(ctx, w, h, u, t) {
      vfill(ctx, w, h, ['rgba(160,250,255,0.9)', 'rgba(52,200,255,0.75)', 'rgba(110,60,255,0.7)']);
      ctx.strokeStyle = 'rgba(220,255,255,0.3)';
      ctx.lineWidth = u * 0.015;
      for (let x = -w / 2; x < w / 2; x += u * 0.16) {
        ctx.beginPath();
        ctx.moveTo(x, -h / 2);
        ctx.lineTo(x, h / 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let y = -h / 2 + ((t * u * 0.5) % (u * 0.08)); y < h / 2; y += u * 0.08) ctx.fillRect(-w / 2, y, w, u * 0.025);
    },
    face(ctx, s, t, pulse) {
      const h = s / 2;
      lighter(ctx, () => {
        ctx.strokeStyle = 'rgba(174,248,255,0.9)';
        ctx.lineWidth = s * 0.045;
        bodyPath(ctx, 'round', -h + s * 0.03, -h + s * 0.03, s * 0.94, s * 0.84, s * 0.92);
        ctx.stroke();
      });
      const closed = blinking(t, 14);
      for (const x of [-0.13, 0.17]) {
        drawGlow(ctx, s * x, -s * 0.08, s * 0.15, '#aef8ff', 0.6);
        if (closed) {
          line(ctx, [s * (x - 0.07), -s * 0.08, s * (x + 0.07), -s * 0.08], '#ffffff', s * 0.035);
          continue;
        }
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = s * 0.035;
        ctx.beginPath();
        ctx.arc(s * x, -s * 0.08, s * 0.08, 0, Math.PI * 2);
        ctx.stroke();
        drawCircle(ctx, s * (x + 0.02), -s * 0.08, s * 0.03, '#ffffff');
      }
      const pts: number[] = [];
      for (let i = 0; i <= 16; i++) {
        const x = -s * 0.16 + (i / 16) * s * 0.36;
        pts.push(x, s * 0.2 + Math.sin(i * 1.3 + t * 12) * s * 0.05 * (0.35 + pulse) * Math.sin((i / 16) * Math.PI));
      }
      line(ctx, pts, '#ffffff', s * 0.03);
    },
    aura(ctx, r, t) {
      holoRing(ctx, r, t, false);
      for (let i = 0; i < 4; i++) {
        const k = (t * 0.5 + i * 0.25) % 1;
        const size = r * 0.14;
        ctx.strokeStyle = `rgba(174,248,255,${0.8 * Math.sin(k * Math.PI)})`;
        ctx.lineWidth = Math.max(1, r * 0.04);
        ctx.strokeRect((i % 2 ? 1.2 : -1.35) * r + Math.sin(i + t) * r * 0.1, r * 0.8 - k * r * 2, size, size);
      }
    },
    front(ctx, r, t) {
      holoRing(ctx, r, t, true);
    },
  },

  angler: {
    paint(ctx, w, h, u, t, pulse) {
      vfill(ctx, w, h, ['#24529e', '#143a7a', '#081735']);
      for (let i = 0; i < 10; i++) {
        const x = -w / 2 + hash(i * 3 + 300) * w;
        const y = -h / 2 + hash(i * 3 + 301) * h;
        const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 2 + i * 1.3)) * (0.7 + pulse * 0.3);
        const c = i % 3 === 0 ? '#ff7ad9' : '#5dfff0';
        drawGlow(ctx, x, y, u * 0.08, c, a);
        drawCircle(ctx, x, y, u * 0.018, c);
      }
    },
    back(ctx, s, t, pulse) {
      const h = s / 2;
      // tail fin
      ctx.save();
      ctx.translate(-h + 2, s * 0.05);
      ctx.rotate(Math.sin(t * 6) * 0.25);
      ctx.fillStyle = '#2a6fd0';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-s * 0.28, -s * 0.24);
      ctx.quadraticCurveTo(-s * 0.18, 0, -s * 0.28, s * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // glowing lure on a stalk
      const lx = s * 0.52 + Math.sin(t * 2) * s * 0.03;
      const ly = -h - s * 0.16 + Math.cos(t * 2.4) * s * 0.03;
      ctx.strokeStyle = '#2a6fd0';
      ctx.lineWidth = s * 0.04;
      ctx.beginPath();
      ctx.moveTo(s * 0.02, -h + 2);
      ctx.quadraticCurveTo(s * 0.2, -h - s * 0.45, lx, ly);
      ctx.stroke();
      drawGlow(ctx, lx, ly, s * 0.32, '#5dfff0', 0.75 + pulse * 0.25);
      drawCircle(ctx, lx, ly, s * 0.07, '#eaffff');
    },
    face(ctx, s, t) {
      const closed = blinking(t, 15);
      for (const x of [-0.1, 0.2]) {
        if (closed) {
          blinkEye(ctx, s * x, -s * 0.1, s * 0.12, true, 0, '#eaffff');
          continue;
        }
        drawCircle(ctx, s * x, -s * 0.1, s * 0.13, '#eaffff');
        drawCircle(ctx, s * (x + 0.03), -s * 0.1, s * 0.085, INK);
        drawCircle(ctx, s * (x + 0.06), -s * 0.14, s * 0.03, '#ffffff');
      }
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(-s * 0.08, s * 0.14);
      ctx.quadraticCurveTo(s * 0.1, s * 0.38, s * 0.32, s * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 5; i++) {
        const x = -s * 0.04 + i * s * 0.08;
        ctx.beginPath();
        ctx.moveTo(x - s * 0.025, s * 0.145);
        ctx.lineTo(x, s * 0.2);
        ctx.lineTo(x + s * 0.025, s * 0.145);
        ctx.closePath();
        ctx.fill();
      }
    },
    aura(ctx, r, t) {
      drawGlow(ctx, 0, 0, r * 1.7, '#2ab8ff', 0.25);
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.5 + i / 3) % 1;
        ctx.strokeStyle = `rgba(200,255,255,${0.7 * (1 - k)})`;
        ctx.lineWidth = Math.max(1, r * 0.05);
        ctx.beginPath();
        ctx.arc(-r * 0.6 + i * r * 0.5 + Math.sin(t * 2 + i) * r * 0.1, -r * 0.9 - k * r * 1.2, r * (0.06 + 0.05 * k), 0, Math.PI * 2);
        ctx.stroke();
      }
    },
  },

  phoenix: {
    paint(ctx, w, h, u, t) {
      vfill(ctx, w, h, ['#ffe680', '#ff9a1f', '#e0301e', '#9c1020']);
      lighter(ctx, () => {
        for (let i = 0; i < 6; i++) {
          const x = -w / 2 + ((i + 0.5) * w) / 6 + Math.sin(t * 3 + i) * u * 0.03;
          flame(ctx, x, h / 2 + 2, u * 0.2, u * (0.35 + 0.18 * Math.sin(t * 9 + i * 1.7)), 'rgba(255,220,120,0.3)', Math.sin(t * 7 + i) * u * 0.04);
        }
      });
    },
    back(ctx, s, t) {
      const h = s / 2;
      for (let i = 0; i < 5; i++) {
        const x = -s * 0.3 + i * s * 0.15;
        const tall = s * (0.26 + (i === 2 ? 0.16 : i % 2 ? 0.08 : 0) + 0.08 * Math.sin(t * 13 + i * 1.7));
        const lean = -s * 0.08 + Math.sin(t * 9 + i) * s * 0.04;
        const g = ctx.createLinearGradient(0, -h + s * 0.1, 0, -h - tall);
        g.addColorStop(0, '#ff3a1f');
        g.addColorStop(0.6, '#ff9a1f');
        g.addColorStop(1, '#ffe066');
        flame(ctx, x, -h + s * 0.12, s * 0.2, tall + s * 0.12, g, lean);
        lighter(ctx, () => flame(ctx, x, -h + s * 0.1, s * 0.09, tall * 0.6 + s * 0.08, 'rgba(255,243,176,0.8)', lean * 0.6));
      }
      // tail feathers
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.translate(-h + s * 0.06, -s * 0.12 + i * s * 0.16);
        ctx.rotate(-Math.PI / 2 - 0.15 + i * 0.15);
        flame(ctx, 0, 0, s * 0.16, s * (0.3 + 0.06 * Math.sin(t * 10 + i)), i === 1 ? '#ffb020' : '#ff5a1f');
        ctx.restore();
      }
    },
    face(ctx, s) {
      for (const x of [-0.14, 0.16]) {
        drawGlow(ctx, s * x, -s * 0.08, s * 0.18, '#ffb020', 0.8);
        ctx.fillStyle = '#fff8d0';
        ctx.beginPath();
        ctx.ellipse(s * x, -s * 0.08, s * 0.1, s * 0.085, 0, 0, Math.PI * 2);
        ctx.fill();
        drawCircle(ctx, s * (x + 0.03), -s * 0.08, s * 0.055, '#ff6a00');
        drawCircle(ctx, s * (x + 0.035), -s * 0.08, s * 0.026, INK);
      }
      line(ctx, [-s * 0.27, -s * 0.22, -s * 0.06, -s * 0.15], '#7a0f0f', s * 0.045);
      line(ctx, [s * 0.29, -s * 0.22, s * 0.08, -s * 0.15], '#7a0f0f', s * 0.045);
      ctx.fillStyle = '#ffcc33';
      ctx.beginPath();
      ctx.moveTo(-s * 0.02, s * 0.06);
      ctx.lineTo(s * 0.22, s * 0.13);
      ctx.lineTo(-s * 0.02, s * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e09a00';
      ctx.beginPath();
      ctx.moveTo(-s * 0.02, s * 0.13);
      ctx.lineTo(s * 0.22, s * 0.13);
      ctx.lineTo(-s * 0.02, s * 0.2);
      ctx.closePath();
      ctx.fill();
    },
    aura(ctx, r, t, pulse) {
      drawGlow(ctx, 0, -r * 0.1, r * 2.3, '#ff6a00', 0.38 + pulse * 0.25);
      embers(ctx, r, t, 0);
    },
    front(ctx, r, t) {
      embers(ctx, r, t, 1);
    },
    feathers: ['#fff3b0', '#ffb020', '#ff4a1f'],
    wingGlow: '#ff8a00',
  },

  icecrown: {
    shape: 'gem',
    paint(ctx, w, h, u, t) {
      vfill(ctx, w, h, ['#ffffff', '#c6ecff', '#7cc8f5', '#4a9ee0']);
      for (let i = 0; i < 4; i++) {
        const x0 = (i % 2 ? 1 : -1) * w * 0.5;
        const y0 = (i < 2 ? -1 : 1) * h * 0.5;
        const pts = [x0, y0];
        let x = x0;
        let y = y0;
        for (let k = 0; k < 3; k++) {
          x -= Math.sign(x0) * u * (0.08 + hash(i * 9 + k) * 0.08);
          y -= Math.sign(y0) * u * (0.05 + hash(i * 9 + k + 4) * 0.08);
          pts.push(x, y);
        }
        line(ctx, pts, 'rgba(255,255,255,0.75)', u * 0.018);
      }
      shine(ctx, w, h, u, t, 2.2);
    },
    back(ctx, s, t) {
      const h = s / 2;
      for (let i = -2; i <= 2; i++) {
        const x = i * s * 0.13;
        const tall = s * (0.2 + (2 - Math.abs(i)) * 0.1);
        const g = ctx.createLinearGradient(0, -h, 0, -h - tall);
        g.addColorStop(0, 'rgba(120,200,255,0.95)');
        g.addColorStop(1, 'rgba(255,255,255,0.95)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - s * 0.065, -h + s * 0.08);
        ctx.lineTo(x, -h - tall);
        ctx.lineTo(x + s * 0.065, -h + s * 0.08);
        ctx.closePath();
        ctx.fill();
        line(ctx, [x, -h - tall, x + s * 0.02, -h + s * 0.02], 'rgba(255,255,255,0.8)', s * 0.015);
      }
      sparkle(ctx, 0, -h - s * 0.4, s * 0.12, '#ffffff', 0.5 + 0.5 * Math.sin(t * 4));
    },
    face(ctx, s, t) {
      const closed = blinking(t, 16);
      for (const x of [-0.13, 0.17]) {
        if (closed) {
          blinkEye(ctx, s * x, -s * 0.05, s * 0.1, true, 0, '#1f4f8a');
        } else {
          drawCircle(ctx, s * x, -s * 0.05, s * 0.1, '#ffffff');
          drawCircle(ctx, s * (x + 0.02), -s * 0.05, s * 0.066, '#2a8fe0');
          drawCircle(ctx, s * (x + 0.025), -s * 0.05, s * 0.034, INK);
          drawCircle(ctx, s * (x + 0.05), -s * 0.08, s * 0.02, '#ffffff');
        }
        for (let k = 0; k < 3; k++) line(ctx, [s * (x - 0.06 + k * 0.05), -s * 0.15, s * (x - 0.08 + k * 0.06), -s * 0.2], '#1f4f8a', s * 0.02);
      }
      cheeks(ctx, s, 'rgba(120,190,255,0.5)', 0.14);
      mouth(ctx, s * 0.02, s * 0.24, s * 0.08, '#1f4f8a');
      snowflake(ctx, s * 0.33, s * 0.24, s * 0.06, 0, '#ffffff');
    },
    aura(ctx, r, t, pulse) {
      drawGlow(ctx, 0, 0, r * 2.2, '#8fd8ff', 0.4 + pulse * 0.2);
      flakes(ctx, r, t, false);
    },
    front(ctx, r, t) {
      flakes(ctx, r, t, true);
      for (let i = 0; i < 3; i++) {
        const a = Math.max(0, Math.sin(t * 4 + i * 2));
        sparkle(ctx, (hash(i + 500) - 0.5) * r * 2.2, (hash(i + 510) - 0.5) * r * 2.2, r * 0.13, '#ffffff', a);
      }
    },
    feathers: ['#ffffff', '#d8f4ff', '#7cc8f5'],
    wingGlow: '#bfe8ff',
  },

  swirl: {
    sheen: false,
    paint(ctx, w, h, u, t) {
      vfill(ctx, w, h, ['#4a1c94', '#2a0f5c', '#12062e']);
      lighter(ctx, () => {
        ctx.save();
        ctx.translate(0, u * 0.14);
        ctx.rotate(t * 0.6);
        for (let arm = 0; arm < 2; arm++) {
          for (let j = 0; j < 24; j++) {
            const a = arm * Math.PI + j * 0.28;
            const rr = u * 0.02 + j * u * 0.022;
            drawCircle(ctx, Math.cos(a) * rr, Math.sin(a) * rr, u * (0.055 - j * 0.0016), arm ? 'rgba(106,213,255,0.32)' : 'rgba(255,106,213,0.32)');
          }
        }
        ctx.restore();
        drawGlow(ctx, 0, u * 0.14, u * 0.16, '#ffd6f5', 0.7);
      });
      for (let i = 0; i < 12; i++) {
        const a = 0.3 + 0.7 * Math.abs(Math.sin(t * (1 + hash(i) * 2) + i));
        drawCircle(ctx, -w / 2 + hash(i * 3 + 400) * w, -h / 2 + hash(i * 3 + 401) * h, u * 0.014, `rgba(255,255,255,${a})`);
      }
    },
    face(ctx, s, t) {
      const closed = blinking(t, 17);
      for (const x of [-0.14, 0.17]) {
        if (closed) {
          blinkEye(ctx, s * x, -s * 0.08, s * 0.11, true, 0, '#ffd6f5');
          continue;
        }
        drawCircle(ctx, s * x, -s * 0.08, s * 0.11, '#ffffff');
        drawCircle(ctx, s * (x + 0.03), -s * 0.08, s * 0.065, '#2a0f5c');
        drawCircle(ctx, s * (x + 0.03), -s * 0.08, s * 0.065 * 0.55, '#ff6ad5');
        star(ctx, s * (x + 0.05), -s * 0.11, s * 0.03, '#ffffff');
      }
      mouth(ctx, s * 0.03, s * 0.25, s * 0.1, '#8be9ff');
    },
    aura(ctx, r, t, pulse) {
      drawGlow(ctx, -r * 0.6, -r * 0.3, r * 1.6, '#b46bff', 0.4 + pulse * 0.15);
      drawGlow(ctx, r * 0.5, r * 0.4, r * 1.4, '#ff6ad5', 0.35 + pulse * 0.15);
      ctx.strokeStyle = 'rgba(255,220,180,0.18)';
      ctx.lineWidth = Math.max(1, r * 0.04);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.1, r * 1.75, r * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      planet(ctx, r, t, false);
      for (let i = 0; i < 5; i++) {
        const a = Math.max(0, Math.sin(t * 2.5 + i * 1.9));
        sparkle(ctx, Math.cos(i * 1.3) * r * 1.7, Math.sin(i * 1.3) * r * 1.5, r * 0.14, i % 2 ? '#ffd6f5' : '#c9f4ff', a);
      }
    },
    front(ctx, r, t) {
      planet(ctx, r, t, true);
    },
    feathers: ['#ffd1f5', '#b46bff', '#4b2a9e'],
    wingGlow: '#ff6ad5',
  },

  sunheart: {
    paint(ctx, w, h, u, t) {
      vfill(ctx, w, h, ['#fff4b0', '#ffc107', '#e08a00']);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = u * 0.03;
      for (let i = -4; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(0, -h / 2 - u * 0.2);
        ctx.lineTo(i * u * 0.18, h / 2);
        ctx.stroke();
      }
      shine(ctx, w, h, u, t, 2.5, 'rgba(255,255,255,0.45)');
    },
    back(ctx, s, t) {
      const h = s / 2;
      const y = -h - s * 0.18 + Math.sin(t * 2.5) * s * 0.03;
      drawGlow(ctx, 0, y, s * 0.4, '#fff3a0', 0.6);
      ctx.strokeStyle = '#fff3a0';
      ctx.lineWidth = s * 0.055;
      ctx.beginPath();
      ctx.ellipse(0, y, s * 0.3, s * 0.08, 0, 0, Math.PI * 2);
      ctx.stroke();
    },
    face(ctx, s, t) {
      const cx = s * 0.02;
      const cy = -s * 0.3;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = s * 0.02;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + t;
        ctx.moveTo(cx + Math.cos(a) * s * 0.06, cy + Math.sin(a) * s * 0.06);
        ctx.lineTo(cx + Math.cos(a) * s * 0.1, cy + Math.sin(a) * s * 0.1);
      }
      ctx.stroke();
      drawCircle(ctx, cx, cy, s * 0.045, '#ffffff');
      const closed = blinking(t, 18);
      for (const x of [-0.13, 0.17]) {
        if (closed) {
          blinkEye(ctx, s * x, -s * 0.06, s * 0.1, true, 0, '#8a4b00');
          continue;
        }
        drawCircle(ctx, s * x, -s * 0.06, s * 0.1, '#ffffff');
        drawCircle(ctx, s * (x + 0.025), -s * 0.06, s * 0.065, '#e06a00');
        drawCircle(ctx, s * (x + 0.03), -s * 0.06, s * 0.035, '#3a1a00');
        drawCircle(ctx, s * (x + 0.05), -s * 0.09, s * 0.02, '#ffffff');
      }
      cheeks(ctx, s, 'rgba(255,120,40,0.45)', 0.13);
      mouth(ctx, s * 0.02, s * 0.25, s * 0.1, '#8a4b00');
    },
    aura(ctx, r, t, pulse) {
      drawGlow(ctx, 0, 0, r * 2.4, '#ffb300', 0.45 + pulse * 0.25);
      lighter(ctx, () => {
        ctx.rotate(t * 0.5);
        const g = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.15);
        g.addColorStop(0, 'rgba(255,236,140,0.9)');
        g.addColorStop(1, 'rgba(255,160,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8;
          const len = r * (i % 2 ? 1.55 : 2.1) * (1 + pulse * 0.12);
          ctx.moveTo(Math.cos(a - 0.1) * r * 0.7, Math.sin(a - 0.1) * r * 0.7);
          ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
          ctx.lineTo(Math.cos(a + 0.1) * r * 0.7, Math.sin(a + 0.1) * r * 0.7);
        }
        ctx.fill();
      });
    },
    front(ctx, r, t) {
      for (let i = 0; i < 4; i++) {
        const o = orbit(t * 1.8 + (i * Math.PI) / 2, r * 1.35, r * 0.45);
        if (!o.front) continue;
        drawGlow(ctx, o.x, o.y, r * 0.22, '#fff6c0', 0.9);
        drawCircle(ctx, o.x, o.y, r * 0.05, '#ffffff');
      }
    },
    feathers: ['#ffffff', '#ffe066', '#ffb300'],
    wingGlow: '#ffd54f',
  },

  beatking: {
    paint(ctx, w, h, u, t) {
      const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${Math.floor(t * 80 + i * 50) % 360}, 90%, ${i % 2 ? 56 : 72}%)`);
      ctx.fillStyle = g;
      ctx.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(-w / 2, -u * 0.14, w, u * 0.05);
      shine(ctx, w, h, u, t, 1.8, 'rgba(255,255,255,0.8)');
    },
    back(ctx, s, t, pulse) {
      const h = s / 2;
      const y = -h - s * 0.14 + Math.sin(t * 2.5) * s * 0.035 - pulse * s * 0.03;
      drawGlow(ctx, 0, y - s * 0.05, s * 0.45, '#ffe066', 0.55 + pulse * 0.3);
      const g = ctx.createLinearGradient(0, y - s * 0.28, 0, y);
      g.addColorStop(0, '#fffbe0');
      g.addColorStop(1, '#ffc21a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, y);
      ctx.lineTo(-s * 0.34, y - s * 0.24);
      ctx.lineTo(-s * 0.16, y - s * 0.1);
      ctx.lineTo(0, y - s * 0.3);
      ctx.lineTo(s * 0.16, y - s * 0.1);
      ctx.lineTo(s * 0.34, y - s * 0.24);
      ctx.lineTo(s * 0.3, y);
      ctx.closePath();
      ctx.fill();
      for (let i = -1; i <= 1; i++) drawCircle(ctx, i * s * 0.15, y - s * 0.05, s * 0.035, `hsl(${Math.floor(t * 120 + i * 120 + 360) % 360}, 95%, 60%)`);
    },
    face(ctx, s, t, pulse) {
      fillRoundRect(ctx, -s * 0.4, -s * 0.27, s * 0.8, s * 0.22, s * 0.11, '#0b0620');
      const closed = blinking(t, 19);
      for (const x of [-0.14, 0.16]) {
        drawGlow(ctx, s * x, -s * 0.16, s * 0.16, '#3ff0ff', 0.8);
        fillRoundRect(ctx, s * (x - 0.07), closed ? -s * 0.17 : -s * 0.21, s * 0.14, closed ? s * 0.025 : s * 0.1, s * 0.05, '#c8feff');
      }
      fillRoundRect(ctx, -s * 0.27, s * 0.04, s * 0.54, s * 0.3, s * 0.08, '#0b0620');
      for (let i = 0; i < 7; i++) {
        const v = 0.25 + 0.75 * Math.abs(Math.sin(t * 7 + i * 1.3)) * (0.55 + pulse * 0.45);
        const bh = v * s * 0.22;
        fillRoundRect(ctx, -s * 0.235 + i * s * 0.068, s * 0.3 - bh, s * 0.05, bh, s * 0.015, `hsl(${Math.floor(i * 45 + t * 60) % 360}, 95%, 62%)`);
      }
    },
    aura(ctx, r, t, pulse) {
      drawGlow(ctx, -r * 0.3, 0, r * 2.3, '#ff3fa4', 0.35 + pulse * 0.3);
      drawGlow(ctx, r * 0.3, 0, r * 2.0, '#3ff0ff', 0.3 + pulse * 0.25);
      for (let j = 0; j < 2; j++) {
        const k = (t * 1.2 + j * 0.5) % 1;
        ctx.strokeStyle = `hsla(${Math.floor(t * 90 + j * 180) % 360}, 95%, 65%, ${0.7 * (1 - k)})`;
        ctx.lineWidth = Math.max(1, r * 0.1 * (1 - k));
        ctx.beginPath();
        ctx.arc(0, 0, r * (1 + k * 1.3), 0, Math.PI * 2);
        ctx.stroke();
      }
      notes(ctx, r, t, false);
    },
    front(ctx, r, t) {
      notes(ctx, r, t, true);
      for (let i = 0; i < 7; i++) {
        const a = Math.max(0, Math.sin(t * 4 + i * 1.6));
        sparkle(ctx, (hash(i + 700) - 0.5) * r * 3, (hash(i + 710) - 0.5) * r * 3, r * 0.12, `hsl(${(i * 50) % 360}, 100%, 80%)`, a * a);
      }
    },
    feathers: ['#ffffff', '#3ff0ff', '#ff3fa4'],
    wingGlow: '#ff3fa4',
  },
};

// ---------------------------------------------------------------- orbiting extras

function batOrbit(ctx: Ctx, r: number, t: number, front: boolean): void {
  for (let i = 0; i < 2; i++) {
    const o = orbit(t * 1.6 + i * Math.PI, r * 1.55, r * 0.5, -r * 0.55);
    if (o.front !== front) continue;
    const f = Math.sin(t * 18 + i * 2);
    const k = r * 0.13;
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.fillStyle = '#1a0f26';
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(d * k * 2.2, -k * f * 1.2);
      ctx.lineTo(d * k * 1.6, k * 0.3);
      ctx.lineTo(d * k * 1.0, k * 0.1 - k * f * 0.3);
      ctx.lineTo(d * k * 0.5, k * 0.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(0, k * 0.1, k * 0.55, k * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
    drawCircle(ctx, -k * 0.2, -k * 0.05, Math.max(0.6, k * 0.15), '#ff3355');
    drawCircle(ctx, k * 0.2, -k * 0.05, Math.max(0.6, k * 0.15), '#ff3355');
    ctx.restore();
  }
}

function wizardOrbit(ctx: Ctx, r: number, t: number, front: boolean): void {
  for (let i = 0; i < 3; i++) {
    for (let k = 3; k >= 0; k--) {
      const o = orbit(t * 2 + (i * Math.PI * 2) / 3 - k * 0.14, r * 1.4, r * 0.55, r * 0.05);
      if (o.front !== front) continue;
      if (k === 0) sparkle(ctx, o.x, o.y, r * 0.17, '#ffe066', 1);
      else drawCircle(ctx, o.x, o.y, r * 0.06 * (1 - k / 4), `rgba(255,224,102,${0.6 - k * 0.15})`);
    }
  }
}

function holoRing(ctx: Ctx, r: number, t: number, front: boolean): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(52,231,255,0.75)';
  ctx.lineWidth = Math.max(1.2, r * 0.07);
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a0 = t * 1.6 + (i * Math.PI) / 6;
    const mid = Math.sin(a0 + 0.2);
    if (mid > 0 !== front) continue;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.15, r * 1.45, r * 0.38, 0, a0, a0 + 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

function embers(ctx: Ctx, r: number, t: number, half: number): void {
  lighter(ctx, () => {
    for (let i = half; i < 16; i += 2) {
      const k = (t * 0.6 + hash(i + 900)) % 1;
      const x = (hash(i * 3 + 901) - 0.5) * r * 2.1 + Math.sin(t * 3 + i) * r * 0.2;
      const y = r * 0.6 - k * r * 2.7;
      const c = k < 0.5 ? '255,224,102' : '255,90,31';
      drawCircle(ctx, x, y, r * 0.075 * (1 - k) + 0.6, `rgba(${c},${1 - k})`);
    }
  });
}

function flakes(ctx: Ctx, r: number, t: number, front: boolean): void {
  for (let i = 0; i < 6; i++) {
    const o = orbit(t * 0.8 + (i * Math.PI) / 3, r * 1.6, r * 0.55, -r * 0.05);
    if (o.front !== front) continue;
    snowflake(ctx, o.x, o.y, r * (front ? 0.2 : 0.15), t * 1.5 + i, front ? '#ffffff' : 'rgba(255,255,255,0.75)');
  }
}

function planet(ctx: Ctx, r: number, t: number, front: boolean): void {
  const o = orbit(t * 1.3, r * 1.75, r * 0.55, -r * 0.1);
  if (o.front !== front) return;
  const pr = r * (front ? 0.3 : 0.24);
  const g = ctx.createRadialGradient(o.x - pr * 0.4, o.y - pr * 0.4, 0, o.x, o.y, pr);
  g.addColorStop(0, '#ffd9a0');
  g.addColorStop(1, '#d9541a');
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(-0.35);
  ctx.strokeStyle = 'rgba(255,230,176,0.9)';
  ctx.lineWidth = Math.max(1, pr * 0.22);
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 1.8, pr * 0.5, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  drawCircle(ctx, o.x, o.y, pr, g);
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(-0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 1.8, pr * 0.5, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}

function notes(ctx: Ctx, r: number, t: number, front: boolean): void {
  for (let i = 0; i < 3; i++) {
    const o = orbit(t * 1.5 + (i * Math.PI * 2) / 3, r * 1.65, r * 0.6, -r * 0.1);
    if (o.front !== front) continue;
    const c = `hsl(${Math.floor(i * 120 + t * 60) % 360}, 95%, 68%)`;
    drawGlow(ctx, o.x, o.y, r * 0.35, c, 0.6);
    note(ctx, o.x - r * 0.05, o.y + r * 0.12, r * 0.13, c);
  }
}

// ---------------------------------------------------------------- used by skins.ts

export const PLUS_ART: Readonly<Record<string, SkinArt>> = ART;

/** Behind-the-figure effects, in every mode. Call with the context at the figure's center, not turned. */
export function drawPlusAura(ctx: Ctx, art: SkinArt, r: number, t: number, pulse: number, front: boolean): void {
  const fn = front ? art.front : art.aura;
  if (!fn) return;
  ctx.save();
  fn(ctx, r, t, pulse);
  ctx.restore();
}

/** The cube: call with the context at its center. Aura layers only when aura is true. */
export function drawPlusFigure(
  ctx: Ctx,
  skin: Skin,
  art: SkinArt,
  s: number,
  rot: number,
  t: number,
  stretch: number,
  pulse: number,
  aura: boolean,
): void {
  const h = s / 2;
  if (aura) drawPlusAura(ctx, art, h, t, pulse, false);
  ctx.save();
  ctx.rotate(rot);
  if (stretch !== 0) ctx.scale(1 - stretch * 0.2, 1 + stretch * 0.24);
  if (art.back) {
    ctx.save();
    art.back(ctx, s, t, pulse);
    ctx.restore();
  }
  if (art.alpha) ctx.globalAlpha *= art.alpha(t);
  const shape = art.shape ?? 'round';
  bodyPath(ctx, shape, -h, -h, s, s, s);
  ctx.fillStyle = shade(skin.color, -0.35);
  ctx.fill();
  ctx.save();
  bodyPath(ctx, shape, -h, -h, s, s * 0.9, s);
  ctx.clip();
  art.paint(ctx, s, s, s, t, pulse);
  ctx.restore();
  if (art.sheen !== false) fillRoundRect(ctx, -h + s * 0.1, -h + s * 0.07, s * 0.36, s * 0.12, s * 0.06, 'rgba(255,255,255,0.32)');
  ctx.save();
  art.face(ctx, s, t, pulse);
  ctx.restore();
  ctx.restore();
  if (aura) drawPlusAura(ctx, art, h, t, pulse, true);
}

/** Jet hull and tail fin in the design's paint. Context at the jet's center, turned. */
export function drawPlusJetHull(ctx: Ctx, skin: Skin, art: SkinArt, s: number, t: number, pulse: number): void {
  ctx.fillStyle = shade(skin.color2, -0.3);
  ctx.beginPath();
  ctx.moveTo(-s * 0.48, -s * 0.02);
  ctx.lineTo(-s * 0.62, -s * 0.36);
  ctx.lineTo(-s * 0.3, -s * 0.06);
  ctx.closePath();
  ctx.fill();
  const hull = (): void => {
    ctx.beginPath();
    ctx.moveTo(-s * 0.52, -s * 0.06);
    ctx.lineTo(s * 0.34, -s * 0.06);
    ctx.quadraticCurveTo(s * 0.66, s * 0.02, s * 0.34, s * 0.28);
    ctx.lineTo(-s * 0.46, s * 0.28);
    ctx.quadraticCurveTo(-s * 0.6, s * 0.1, -s * 0.52, -s * 0.06);
    ctx.closePath();
  };
  hull();
  ctx.fillStyle = shade(skin.color, -0.4);
  ctx.fill();
  ctx.save();
  hull();
  ctx.clip();
  ctx.translate(0, s * 0.11);
  art.paint(ctx, s * 1.3, s * 0.36, s * 0.7, t, pulse);
  const g = ctx.createLinearGradient(0, -s * 0.17, 0, s * 0.17);
  g.addColorStop(0, 'rgba(255,255,255,0.28)');
  g.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = g;
  ctx.fillRect(-s * 0.7, -s * 0.2, s * 1.4, s * 0.4);
  ctx.restore();
  ctx.strokeStyle = shade(skin.color2, -0.2);
  ctx.lineWidth = Math.max(1, s * 0.035);
  hull();
  ctx.stroke();
  fillRoundRect(ctx, -s * 0.4, s * 0.17, s * 0.72, s * 0.05, s * 0.025, skin.color2);
  fillRoundRect(ctx, -s * 0.3, -s * 0.03, s * 0.5, s * 0.045, s * 0.022, 'rgba(255,255,255,0.45)');
}

/** The arrow dart in the design's paint. Context at the arrow's center, turned. */
export function drawPlusArrow(ctx: Ctx, skin: Skin, art: SkinArt, s: number, t: number, pulse: number): void {
  ctx.fillStyle = shade(skin.color2, -0.35);
  ctx.beginPath();
  ctx.moveTo(s * 0.62, 0);
  ctx.lineTo(-s * 0.46, -s * 0.42);
  ctx.lineTo(-s * 0.22, 0);
  ctx.lineTo(-s * 0.46, s * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(s * 0.52, 0);
  ctx.lineTo(-s * 0.38, -s * 0.33);
  ctx.lineTo(-s * 0.18, 0);
  ctx.lineTo(-s * 0.38, s * 0.33);
  ctx.closePath();
  ctx.clip();
  ctx.translate(s * 0.07, 0);
  art.paint(ctx, s * 0.95, s * 0.7, s * 0.8, t, pulse);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(-s * 0.6, -s * 0.4, s * 1.2, s * 0.39);
  ctx.restore();
  drawGlow(ctx, s * 0.06, 0, s * 0.3, skin.color2, 0.5 + pulse * 0.3);
  drawCircle(ctx, s * 0.06, 0, s * 0.12 + pulse * s * 0.03, skin.color2);
  drawCircle(ctx, s * 0.06, 0, s * 0.055, '#ffffff');
}

/** Wing colors for the wings mode. */
export function plusFeathers(skin: Skin, art: SkinArt | undefined): [string, string, string] {
  return art?.feathers ?? ['#ffffff', skin.color2, shade(skin.color2, -0.25)];
}
