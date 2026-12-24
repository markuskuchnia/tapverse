import { shade } from '../../core/color';
import { hash, mod } from '../../core/math';
import { H, W, drawCircle, drawGlow, fillRoundRect } from '../../core/ui';
import { PILOT } from './config';
import { groundTop } from './logic';

type LayerKind = 'hills' | 'dunes' | 'peaks' | 'skyline' | 'reef' | 'trees' | 'moon';
type Particles = 'clouds' | 'bubbles' | 'stars' | 'embers' | 'snow' | 'aurora' | 'fireflies' | 'sprinkles' | 'rain' | 'lightning';
type PillarPattern = 'segments' | 'bamboo' | 'stripes' | 'steel' | 'crystal' | 'tech';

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
  /** Track id from audio/music.ts. */
  music: string;
  skyTop: string;
  skyBottom: string;
  orb: { kind: 'sun' | 'moon' | 'planet'; x: number; y: number; r: number; color: string } | null;
  particles: Particles[];
  far: Layer;
  near: Layer;
  groundTop: string;
  groundBody: string;
  groundDetail: string;
  pillar: string;
  pillarLight: string;
  pattern: PillarPattern;
}

export const WORLDS: World[] = [
  {
    id: 'meadow',
    name: 'Sonnenwiese',
    unlockAt: 0,
    music: 'pilot-meadow',
    skyTop: '#4aa8ff',
    skyBottom: '#d4f1ff',
    orb: { kind: 'sun', x: 360, y: 120, r: 42, color: '#fff3b0' },
    particles: ['clouds'],
    far: { kind: 'hills', color: '#8fd694', base: 610, amp: 120, seed: 1 },
    near: { kind: 'hills', color: '#5cb85c', base: 700, amp: 90, seed: 4 },
    groundTop: '#7ed957',
    groundBody: '#8b5a2b',
    groundDetail: '#6e4520',
    pillar: '#a47148',
    pillarLight: '#e0b07e',
    pattern: 'segments',
  },
  {
    id: 'desert',
    name: 'Glutwüste',
    unlockAt: 8,
    music: 'pilot-desert',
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
    pillarLight: '#f7b06a',
    pattern: 'segments',
  },
  {
    id: 'jungle',
    name: 'Dschungel',
    unlockAt: 15,
    music: 'pilot-jungle',
    skyTop: '#1d6b55',
    skyBottom: '#b5e878',
    orb: { kind: 'sun', x: 320, y: 140, r: 50, color: '#fdffc9' },
    particles: ['fireflies'],
    far: { kind: 'trees', color: '#25704a', base: 610, amp: 170, seed: 3 },
    near: { kind: 'trees', color: '#164d31', base: 700, amp: 120, seed: 6 },
    groundTop: '#4fae3f',
    groundBody: '#4a3222',
    groundDetail: '#5f4430',
    pillar: '#6ab04c',
    pillarLight: '#c8ee7a',
    pattern: 'bamboo',
  },
  {
    id: 'ocean',
    name: 'Korallenriff',
    unlockAt: 22,
    music: 'pilot-ocean',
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
    pillarLight: '#ffc2b8',
    pattern: 'segments',
  },
  {
    id: 'candy',
    name: 'Zuckerland',
    unlockAt: 30,
    music: 'pilot-candy',
    skyTop: '#ff8fd0',
    skyBottom: '#ffe8f4',
    orb: { kind: 'sun', x: 90, y: 130, r: 44, color: '#fff7c2' },
    particles: ['clouds', 'sprinkles'],
    far: { kind: 'hills', color: '#ffc2e2', base: 610, amp: 130, seed: 8 },
    near: { kind: 'dunes', color: '#ff8cc6', base: 705, amp: 90, seed: 2 },
    groundTop: '#fff0f7',
    groundBody: '#8a4a2a',
    groundDetail: '#a85f38',
    pillar: '#ff4d6d',
    pillarLight: '#ffffff',
    pattern: 'stripes',
  },
  {
    id: 'night',
    name: 'Neon-City',
    unlockAt: 38,
    music: 'pilot-night',
    skyTop: '#070b24',
    skyBottom: '#2b2160',
    orb: { kind: 'moon', x: 340, y: 110, r: 34, color: '#f5f3ce' },
    particles: ['stars'],
    far: { kind: 'skyline', color: '#1c1946', base: 640, amp: 260, seed: 4 },
    near: { kind: 'skyline', color: '#2a2463', base: 712, amp: 170, seed: 9 },
    groundTop: '#7b61ff',
    groundBody: '#1d1838',
    groundDetail: '#2e2757',
    pillar: '#5a4bd6',
    pillarLight: '#c3bbff',
    pattern: 'tech',
  },
  {
    id: 'storm',
    name: 'Gewittersturm',
    unlockAt: 46,
    music: 'pilot-storm',
    skyTop: '#151b29',
    skyBottom: '#4b5872',
    orb: null,
    particles: ['lightning', 'rain'],
    far: { kind: 'peaks', color: '#262e40', base: 640, amp: 220, seed: 11 },
    near: { kind: 'hills', color: '#1b2130', base: 708, amp: 100, seed: 3 },
    groundTop: '#5b6a80',
    groundBody: '#2e3747',
    groundDetail: '#3e4a5e',
    pillar: '#5d6d7e',
    pillarLight: '#b9c7d6',
    pattern: 'steel',
  },
  {
    id: 'volcano',
    name: 'Vulkaninsel',
    unlockAt: 55,
    music: 'pilot-volcano',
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
    pillarLight: '#ff7b39',
    pattern: 'segments',
  },
  {
    id: 'aurora',
    name: 'Polarlicht',
    unlockAt: 65,
    music: 'pilot-aurora',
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
    pillarLight: '#e7f5ff',
    pattern: 'crystal',
  },
  {
    id: 'space',
    name: 'Weltraum',
    unlockAt: 80,
    music: 'pilot-space',
    skyTop: '#000005',
    skyBottom: '#120a3a',
    orb: { kind: 'planet', x: 330, y: 170, r: 58, color: '#ff9f43' },
    particles: ['stars'],
    far: { kind: 'moon', color: '#3a3a52', base: 650, amp: 90, seed: 12 },
    near: { kind: 'moon', color: '#6d6d85', base: 712, amp: 60, seed: 4 },
    groundTop: '#a5a5b8',
    groundBody: '#5c5c70',
    groundDetail: '#4a4a5c',
    pillar: '#34345a',
    pillarLight: '#00e5ff',
    pattern: 'tech',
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
    case 'trees':
      return amp * (0.55 + 0.25 * Math.abs(Math.sin(x * 0.045 + seed)) + 0.2 * Math.sin(x * 0.012 + seed));
    case 'moon':
      return amp * (0.45 + 0.25 * Math.sin(x * 0.005 + seed) + 0.12 * Math.abs(Math.sin(x * 0.03 + seed)));
    case 'skyline':
      return 0;
  }
}

function drawLayer(ctx: CanvasRenderingContext2D, layer: Layer, scroll: number, near: boolean): void {
  if (layer.kind === 'skyline') {
    drawSkyline(ctx, layer, scroll, near);
    return;
  }
  const g = ctx.createLinearGradient(0, layer.base - layer.amp, 0, layer.base + 40);
  g.addColorStop(0, shade(layer.color, 0.12));
  g.addColorStop(1, shade(layer.color, -0.15));
  ctx.fillStyle = g;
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
      ctx.fillStyle = 'rgba(160,120,255,0.5)';
      ctx.fillRect(x, top, bw - 4, 2);
      for (let wy = top + 12; wy < layer.base - 10; wy += 18) {
        for (let wx = 7; wx < bw - 12; wx += 12) {
          if (hash(k * 131 + wy * 3 + wx) <= 0.55) continue;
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
        ctx.globalAlpha = 0.92;
        drawCircle(ctx, x, y, r, '#ffffff');
        drawCircle(ctx, x + r, y + 5, r * 0.75, '#ffffff');
        drawCircle(ctx, x - r, y + 7, r * 0.65, '#ffffff');
        drawCircle(ctx, x + r * 0.2, y + 9, r * 0.8, 'rgba(225,235,255,1)');
      }
      break;
    case 'stars':
      for (let i = 0; i < 80; i++) {
        const x = mod(hash(i * 2) * W - scroll * 0.02, W);
        const y = hash(i * 2 + 1) * 540;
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
        const r = 2 + hash(i + 3) * 6;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
        drawCircle(ctx, x - r * 0.3, y - r * 0.3, r * 0.25, 'rgba(255,255,255,0.8)');
      }
      // light rays from the surface
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const x = mod(i * 140 - scroll * 0.05 + Math.sin(t * 0.3 + i) * 30, W + 200) - 100;
        const g = ctx.createLinearGradient(0, 0, 0, 500);
        g.addColorStop(0, 'rgba(180,240,255,0.16)');
        g.addColorStop(1, 'rgba(180,240,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 50, 0);
        ctx.lineTo(x + 130, 500);
        ctx.lineTo(x + 40, 500);
        ctx.fill();
      }
      ctx.restore();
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
        ctx.globalAlpha = 0.85;
        drawCircle(ctx, x, y, 1.5 + hash(i + 3) * 2, '#ffffff');
      }
      break;
    case 'fireflies':
      for (let i = 0; i < 22; i++) {
        const x = mod(hash(i) * W - scroll * 0.25 + Math.sin(t * 0.7 + i) * 30, W);
        const y = 300 + hash(i + 4) * 360 + Math.cos(t * 0.9 + i * 2) * 20;
        const a = 0.3 + 0.7 * Math.abs(Math.sin(t * 2 + i * 1.7));
        drawGlow(ctx, x, y, 12, `rgba(230,255,120,${0.5 * a})`);
        ctx.globalAlpha = a;
        drawCircle(ctx, x, y, 2, '#f4ffb0');
      }
      break;
    case 'sprinkles': {
      const colors = ['#ffffff', '#ffd23f', '#5ce1e6', '#7cff6b', '#b388ff'];
      for (let i = 0; i < 36; i++) {
        const speed = 40 + hash(i) * 50;
        const y = mod(t * speed + hash(i + 1) * H, H);
        const x = mod(hash(i + 2) * W - scroll * 0.2 + Math.sin(t + i) * 10, W);
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = colors[i % colors.length];
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 2 + i);
        ctx.fillRect(-4, -1.5, 8, 3);
        ctx.restore();
      }
      break;
    }
    case 'rain':
      ctx.strokeStyle = 'rgba(190,210,255,0.45)';
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      for (let i = 0; i < 70; i++) {
        const speed = 700 + hash(i) * 300;
        const y = mod(t * speed + hash(i + 1) * H, H);
        const x = mod(hash(i + 2) * W - scroll * 0.6 - y * 0.25, W);
        ctx.moveTo(x, y);
        ctx.lineTo(x - 6, y + 18);
      }
      ctx.stroke();
      break;
    case 'lightning': {
      const cycle = 4.3;
      const k = mod(t, cycle);
      if (k < 0.25) {
        const n = Math.floor(t / cycle);
        const flash = k < 0.06 || (k > 0.12 && k < 0.18) ? 1 : 0.3;
        ctx.globalAlpha = 0.35 * flash;
        ctx.fillStyle = '#dfe8ff';
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = flash;
        ctx.strokeStyle = '#ffffff';
        ctx.shadowColor = '#9fc0ff';
        ctx.shadowBlur = 14;
        ctx.lineWidth = 3;
        ctx.beginPath();
        let x = 60 + hash(n) * 330;
        let y = 0;
        ctx.moveTo(x, y);
        while (y < 520) {
          y += 30 + hash(n * 7 + y) * 30;
          x += (hash(n * 13 + y) - 0.5) * 60;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      break;
    }
    case 'aurora':
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let band = 0; band < 3; band++) {
        const base = 120 + band * 70;
        const g = ctx.createLinearGradient(0, base - 40, 0, base + 100);
        const c = band === 1 ? '186,104,255' : '80,255,170';
        g.addColorStop(0, `rgba(${c},0)`);
        g.addColorStop(0.4, `rgba(${c},0.25)`);
        g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, base);
        for (let x = 0; x <= W; x += 10) ctx.lineTo(x, base + Math.sin(x * 0.012 + t * 0.6 + band * 2) * 30);
        for (let x = W; x >= 0; x -= 10) ctx.lineTo(x, base + 100 + Math.sin(x * 0.01 + t * 0.5 + band) * 25);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      break;
  }
  ctx.globalAlpha = 1;
}

const FRONT_PARTICLES: Particles[] = ['bubbles', 'embers', 'snow', 'sprinkles', 'rain', 'fireflies'];

/** Sky, sun/moon/planet, particles and the two parallax layers. */
export function drawBackdrop(ctx: CanvasRenderingContext2D, world: World, scroll: number, t: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, world.skyTop);
  g.addColorStop(1, world.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  if (world.orb) {
    const { x, y, r, color, kind } = world.orb;
    drawGlow(ctx, x, y, r * 2.8, kind === 'planet' ? 'rgba(255,160,80,0.35)' : 'rgba(255,255,230,0.55)');
    if (kind === 'planet') {
      const pg = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
      pg.addColorStop(0, '#ffe0b0');
      pg.addColorStop(0.35, color);
      pg.addColorStop(1, '#3a1206');
      ctx.strokeStyle = 'rgba(255,220,180,0.45)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.75, r * 0.42, -0.3, Math.PI, Math.PI * 2);
      ctx.stroke();
      drawCircle(ctx, x, y, r, pg);
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.75, r * 0.42, -0.3, 0, Math.PI);
      ctx.stroke();
    } else {
      drawCircle(ctx, x, y, r, color);
      if (kind === 'moon') {
        drawCircle(ctx, x - r * 0.3, y - r * 0.2, r * 0.18, 'rgba(0,0,0,0.1)');
        drawCircle(ctx, x + r * 0.35, y + r * 0.3, r * 0.12, 'rgba(0,0,0,0.1)');
      }
    }
  }

  for (const p of world.particles) if (!FRONT_PARTICLES.includes(p)) drawParticles(ctx, p, scroll, t);
  drawLayer(ctx, world.far, scroll * 0.2, false);
  drawLayer(ctx, world.near, scroll * 0.5, true);
  for (const p of world.particles) if (FRONT_PARTICLES.includes(p)) drawParticles(ctx, p, scroll, t);
}

export function drawGround(ctx: CanvasRenderingContext2D, world: World, scroll: number): void {
  const gy = groundTop();
  const g = ctx.createLinearGradient(0, gy, 0, H);
  g.addColorStop(0, world.groundBody);
  g.addColorStop(1, shade(world.groundBody, -0.3));
  ctx.fillStyle = g;
  ctx.fillRect(0, gy, W, H - gy);
  ctx.fillStyle = world.groundTop;
  ctx.fillRect(0, gy, W, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(0, gy, W, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, gy + 14, W, 4);

  const tile = 38;
  const first = Math.floor(scroll / tile);
  const offset = scroll - first * tile;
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
  t = 0,
): void {
  const w = PILOT.pillarWidth;
  if (h <= 0) return;
  const base = world.pillar;
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, shade(base, 0.25));
  g.addColorStop(0.35, base);
  g.addColorStop(1, shade(base, -0.35));
  fillRoundRect(ctx, x, y, w, h, 14, g);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const edge = gapAtBottom ? y + h : y;
  const dir = gapAtBottom ? -1 : 1;
  switch (world.pattern) {
    case 'segments':
    case 'steel': {
      const step = world.pattern === 'steel' ? 34 : 46;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let i = 1; i < 40; i++) {
        const sy = edge + dir * i * step;
        if (sy < y - 4 || sy > y + h) continue;
        ctx.fillRect(x + 6, sy, w - 12, 3);
        if (world.pattern === 'steel') {
          drawCircle(ctx, x + 12, sy + dir * 8, 2.5, 'rgba(255,255,255,0.35)');
          drawCircle(ctx, x + w - 12, sy + dir * 8, 2.5, 'rgba(255,255,255,0.25)');
        }
      }
      break;
    }
    case 'bamboo':
      for (let i = 1; i < 40; i++) {
        const sy = edge + dir * i * 58;
        if (sy < y - 8 || sy > y + h) continue;
        fillRoundRect(ctx, x - 2, sy - 4, w + 4, 8, 4, shade(base, -0.25));
        ctx.fillStyle = world.pillarLight;
        ctx.globalAlpha = 0.6;
        ctx.fillRect(x + 4, sy - 1, w - 8, 2);
        ctx.globalAlpha = 1;
      }
      break;
    case 'stripes':
      ctx.fillStyle = world.pillarLight;
      for (let sy = y - w; sy < y + h + w; sy += 36) {
        const yy = sy + (gapAtBottom ? (h % 36) : 0);
        ctx.beginPath();
        ctx.moveTo(x, yy);
        ctx.lineTo(x + w, yy - 28);
        ctx.lineTo(x + w, yy - 12);
        ctx.lineTo(x, yy + 16);
        ctx.fill();
      }
      break;
    case 'crystal':
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let sy = y - 60; sy < y + h + 60; sy += 60) {
        ctx.moveTo(x, sy);
        ctx.lineTo(x + w / 2, sy + 30);
        ctx.lineTo(x + w, sy);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x + w * 0.55, y, 6, h);
      break;
    case 'tech': {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (let i = 1; i < 40; i++) {
        const sy = edge + dir * i * 40;
        if (sy < y - 4 || sy > y + h) continue;
        ctx.fillRect(x + 8, sy, w - 16, 2);
      }
      const pulse = 0.5 + 0.5 * Math.sin(t * 3 + x * 0.02);
      ctx.shadowColor = world.pillarLight;
      ctx.shadowBlur = 10;
      ctx.fillStyle = world.pillarLight;
      ctx.globalAlpha = 0.5 + 0.5 * pulse;
      ctx.fillRect(x + w / 2 - 1.5, y, 3, h);
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      break;
    }
  }
  // soft highlight on the left
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(x + 8, y, 7, h);
  ctx.restore();

  // glowing trim at the gap edge
  const trimY = gapAtBottom ? y + h - 12 : y;
  ctx.save();
  ctx.shadowColor = world.pillarLight;
  ctx.shadowBlur = 12;
  fillRoundRect(ctx, x - 3, trimY, w + 6, 12, 6, world.pillarLight);
  ctx.restore();
  fillRoundRect(ctx, x - 3, trimY + (gapAtBottom ? 0 : 8), w + 6, 4, 2, 'rgba(0,0,0,0.15)');
}
