/** The four worlds of Street Dash: colors, sky and skyline. Looks only. */
import { hash } from '../../core/math';
import { H, W, drawCircle, drawGlow } from '../../core/ui';
import { DASH } from './config';
import { zoneCount } from './logic';

export interface VehicleLook {
  body: string;
  stripe: string;
  roof: string;
  window: string;
  kind: 'passenger' | 'cargo' | 'tank';
}

export interface ZoneLook {
  id: 'harbor' | 'neon' | 'desert' | 'snow';
  name: string;
  icon: string;
  sky: [string, string, string];
  fog: string;
  night: boolean;
  /** Ground beyond the sidewalk (in the harbor: the sea). */
  ground: string;
  sidewalk: string;
  sidewalkLine: string;
  curb: string;
  bed: string;
  bedLine: string;
  rail: string;
  railGlow: boolean;
  sleeper: string | null;
  lamp: string;
  light: string;
  vehicles: VehicleLook[];
  sign: string;
  ramp: string;
  rampLine: string;
  hurdle: [string, string];
  barrier: [string, string];
  bar: [string, string];
  block: [string, string];
  building: string[];
  roof: string;
  window: string;
  windowLit: string[];
}

export const ZONES: ZoneLook[] = [
  {
    id: 'harbor',
    name: 'Sonnenhafen',
    icon: '⚓',
    sky: ['#2f9cf5', '#79cbff', '#d9f3ff'],
    fog: '#d6efff',
    night: false,
    ground: '#3f9fd6',
    sidewalk: '#e6d9bf',
    sidewalkLine: '#cdbb98',
    curb: '#f7f1e3',
    bed: '#a39d92',
    bedLine: '#8c867c',
    rail: '#dfe4ea',
    railGlow: false,
    sleeper: null,
    lamp: '#2f4858',
    light: '#fff3c2',
    vehicles: [
      { body: '#f4ead2', stripe: '#e2402c', roof: '#d9cfb6', window: '#26445e', kind: 'passenger' },
      { body: '#2fb6a5', stripe: '#ffffff', roof: '#249484', window: '#1f3a4d', kind: 'passenger' },
      { body: '#f08a24', stripe: '#c9661a', roof: '#d77a1f', window: '#1f3a4d', kind: 'cargo' },
      { body: '#2d6fd6', stripe: '#1e54a8', roof: '#255fb8', window: '#1f3a4d', kind: 'cargo' },
    ],
    sign: '#e2402c',
    ramp: '#b9824f',
    rampLine: '#8a5a32',
    hurdle: ['#ffffff', '#e8412e'],
    barrier: ['#d8d4cc', '#e8412e'],
    bar: ['#ffcf2e', '#262626'],
    block: ['#c98a4b', '#8a5a2b'],
    building: ['#ff8a73', '#ffd166', '#7fdcc0', '#8ecbff', '#f7f2e8', '#ffb3c7', '#c7a6ff'],
    roof: '#c8553d',
    window: '#2c4a63',
    windowLit: ['#2c4a63'],
  },
  {
    id: 'neon',
    name: 'Neon-City',
    icon: '🌃',
    sky: ['#05021a', '#1b0a46', '#62207e'],
    fog: '#3c1667',
    night: true,
    ground: '#120f1c',
    sidewalk: '#262033',
    sidewalkLine: '#352d47',
    curb: '#ff3df0',
    bed: '#191723',
    bedLine: '#23202f',
    rail: '#2ef2ff',
    railGlow: true,
    sleeper: null,
    lamp: '#3a3550',
    light: '#7ff7ff',
    vehicles: [
      { body: '#1c1a36', stripe: '#2ef2ff', roof: '#28264a', window: '#5ce1ff', kind: 'passenger' },
      { body: '#24112e', stripe: '#ff3df0', roof: '#321940', window: '#ff8af5', kind: 'passenger' },
      { body: '#14202e', stripe: '#b6ff3d', roof: '#1d2d40', window: '#b6ff3d', kind: 'cargo' },
    ],
    sign: '#ff3df0',
    ramp: '#3a3f5c',
    rampLine: '#2ef2ff',
    hurdle: ['#2ef2ff', '#ff3df0'],
    barrier: ['#2a2540', '#ff3df0'],
    bar: ['#ff3df0', '#2ef2ff'],
    block: ['#202a44', '#2ef2ff'],
    building: ['#1b1830', '#221a38', '#16202f', '#251a2f', '#1a1f3a'],
    roof: '#0f0d1c',
    window: '#2a2540',
    windowLit: ['#ffd66b', '#5ce1ff', '#ff8af5'],
  },
  {
    id: 'desert',
    name: 'Wüstenbahn',
    icon: '🌵',
    sky: ['#ff6f3c', '#ffad5a', '#ffe2a6'],
    fog: '#ffd9a0',
    night: false,
    ground: '#e3a865',
    sidewalk: '#d39a5a',
    sidewalkLine: '#bf8549',
    curb: '#b07a45',
    bed: '#a77a56',
    bedLine: '#916747',
    rail: '#cfd3d8',
    railGlow: false,
    sleeper: '#6b4a32',
    lamp: '#5a3d28',
    light: '#ffe2a6',
    vehicles: [
      { body: '#8a4b2a', stripe: '#5e321b', roof: '#6e3b21', window: '#2b1d14', kind: 'cargo' },
      { body: '#d8d0c0', stripe: '#9c3b2a', roof: '#bfb6a6', window: '#2b1d14', kind: 'tank' },
      { body: '#a8382a', stripe: '#f2c14e', roof: '#842c20', window: '#3a2418', kind: 'passenger' },
    ],
    sign: '#f2c14e',
    ramp: '#9c6b43',
    rampLine: '#6b4a32',
    hurdle: ['#c08a55', '#7a5233'],
    barrier: ['#b98552', '#7a5233'],
    bar: ['#8a5a35', '#f2c14e'],
    block: ['#5d8aa8', '#3d6680'],
    building: ['#c98f5a', '#b87a4b', '#d9a66e', '#a86a3d'],
    roof: '#6e4a2e',
    window: '#3a2418',
    windowLit: ['#3a2418'],
  },
  {
    id: 'snow',
    name: 'Schneegipfel',
    icon: '🏔️',
    sky: ['#4f8fe0', '#9fcfff', '#eef8ff'],
    fog: '#eaf5ff',
    night: false,
    ground: '#f4f9ff',
    sidewalk: '#e2ecf6',
    sidewalkLine: '#c9d7e6',
    curb: '#ffffff',
    bed: '#cbd8e5',
    bedLine: '#b7c6d6',
    rail: '#76869a',
    railGlow: false,
    sleeper: '#8b6b52',
    lamp: '#3b4a5c',
    light: '#fff6d6',
    vehicles: [
      { body: '#d63a3a', stripe: '#ffffff', roof: '#ffffff', window: '#23384f', kind: 'passenger' },
      { body: '#1f6fd1', stripe: '#ffd54f', roof: '#ffffff', window: '#23384f', kind: 'passenger' },
      { body: '#5b6b7c', stripe: '#ffd54f', roof: '#ffffff', window: '#23384f', kind: 'cargo' },
    ],
    sign: '#1f6fd1',
    ramp: '#9a7a5e',
    rampLine: '#ffffff',
    hurdle: ['#ffffff', '#1f6fd1'],
    barrier: ['#dff3ff', '#8fd3ff'],
    bar: ['#ff7043', '#ffffff'],
    block: ['#bfe8ff', '#7cc6f2'],
    building: ['#8d5a3b', '#a06a45', '#7a4b31', '#b07850'],
    roof: '#ffffff',
    window: '#ffd27a',
    windowLit: ['#ffd27a'],
  },
];

export function lookIndex(z: number): number {
  return zoneCount(z) % ZONES.length;
}

export function lookAt(z: number): ZoneLook {
  return ZONES[lookIndex(z)];
}

// ---------------------------------------------------------------- offscreen caches

/** An offscreen canvas, or null when there is no DOM (tests). */
export function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}

const SKYLINE_W = 900;
const SKYLINE_H = 230;
const SKYLINE_SCALE = 2;
const skylines = new Map<number, HTMLCanvasElement | null>();

function skyline(index: number): HTMLCanvasElement | null {
  if (!skylines.has(index)) {
    const c = makeCanvas(SKYLINE_W * SKYLINE_SCALE, SKYLINE_H * SKYLINE_SCALE);
    const g = c?.getContext('2d') ?? null;
    if (c && g) {
      g.scale(SKYLINE_SCALE, SKYLINE_SCALE);
      paintSkyline(g, index);
    }
    skylines.set(index, c && g ? c : null);
  }
  return skylines.get(index) ?? null;
}

let cloudSprite: HTMLCanvasElement | null | undefined;

function paintCloud(g: CanvasRenderingContext2D, x: number, y: number, s: number, color: string): void {
  const puffs: Array<[number, number, number]> = [
    [-34, 6, 18],
    [-14, -6, 24],
    [10, -10, 26],
    [32, 0, 19],
    [0, 8, 22],
  ];
  for (const [px, py, r] of puffs) drawCircle(g, x + px * s, y + py * s, r * s, color);
  g.fillStyle = color;
  g.fillRect(x - 40 * s, y + 4 * s, 80 * s, 16 * s);
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, alpha: number): void {
  if (cloudSprite === undefined) {
    cloudSprite = makeCanvas(240, 120);
    const g = cloudSprite?.getContext('2d');
    if (g) {
      g.scale(2, 2);
      paintCloud(g, 60, 36, 1, 'rgba(255,255,255,0.55)');
      paintCloud(g, 60, 32, 0.92, '#ffffff');
    }
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (cloudSprite) ctx.drawImage(cloudSprite, x - 60 * s, y - 36 * s, 120 * s, 60 * s);
  else paintCloud(ctx, x, y, s, '#ffffff');
  ctx.restore();
}

// ---------------------------------------------------------------- skylines (painted once)

function paintSkyline(g: CanvasRenderingContext2D, index: number): void {
  const base = SKYLINE_H;
  const rnd = (i: number) => hash(i * 13.37 + index * 101);
  switch (ZONES[index].id) {
    case 'harbor': {
      // far hills
      g.fillStyle = '#9fc9e6';
      g.beginPath();
      g.moveTo(0, base);
      for (let x = 0; x <= SKYLINE_W; x += 20) g.lineTo(x, base - 40 - Math.sin(x * 0.01) * 18 - Math.sin(x * 0.033) * 8);
      g.lineTo(SKYLINE_W, base);
      g.fill();
      // town on the hill
      for (let i = 0; i < 46; i++) {
        const x = rnd(i) * SKYLINE_W;
        const w = 10 + rnd(i + 50) * 16;
        const h = 12 + rnd(i + 90) * 22;
        g.fillStyle = ['#c5dff0', '#b6d4ea', '#d6e8f4'][i % 3];
        g.fillRect(x, base - 30 - h, w, h + 30);
        g.fillStyle = '#e7a28f';
        g.beginPath();
        g.moveTo(x - 2, base - 30 - h);
        g.lineTo(x + w / 2, base - 38 - h);
        g.lineTo(x + w + 2, base - 30 - h);
        g.fill();
      }
      // lighthouse
      const lx = 120;
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(lx - 9, base - 20);
      g.lineTo(lx - 5, base - 110);
      g.lineTo(lx + 5, base - 110);
      g.lineTo(lx + 9, base - 20);
      g.fill();
      g.fillStyle = '#e8412e';
      for (let k = 0; k < 3; k++) g.fillRect(lx - 8 + k * 1.2, base - 40 - k * 26, 16 - k * 2.4, 11);
      g.fillStyle = '#3b4c5c';
      g.fillRect(lx - 8, base - 124, 16, 14);
      g.fillStyle = '#fff3a6';
      g.fillRect(lx - 5, base - 121, 10, 8);
      // cranes
      for (const cx of [560, 640, 760]) {
        g.strokeStyle = '#7f9fb8';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(cx, base - 10);
        g.lineTo(cx, base - 120);
        g.lineTo(cx + 70, base - 120);
        g.moveTo(cx - 25, base - 120);
        g.lineTo(cx, base - 120);
        g.moveTo(cx, base - 140);
        g.lineTo(cx + 70, base - 120);
        g.moveTo(cx, base - 140);
        g.lineTo(cx - 25, base - 120);
        g.moveTo(cx + 50, base - 120);
        g.lineTo(cx + 50, base - 80);
        g.stroke();
        g.fillStyle = '#e8412e';
        g.fillRect(cx - 4, base - 146, 8, 8);
      }
      // ships
      for (const [sx, c] of [
        [330, '#e8412e'],
        [450, '#2d6fd6'],
      ] as Array<[number, string]>) {
        g.fillStyle = '#ffffff';
        g.fillRect(sx + 20, base - 46, 36, 16);
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(sx, base - 30);
        g.lineTo(sx + 90, base - 30);
        g.lineTo(sx + 82, base - 14);
        g.lineTo(sx + 6, base - 14);
        g.fill();
        g.fillStyle = '#3b4c5c';
        g.fillRect(sx + 40, base - 60, 8, 14);
      }
      // sea
      const sea = g.createLinearGradient(0, base - 18, 0, base);
      sea.addColorStop(0, '#5fb3e3');
      sea.addColorStop(1, '#3f9fd6');
      g.fillStyle = sea;
      g.fillRect(0, base - 16, SKYLINE_W, 16);
      g.fillStyle = 'rgba(255,255,255,0.6)';
      for (let i = 0; i < 40; i++) g.fillRect(rnd(i + 300) * SKYLINE_W, base - 14 + rnd(i + 400) * 12, 10 + rnd(i) * 14, 1.5);
      break;
    }
    case 'neon': {
      for (let layer = 0; layer < 2; layer++) {
        const count = layer === 0 ? 40 : 30;
        for (let i = 0; i < count; i++) {
          const x = rnd(i + layer * 200) * SKYLINE_W - 20;
          const w = 22 + rnd(i + 70 + layer * 200) * 40;
          const h = (layer === 0 ? 90 : 50) + rnd(i + 140 + layer * 200) * (layer === 0 ? 130 : 90);
          g.fillStyle = layer === 0 ? '#1c1240' : '#120b2c';
          g.fillRect(x, base - h, w, h);
          if (rnd(i + 9) < 0.35) {
            g.fillRect(x + w / 2 - 1, base - h - 22, 2, 22);
          }
          // windows
          for (let wy = base - h + 6; wy < base - 6; wy += 7) {
            for (let wx = x + 4; wx < x + w - 4; wx += 6) {
              const k = hash(wx * 3.1 + wy * 7.7 + layer);
              if (k < 0.55) continue;
              g.fillStyle = k < 0.8 ? 'rgba(255,214,107,0.75)' : k < 0.92 ? 'rgba(92,225,255,0.8)' : 'rgba(255,138,245,0.8)';
              g.fillRect(wx, wy, 3, 3);
            }
          }
        }
      }
      // glow at the bottom
      const glow = g.createLinearGradient(0, base - 80, 0, base);
      glow.addColorStop(0, 'rgba(255,61,240,0)');
      glow.addColorStop(1, 'rgba(255,61,240,0.35)');
      g.fillStyle = glow;
      g.fillRect(0, base - 80, SKYLINE_W, 80);
      break;
    }
    case 'desert': {
      const mesa = (color: string, y0: number, seed: number, hMax: number) => {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(0, base);
        let x = 0;
        let i = 0;
        while (x < SKYLINE_W) {
          const flat = 30 + hash(seed + i) * 90;
          const h = y0 + hash(seed + i + 50) * hMax;
          const slope = 10 + hash(seed + i + 90) * 20;
          g.lineTo(x + slope, base - h);
          g.lineTo(x + slope + flat, base - h);
          g.lineTo(x + slope * 2 + flat, base - y0 * 0.3);
          x += slope * 2 + flat + hash(seed + i + 7) * 60;
          i++;
        }
        g.lineTo(SKYLINE_W, base);
        g.fill();
      };
      mesa('#e6936a', 40, 10, 60);
      mesa('#c86d4c', 20, 40, 46);
      // stripes on the mesas
      g.fillStyle = 'rgba(255,255,255,0.08)';
      for (let y = base - 90; y < base; y += 9) g.fillRect(0, y, SKYLINE_W, 2);
      break;
    }
    case 'snow': {
      const mountains = (color: string, snow: string, y0: number, seed: number, hMax: number) => {
        let x = -40;
        let i = 0;
        while (x < SKYLINE_W + 40) {
          const w = 120 + hash(seed + i) * 160;
          const h = y0 + hash(seed + i + 30) * hMax;
          const peak = x + w * (0.4 + hash(seed + i + 60) * 0.2);
          g.fillStyle = color;
          g.beginPath();
          g.moveTo(x, base);
          g.lineTo(peak, base - h);
          g.lineTo(x + w, base);
          g.fill();
          g.fillStyle = snow;
          g.beginPath();
          g.moveTo(peak, base - h);
          g.lineTo(peak - h * 0.32, base - h * 0.68);
          g.lineTo(peak - h * 0.12, base - h * 0.74);
          g.lineTo(peak + h * 0.04, base - h * 0.64);
          g.lineTo(peak + h * 0.18, base - h * 0.72);
          g.lineTo(peak + h * 0.34, base - h * 0.66);
          g.closePath();
          g.fill();
          x += w * 0.6;
          i++;
        }
      };
      mountains('#a9c2df', '#f4f9ff', 90, 5, 110);
      mountains('#7f9dc2', '#ffffff', 50, 77, 80);
      g.fillStyle = '#e8f2fb';
      g.fillRect(0, base - 10, SKYLINE_W, 10);
      break;
    }
  }
}

// ---------------------------------------------------------------- sky

/** The parts of the sky that never move: gradient, sun or moon. */
function paintSkyBase(g: CanvasRenderingContext2D, index: number): void {
  const z = ZONES[index];
  const hy = DASH.horizonY;
  const grad = g.createLinearGradient(0, 0, 0, hy + 20);
  grad.addColorStop(0, z.sky[0]);
  grad.addColorStop(0.6, z.sky[1]);
  grad.addColorStop(1, z.sky[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, hy + 40);
  switch (z.id) {
    case 'harbor':
      drawGlow(g, 340, 80, 120, 'rgba(255,250,210,0.8)');
      drawCircle(g, 340, 80, 30, '#fffbe6');
      break;
    case 'neon':
      drawGlow(g, 92, 86, 70, 'rgba(200,180,255,0.5)');
      drawCircle(g, 92, 86, 24, '#f2ecff');
      drawCircle(g, 103, 80, 21, z.sky[0]);
      break;
    case 'desert': {
      drawGlow(g, 225, hy - 50, 220, 'rgba(255,230,150,0.55)');
      g.save();
      g.beginPath();
      g.rect(0, 0, W, hy - 6);
      g.clip();
      const sg = g.createLinearGradient(0, hy - 120, 0, hy);
      sg.addColorStop(0, '#fff3b0');
      sg.addColorStop(1, '#ff8a3d');
      drawCircle(g, 225, hy - 40, 62, sg);
      g.fillStyle = z.sky[2];
      for (let k = 0; k < 4; k++) g.fillRect(150, hy - 40 + k * 9, 150, 2 + k);
      g.restore();
      break;
    }
    case 'snow':
      drawGlow(g, 110, 70, 100, 'rgba(255,255,240,0.7)');
      drawCircle(g, 110, 70, 22, '#fffef5');
      break;
  }
}

const skyBases = new Map<number, HTMLCanvasElement | null>();

function skyBase(index: number): HTMLCanvasElement | null {
  if (!skyBases.has(index)) {
    const c = makeCanvas(W * 2, (DASH.horizonY + 40) * 2);
    const g = c?.getContext('2d') ?? null;
    if (c && g) {
      g.scale(2, 2);
      paintSkyBase(g, index);
    }
    skyBases.set(index, c && g ? c : null);
  }
  return skyBases.get(index) ?? null;
}

/** Sky, sun or moon, clouds and the skyline of one world. */
export function drawSky(ctx: CanvasRenderingContext2D, index: number, t: number, camX: number, alpha = 1): void {
  const z = ZONES[index];
  const hy = DASH.horizonY;
  ctx.save();
  ctx.globalAlpha = alpha;
  const base = skyBase(index);
  if (base) ctx.drawImage(base, 0, 0, W, hy + 40);
  else paintSkyBase(ctx, index);

  switch (z.id) {
    case 'harbor': {
      for (let i = 0; i < 6; i++) {
        const x = ((hash(i * 3.3) * (W + 260) + t * (6 + i * 1.5)) % (W + 260)) - 130;
        drawCloud(ctx, x, 50 + hash(i * 7.1) * 120, 0.55 + hash(i * 5.7) * 0.5, 0.95);
      }
      // gulls
      ctx.strokeStyle = 'rgba(40,60,80,0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const x = ((t * (14 + i * 3) + i * 140) % (W + 80)) - 40;
        const y = 120 + Math.sin(t * 0.7 + i) * 18 + i * 14;
        const f = Math.sin(t * 6 + i * 2) * 3;
        ctx.moveTo(x - 7, y - f);
        ctx.quadraticCurveTo(x - 3, y - 4, x, y);
        ctx.quadraticCurveTo(x + 3, y - 4, x + 7, y - f);
      }
      ctx.stroke();
      break;
    }
    case 'neon': {
      for (let i = 0; i < 60; i++) {
        const a = 0.3 + 0.6 * Math.abs(Math.sin(t * (0.5 + hash(i) * 1.5) + i));
        ctx.fillStyle = `rgba(230,220,255,${a.toFixed(2)})`;
        const r = 0.6 + hash(i * 1.7) * 1.1;
        ctx.fillRect(hash(i * 3.1) * W - r / 2, hash(i * 7.3) * (hy - 60) - r / 2, r * 1.4, r * 1.4);
      }
      // search lights
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2; i++) {
        const bx = i === 0 ? 110 : 340;
        const ang = -Math.PI / 2 + Math.sin(t * 0.5 + i * 2.2) * 0.45;
        const len = 330;
        ctx.fillStyle = i === 0 ? 'rgba(46,242,255,0.08)' : 'rgba(255,61,240,0.08)';
        ctx.beginPath();
        ctx.moveTo(bx, hy);
        ctx.lineTo(bx + Math.cos(ang - 0.05) * len, hy + Math.sin(ang - 0.05) * len);
        ctx.lineTo(bx + Math.cos(ang + 0.05) * len, hy + Math.sin(ang + 0.05) * len);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      break;
    }
    case 'desert': {
      for (let i = 0; i < 3; i++) {
        const x = ((hash(i * 9.1) * (W + 200) + t * (4 + i)) % (W + 200)) - 100;
        drawCloud(ctx, x, 40 + i * 34, 0.5, 0.35);
      }
      break;
    }
    case 'snow': {
      for (let i = 0; i < 5; i++) {
        const x = ((hash(i * 4.9) * (W + 260) + t * (5 + i)) % (W + 260)) - 130;
        drawCloud(ctx, x, 40 + hash(i * 2.9) * 110, 0.5 + hash(i * 3.1) * 0.4, 0.8);
      }
      break;
    }
  }

  // skyline, bottom on the horizon
  const img = skyline(index);
  const x0 = W / 2 - SKYLINE_W / 2 - camX * 5;
  if (img) ctx.drawImage(img, x0, hy - SKYLINE_H + 3, SKYLINE_W, SKYLINE_H);
  else {
    ctx.save();
    ctx.translate(x0, hy - SKYLINE_H + 3);
    paintSkyline(ctx, index);
    ctx.restore();
  }
  if (z.id === 'neon') {
    // blinking antenna lights
    for (let i = 0; i < 8; i++) {
      if (Math.sin(t * 3 + i * 1.3) < 0.2) continue;
      drawCircle(ctx, x0 + hash(i * 5.5) * SKYLINE_W, hy - 70 - hash(i * 8.1) * 130, 1.8, '#ff4d5e');
    }
  }
  ctx.restore();
}

/** Soft haze on the horizon, drawn over the ground. */
export function drawHaze(ctx: CanvasRenderingContext2D, index: number): void {
  const hy = DASH.horizonY;
  const fog = ZONES[index].fog;
  const g = ctx.createLinearGradient(0, hy - 30, 0, hy + 70);
  g.addColorStop(0, `${fog}00`);
  g.addColorStop(0.35, `${fog}cc`);
  g.addColorStop(1, `${fog}00`);
  ctx.fillStyle = g;
  ctx.fillRect(0, hy - 30, W, 100);
}

/** Weather in front of everything: snow, dust, rain. */
export function drawWeather(ctx: CanvasRenderingContext2D, index: number, t: number, speed: number): void {
  const id = ZONES[index].id;
  if (id === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 70; i++) {
      const fall = 40 + hash(i) * 60;
      const x = (hash(i * 3.7) * W + Math.sin(t + i) * 20 + W) % W;
      const y = (hash(i * 5.3) * H + t * fall) % H;
      const r = 1 + hash(i * 9.1) * 2.2;
      ctx.fillRect(x - r / 2, y - r / 2, r, r);
    }
  } else if (id === 'neon') {
    ctx.strokeStyle = 'rgba(160,200,255,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 45; i++) {
      const x = hash(i * 2.3) * W;
      const y = (hash(i * 6.1) * H + t * 900) % H;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y + 16);
    }
    ctx.stroke();
  } else if (id === 'desert') {
    ctx.fillStyle = 'rgba(255,230,180,0.5)';
    for (let i = 0; i < 26; i++) {
      const x = W - ((hash(i * 4.1) * W + t * (60 + speed * 4)) % W);
      const y = DASH.horizonY + 40 + hash(i * 7.7) * (H - DASH.horizonY - 60);
      ctx.fillRect(x, y, 2.5, 1.5);
    }
  }
}

