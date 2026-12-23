import { hash, mod } from '../../core/math';
import { H, W, drawCircle, fillRoundRect } from '../../core/ui';
import { PILOT } from './config';
import { groundTop } from './logic';

type LayerKind = 'hills' | 'dunes' | 'peaks' | 'skyline' | 'reef';
type Particles = 'clouds' | 'bubbles' | 'stars' | 'embers' | 'snow' | 'aurora';

interface Layer {
  kind: LayerKind;
  color: string;
  /** Screen y of the layer's foot. */
  base: number;
  amp: number;
  seed: number;
}

export interface World {
  id: string;
  name: string;
  /** Best score needed to unlock this world. */
  unlockAt: number;
  skyTop: string;
  skyBottom: string;
  orb: { kind: 'sun' | 'moon'; x: number; y: number; r: number; color: string } | null;
  particles: Particles[];
  far: Layer;
  near: Layer;
  groundTop: string;
  groundBody: string;
  groundDetail: string;
  pillar: string;
  pillarDark: string;
  pillarLight: string;
}

export const WORLDS: World[] = [
  {
    id: 'meadow',
    name: 'Sonnenwiese',
    unlockAt: 0,
    skyTop: '#57b8ff',
    skyBottom: '#d4f1ff',
    orb: { kind: 'sun', x: 360, y: 120, r: 42, color: '#fff3b0' },
    particles: ['clouds'],
    far: { kind: 'hills', color: '#8fd694', base: 610, amp: 120, seed: 1 },
    near: { kind: 'hills', color: '#5cb85c', base: 700, amp: 90, seed: 4 },
    groundTop: '#7ed957',
    groundBody: '#8b5a2b',
    groundDetail: '#6e4520',
    pillar: '#a47148',
    pillarDark: '#7f5434',
    pillarLight: '#d9a877',
  },
  {
    id: 'desert',
    name: 'Glutwüste',
    unlockAt: 10,
    skyTop: '#ff9a56',
    skyBottom: '#ffe6a7',
    orb: { kind: 'sun', x: 110, y: 150, r: 62, color: '#fff1c1' },
    particles: [],
    far: { kind: 'dunes', color: '#f0b86e', base: 620, amp: 110, seed: 2 },
    near: { kind: 'dunes', color: '#e09a4b', base: 705, amp: 80, seed: 5 },
    groundTop: '#f3c77b',
    groundBody: '#d9a05b',
    groundDetail: '#b97f3e',
    pillar: '#c9733a',
    pillarDark: '#9c5426',
    pillarLight: '#f2a65a',
  },
  {
    id: 'ocean',
    name: 'Korallenriff',
    unlockAt: 20,
    skyTop: '#0a3d73',
    skyBottom: '#1fa5c9',
    orb: null,
    particles: ['bubbles'],
    far: { kind: 'reef', color: '#0e5a8a', base: 620, amp: 140, seed: 3 },
    near: { kind: 'reef', color: '#127a9c', base: 705, amp: 100, seed: 7 },
    groundTop: '#f2d7a0',
    groundBody: '#e0bb78',
    groundDetail: '#c49a55',
    pillar: '#ff7f6e',
    pillarDark: '#d95b4b',
    pillarLight: '#ffb4a8',
  },
  {
    id: 'night',
    name: 'Neon-City',
    unlockAt: 35,
    skyTop: '#070b24',
    skyBottom: '#2b2160',
    orb: { kind: 'moon', x: 340, y: 110, r: 34, color: '#f5f3ce' },
    particles: ['stars'],
    far: { kind: 'skyline', color: '#1c1946', base: 640, amp: 260, seed: 4 },
    near: { kind: 'skyline', color: '#2a2463', base: 712, amp: 170, seed: 9 },
    groundTop: '#7b61ff',
    groundBody: '#1d1838',
    groundDetail: '#2e2757',
    pillar: '#6c5ce7',
    pillarDark: '#4b3db8',
    pillarLight: '#c3bbff',
  },
  {
    id: 'volcano',
    name: 'Vulkaninsel',
    unlockAt: 50,
    skyTop: '#1f0606',
    skyBottom: '#7d1f0c',
    orb: null,
    particles: ['embers'],
    far: { kind: 'peaks', color: '#3b0f0f', base: 640, amp: 230, seed: 5 },
    near: { kind: 'peaks', color: '#2a0a0a', base: 712, amp: 140, seed: 8 },
    groundTop: '#ff5a1f',
    groundBody: '#2b1010',
    groundDetail: '#ff8c42',
    pillar: '#4a2f2b',
    pillarDark: '#2e1b18',
    pillarLight: '#ff7b39',
  },
  {
    id: 'aurora',
    name: 'Polarlicht',
    unlockAt: 75,
    skyTop: '#020d1f',
    skyBottom: '#0f4c5c',
    orb: null,
    particles: ['aurora', 'stars', 'snow'],
    far: { kind: 'peaks', color: '#1b3a4b', base: 640, amp: 210, seed: 6 },
    near: { kind: 'peaks', color: '#d6ecf7', base: 712, amp: 110, seed: 10 },
    groundTop: '#ffffff',
    groundBody: '#cfe9f7',
    groundDetail: '#a9d3ea',
    pillar: '#74c0fc',
    pillarDark: '#4c9bd6',
    pillarLight: '#e7f5ff',
  },
];

export function findWorld(id: string): World {
  return WORLDS.find((w) => w.id === id) ?? WORLDS[0];
}

export function isUnlocked(world: World, best: number): boolean {
  return best >= world.unlockAt;
}

// ---------------------------------------------------------------- drawing

function layerHeight(kind: LayerKind, x: number, amp: number, seed: number): number {
  switch (kind) {
    case 'hills':
      return amp * (0.55 + 0.3 * Math.sin(x * 0.011 + seed) + 0.15 * Math.sin(x * 0.027 + seed * 2));
    case 'dunes': {
      const s = 0.5 + 0.5 * Math.sin(x * 0.006 + seed);
      return amp * (0.3 + 0.7 * s * s);
    }
    case 'peaks':
      return amp * (1 - Math.abs(Math.sin(x * 0.008 + seed))) * (0.65 + 0.35 * Math.sin(x * 0.0031 + seed));
    case 'reef':
      return amp * (0.45 + 0.25 * Math.sin(x * 0.02 + seed) + 0.2 * Math.abs(Math.sin(x * 0.047 + seed)));
    case 'skyline':
      return 0;
  }
}

function drawLayer(ctx: CanvasRenderingContext2D, layer: Layer, scroll: number, windows: boolean): void {
  if (layer.kind === 'skyline') {
    drawSkyline(ctx, layer, scroll, windows);
    return;
  }
  ctx.fillStyle = layer.color;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W + 6; x += 6) {
    ctx.lineTo(x, layer.base - layerHeight(layer.kind, x + scroll, layer.amp, layer.seed));
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
}

function drawSkyline(ctx: CanvasRenderingContext2D, layer: Layer, scroll: number, windows: boolean): void {
  const bw = 46;
  const first = Math.floor(scroll / bw);
  const offset = scroll - first * bw;
  for (let i = 0; i <= Math.ceil(W / bw) + 1; i++) {
    const k = first + i;
    const h = layer.amp * (0.3 + 0.7 * hash(k * 7 + layer.seed));
    const x = i * bw - offset;
    const top = layer.base - h;
    ctx.fillStyle = layer.color;
    ctx.fillRect(x, top, bw - 4, H - top);
    if (windows) {
      for (let wy = top + 12; wy < layer.base - 10; wy += 18) {
        for (let wx = 7; wx < bw - 12; wx += 12) {
          const lit = hash(k * 131 + wy * 3 + wx) > 0.55;
          if (!lit) continue;
          ctx.fillStyle = hash(k + wx) > 0.5 ? '#ffd86b' : '#7ef9ff';
          ctx.fillRect(x + wx, wy, 5, 7);
        }
      }
    }
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, kind: Particles, scroll: number, t: number): void {
  switch (kind) {
    case 'clouds':
      for (let i = 0; i < 6; i++) {
        const x = mod(hash(i) * 600 - scroll * 0.12 - t * 6, W + 200) - 100;
        const y = 70 + hash(i + 9) * 260;
        const r = 18 + hash(i + 3) * 20;
        ctx.globalAlpha = 0.9;
        drawCircle(ctx, x, y, r, '#ffffff');
        drawCircle(ctx, x + r, y + 5, r * 0.75, '#ffffff');
        drawCircle(ctx, x - r, y + 7, r * 0.65, '#ffffff');
      }
      break;
    case 'stars':
      for (let i = 0; i < 70; i++) {
        const x = mod(hash(i * 2) * W - scroll * 0.02, W);
        const y = hash(i * 2 + 1) * 520;
        ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i));
        drawCircle(ctx, x, y, 0.8 + hash(i + 5) * 1.4, '#ffffff');
      }
      break;
    case 'bubbles':
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 26; i++) {
        const speed = 25 + hash(i) * 45;
        const y = H - mod(t * speed + hash(i + 1) * H, H);
        const x = mod(hash(i + 2) * W - scroll * 0.1 + Math.sin(t * 2 + i) * 8, W);
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(x, y, 2 + hash(i + 3) * 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    case 'embers':
      for (let i = 0; i < 40; i++) {
        const speed = 40 + hash(i) * 90;
        const y = H - mod(t * speed + hash(i + 1) * H, H);
        const x = mod(hash(i + 2) * W - scroll * 0.15 + Math.sin(t * 3 + i) * 12, W);
        ctx.globalAlpha = 0.5 + 0.5 * hash(i + 4);
        drawCircle(ctx, x, y, 1.5 + hash(i + 3) * 2.5, hash(i + 6) > 0.5 ? '#ff8c42' : '#ffd166');
      }
      break;
    case 'snow':
      for (let i = 0; i < 50; i++) {
        const speed = 30 + hash(i) * 50;
        const y = mod(t * speed + hash(i + 1) * H, H);
        const x = mod(hash(i + 2) * W - scroll * 0.2 + Math.sin(t + i) * 15, W);
        ctx.globalAlpha = 0.8;
        drawCircle(ctx, x, y, 1.5 + hash(i + 3) * 2, '#ffffff');
      }
      break;
    case 'aurora':
      for (let band = 0; band < 3; band++) {
        const color = band === 1 ? 'rgba(186,104,255,' : 'rgba(80,255,170,';
        ctx.globalAlpha = 1;
        ctx.fillStyle = `${color}0.18)`;
        ctx.beginPath();
        const base = 120 + band * 70;
        ctx.moveTo(0, base);
        for (let x = 0; x <= W; x += 10) {
          ctx.lineTo(x, base + Math.sin(x * 0.012 + t * 0.6 + band * 2) * 30);
        }
        for (let x = W; x >= 0; x -= 10) {
          ctx.lineTo(x, base + 70 + Math.sin(x * 0.01 + t * 0.5 + band) * 25);
        }
        ctx.closePath();
        ctx.fill();
      }
      break;
  }
  ctx.globalAlpha = 1;
}

/** Sky, sun/moon, particles and the two parallax layers. */
export function drawBackdrop(ctx: CanvasRenderingContext2D, world: World, scroll: number, t: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, world.skyTop);
  g.addColorStop(1, world.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  if (world.orb) {
    const { x, y, r, color } = world.orb;
    const glow = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 2.6);
    glow.addColorStop(0, 'rgba(255,255,230,0.55)');
    glow.addColorStop(1, 'rgba(255,255,230,0)');
    drawCircle(ctx, x, y, r * 2.6, glow);
    drawCircle(ctx, x, y, r, color);
    if (world.orb.kind === 'moon') {
      drawCircle(ctx, x - r * 0.3, y - r * 0.2, r * 0.18, 'rgba(0,0,0,0.1)');
      drawCircle(ctx, x + r * 0.35, y + r * 0.3, r * 0.12, 'rgba(0,0,0,0.1)');
    }
  }

  for (const p of world.particles) {
    if (p !== 'bubbles' && p !== 'embers' && p !== 'snow') drawParticles(ctx, p, scroll, t);
  }
  drawLayer(ctx, world.far, scroll * 0.2, false);
  drawLayer(ctx, world.near, scroll * 0.5, true);
  for (const p of world.particles) {
    if (p === 'bubbles' || p === 'embers' || p === 'snow') drawParticles(ctx, p, scroll, t);
  }
}

export function drawGround(ctx: CanvasRenderingContext2D, world: World, scroll: number): void {
  const gy = groundTop();
  ctx.fillStyle = world.groundBody;
  ctx.fillRect(0, gy, W, H - gy);
  ctx.fillStyle = world.groundTop;
  ctx.fillRect(0, gy, W, 14);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.fillRect(0, gy + 14, W, 4);

  const tile = 38;
  const first = Math.floor(scroll / tile);
  const offset = scroll - first * tile;
  ctx.fillStyle = world.groundDetail;
  for (let i = 0; i <= Math.ceil(W / tile) + 1; i++) {
    const k = first + i;
    const x = i * tile - offset + hash(k) * 20;
    const y = gy + 28 + hash(k * 3 + 1) * 44;
    fillRoundRect(ctx, x, y, 10 + hash(k + 7) * 10, 6, 3, world.groundDetail);
  }
}

/** One pillar part. gapAtBottom: the gap is below this part (it is the upper pillar). */
export function drawPillar(
  ctx: CanvasRenderingContext2D,
  world: World,
  x: number,
  y: number,
  h: number,
  gapAtBottom: boolean,
): void {
  const w = PILOT.pillarWidth;
  if (h <= 0) return;
  fillRoundRect(ctx, x, y, w, h, 12, world.pillar);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = world.pillarDark;
  // segment lines, anchored at the gap edge
  const edge = gapAtBottom ? y + h : y;
  for (let i = 1; i < 40; i++) {
    const sy = gapAtBottom ? edge - i * 46 : edge + i * 46;
    if (sy < y - 4 || sy > y + h) continue;
    ctx.fillRect(x + 6, sy, w - 12, 4);
  }
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = world.pillarLight;
  ctx.fillRect(x + 9, y, 9, h);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(x + w - 14, y, 14, h);
  ctx.restore();
  // glowing trim at the gap edge
  const trimY = gapAtBottom ? y + h - 10 : y;
  fillRoundRect(ctx, x, trimY, w, 10, 5, world.pillarLight);
}
