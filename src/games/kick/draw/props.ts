/** Obstacles in the slightly tilted view: round props, walls, turning bars and laser gates. */
import { shade } from '../../../core/color';
import { hash } from '../../../core/math';
import { barAngle, laserOn } from '../logic';
import type { BarSpec, BlockKind, BlockSpec, LaserSpec, PropKind } from '../types';
import { bucketFor, drawSprite, scaleOf, sprite } from './cache';
import { NEAR, kAt, project, thickSeg, type View } from './view';

function ell(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient): void {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  c.fill();
}

function ball(c: CanvasRenderingContext2D, x: number, y: number, r: number, base: string): void {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, shade(base, 0.35));
  g.addColorStop(0.6, base);
  g.addColorStop(1, shade(base, -0.35));
  ell(c, x, y, r, r, g);
}

/** Height of a prop above the ground (for sorting and the sprite size). */
function propHeight(kind: PropKind, r: number): number {
  switch (kind) {
    case 'cone':
      return r * 2.4;
    case 'tree':
      return r * 3.4;
    case 'snowman':
      return r * 3.3;
    case 'cactus':
      return r * 3.6;
    case 'pillar':
      return r * 3.2;
    case 'crystal':
      return r * 2.8;
    case 'barrel':
      return r * 2.2;
    case 'buoy':
      return r * 1.9;
    default:
      return r * 1.8;
  }
}

function paintProp(c: CanvasRenderingContext2D, kind: PropKind, r: number, ax: number, ay: number, world: number): void {
  const x = ax;
  const y = ay;
  switch (kind) {
    case 'cone': {
      ell(c, x, y, r, r * 0.45, '#e05a12');
      c.fillStyle = '#ff7a1f';
      c.beginPath();
      c.moveTo(x - r * 0.8, y);
      c.lineTo(x - r * 0.12, y - r * 2.3);
      c.lineTo(x + r * 0.12, y - r * 2.3);
      c.lineTo(x + r * 0.8, y);
      c.closePath();
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(x - r * 0.55, y - r * 0.75);
      c.lineTo(x - r * 0.36, y - r * 1.35);
      c.lineTo(x + r * 0.36, y - r * 1.35);
      c.lineTo(x + r * 0.55, y - r * 0.75);
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.beginPath();
      c.moveTo(x - r * 0.45, y - r * 0.1);
      c.lineTo(x - r * 0.08, y - r * 2.2);
      c.lineTo(x - r * 0.02, y - r * 2.2);
      c.lineTo(x - r * 0.2, y - r * 0.1);
      c.closePath();
      c.fill();
      break;
    }
    case 'tree': {
      c.fillStyle = '#7a4f2a';
      c.fillRect(x - r * 0.18, y - r * 1.4, r * 0.36, r * 1.4);
      const greens = world === 4 ? ['#1f6b2c', '#2f8a3a', '#4fb050'] : ['#2f7d32', '#43a047', '#7cc85a'];
      ball(c, x, y - r * 2.1, r * 1.05, greens[0]);
      ball(c, x - r * 0.45, y - r * 2.4, r * 0.7, greens[1]);
      ball(c, x + r * 0.35, y - r * 2.6, r * 0.6, greens[2]);
      break;
    }
    case 'rock': {
      const base = world === 4 ? '#7c7a66' : world === 3 ? '#a4552a' : '#9a917f';
      c.fillStyle = shade(base, -0.3);
      c.beginPath();
      c.moveTo(x - r, y);
      c.lineTo(x - r * 0.9, y - r * 0.9);
      c.lineTo(x - r * 0.3, y - r * 1.55);
      c.lineTo(x + r * 0.5, y - r * 1.4);
      c.lineTo(x + r, y - r * 0.6);
      c.lineTo(x + r * 0.95, y);
      c.closePath();
      c.fill();
      c.fillStyle = base;
      c.beginPath();
      c.moveTo(x - r * 0.9, y - r * 0.9);
      c.lineTo(x - r * 0.3, y - r * 1.55);
      c.lineTo(x + r * 0.5, y - r * 1.4);
      c.lineTo(x + r * 0.2, y - r * 0.7);
      c.lineTo(x - r * 0.6, y - r * 0.55);
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.25)';
      c.beginPath();
      c.moveTo(x - r * 0.3, y - r * 1.55);
      c.lineTo(x + r * 0.5, y - r * 1.4);
      c.lineTo(x + r * 0.1, y - r * 1.2);
      c.closePath();
      c.fill();
      if (world === 1) ell(c, x + r * 0.2, y - r * 1.45, r * 0.18, r * 0.08, '#ffffff');
      break;
    }
    case 'snowman': {
      ball(c, x, y - r * 0.85, r, '#f4f9ff');
      ball(c, x, y - r * 2.1, r * 0.72, '#f7fbff');
      ball(c, x, y - r * 3.0, r * 0.5, '#ffffff');
      c.fillStyle = '#1b2a3a';
      ell(c, x - r * 0.17, y - r * 3.07, r * 0.07, r * 0.07, '#1b2a3a');
      ell(c, x + r * 0.17, y - r * 3.07, r * 0.07, r * 0.07, '#1b2a3a');
      c.fillStyle = '#ff8a1f';
      c.beginPath();
      c.moveTo(x, y - r * 2.97);
      c.lineTo(x + r * 0.45, y - r * 2.9);
      c.lineTo(x, y - r * 2.86);
      c.closePath();
      c.fill();
      c.fillStyle = '#e83a3a';
      c.fillRect(x - r * 0.55, y - r * 2.62, r * 1.1, r * 0.2);
      c.fillRect(x + r * 0.2, y - r * 2.62, r * 0.2, r * 0.6);
      for (let i = 0; i < 3; i++) ell(c, x, y - r * (1.75 + i * 0.25) + r * 0.5, r * 0.07, r * 0.07, '#1b2a3a');
      c.strokeStyle = '#6b4a2a';
      c.lineWidth = r * 0.1;
      c.beginPath();
      c.moveTo(x - r * 0.6, y - r * 2.2);
      c.lineTo(x - r * 1.3, y - r * 2.7);
      c.moveTo(x + r * 0.6, y - r * 2.2);
      c.lineTo(x + r * 1.3, y - r * 2.6);
      c.stroke();
      break;
    }
    case 'crystal': {
      const cols = ['#9ce8ff', '#5fc8f0', '#d8f8ff'];
      for (const [dx, h, w, k] of [
        [-0.45, 1.8, 0.4, 1],
        [0.45, 2.0, 0.4, 1],
        [0, 2.7, 0.55, 0],
      ] as const) {
        c.fillStyle = cols[k];
        c.beginPath();
        c.moveTo(x + (dx - w) * r, y);
        c.lineTo(x + (dx - w) * r, y - h * r * 0.7);
        c.lineTo(x + dx * r, y - h * r);
        c.lineTo(x + (dx + w) * r, y - h * r * 0.7);
        c.lineTo(x + (dx + w) * r, y);
        c.closePath();
        c.fill();
        c.fillStyle = 'rgba(255,255,255,0.5)';
        c.beginPath();
        c.moveTo(x + (dx - w) * r, y - h * r * 0.7);
        c.lineTo(x + dx * r, y - h * r);
        c.lineTo(x + dx * r, y);
        c.lineTo(x + (dx - w) * r, y);
        c.closePath();
        c.fill();
      }
      break;
    }
    case 'cactus': {
      const g = c.createLinearGradient(x - r, 0, x + r, 0);
      g.addColorStop(0, '#2f8a3a');
      g.addColorStop(0.5, '#4fbf55');
      g.addColorStop(1, '#23702e');
      const arm = (ax0: number, ay0: number, w: number, h: number): void => {
        c.fillStyle = g;
        c.beginPath();
        c.roundRect(ax0 - w / 2, ay0 - h, w, h, w / 2);
        c.fill();
      };
      arm(x, y, r * 0.95, r * 3.5);
      arm(x - r * 0.75, y - r * 1.2, r * 0.55, r * 1.3);
      c.fillRect(x - r * 0.75, y - r * 1.45, r * 0.6, r * 0.4);
      arm(x + r * 0.75, y - r * 1.8, r * 0.55, r * 1.2);
      c.fillRect(x + r * 0.2, y - r * 2.05, r * 0.6, r * 0.4);
      c.strokeStyle = 'rgba(255,255,220,0.8)';
      c.lineWidth = 0.8;
      for (let i = 0; i < 8; i++) {
        const py = y - r * 0.4 - i * r * 0.38;
        c.beginPath();
        c.moveTo(x - r * 0.15, py);
        c.lineTo(x - r * 0.35, py - 2);
        c.moveTo(x + r * 0.15, py);
        c.lineTo(x + r * 0.35, py - 2);
        c.stroke();
      }
      ell(c, x, y - r * 3.5, r * 0.25, r * 0.2, '#ff6fb0');
      break;
    }
    case 'tumbleweed': {
      c.strokeStyle = '#a67c45';
      c.lineWidth = 1.4;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        c.beginPath();
        c.ellipse(x, y - r, r, r * (0.4 + hash(i) * 0.6), a, 0, Math.PI * 2);
        c.stroke();
      }
      c.strokeStyle = '#7a5528';
      c.beginPath();
      c.arc(x, y - r, r * 0.5, 0, Math.PI * 2);
      c.stroke();
      break;
    }
    case 'pillar': {
      const base = '#a49a7a';
      c.fillStyle = shade(base, -0.25);
      c.fillRect(x - r * 1.05, y - r * 0.5, r * 2.1, r * 0.5);
      const g = c.createLinearGradient(x - r, 0, x + r, 0);
      g.addColorStop(0, shade(base, -0.2));
      g.addColorStop(0.4, shade(base, 0.2));
      g.addColorStop(1, shade(base, -0.35));
      c.fillStyle = g;
      c.fillRect(x - r * 0.8, y - r * 2.9, r * 1.6, r * 2.45);
      c.strokeStyle = 'rgba(60,50,30,0.35)';
      c.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        c.beginPath();
        c.moveTo(x - r * 0.8 + i * r * 0.4, y - r * 2.9);
        c.lineTo(x - r * 0.8 + i * r * 0.4, y - r * 0.45);
        c.stroke();
      }
      ell(c, x, y - r * 2.95, r * 1.05, r * 0.45, shade(base, 0.1));
      ell(c, x, y - r * 3.0, r * 0.8, r * 0.3, shade(base, 0.3));
      c.fillStyle = '#2f8a3a';
      c.beginPath();
      c.ellipse(x - r * 0.5, y - r * 1.4, r * 0.35, r * 0.9, 0.3, 0, Math.PI * 2);
      c.fill();
      break;
    }
    case 'barrel': {
      const g = c.createLinearGradient(x - r, 0, x + r, 0);
      g.addColorStop(0, '#7a4a22');
      g.addColorStop(0.45, '#b77a40');
      g.addColorStop(1, '#5e3616');
      c.fillStyle = g;
      c.beginPath();
      c.roundRect(x - r * 0.9, y - r * 2.1, r * 1.8, r * 2.1, r * 0.4);
      c.fill();
      c.fillStyle = '#3d3d44';
      c.fillRect(x - r * 0.92, y - r * 1.7, r * 1.84, r * 0.15);
      c.fillRect(x - r * 0.92, y - r * 0.55, r * 1.84, r * 0.15);
      ell(c, x, y - r * 2.1, r * 0.88, r * 0.32, '#c99257');
      break;
    }
    case 'buoy': {
      ball(c, x, y - r * 0.9, r, '#ff4d4d');
      c.fillStyle = '#ffffff';
      c.fillRect(x - r, y - r * 1.05, r * 2, r * 0.3);
      ell(c, x, y - r * 1.9, r * 0.2, r * 0.2, '#ffe14d');
      break;
    }
    case 'bumper':
      break;
  }
}

/** Draws a round prop standing at its ground point (sx, sy in screen space). */
export function drawProp(ctx: CanvasRenderingContext2D, kind: PropKind, r: number, sx: number, sy: number, world: number, t: number, hitT = 9): void {
  if (kind === 'bumper') {
    drawBumper(ctx, r, sx, sy, t, hitT, world);
    return;
  }
  if (kind === 'tumbleweed') {
    // rolls: rotate around its center
    ctx.save();
    ctx.fillStyle = 'rgba(80,40,10,0.25)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, r, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(sx, sy - r - Math.abs(Math.sin(t * 6)) * 4);
    ctx.rotate(t * 5);
    ctx.translate(-sx, -(sy - r));
    paintProp(ctx, kind, r, sx, sy, world);
    ctx.restore();
    return;
  }
  const h = propHeight(kind, r);
  const w = r * 3;
  drawSprite(ctx, `prop:${kind}:${r}:${world}`, w, h + r, w / 2, h + 2, sx, sy, (c) => paintProp(c, kind, r, w / 2, h + 2, world));
}

function drawBumper(ctx: CanvasRenderingContext2D, r: number, x: number, y: number, t: number, hitT: number, world: number): void {
  const squash = hitT < 0.3 ? 1 + Math.sin((hitT / 0.3) * Math.PI) * 0.25 : 1;
  const neon = world === 5;
  const col = neon ? '#ff4fd8' : '#ff5a5a';
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 2, r * 1.1, r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // base ring
  ell(ctx, x, y - 4, r * squash, r * 0.62 * squash, shade(col, -0.45));
  ell(ctx, x, y - 8, r * squash, r * 0.62 * squash, col);
  ell(ctx, x, y - 10, r * 0.72 * squash, r * 0.44 * squash, '#ffffff');
  ell(ctx, x, y - 11, r * 0.5 * squash, r * 0.3 * squash, neon ? '#50f0ff' : '#ffd23f');
  if (neon || hitT < 0.3) {
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(x, y - 8, 1, x, y - 8, r * 2);
    const a = hitT < 0.3 ? 0.8 * (1 - hitT / 0.3) + 0.2 : 0.22 + 0.1 * Math.sin(t * 4);
    glow.addColorStop(0, `rgba(255,120,230,${a})`);
    glow.addColorStop(1, 'rgba(255,120,230,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - 8, r * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function propTop(kind: PropKind, r: number): number {
  return propHeight(kind, r);
}

// ---------------------------------------------------------------- blocks

export function blockHeight(kind: BlockKind): number {
  switch (kind) {
    case 'fence':
      return 18;
    case 'log':
      return 16;
    case 'hedge':
      return 26;
    case 'neon':
      return 22;
    case 'crate':
      return 26;
    default:
      return 30;
  }
}

interface BlockLook {
  top: string;
  face: string;
  detail(c: CanvasRenderingContext2D, w: number, h: number, H: number): void;
}

function blockLook(kind: BlockKind): BlockLook {
  switch (kind) {
    case 'hedge':
      return {
        top: '#3f9a3a',
        face: '#2a7a2c',
        detail: (c, w, h, H) => {
          for (let i = 0; i < (w * (h + H)) / 60; i++) {
            const x = hash(i * 3 + w) * w;
            const y = hash(i * 7 + h) * (h + H);
            ell(c, x, y, 4, 3, hash(i) < 0.5 ? '#56b84a' : '#2f8a35');
          }
        },
      };
    case 'fence':
      return {
        top: '#f2e2c4',
        face: '#d8c09a',
        detail: (c, w, h, H) => {
          c.fillStyle = '#b89a70';
          for (let x = 4; x < w; x += 12) c.fillRect(x, h, 3, H);
        },
      };
    case 'rockwall':
      return {
        top: '#b3a891',
        face: '#857a66',
        detail: (c, w, h, H) => {
          c.strokeStyle = 'rgba(40,30,20,0.35)';
          c.lineWidth = 1;
          for (let y = h + 8; y < h + H; y += 9) {
            c.beginPath();
            c.moveTo(0, y);
            c.lineTo(w, y);
            c.stroke();
            for (let x = (y / 9) % 2 ? 8 : 16; x < w; x += 18) {
              c.beginPath();
              c.moveTo(x, y);
              c.lineTo(x, y - 9);
              c.stroke();
            }
          }
          c.fillStyle = '#9ccc5a';
          for (let x = 3; x < w; x += 9) ell(c, x, 2 + hash(x) * 3, 3, 2, '#8ec05a');
        },
      };
    case 'iceblock':
      return {
        top: '#e3f8ff',
        face: '#9edaf3',
        detail: (c, w, h, H) => {
          c.fillStyle = 'rgba(255,255,255,0.55)';
          c.beginPath();
          c.moveTo(4, h + 3);
          c.lineTo(14, h + 3);
          c.lineTo(6, h + H - 3);
          c.lineTo(2, h + H - 3);
          c.closePath();
          c.fill();
          c.strokeStyle = 'rgba(255,255,255,0.8)';
          c.lineWidth = 1.5;
          c.strokeRect(1, 1, w - 2, h + H - 2);
        },
      };
    case 'sandstone':
      return {
        top: '#e6a466',
        face: '#b86a36',
        detail: (c, w, h, H) => {
          c.fillStyle = 'rgba(255,220,170,0.3)';
          for (let y = h + 6; y < h + H; y += 8) c.fillRect(0, y, w, 2);
        },
      };
    case 'ruin':
      return {
        top: '#a8a688',
        face: '#77755e',
        detail: (c, w, h, H) => {
          c.strokeStyle = 'rgba(30,30,20,0.4)';
          c.lineWidth = 1;
          for (let x = 0; x < w; x += 22) c.strokeRect(x + 1, h + 1, 21, H - 2);
          c.fillStyle = '#2f8a3a';
          for (let i = 0; i < w / 14; i++) {
            const x = hash(i + w) * w;
            c.beginPath();
            c.ellipse(x, h + 4, 3, 10, 0.2, 0, Math.PI * 2);
            c.fill();
          }
          // a carved face
          if (w > 50) {
            c.fillStyle = 'rgba(40,40,20,0.35)';
            c.fillRect(w / 2 - 8, h + 8, 5, 4);
            c.fillRect(w / 2 + 3, h + 8, 5, 4);
            c.fillRect(w / 2 - 6, h + 17, 12, 3);
          }
        },
      };
    case 'log':
      return {
        top: '#a0703f',
        face: '#7a4f28',
        detail: (c, w, h, H) => {
          c.strokeStyle = 'rgba(60,30,10,0.45)';
          c.lineWidth = 1;
          for (let y = 3; y < h + H; y += 5) {
            c.beginPath();
            c.moveTo(0, y);
            c.lineTo(w, y + (hash(y) - 0.5) * 2);
            c.stroke();
          }
        },
      };
    case 'neon':
      return {
        top: '#2a1f66',
        face: '#160f40',
        detail: (c, w, h, H) => {
          c.strokeStyle = '#50f0ff';
          c.lineWidth = 2;
          c.strokeRect(1, 1, w - 2, h - 1);
          c.strokeStyle = '#ff4fd8';
          c.beginPath();
          c.moveTo(0, h + H - 3);
          c.lineTo(w, h + H - 3);
          c.stroke();
        },
      };
    case 'crate':
    default:
      return {
        top: '#d7a564',
        face: '#a8763c',
        detail: (c, w, h, H) => {
          c.strokeStyle = '#6e4a20';
          c.lineWidth = 2;
          c.strokeRect(2, h + 2, w - 4, H - 4);
          c.beginPath();
          c.moveTo(2, h + 2);
          c.lineTo(w - 2, h + H - 2);
          c.stroke();
        },
      };
  }
}

function paintBlock(c: CanvasRenderingContext2D, kind: BlockKind, w: number, h: number): void {
  const H = blockHeight(kind);
  const look = blockLook(kind);
  // front face from h to h + H, top face from 0 to h
  const g = c.createLinearGradient(0, h, 0, h + H);
  g.addColorStop(0, look.face);
  g.addColorStop(1, shade(look.face, -0.25));
  c.fillStyle = g;
  c.fillRect(0, h, w, H);
  const t = c.createLinearGradient(0, 0, 0, h);
  t.addColorStop(0, shade(look.top, 0.12));
  t.addColorStop(1, look.top);
  c.fillStyle = t;
  c.fillRect(0, 0, w, h);
  look.detail(c, w, h, H);
  c.fillStyle = 'rgba(255,255,255,0.25)';
  c.fillRect(0, 0, w, 1.5);
  c.fillStyle = 'rgba(0,0,0,0.2)';
  c.fillRect(0, h, w, 1.5);
}

/** Draws a box obstacle: (sx, sy) is the screen position of its ground rectangle's top-left. */
export function drawBlock(ctx: CanvasRenderingContext2D, b: BlockSpec, sx: number, sy: number, t: number): void {
  const H = blockHeight(b.kind);
  if (b.move) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(sx + 6, sy + 4, b.w, b.h);
  }
  drawSprite(ctx, `block:${b.kind}:${b.w}:${b.h}`, b.w, b.h + H, 0, H, sx, sy, (c) => paintBlock(c, b.kind, b.w, b.h));
  if (b.kind === 'neon') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 5 + sx);
    ctx.fillStyle = '#ff4fd8';
    ctx.fillRect(sx - 3, sy - H - 3, b.w + 6, b.h + H + 6);
    ctx.restore();
  }
}

// ---------------------------------------------------------------- bars and lasers

export function drawBar(ctx: CanvasRenderingContext2D, b: BarSpec, camY: number, t: number): void {
  const a = barAngle(b, t);
  const ex = Math.cos(a) * b.len;
  const ey = Math.sin(a) * b.len;
  const cx = b.cx;
  const cy = b.cy - camY;
  if (b.kind === 'log') {
    const z = 10;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = b.w;
    ctx.beginPath();
    ctx.moveTo(cx - ex + 4, cy - ey + 3);
    ctx.lineTo(cx + ex + 4, cy + ey + 3);
    ctx.stroke();
    // post in the middle
    ctx.fillStyle = '#5e3c1e';
    ctx.fillRect(cx - 4, cy - z - 6, 8, z + 6);
    ctx.strokeStyle = '#6e4622';
    ctx.lineWidth = b.w;
    ctx.beginPath();
    ctx.moveTo(cx - ex, cy - ey - z);
    ctx.lineTo(cx + ex, cy + ey - z);
    ctx.stroke();
    ctx.strokeStyle = '#a0703f';
    ctx.lineWidth = b.w * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx - ex, cy - ey - z - b.w * 0.15);
    ctx.lineTo(cx + ex, cy + ey - z - b.w * 0.15);
    ctx.stroke();
    ell(ctx, cx + ex, cy + ey - z, b.w * 0.45, b.w * 0.45, '#c99257');
    ell(ctx, cx - ex, cy - ey - z, b.w * 0.45, b.w * 0.45, '#c99257');
    ell(ctx, cx, cy - z, 5, 5, '#3d2410');
    ctx.restore();
    return;
  }
  // laser bar
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(255,40,120,0.35)';
  ctx.lineWidth = b.w * 2.6;
  ctx.beginPath();
  ctx.moveTo(cx - ex, cy - ey - 6);
  ctx.lineTo(cx + ex, cy + ey - 6);
  ctx.stroke();
  ctx.strokeStyle = '#ff5aa8';
  ctx.lineWidth = b.w;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = b.w * 0.35;
  ctx.stroke();
  ctx.restore();
  ell(ctx, cx, cy - 4, 11, 7, '#2a1f66');
  ell(ctx, cx, cy - 8, 8, 5, '#50f0ff');
}

export function drawLaser(ctx: CanvasRenderingContext2D, l: LaserSpec, camY: number, t: number): void {
  const on = laserOn(l, t);
  const horizontal = l.w >= l.h;
  const x0 = l.x;
  const y0 = l.y - camY;
  const post = (px: number, py: number): void => {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(px - 3, py, 10, 5);
    ctx.fillStyle = '#2a2a3a';
    ctx.fillRect(px - 5, py - 18, 10, 20);
    ctx.fillStyle = on ? '#ff3a6a' : '#5a3a4a';
    ctx.fillRect(px - 3, py - 14, 6, 6);
  };
  const p = t / l.period + l.phase;
  const phase = p - Math.floor(p);
  // warning blink shortly before it turns on
  const warn = !on && phase > 1 - 0.18;
  ctx.save();
  if (horizontal) {
    const yy = y0 + l.h / 2;
    if (on || warn) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = on ? 'rgba(255,40,100,0.35)' : 'rgba(255,40,100,0.18)';
      ctx.lineWidth = on ? 14 : 4;
      ctx.beginPath();
      ctx.moveTo(x0, yy - 10);
      ctx.lineTo(x0 + l.w, yy - 10);
      ctx.stroke();
      if (on) {
        ctx.strokeStyle = '#ff4f8a';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    } else {
      ctx.setLineDash([4, 8]);
      ctx.strokeStyle = 'rgba(255,90,140,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x0, yy - 10);
      ctx.lineTo(x0 + l.w, yy - 10);
      ctx.stroke();
    }
    ctx.restore();
    post(x0, yy);
    post(x0 + l.w, yy);
  } else {
    const xx = x0 + l.w / 2;
    if (on) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,40,100,0.3)';
      ctx.fillRect(xx - 6, y0 - 10, 12, l.h);
      ctx.fillStyle = '#ff4f8a';
      ctx.fillRect(xx - 2, y0 - 10, 4, l.h);
    }
    ctx.restore();
    post(xx, y0);
    post(xx, y0 + l.h);
  }
}

// ---------------------------------------------------------------- seen from the camera behind the ball

/** A box obstacle as a real box: sides, front face and top (front and top keep their painted look). */
export function drawBlock3D(ctx: CanvasRenderingContext2D, v: View, b: BlockSpec, x: number, y: number, t: number): void {
  const H = blockHeight(b.kind);
  const look = blockLook(b.kind);
  const lim = v.y - NEAR;
  if (y > lim) return;
  const yn = Math.min(y + b.h, lim);
  const x1 = x + b.w;
  const quad = (pts: Array<[number, number, number]>, fill: string): void => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    pts.forEach((p, i) => {
      const q = project(v, p[0], p[1], p[2]);
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    });
    ctx.closePath();
    ctx.fill();
  };
  // shadow on the ground
  quad([[x + 3, y + 3, 0], [x1 + 3, y + 3, 0], [x1 + 3, Math.min(yn + 4, lim), 0], [x + 3, Math.min(yn + 4, lim), 0]], 'rgba(0,0,0,0.22)');
  if (v.x < x) quad([[x, y, 0], [x, yn, 0], [x, yn, H], [x, y, H]], shade(look.face, -0.22));
  if (v.x > x1) quad([[x1, y, 0], [x1, yn, 0], [x1, yn, H], [x1, y, H]], shade(look.face, -0.3));
  const k = kAt(v, yn);
  const s = bucketFor(scaleOf(ctx) * k);
  const img = sprite(`block:${b.kind}:${b.w}:${b.h}@${s}`, b.w, b.h + H, (c) => paintBlock(c, b.kind, b.w, b.h), s);
  const fl = project(v, x, yn, H);
  const fr = project(v, x1, yn, 0);
  if (img) {
    // front face: at one distance, so a plain scaled picture
    if (yn === y + b.h) ctx.drawImage(img, 0, b.h * s, b.w * s, H * s, fl.x, fl.y, fr.x - fl.x, fr.y - fl.y);
    else quad([[x, yn, 0], [x1, yn, 0], [x1, yn, H], [x, yn, H]], look.face);
    // top face in thin strips
    const rows = project(v, x, yn, H).y - project(v, x, y, H).y;
    const n = Math.max(1, Math.min(14, Math.ceil(rows / 3)));
    const span = yn - y;
    for (let i = 0; i < n; i++) {
      const ya = y + (span * i) / n;
      const yb = y + (span * (i + 1)) / n;
      const a = project(v, x, ya, H);
      const bq = project(v, x1, (ya + yb) / 2, H);
      const bottom = project(v, x, yb, H).y;
      const ax = project(v, x, (ya + yb) / 2, H).x;
      ctx.drawImage(img, 0, (ya - y) * s, b.w * s, Math.max(0.5, (yb - ya) * s), ax, a.y, bq.x - ax, bottom - a.y + 0.5);
    }
  } else {
    quad([[x, yn, 0], [x1, yn, 0], [x1, yn, H], [x, yn, H]], look.face);
    quad([[x, y, H], [x1, y, H], [x1, yn, H], [x, yn, H]], look.top);
    paintBlock(ctx, b.kind, Math.min(8, b.w), Math.min(8, b.h));
  }
  if (b.kind === 'neon') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 5 + x);
    ctx.fillStyle = '#ff4fd8';
    const tl = project(v, x, y, H);
    ctx.fillRect(fl.x - 3 * k, tl.y - 3 * k, fr.x - fl.x + 6 * k, fr.y - tl.y + 6 * k);
    ctx.restore();
  }
}

/** A turning or swinging bar seen from the camera. */
export function drawBar3D(ctx: CanvasRenderingContext2D, v: View, b: BarSpec, t: number): void {
  const a = barAngle(b, t);
  const ex = Math.cos(a) * b.len;
  const ey = Math.sin(a) * b.len;
  const lim = v.y - NEAR;
  let x0 = b.cx - ex;
  let y0 = b.cy - ey;
  let x1 = b.cx + ex;
  let y1 = b.cy + ey;
  if (y0 > lim && y1 > lim) return;
  if (y0 > lim) {
    const f = (lim - y1) / (y0 - y1);
    x0 = x1 + (x0 - x1) * f;
    y0 = lim;
  } else if (y1 > lim) {
    const f = (lim - y0) / (y1 - y0);
    x1 = x0 + (x1 - x0) * f;
    y1 = lim;
  }
  const k0 = kAt(v, y0);
  const k1 = kAt(v, y1);
  if (b.kind === 'log') {
    const z = 10;
    const s0 = project(v, x0 + 3, y0 + 2, 0);
    const s1 = project(v, x1 + 3, y1 + 2, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    thickSeg(ctx, s0.x, s0.y, s1.x, s1.y, b.w * k0 * 0.5, b.w * k1 * 0.5);
    ctx.fill();
    if (b.cy < lim) {
      const kc = kAt(v, b.cy);
      const pb = project(v, b.cx, b.cy, 0);
      const pt = project(v, b.cx, b.cy, z + 4);
      ctx.fillStyle = '#5e3c1e';
      ctx.fillRect(pb.x - 4 * kc, pt.y, 8 * kc, pb.y - pt.y);
    }
    const p0 = project(v, x0, y0, z);
    const p1 = project(v, x1, y1, z);
    ctx.fillStyle = '#6e4622';
    thickSeg(ctx, p0.x, p0.y, p1.x, p1.y, b.w * k0, b.w * k1);
    ctx.fill();
    ctx.fillStyle = '#a0703f';
    thickSeg(ctx, p0.x, p0.y - b.w * k0 * 0.18, p1.x, p1.y - b.w * k1 * 0.18, b.w * k0 * 0.45, b.w * k1 * 0.45);
    ctx.fill();
    ell(ctx, p0.x, p0.y, b.w * k0 * 0.45, b.w * k0 * 0.45, '#c99257');
    ell(ctx, p1.x, p1.y, b.w * k1 * 0.45, b.w * k1 * 0.45, '#c99257');
    return;
  }
  const z = 8;
  const p0 = project(v, x0, y0, z);
  const p1 = project(v, x1, y1, z);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(255,40,120,0.35)';
  thickSeg(ctx, p0.x, p0.y, p1.x, p1.y, b.w * 2.6 * k0, b.w * 2.6 * k1);
  ctx.fill();
  ctx.fillStyle = '#ff5aa8';
  thickSeg(ctx, p0.x, p0.y, p1.x, p1.y, b.w * k0, b.w * k1);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  thickSeg(ctx, p0.x, p0.y, p1.x, p1.y, b.w * 0.35 * k0, b.w * 0.35 * k1);
  ctx.fill();
  ctx.restore();
  if (b.cy < lim) {
    const kc = kAt(v, b.cy);
    const c = project(v, b.cx, b.cy, 0);
    ell(ctx, c.x, c.y - 4 * kc, 11 * kc, 7 * kc, '#2a1f66');
    ell(ctx, c.x, c.y - 8 * kc, 8 * kc, 5 * kc, '#50f0ff');
  }
}

/** A laser gate seen from the camera. */
export function drawLaser3D(ctx: CanvasRenderingContext2D, v: View, l: LaserSpec, t: number): void {
  const on = laserOn(l, t);
  const p = t / l.period + l.phase;
  const warn = !on && p - Math.floor(p) > 1 - 0.18;
  const horizontal = l.w >= l.h;
  const lim = v.y - NEAR;
  const z = 10;
  const ends: Array<[number, number]> = horizontal
    ? [[l.x, l.y + l.h / 2], [l.x + l.w, l.y + l.h / 2]]
    : [[l.x + l.w / 2, l.y], [l.x + l.w / 2, Math.min(l.y + l.h, lim)]];
  if (ends[0][1] > lim) return;
  const [a, b] = ends.map(([x, y]) => project(v, x, y, z));
  const ka = kAt(v, ends[0][1]);
  const kb = kAt(v, ends[1][1]);
  ctx.save();
  if (on || warn) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = on ? 'rgba(255,40,100,0.35)' : 'rgba(255,40,100,0.2)';
    thickSeg(ctx, a.x, a.y, b.x, b.y, (on ? 12 : 4) * ka, (on ? 12 : 4) * kb);
    ctx.fill();
    if (on) {
      ctx.fillStyle = '#ff4f8a';
      thickSeg(ctx, a.x, a.y, b.x, b.y, 3.5 * ka, 3.5 * kb);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      thickSeg(ctx, a.x, a.y, b.x, b.y, 1.3 * ka, 1.3 * kb);
      ctx.fill();
    }
  } else {
    ctx.setLineDash([4, 8]);
    ctx.strokeStyle = 'rgba(255,90,140,0.4)';
    ctx.lineWidth = Math.max(1, 1.5 * Math.min(ka, kb));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
  for (const [x, y] of ends) {
    if (y > lim - 1) continue;
    const k = kAt(v, y);
    const g = project(v, x, y, 0);
    ell(ctx, g.x + 2 * k, g.y + 1 * k, 7 * k, 3 * k, 'rgba(0,0,0,0.35)');
    const grad = ctx.createLinearGradient(g.x - 5 * k, 0, g.x + 5 * k, 0);
    grad.addColorStop(0, '#1c1c2a');
    grad.addColorStop(0.5, '#4a4a62');
    grad.addColorStop(1, '#1c1c2a');
    ctx.fillStyle = grad;
    ctx.fillRect(g.x - 5 * k, g.y - 20 * k, 10 * k, 20 * k);
    ctx.fillStyle = on ? '#ff3a6a' : warn ? '#ff8aa8' : '#5a3a4a';
    ctx.fillRect(g.x - 3 * k, g.y - 16 * k, 6 * k, 6 * k);
  }
}
