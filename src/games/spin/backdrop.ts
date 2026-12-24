/**
 * Animated scenes behind the Spin Drop tower, one per color world.
 * Every scene has a detailed still layer (drawn once into an offscreen canvas when a browser is there)
 * and a light animated layer drawn every frame.
 */
import { rgba } from '../../core/color';
import { hash, mod } from '../../core/math';
import { H, W } from '../../core/ui';
import type { BackdropKind, Palette } from './palettes';
import { mixHex as mix, shadeHex as shade } from './tint';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const HAS_DOM = typeof document !== 'undefined';

// ------------------------------------------------------------ caching

const layers = new Map<string, HTMLCanvasElement>();
const drawnOnce = new Set<string>();
const sprites = new Map<string, HTMLCanvasElement>();

function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (!HAS_DOM) return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** How many device pixels one logical pixel has right now (for sharp cached layers). */
function pixelScale(ctx: Ctx): number {
  const m = (ctx as { getTransform?: () => DOMMatrix | undefined }).getTransform?.();
  const a = m && typeof m.a === 'number' ? Math.abs(m.a) : 1;
  return Math.min(3, Math.max(1, Math.round(a * 2) / 2));
}

/** A cached soft round light, drawn with drawImage (much cheaper than a gradient per frame). */
function glowSprite(color: string): HTMLCanvasElement | null {
  let s = sprites.get(color);
  if (s) return s;
  const c = makeCanvas(64, 64);
  if (!c) return null;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, color);
  grad.addColorStop(0.35, rgba(color, 0.45));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  sprites.set(color, c);
  s = c;
  return s;
}

/** Soft light at x/y with radius r. Uses the cached sprite in a browser. */
export function glow(ctx: Ctx, x: number, y: number, r: number, color: string, alpha = 1): void {
  if (r <= 0 || alpha <= 0) return;
  const s = glowSprite(color);
  const old = ctx.globalAlpha;
  ctx.globalAlpha = old * Math.min(1, alpha);
  if (s) {
    ctx.drawImage(s, x - r, y - r, r * 2, r * 2);
  } else {
    ctx.fillStyle = rgba(color, 0.3);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.6, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = old;
}

/** Gradient glow drawn directly (for the still layer, where cost does not matter). */
function softLight(g: Ctx, x: number, y: number, r: number, color: string, alpha: number): void {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, rgba(color, alpha));
  grad.addColorStop(0.5, rgba(color, alpha * 0.35));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

const R = (seed: number, i: number): number => hash(seed * 1000 + i * 7.13 + 0.5);

// ------------------------------------------------------------ shared pieces

function sky(g: Ctx, pal: Palette, w: number, h: number): void {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, pal.bgTop);
  grad.addColorStop(0.55, pal.bgMid);
  grad.addColorStop(1, pal.bgBottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
}

function stars(g: Ctx, w: number, h: number, u: number, count: number, seed: number, maxY = 1, tint = '#bcd8ff'): void {
  for (let i = 0; i < count; i++) {
    const x = R(seed, i) * w;
    const y = Math.pow(R(seed + 1, i), 1.3) * h * maxY;
    const b = R(seed + 2, i);
    const size = (b > 0.96 ? 2 : b > 0.75 ? 1.4 : 0.9) * Math.max(0.6, u);
    g.fillStyle = b > 0.9 ? rgba(tint, 0.9) : `rgba(255,255,255,${(0.25 + b * 0.65).toFixed(2)})`;
    g.fillRect(x, y, size, size);
  }
  // a few bright stars with little light crosses
  for (let i = 0; i < Math.max(3, Math.round(count / 40)); i++) {
    const x = R(seed + 3, i) * w;
    const y = R(seed + 4, i) * h * maxY;
    const s = (3 + R(seed + 5, i) * 5) * u;
    softLight(g, x, y, s * 2.2, '#ffffff', 0.35);
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillRect(x - s, y - 0.5 * u, s * 2, 1 * u);
    g.fillRect(x - 0.5 * u, y - s, 1 * u, s * 2);
  }
}

/** A cloud of many soft blobs (nebula, mist, smoke). */
function cloud(g: Ctx, x: number, y: number, rx: number, ry: number, color: string, alpha: number, seed: number, blobs = 26): void {
  for (let i = 0; i < blobs; i++) {
    const a = R(seed, i) * TAU;
    const d = Math.sqrt(R(seed + 1, i));
    const bx = x + Math.cos(a) * rx * d;
    const by = y + Math.sin(a) * ry * d;
    const r = (0.25 + R(seed + 2, i) * 0.45) * Math.max(rx, ry);
    softLight(g, bx, by, r, color, alpha * (0.4 + R(seed + 3, i) * 0.6));
  }
}

/** Jagged mountain ridge filled to the bottom. Returns nothing; draws a lit edge on the left slopes. */
function ridge(
  g: Ctx,
  w: number,
  h: number,
  base: number,
  amp: number,
  seed: number,
  fill: string | CanvasGradient,
  rim: string | null,
  step: number,
  rough = 0.35,
): number[] {
  const pts: number[] = [];
  const u = step / 10;
  for (let x = -step, i = 0; x <= w + step; x += step, i++) {
    const xn = x / Math.max(0.1, u);
    const n =
      Math.sin(xn * 0.011 + seed) * 0.5 +
      Math.sin(xn * 0.027 + seed * 2.3) * 0.3 +
      (R(seed, i) - 0.5) * rough;
    pts.push(x, base - (0.5 + n) * amp);
  }
  g.beginPath();
  g.moveTo(-step, h);
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.lineTo(w + step, h);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (rim) {
    g.strokeStyle = rim;
    g.lineWidth = Math.max(1, step / 8);
    g.beginPath();
    for (let i = 2; i < pts.length; i += 2) {
      // light comes from the left: only rising slopes get a bright edge
      if (pts[i + 1] < pts[i - 1]) {
        g.moveTo(pts[i - 2], pts[i - 1]);
        g.lineTo(pts[i], pts[i + 1]);
      }
    }
    g.stroke();
  }
  return pts;
}

function vignette(g: Ctx, w: number, h: number): void {
  const grad = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.max(w, h) * 0.75);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
}

/** Soft beams of light from above that sway slowly. */
function lightRays(ctx: Ctx, w: number, h: number, t: number, color: string, count: number, alpha: number, originX: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    const sway = Math.sin(t * 0.25 + i * 1.7) * 0.08;
    const spread = (i / Math.max(1, count - 1) - 0.5) * 1.1 + sway;
    const width = w * (0.06 + 0.05 * hash(i * 3.3));
    const x0 = originX + (i - count / 2) * w * 0.05;
    const x1 = x0 + Math.tan(spread) * h;
    const a = alpha * (0.6 + 0.4 * Math.sin(t * 0.6 + i * 2.1));
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, rgba(color, a));
    grad.addColorStop(0.7, rgba(color, a * 0.25));
    grad.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x0 - width * 0.2, -10);
    ctx.lineTo(x0 + width * 0.2, -10);
    ctx.lineTo(x1 + width, h);
    ctx.lineTo(x1 - width, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Small specks that drift past while the camera falls (depth: further ones move slower). */
function motes(
  ctx: Ctx,
  w: number,
  h: number,
  u: number,
  camY: number,
  t: number,
  count: number,
  color: string,
  seed: number,
  rise = 0,
  size = 1.6,
): void {
  for (let i = 0; i < count; i++) {
    const depth = 0.2 + R(seed, i) * 0.8;
    const y = mod(R(seed + 1, i) * h - camY * depth * 0.35 * u - t * rise * depth * u, h);
    const x = mod(R(seed + 2, i) * w + Math.sin(t * 0.5 + i) * 10 * u, w);
    const a = 0.25 + 0.6 * depth * (0.6 + 0.4 * Math.sin(t * (1 + depth) + i));
    ctx.fillStyle = rgba(color, Math.min(1, a));
    const s = (0.6 + depth * size) * Math.max(0.6, u);
    ctx.fillRect(x - s / 2, y - s / 2, s, s);
  }
}

function shootingStar(ctx: Ctx, w: number, h: number, u: number, t: number, every: number, seed: number): void {
  const cycle = Math.floor(t / every);
  const k = (t % every) / 0.9;
  if (k > 1) return;
  const x0 = (0.2 + hash(cycle * 3 + seed) * 0.8) * w;
  const y0 = hash(cycle * 7 + seed) * h * 0.4;
  const len = 120 * u;
  const x = x0 - k * 260 * u;
  const y = y0 + k * 130 * u;
  const grad = ctx.createLinearGradient(x, y, x + len, y - len * 0.5);
  grad.addColorStop(0, `rgba(255,255,255,${(1 - k).toFixed(2)})`);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + len, y - len * 0.5);
  ctx.stroke();
}

// ------------------------------------------------------------ layouts shared by still and moving layers

interface Spot {
  x: number;
  y: number;
  s: number;
  c: number;
}

const layoutCache = new Map<string, Spot[]>();

function layout(kind: BackdropKind, w: number, h: number, make: () => Spot[]): Spot[] {
  const key = `${kind}|${w}|${h}`;
  let l = layoutCache.get(key);
  if (!l) {
    l = make();
    layoutCache.set(key, l);
  }
  return l;
}

function cityAntennas(w: number, h: number, u: number): Spot[] {
  return layout('city', w, h, () => {
    const out: Spot[] = [];
    let x = -10 * u;
    let i = 0;
    while (x < w + 10 * u) {
      const bw = (22 + R(41, i) * 34) * u;
      const bh = h * (0.16 + R(42, i) * 0.3);
      if (R(43, i) > 0.55) out.push({ x: x + bw / 2, y: h - bh - 14 * u, s: bw, c: i });
      x += bw + 3 * u;
      i++;
    }
    return out;
  });
}

function crystalSpots(w: number, h: number, u: number): Spot[] {
  return layout('crystal', w, h, () => {
    const out: Spot[] = [];
    for (let i = 0; i < 9; i++) {
      const left = i % 2 === 0;
      const x = left ? R(61, i) * w * 0.22 : w - R(61, i) * w * 0.22;
      const y = h * (0.12 + R(62, i) * 0.82);
      out.push({ x, y, s: (16 + R(63, i) * 22) * u, c: i % 3 === 0 ? 1 : 0 });
    }
    return out;
  });
}

// ------------------------------------------------------------ still layers

function drawSpaceStill(g: Ctx, pal: Palette, w: number, h: number, u: number): void {
  sky(g, pal, w, h);
  g.save();
  g.globalCompositeOperation = 'lighter';
  cloud(g, w * 0.22, h * 0.3, w * 0.38, h * 0.16, pal.glow, 0.11, 11, 34);
  cloud(g, w * 0.82, h * 0.68, w * 0.36, h * 0.18, pal.glow2, 0.08, 12, 30);
  cloud(g, w * 0.5, h * 0.52, w * 0.5, h * 0.08, '#ff6b9a', 0.05, 13, 20);
  g.restore();
  // dark dust lanes in front of the nebula
  for (let i = 0; i < 14; i++) {
    softLight(g, w * (0.05 + R(14, i) * 0.6), h * (0.22 + R(15, i) * 0.2), (30 + R(16, i) * 50) * u, pal.bgTop, 0.35);
  }
  stars(g, w, h, u, Math.round(480 * (w * h) / (W * H)) + 40, 17);
  // spiral galaxy
  const gx = w * 0.8;
  const gy = h * 0.33;
  softLight(g, gx, gy, 46 * u, '#ffe8c8', 0.55);
  for (let i = 0; i < 220; i++) {
    const arm = i % 2;
    const k = R(18, i);
    const a = k * 5 + arm * Math.PI;
    const r = (4 + k * 52) * u;
    const jitter = (R(19, i) - 0.5) * 8 * u;
    const x = gx + Math.cos(a) * r + jitter;
    const y = gy + Math.sin(a) * r * 0.42 + jitter * 0.4;
    g.fillStyle = `rgba(${k < 0.4 ? '255,240,220' : '190,200,255'},${(0.8 - k * 0.6).toFixed(2)})`;
    g.fillRect(x, y, 1.2 * u, 1.2 * u);
  }
  // ringed planet in the lower left
  const px = w * 0.13;
  const py = h * 0.8;
  const pr = 48 * u;
  softLight(g, px, py, pr * 2.4, pal.glow2, 0.18);
  g.save();
  g.translate(px, py);
  g.rotate(-0.35);
  g.strokeStyle = 'rgba(255,220,190,0.45)';
  g.lineWidth = 7 * u;
  g.beginPath();
  g.ellipse(0, 0, pr * 1.75, pr * 0.42, 0, Math.PI, TAU);
  g.stroke();
  g.restore();
  const body = g.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
  body.addColorStop(0, '#ffd2a8');
  body.addColorStop(0.5, '#d8735a');
  body.addColorStop(1, '#3a1430');
  g.fillStyle = body;
  g.beginPath();
  g.arc(px, py, pr, 0, TAU);
  g.fill();
  g.save();
  g.beginPath();
  g.arc(px, py, pr, 0, TAU);
  g.clip();
  for (let i = -4; i <= 4; i++) {
    g.fillStyle = i % 2 === 0 ? 'rgba(255,230,200,0.16)' : 'rgba(80,20,40,0.18)';
    g.save();
    g.translate(px, py);
    g.rotate(-0.35);
    g.fillRect(-pr, i * pr * 0.22, pr * 2, pr * 0.11);
    g.restore();
  }
  g.restore();
  g.save();
  g.translate(px, py);
  g.rotate(-0.35);
  g.strokeStyle = 'rgba(255,230,200,0.8)';
  g.lineWidth = 5 * u;
  g.beginPath();
  g.ellipse(0, 0, pr * 1.75, pr * 0.42, 0, 0, Math.PI);
  g.stroke();
  g.restore();
  vignette(g, w, h);
}

function drawAuroraStill(g: Ctx, pal: Palette, w: number, h: number, u: number): void {
  sky(g, pal, w, h);
  stars(g, w, h, u, Math.round(360 * (w * h) / (W * H)) + 30, 21, 0.75);
  softLight(g, w * 0.5, h * 0.75, w * 0.8, pal.glow, 0.08);
  const far = g.createLinearGradient(0, h * 0.6, 0, h);
  far.addColorStop(0, mix(pal.bgMid, '#9fc6ff', 0.25));
  far.addColorStop(1, pal.bgMid);
  ridge(g, w, h, h * 0.72, h * 0.22, 3, far, 'rgba(230,245,255,0.55)', 10 * u, 0.18);
  const mid = g.createLinearGradient(0, h * 0.7, 0, h);
  mid.addColorStop(0, shade(pal.bgMid, -0.15));
  mid.addColorStop(1, shade(pal.bgTop, -0.1));
  ridge(g, w, h, h * 0.82, h * 0.16, 7, mid, 'rgba(210,235,255,0.35)', 8 * u, 0.22);
  // pine forest on the nearest hill
  const near = shade(pal.bgTop, -0.3);
  const pts = ridge(g, w, h, h * 0.93, h * 0.07, 9, near, null, 12 * u);
  g.fillStyle = near;
  for (let i = 0; i < pts.length; i += 2) {
    for (let k = 0; k < 2; k++) {
      const x = pts[i] + k * 6 * u;
      const y = pts[i + 1] + 4 * u;
      const th = (14 + R(22, i + k) * 18) * u;
      g.beginPath();
      g.moveTo(x, y - th);
      g.lineTo(x + th * 0.32, y);
      g.lineTo(x - th * 0.32, y);
      g.closePath();
      g.fill();
    }
  }
  vignette(g, w, h);
}

function leaf(g: Ctx, x: number, y: number, len: number, angle: number, color: string, vein: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(len * 0.5, -len * 0.28, len, 0);
  g.quadraticCurveTo(len * 0.5, len * 0.28, 0, 0);
  g.fill();
  g.strokeStyle = vein;
  g.lineWidth = Math.max(0.6, len * 0.03);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(len * 0.95, 0);
  g.stroke();
  g.restore();
}

function drawJungleStill(g: Ctx, pal: Palette, w: number, h: number, u: number): void {
  sky(g, pal, w, h);
  // moon behind the trees
  const mx = w * 0.76;
  const my = h * 0.3;
  softLight(g, mx, my, 140 * u, '#e9ffd0', 0.32);
  g.fillStyle = '#f4ffe6';
  g.beginPath();
  g.arc(mx, my, 26 * u, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(160,190,150,0.35)';
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.arc(mx + (R(31, i) - 0.5) * 30 * u, my + (R(32, i) - 0.5) * 30 * u, (3 + R(33, i) * 5) * u, 0, TAU);
    g.fill();
  }
  stars(g, w, h, u, Math.round(80 * (w * h) / (W * H)) + 10, 34, 0.35);
  // canopy layers: bumpy tree lines
  const layersN = 3;
  for (let l = 0; l < layersN; l++) {
    const base = h * (0.55 + l * 0.14);
    const color = mix(pal.bgMid, '#000000', 0.15 + l * 0.25);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, h);
    for (let x = -20 * u, i = 0; x < w + 40 * u; i++) {
      const r = (18 + R(35 + l, i) * 26) * u * (1 + l * 0.3);
      g.arc(x, base - R(38 + l, i) * 40 * u, r, Math.PI, TAU);
      x += r * 1.2;
    }
    g.lineTo(w, h);
    g.closePath();
    g.fill();
    // mist between the layers
    const mist = g.createLinearGradient(0, base - 60 * u, 0, base + 30 * u);
    mist.addColorStop(0, rgba(pal.glow2, 0));
    mist.addColorStop(0.6, rgba(pal.glow2, 0.07));
    mist.addColorStop(1, rgba(pal.glow2, 0));
    g.fillStyle = mist;
    g.fillRect(0, base - 60 * u, w, 90 * u);
  }
  // big leaves along both sides and hanging vines
  const dark = shade(pal.bgTop, -0.2);
  const darkVein = mix(pal.bgMid, '#ffffff', 0.08);
  for (let i = 0; i < 34; i++) {
    const left = i % 2 === 0;
    const y = R(36, i) * h;
    const len = (50 + R(37, i) * 70) * u;
    const a = left ? -0.6 + R(39, i) * 1.2 : Math.PI - 0.6 + R(39, i) * 1.2;
    leaf(g, left ? -10 * u : w + 10 * u, y, len, a, i % 3 === 0 ? mix(pal.bgMid, '#000', 0.4) : dark, darkVein);
  }
  g.strokeStyle = mix(pal.bgMid, '#000', 0.45);
  for (let i = 0; i < 6; i++) {
    const x = (i < 3 ? 0.04 + i * 0.07 : 0.76 + (i - 3) * 0.08) * w;
    const len = h * (0.18 + R(40, i) * 0.25);
    g.lineWidth = 2 * u;
    g.beginPath();
    g.moveTo(x, 0);
    g.quadraticCurveTo(x + 18 * u, len * 0.5, x - 6 * u, len);
    g.stroke();
    for (let k = 1; k < 7; k++) {
      const yy = (len * k) / 7;
      leaf(g, x + Math.sin(k) * 6 * u, yy, 12 * u, k % 2 ? 0.5 : Math.PI - 0.5, mix(pal.bgMid, '#000', 0.4), darkVein);
    }
  }
  vignette(g, w, h);
}

function drawSunsetStill(g: Ctx, pal: Palette, w: number, h: number, u: number): void {
  sky(g, pal, w, h);
  stars(g, w, h, u, Math.round(90 * (w * h) / (W * H)) + 10, 44, 0.3);
  const horizon = h * 0.8;
  const sx = w * 0.5;
  const sy = horizon - 10 * u;
  const sr = 80 * u;
  softLight(g, sx, sy, sr * 3.2, pal.glow, 0.45);
  const sun = g.createLinearGradient(0, sy - sr, 0, sy + sr);
  sun.addColorStop(0, '#fff3a8');
  sun.addColorStop(0.5, '#ffb347');
  sun.addColorStop(1, '#ff4f7a');
  g.save();
  g.beginPath();
  g.arc(sx, sy, sr, 0, TAU);
  g.clip();
  g.fillStyle = sun;
  g.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  // retro cuts through the lower half
  g.fillStyle = pal.bgMid;
  for (let i = 0; i < 6; i++) {
    const y = sy + sr * (0.05 + i * 0.17);
    g.fillRect(sx - sr, y, sr * 2, (1.5 + i * 1.1) * u);
  }
  g.restore();
  // thin glowing cloud strips
  for (let i = 0; i < 9; i++) {
    const y = h * (0.42 + R(45, i) * 0.32);
    const x = R(46, i) * w;
    const cw = (90 + R(47, i) * 160) * u;
    const ch = (4 + R(48, i) * 7) * u;
    const grad = g.createLinearGradient(0, y - ch, 0, y + ch);
    grad.addColorStop(0, rgba('#ffd9a0', 0.55));
    grad.addColorStop(1, rgba(pal.glow2, 0.25));
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x, y, cw / 2, ch, 0, 0, TAU);
    g.fill();
  }
  // sea with sun glitter
  const sea = g.createLinearGradient(0, horizon, 0, h);
  sea.addColorStop(0, shade(pal.bgMid, -0.25));
  sea.addColorStop(1, shade(pal.bgTop, -0.2));
  g.fillStyle = sea;
  g.fillRect(0, horizon, w, h - horizon);
  for (let i = 0; i < 70; i++) {
    const k = R(49, i);
    const y = horizon + 3 * u + k * k * (h - horizon);
    const spread = (20 + k * 120) * u;
    const x = sx + (R(50, i) - 0.5) * spread * 2;
    g.fillStyle = `rgba(255,${190 + Math.floor(k * 50)},120,${(0.65 - k * 0.45).toFixed(2)})`;
    g.fillRect(x, y, (6 + R(51, i) * 20) * u, 1.3 * u);
  }
  // birds
  g.strokeStyle = 'rgba(40,10,40,0.6)';
  g.lineWidth = 1.5 * u;
  for (let i = 0; i < 7; i++) {
    const x = w * (0.15 + R(52, i) * 0.7);
    const y = h * (0.25 + R(53, i) * 0.25);
    const s = (4 + R(54, i) * 4) * u;
    g.beginPath();
    g.moveTo(x - s, y - s * 0.4);
    g.quadraticCurveTo(x - s * 0.4, y - s * 0.6, x, y);
    g.quadraticCurveTo(x + s * 0.4, y - s * 0.6, x + s, y - s * 0.4);
    g.stroke();
  }
  vignette(g, w, h);
}

function drawCityStill(g: Ctx, pal: Palette, w: number, h: number, u: number): void {
  sky(g, pal, w, h);
  stars(g, w, h, u, Math.round(120 * (w * h) / (W * H)) + 10, 55, 0.4);
  softLight(g, w * 0.82, h * 0.27, 90 * u, '#ffe9ff', 0.3);
  g.fillStyle = '#fbeaff';
  g.beginPath();
  g.arc(w * 0.82, h * 0.27, 20 * u, 0, TAU);
  g.fill();
  // neon haze above the city
  softLight(g, w * 0.3, h * 0.85, w * 0.6, pal.glow, 0.22);
  softLight(g, w * 0.8, h * 0.88, w * 0.5, pal.glow2, 0.18);
  const winColors = ['#ffd27a', '#7af0ff', '#ff8ae6', '#fff6d0'];
  const skyline = (seed: number, minH: number, maxH: number, color: string, win: number, base: number): void => {
    let x = -10 * u;
    let i = 0;
    while (x < w + 10 * u) {
      const bw = (14 + R(seed, i) * 34) * u;
      const bh = h * (minH + R(seed + 1, i) * (maxH - minH));
      const top = base - bh;
      g.fillStyle = color;
      g.fillRect(x, top, bw, bh + h);
      if (R(seed + 2, i) > 0.6) g.fillRect(x + bw * 0.2, top - 6 * u, bw * 0.6, 6 * u);
      // windows: lots of tiny lights
      const cols = Math.max(1, Math.floor(bw / (5 * u)));
      const rows = Math.floor(bh / (6 * u));
      for (let r = 1; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const k = R(seed + 3, i * 131 + r * 17 + c);
          if (k > win) continue;
          g.fillStyle = rgba(winColors[Math.floor(k * 997) % winColors.length], 0.35 + (k / win) * 0.55);
          g.fillRect(x + 1.5 * u + c * 5 * u, top + r * 6 * u, 2.2 * u, 3 * u);
        }
      }
      x += bw + 2 * u;
      i++;
    }
  };
  skyline(56, 0.12, 0.32, mix(pal.bgMid, '#000000', 0.2), 0.18, h * 0.9);
  skyline(41, 0.16, 0.46, mix(pal.bgTop, '#000000', 0.35), 0.32, h + 14 * u);
  // neon signs
  for (let i = 0; i < 5; i++) {
    const x = w * (i < 3 ? 0.02 + i * 0.1 : 0.72 + (i - 3) * 0.13);
    const y = h * (0.7 + R(57, i) * 0.15);
    const c = i % 2 === 0 ? pal.glow : pal.glow2;
    softLight(g, x + 12 * u, y + 5 * u, 34 * u, c, 0.35);
    g.strokeStyle = c;
    g.lineWidth = 1.6 * u;
    g.strokeRect(x, y, 24 * u, 10 * u);
  }
  vignette(g, w, h);
}

function drawOceanStill(g: Ctx, pal: Palette, w: number, h: number, u: number): void {
  sky(g, pal, w, h);
  softLight(g, w * 0.5, -h * 0.05, w * 0.9, '#bff8ff', 0.35);
  // distant fish school
  g.fillStyle = rgba(shade(pal.bgMid, -0.3), 0.7);
  for (let i = 0; i < 40; i++) {
    const x = w * (0.62 + R(71, i) * 0.3);
    const y = h * (0.35 + R(72, i) * 0.12);
    const s = (3 + R(73, i) * 2.5) * u;
    g.beginPath();
    g.ellipse(x, y, s, s * 0.45, 0, 0, TAU);
    g.moveTo(x + s, y);
    g.lineTo(x + s * 1.7, y - s * 0.5);
    g.lineTo(x + s * 1.7, y + s * 0.5);
    g.fill();
  }
  // seabed hills, kelp and coral
  const bed = g.createLinearGradient(0, h * 0.8, 0, h);
  bed.addColorStop(0, mix(pal.bgMid, '#1b4a5a', 0.5));
  bed.addColorStop(1, shade(pal.bgBottom, -0.4));
  ridge(g, w, h, h * 0.9, h * 0.08, 5, bed, 'rgba(140,240,255,0.15)', 14 * u);
  for (let i = 0; i < 14; i++) {
    const x = R(74, i) * w;
    const len = h * (0.12 + R(75, i) * 0.22);
    const base = h * (0.92 + R(76, i) * 0.06);
    g.strokeStyle = rgba(mix('#1f8a6a', pal.bgBottom, 0.4), 0.8);
    g.lineWidth = (2 + R(77, i) * 2) * u;
    g.beginPath();
    g.moveTo(x, base);
    for (let k = 1; k <= 8; k++) g.lineTo(x + Math.sin(k * 0.9 + i) * 8 * u, base - (len * k) / 8);
    g.stroke();
    for (let k = 1; k <= 8; k++) {
      const yy = base - (len * k) / 8;
      leaf(g, x + Math.sin(k * 0.9 + i) * 8 * u, yy, (10 + k) * u, k % 2 ? -0.5 : Math.PI + 0.5, rgba('#2aa07a', 0.6), 'rgba(0,0,0,0)');
    }
  }
  const corals = ['#ff7aa8', '#ffb35c', '#b48cff', '#5cf2c8'];
  for (let i = 0; i < 16; i++) {
    const x = R(78, i) * w;
    const y = h * (0.95 + R(79, i) * 0.04);
    const c = rgba(mix(corals[i % corals.length], pal.bgBottom, 0.45), 0.9);
    g.strokeStyle = c;
    g.lineCap = 'round';
    g.lineWidth = 3 * u;
    for (let b = 0; b < 5; b++) {
      const a = -Math.PI / 2 + (b - 2) * 0.35;
      const l = (14 + R(80, i * 5 + b) * 16) * u;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
      g.fillStyle = c;
      g.beginPath();
      g.arc(x + Math.cos(a) * l, y + Math.sin(a) * l, 2.6 * u, 0, TAU);
      g.fill();
    }
  }
  g.lineCap = 'butt';
  vignette(g, w, h);
}

function crystal(g: Ctx, x: number, y: number, s: number, angle: number, color: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  const wdt = s * 0.32;
  // left facet (lit), right facet (shadow), tip
  g.fillStyle = mix(color, '#ffffff', 0.35);
  g.beginPath();
  g.moveTo(-wdt, 0);
  g.lineTo(-wdt, -s);
  g.lineTo(0, -s - wdt * 1.2);
  g.lineTo(0, 0);
  g.fill();
  g.fillStyle = shade(color, -0.35);
  g.beginPath();
  g.moveTo(wdt, 0);
  g.lineTo(wdt, -s);
  g.lineTo(0, -s - wdt * 1.2);
  g.lineTo(0, 0);
  g.fill();
  g.strokeStyle = rgba('#ffffff', 0.55);
  g.lineWidth = Math.max(0.6, s * 0.03);
  g.beginPath();
  g.moveTo(-wdt, -s);
  g.lineTo(0, -s - wdt * 1.2);
  g.lineTo(0, 0);
  g.stroke();
  g.restore();
}

function drawCrystalStill(g: Ctx, pal: Palette, w: number, h: number, u: number): void {
  sky(g, pal, w, h);
  const rock = shade(pal.bgTop, -0.2);
  const rim = rgba(pal.glow, 0.25);
  // cave walls left and right
  for (const side of [0, 1]) {
    g.fillStyle = rock;
    g.beginPath();
    const edge = side === 0 ? 0 : w;
    g.moveTo(edge, 0);
    for (let i = 0; i <= 26; i++) {
      const y = (i / 26) * h;
      const depth = (40 + R(81 + side, i) * 60 + Math.sin(i * 0.7) * 20) * u;
      g.lineTo(side === 0 ? depth : w - depth, y);
    }
    g.lineTo(edge, h);
    g.closePath();
    g.fill();
    g.strokeStyle = rim;
    g.lineWidth = 1.5 * u;
    g.stroke();
  }
  // stalactites from the ceiling
  g.fillStyle = shade(pal.bgTop, -0.1);
  for (let i = 0; i < 18; i++) {
    const x = R(83, i) * w;
    const len = (20 + R(84, i) * 70) * u;
    const wd = (6 + R(85, i) * 10) * u;
    g.beginPath();
    g.moveTo(x - wd, 0);
    g.lineTo(x + wd, 0);
    g.lineTo(x + wd * 0.1, len);
    g.closePath();
    g.fill();
  }
  // crystal clusters
  for (const c of crystalSpots(w, h, u)) {
    const color = c.c ? pal.glow2 : pal.glow;
    softLight(g, c.x, c.y, c.s * 3, color, 0.3);
    const dir = c.x < w / 2 ? 0.5 : -0.5;
    for (let k = 0; k < 5; k++) {
      crystal(g, c.x + (k - 2) * c.s * 0.25, c.y, c.s * (0.5 + R(86, c.x + k) * 0.8), dir + (k - 2) * 0.28, color);
    }
  }
  // tiny glitter on the walls
  for (let i = 0; i < 120; i++) {
    const left = i % 2 === 0;
    const x = left ? R(87, i) * 90 * u : w - R(87, i) * 90 * u;
    g.fillStyle = rgba(i % 3 ? pal.glow : pal.glow2, 0.3 + R(88, i) * 0.5);
    g.fillRect(x, R(89, i) * h, 1.3 * u, 1.3 * u);
  }
  vignette(g, w, h);
}

function drawSynthStill(g: Ctx, pal: Palette, w: number, h: number, u: number): void {
  sky(g, pal, w, h);
  stars(g, w, h, u, Math.round(200 * (w * h) / (W * H)) + 20, 91, 0.55);
  const horizon = h * 0.66;
  const sx = w * 0.5;
  const sr = 92 * u;
  softLight(g, sx, horizon - sr * 0.4, sr * 3, pal.glow, 0.35);
  g.save();
  g.beginPath();
  g.rect(0, 0, w, horizon);
  g.clip();
  g.beginPath();
  g.arc(sx, horizon - sr * 0.3, sr, 0, TAU);
  g.clip();
  const sun = g.createLinearGradient(0, horizon - sr * 1.3, 0, horizon);
  sun.addColorStop(0, '#ffe76b');
  sun.addColorStop(0.55, '#ff7a59');
  sun.addColorStop(1, pal.glow);
  g.fillStyle = sun;
  g.fillRect(sx - sr, horizon - sr * 1.4, sr * 2, sr * 2);
  g.fillStyle = pal.bgMid;
  for (let i = 0; i < 7; i++) g.fillRect(sx - sr, horizon - sr * 0.75 + i * sr * 0.13, sr * 2, (1 + i * 0.9) * u);
  g.restore();
  // wireframe mountains
  const mountain = g.createLinearGradient(0, horizon - 80 * u, 0, horizon);
  mountain.addColorStop(0, shade(pal.bgMid, -0.2));
  mountain.addColorStop(1, shade(pal.bgTop, -0.1));
  ridge(g, w, h, horizon + 2 * u, 70 * u, 13, mountain, rgba(pal.glow2, 0.8), 18 * u);
  // floor
  const floor = g.createLinearGradient(0, horizon, 0, h);
  floor.addColorStop(0, '#12051f');
  floor.addColorStop(1, '#05010a');
  g.fillStyle = floor;
  g.fillRect(0, horizon, w, h - horizon);
  g.strokeStyle = rgba(pal.glow, 0.55);
  g.lineWidth = 1.2 * u;
  g.beginPath();
  for (let i = -12; i <= 12; i++) {
    g.moveTo(sx + i * 8 * u, horizon);
    g.lineTo(sx + i * 70 * u, h);
  }
  g.stroke();
  vignette(g, w, h);
}

function drawDesertStill(g: Ctx, pal: Palette, w: number, h: number, u: number): void {
  sky(g, pal, w, h);
  // milky way band
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    const k = i / 15;
    softLight(g, w * (1.1 - k * 1.2), h * (0.05 + k * 0.5), (50 + R(92, i) * 40) * u, pal.glow2, 0.07);
  }
  g.restore();
  for (let i = 0; i < 260; i++) {
    const k = R(93, i);
    const off = (R(94, i) - 0.5) * 90 * u;
    g.fillStyle = `rgba(255,255,255,${(0.2 + R(95, i) * 0.6).toFixed(2)})`;
    g.fillRect(w * (1.1 - k * 1.2) + off, h * (0.05 + k * 0.5) + off * 0.6, 1 * u, 1 * u);
  }
  stars(g, w, h, u, Math.round(260 * (w * h) / (W * H)) + 20, 96, 0.7);
  // moon with craters
  const mx = w * 0.8;
  const my = h * 0.3;
  const mr = 40 * u;
  softLight(g, mx, my, mr * 4, pal.glow, 0.35);
  const moon = g.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
  moon.addColorStop(0, '#fffaf0');
  moon.addColorStop(1, '#d8c8a8');
  g.fillStyle = moon;
  g.beginPath();
  g.arc(mx, my, mr, 0, TAU);
  g.fill();
  for (let i = 0; i < 8; i++) {
    g.fillStyle = 'rgba(150,130,100,0.35)';
    g.beginPath();
    g.arc(mx + (R(97, i) - 0.5) * mr * 1.3, my + (R(98, i) - 0.5) * mr * 1.3, (2 + R(99, i) * 6) * u, 0, TAU);
    g.fill();
  }
  // dunes with lit crests
  const duneColors = [mix(pal.bgBottom, '#c89a78', 0.35), mix(pal.bgBottom, '#7a5070', 0.4), shade(pal.bgMid, -0.35)];
  duneColors.forEach((c, l) => {
    const base = h * (0.74 + l * 0.1);
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 6 * u) g.lineTo(x, base - Math.sin(x * 0.012 / u + l * 2) * 26 * u - Math.sin(x * 0.03 / u + l) * 8 * u);
    g.lineTo(w, h);
    g.closePath();
    g.fill();
    g.strokeStyle = rgba(pal.glow, 0.35 - l * 0.08);
    g.lineWidth = 1.5 * u;
    g.stroke();
  });
  // cacti and rocks on the nearest dune
  g.fillStyle = shade(pal.bgTop, -0.3);
  for (let i = 0; i < 5; i++) {
    const x = w * (i < 3 ? 0.05 + i * 0.12 : 0.78 + (i - 3) * 0.14);
    const base = h * 0.94;
    const ch = (30 + R(100, i) * 30) * u;
    const cw = 7 * u;
    g.fillRect(x - cw / 2, base - ch, cw, ch);
    g.beginPath();
    g.arc(x, base - ch, cw / 2, Math.PI, TAU);
    g.fill();
    g.fillRect(x - cw * 2, base - ch * 0.6, cw * 1.5, cw * 0.7);
    g.fillRect(x - cw * 2, base - ch * 0.85, cw * 0.7, ch * 0.3);
    g.fillRect(x + cw * 0.5, base - ch * 0.45, cw * 1.5, cw * 0.7);
    g.fillRect(x + cw * 1.3, base - ch * 0.7, cw * 0.7, ch * 0.3);
  }
  vignette(g, w, h);
}

function drawStormStill(g: Ctx, pal: Palette, w: number, h: number, u: number): void {
  sky(g, pal, w, h);
  // heavy cloud banks: puffy rows, lit from above, dark below
  for (let l = 0; l < 4; l++) {
    const y0 = h * (0.02 + l * 0.085);
    const body = mix(pal.bgMid, pal.bgTop, 0.25 + l * 0.18);
    const top = mix(pal.glow, pal.bgMid, 0.55 + l * 0.1);
    for (let x = -30 * u, i = 0; x < w + 40 * u; i++) {
      const r = (26 + R(101 + l, i) * 30) * u;
      const y = y0 + R(104 + l, i) * 28 * u;
      const grad = g.createLinearGradient(0, y - r, 0, y + r);
      grad.addColorStop(0, top);
      grad.addColorStop(0.45, body);
      grad.addColorStop(1, shade(body, -0.35));
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
      x += r * 1.1;
    }
  }
  // rain curtains in the distance
  for (let i = 0; i < 7; i++) {
    const x = R(110, i) * w;
    const grad = g.createLinearGradient(0, h * 0.25, 0, h);
    grad.addColorStop(0, rgba(pal.glow, 0));
    grad.addColorStop(0.5, rgba(pal.glow, 0.06));
    grad.addColorStop(1, rgba(pal.glow, 0));
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x, h * 0.25);
    g.lineTo(x + 40 * u, h * 0.25);
    g.lineTo(x + 10 * u, h);
    g.lineTo(x - 30 * u, h);
    g.closePath();
    g.fill();
  }
  // hills with a lighthouse
  const pts = ridge(g, w, h, h * 0.93, h * 0.08, 17, shade(pal.bgTop, -0.4), 'rgba(170,200,255,0.18)', 12 * u);
  const lx = w * 0.86;
  let ly = h * 0.9;
  for (let i = 0; i < pts.length; i += 2) {
    if (pts[i] >= lx) {
      ly = pts[i + 1] + 4 * u;
      break;
    }
  }
  g.fillStyle = shade(pal.bgTop, -0.4);
  g.beginPath();
  g.moveTo(lx - 7 * u, ly);
  g.lineTo(lx - 4 * u, ly - 46 * u);
  g.lineTo(lx + 4 * u, ly - 46 * u);
  g.lineTo(lx + 7 * u, ly);
  g.fill();
  g.fillStyle = '#ffe9a0';
  g.fillRect(lx - 4 * u, ly - 54 * u, 8 * u, 7 * u);
  vignette(g, w, h);
}

const STILL: Record<BackdropKind, (g: Ctx, pal: Palette, w: number, h: number, u: number) => void> = {
  space: drawSpaceStill,
  aurora: drawAuroraStill,
  jungle: drawJungleStill,
  sunset: drawSunsetStill,
  city: drawCityStill,
  ocean: drawOceanStill,
  crystal: drawCrystalStill,
  synth: drawSynthStill,
  desert: drawDesertStill,
  storm: drawStormStill,
};

/** At most this many cached still layers (a full screen layer at 2x needs about 6 MB). */
const MAX_LAYERS = 6;

function drawStill(ctx: Ctx, pal: Palette, w: number, h: number, x: number, y: number, u: number, draw = true): void {
  // big layers are kept at 2x at most: the soft world behind the tower does not need more, and it saves memory
  const s = w * h > 200_000 ? Math.min(2, pixelScale(ctx)) : pixelScale(ctx);
  const key = `${pal.name}|${Math.round(w)}|${Math.round(h)}|${s}`;
  if (HAS_DOM) {
    let c = layers.get(key);
    if (c) {
      // most recently used goes to the end
      layers.delete(key);
      layers.set(key, c);
    } else {
      c = makeCanvas(w * s, h * s) ?? undefined;
      const g = c?.getContext('2d');
      if (!c || !g) return;
      g.scale(s, s);
      STILL[pal.backdrop](g, pal, w, h, u);
      if (layers.size >= MAX_LAYERS) {
        const oldest = layers.keys().next().value;
        if (oldest !== undefined) layers.delete(oldest);
      }
      layers.set(key, c);
    }
    if (draw) ctx.drawImage(c, x, y, w, h);
    return;
  }
  if (!draw) return;
  // without a browser (tests) the detailed layer is drawn once to catch errors, then only the sky
  if (!drawnOnce.has(key)) {
    drawnOnce.add(key);
    ctx.save();
    ctx.translate(x, y);
    STILL[pal.backdrop](ctx, pal, w, h, u);
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  sky(ctx, pal, w, h);
  ctx.restore();
}

// ------------------------------------------------------------ moving layers

function auroraBands(ctx: Ctx, pal: Palette, w: number, h: number, u: number, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const step = Math.max(4, 8 * u);
  for (let b = 0; b < 3; b++) {
    const color = b === 1 ? pal.glow2 : pal.glow;
    const base = h * (0.17 + b * 0.09);
    const edge: number[] = [];
    const tops: number[] = [];
    for (let x = -step; x <= w + step; x += step) {
      const xn = x / Math.max(0.3, u);
      const yc = base + Math.sin(xn * 0.012 + t * 0.45 + b * 2) * 34 * u + Math.sin(xn * 0.031 - t * 0.7 + b) * 12 * u;
      const len = (80 + 50 * Math.sin(xn * 0.02 + t * 0.9 + b * 1.3)) * u;
      edge.push(x, yc);
      tops.push(yc - len);
    }
    const grad = ctx.createLinearGradient(0, base - 150 * u, 0, base + 40 * u);
    grad.addColorStop(0, rgba(color, 0));
    grad.addColorStop(0.65, rgba(color, b === 1 ? 0.12 : 0.16));
    grad.addColorStop(1, rgba(color, 0.05));
    ctx.fillStyle = grad;
    ctx.beginPath();
    for (let i = 0; i < edge.length; i += 2) {
      if (i === 0) ctx.moveTo(edge[i], tops[0]);
      else ctx.lineTo(edge[i], tops[i / 2]);
    }
    for (let i = edge.length - 2; i >= 0; i -= 2) ctx.lineTo(edge[i], edge[i + 1]);
    ctx.closePath();
    ctx.fill();
    // fine vertical curtain streaks and a bright lower edge
    ctx.lineWidth = Math.max(1, 1.5 * u);
    for (let i = 0; i < edge.length; i += 2) {
      const a = 0.05 + 0.06 * (0.5 + 0.5 * Math.sin(edge[i] * 0.11 / Math.max(0.3, u) + t * 2 + b * 3));
      ctx.strokeStyle = rgba(color, a);
      ctx.beginPath();
      ctx.moveTo(edge[i], edge[i + 1]);
      ctx.lineTo(edge[i], (edge[i + 1] + tops[i / 2]) / 2);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(color, 0.35);
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    for (let i = 0; i < edge.length; i += 2) {
      if (i === 0) ctx.moveTo(edge[i], edge[i + 1]);
      else ctx.lineTo(edge[i], edge[i + 1]);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function fireflies(ctx: Ctx, pal: Palette, w: number, h: number, u: number, camY: number, t: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const depth = 0.3 + R(120, i) * 0.7;
    const x = mod(R(121, i) * w + Math.sin(t * 0.4 + i * 1.3) * 30 * u, w);
    const y = mod(R(122, i) * h + Math.cos(t * 0.33 + i) * 24 * u - camY * depth * 0.25 * u, h);
    const blink = Math.max(0, Math.sin(t * (1.2 + R(123, i)) + i * 2));
    if (blink <= 0.05) continue;
    const c = i % 4 === 0 ? pal.glow2 : pal.glow;
    glow(ctx, x, y, (10 + depth * 10) * u, c, blink * 0.7);
    ctx.fillStyle = rgba('#ffffff', blink * 0.9);
    ctx.fillRect(x - 1 * u, y - 1 * u, 2 * u, 2 * u);
  }
}

function drifting(ctx: Ctx, pal: Palette, w: number, h: number, u: number, t: number): void {
  // big soft clouds that float sideways
  for (let i = 0; i < 4; i++) {
    const speed = (6 + i * 4) * u;
    const cw = (120 + i * 30) * u;
    const x = mod(R(130, i) * w + t * speed, w + cw * 2) - cw;
    const y = h * (0.12 + i * 0.12);
    const s = cw / 5;
    ctx.fillStyle = rgba(mix(pal.glow2, '#ffd7c0', 0.4), 0.16);
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const bx = x + (k - 2.5) * s * 0.85;
      const by = y - Math.sin((k / 5) * Math.PI) * s * 0.5;
      ctx.moveTo(bx + s, by);
      ctx.arc(bx, by, s * (0.7 + 0.3 * Math.sin(k * 1.7)), 0, TAU);
    }
    ctx.fill();
  }
}

function cityLife(ctx: Ctx, pal: Palette, w: number, h: number, u: number, t: number): void {
  for (const a of cityAntennas(w, h, u)) {
    const on = Math.sin(t * 2.4 + a.c * 1.7) > 0.3;
    if (!on) continue;
    glow(ctx, a.x, a.y, 9 * u, '#ff3355', 0.9);
    ctx.fillStyle = '#ffb0b8';
    ctx.fillRect(a.x - 1 * u, a.y - 1 * u, 2 * u, 2 * u);
  }
  // flying cars: small light dashes crossing the sky
  for (let i = 0; i < 6; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const span = w + 80 * u;
    const x = mod(R(140, i) * span + dir * t * (40 + R(141, i) * 50) * u, span) - 40 * u;
    const y = h * (0.45 + R(142, i) * 0.3);
    const c = i % 3 === 0 ? pal.glow2 : i % 3 === 1 ? pal.glow : '#fff3c8';
    ctx.fillStyle = rgba(c, 0.85);
    ctx.fillRect(x, y, 7 * u, 1.6 * u);
    ctx.fillStyle = rgba(c, 0.25);
    ctx.fillRect(x - dir * 16 * u, y + 0.3 * u, 16 * u, 1 * u);
  }
  rain(ctx, w, h, u, t, 50, 'rgba(190,200,255,0.16)');
}

function rain(ctx: Ctx, w: number, h: number, u: number, t: number, n: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.6, 1 * u);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const speed = (500 + R(150, i) * 300) * u;
    const y = mod(R(151, i) * h + t * speed, h + 40 * u) - 20 * u;
    const x = mod(R(152, i) * w - y * 0.18, w);
    const len = (10 + R(153, i) * 12) * u;
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.18, y + len);
  }
  ctx.stroke();
}

function oceanLife(ctx: Ctx, pal: Palette, w: number, h: number, u: number, camY: number, t: number): void {
  // caustics: a net of wobbling bright lines near the surface
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineWidth = 2 * u;
  for (let row = 0; row < 7; row++) {
    const y0 = h * (0.02 + row * 0.05);
    ctx.strokeStyle = rgba('#d8fdff', 0.09 - row * 0.01);
    ctx.beginPath();
    for (let x = 0; x <= w; x += 10 * u) {
      const xn = x / Math.max(0.3, u);
      const y = y0 + Math.sin(xn * 0.04 + t * 1.3 + row) * 8 * u + Math.sin(xn * 0.09 - t * 0.9 + row * 2) * 4 * u;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  lightRays(ctx, w, h, t, '#aef6ff', 5, 0.08, w * 0.45);
  // rising bubbles
  ctx.lineWidth = Math.max(0.6, 1 * u);
  for (let i = 0; i < 26; i++) {
    const depth = 0.3 + R(160, i) * 0.7;
    const y = mod(R(161, i) * h - t * (30 + depth * 40) * u - camY * depth * 0.3 * u, h);
    const x = mod(R(162, i) * w + Math.sin(t * 2 + i) * 4 * u, w);
    const r = (1.5 + depth * 3.5) * u;
    ctx.strokeStyle = rgba('#d8fdff', 0.35 + depth * 0.3);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(x - r * 0.45, y - r * 0.55, r * 0.4, r * 0.4);
  }
  // two glowing jellyfish
  for (let i = 0; i < 2; i++) {
    const x = w * (i === 0 ? 0.12 : 0.88) + Math.sin(t * 0.4 + i * 3) * 10 * u;
    const y = mod(h * (0.3 + i * 0.35) - t * 9 * u, h + 80 * u) - 40 * u;
    const pulse = 1 + 0.12 * Math.sin(t * 3 + i * 2);
    const r = 14 * u;
    const c = i === 0 ? pal.glow2 : '#ff8ad8';
    glow(ctx, x, y, r * 3, c, 0.5);
    ctx.fillStyle = rgba(c, 0.55);
    ctx.beginPath();
    ctx.ellipse(x, y, r * pulse, r * 0.8 / pulse, 0, Math.PI, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(c, 0.45);
    ctx.lineWidth = 1.2 * u;
    ctx.beginPath();
    for (let k = -2; k <= 2; k++) {
      const tx = x + k * r * 0.35;
      ctx.moveTo(tx, y);
      for (let s = 1; s <= 5; s++) ctx.lineTo(tx + Math.sin(t * 3 + s + k) * 3 * u, y + s * 6 * u);
    }
    ctx.stroke();
  }
  motes(ctx, w, h, u, camY, t, 30, '#c8f8ff', 163, 4, 1.2);
}

function crystalLife(ctx: Ctx, pal: Palette, w: number, h: number, u: number, camY: number, t: number): void {
  for (const c of crystalSpots(w, h, u)) {
    const p = 0.5 + 0.5 * Math.sin(t * 1.6 + c.y * 0.05);
    glow(ctx, c.x, c.y - c.s * 0.5, c.s * (2 + p), c.c ? pal.glow2 : pal.glow, 0.25 + p * 0.3);
  }
  // twinkling four point sparkles
  for (let i = 0; i < 14; i++) {
    const k = Math.sin(t * 2 + i * 2.7);
    if (k < 0.6) continue;
    const a = (k - 0.6) / 0.4;
    const x = R(170, i) * w;
    const y = R(171, i) * h;
    const s = (3 + a * 5) * u;
    ctx.fillStyle = rgba('#ffffff', a);
    ctx.fillRect(x - s, y - 0.6 * u, s * 2, 1.2 * u);
    ctx.fillRect(x - 0.6 * u, y - s, 1.2 * u, s * 2);
  }
  motes(ctx, w, h, u, camY, t, 26, pal.glow, 172, 6, 1.4);
}

function synthLife(ctx: Ctx, pal: Palette, w: number, h: number, u: number, t: number): void {
  const horizon = h * 0.66;
  ctx.strokeStyle = rgba(pal.glow, 0.6);
  ctx.lineWidth = 1.2 * u;
  ctx.beginPath();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const k = mod(i / n + t * 0.18, 1);
    const y = horizon + (h - horizon) * k * k;
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
  glow(ctx, w * 0.5, horizon, w * 0.6, pal.glow, 0.25);
  ctx.fillStyle = rgba(pal.glow2, 0.9);
  ctx.fillRect(0, horizon - 1 * u, w, 2 * u);
}

function stormLife(ctx: Ctx, pal: Palette, w: number, h: number, u: number, t: number): void {
  rain(ctx, w, h, u, t, 80, 'rgba(190,210,255,0.2)');
  const every = 5.5;
  const cycle = Math.floor(t / every);
  const k = (t % every) - 3.8;
  if (k < 0 || k > 0.35) return;
  const strength = k < 0.08 ? 1 : k < 0.14 ? 0.3 : k < 0.2 ? 0.8 : Math.max(0, 1 - (k - 0.2) / 0.15) * 0.6;
  ctx.fillStyle = rgba(pal.glow, 0.1 * strength);
  ctx.fillRect(0, 0, w, h);
  // the bolt strikes at the sides, so it never hides the tower
  const side = hash(cycle * 5.3) < 0.5;
  let x = side ? w * (0.05 + hash(cycle) * 0.15) : w * (0.8 + hash(cycle) * 0.15);
  let y = 0;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#e8f0ff', 0.9 * strength);
  ctx.lineWidth = 2.2 * u;
  ctx.beginPath();
  ctx.moveTo(x, y);
  let i = 0;
  while (y < h * 0.6) {
    x += (hash(cycle * 31 + i) - 0.5) * 30 * u;
    y += (14 + hash(cycle * 17 + i) * 20) * u;
    ctx.lineTo(x, y);
    i++;
  }
  ctx.stroke();
  ctx.restore();
  glow(ctx, x, h * 0.1, 160 * u, pal.glow, 0.5 * strength);
}

/** Builds the still layer of a world ahead of time (e.g. while the level-complete screen shows). */
export function prepareBackdrop(ctx: Ctx, pal: Palette, w = W, h = H): void {
  drawStill(ctx, pal, w, h, 0, 0, backdropUnit(w, h), false);
}

/** Size unit of the backdrop: 1 in the game, smaller in previews. */
export function backdropUnit(w: number, h: number): number {
  return Math.max(w / W, h / H);
}

/**
 * Draws the scene of a palette into the box x/y/w/h.
 * camY makes things drift past while the ball falls, t animates.
 */
export function drawBackdrop(ctx: Ctx, pal: Palette, camY: number, t: number, w = W, h = H, x = 0, y = 0): void {
  const u = backdropUnit(w, h);
  drawStill(ctx, pal, w, h, x, y, u);
  ctx.save();
  ctx.translate(x, y);
  const area = (w * h) / (W * H);
  const few = (n: number): number => Math.max(4, Math.round(n * Math.sqrt(area)));
  switch (pal.backdrop) {
    case 'space':
      motes(ctx, w, h, u, camY, t, few(36), '#ffffff', 200, 2, 1.8);
      motes(ctx, w, h, u, camY, t, few(14), pal.glow, 201, 3, 2.2);
      shootingStar(ctx, w, h, u, t, 4.5, 1);
      break;
    case 'aurora':
      auroraBands(ctx, pal, w, h, u, t);
      motes(ctx, w, h, u, camY, -t, few(40), '#ffffff', 202, 18, 1.8);
      break;
    case 'jungle':
      lightRays(ctx, w, h, t, '#e8ffc0', 4, 0.05, w * 0.76);
      fireflies(ctx, pal, w, h, u, camY, t, few(34));
      break;
    case 'sunset':
      drifting(ctx, pal, w, h, u, t);
      motes(ctx, w, h, u, camY, t, few(20), '#ffe0b0', 203, 3, 1.4);
      break;
    case 'city':
      cityLife(ctx, pal, w, h, u, t);
      break;
    case 'ocean':
      oceanLife(ctx, pal, w, h, u, camY, t);
      break;
    case 'crystal':
      lightRays(ctx, w, h, t, pal.glow, 3, 0.045, w * 0.5);
      crystalLife(ctx, pal, w, h, u, camY, t);
      break;
    case 'synth':
      synthLife(ctx, pal, w, h, u, t);
      motes(ctx, w, h, u, camY, t, few(24), pal.glow2, 204, 4, 1.6);
      break;
    case 'desert':
      shootingStar(ctx, w, h, u, t, 3.8, 2);
      motes(ctx, w, h, u, camY, t, few(26), '#ffe2b8', 205, 2, 1.4);
      break;
    case 'storm':
      stormLife(ctx, pal, w, h, u, t);
      break;
  }
  ctx.restore();
}

/** Depth fog over the lower part of the screen: rings far below fade into the world. */
export function drawDepthFog(ctx: Ctx, pal: Palette, from: number, to: number, strength = 0.6): void {
  const grad = ctx.createLinearGradient(0, from, 0, to);
  grad.addColorStop(0, rgba(pal.fog, 0));
  grad.addColorStop(1, rgba(pal.fog, strength));
  ctx.fillStyle = grad;
  ctx.fillRect(0, from, W, to - from);
}
