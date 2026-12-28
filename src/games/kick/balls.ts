/**
 * The balls of the shop. They only change the look (and the trail), never the rules.
 * A ball is a sphere with spots that really roll: the scene keeps a rotation matrix.
 */
import { hash } from '../../core/math';

export type Mat3 = [number, number, number, number, number, number, number, number, number];

export const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** Rotates the matrix m by angle around the unit axis (ax, ay, az). */
export function rotate(m: Mat3, ax: number, ay: number, az: number, angle: number): Mat3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  const r: Mat3 = [
    t * ax * ax + c,
    t * ax * ay - s * az,
    t * ax * az + s * ay,
    t * ax * ay + s * az,
    t * ay * ay + c,
    t * ay * az - s * ax,
    t * ax * az - s * ay,
    t * ay * az + s * ax,
    t * az * az + c,
  ];
  const o = new Array(9) as Mat3;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) o[i * 3 + j] = r[i * 3] * m[j] + r[i * 3 + 1] * m[3 + j] + r[i * 3 + 2] * m[6 + j];
  }
  return o;
}

/** Rolls the ball: moved by (dx, dy) on the ground with radius r. */
export function roll(m: Mat3, dx: number, dy: number, r: number): Mat3 {
  const d = Math.hypot(dx, dy);
  if (d < 1e-4) return m;
  // seen from above: the top of the ball moves with the ball
  return rotate(m, -dy / d, dx / d, 0, d / r);
}

export type Trail = 'none' | 'dust' | 'fire' | 'ice' | 'glow' | 'rainbow' | 'sparkle' | 'pixel' | 'comet' | 'bubble';

type SpotShape = 'pent' | 'dot' | 'square' | 'star' | 'ring';

interface Spot {
  v: [number, number, number];
  size: number;
  color: string;
  shape: SpotShape;
}

export interface BallDef {
  id: string;
  name: string;
  price: number;
  /** Light, middle and dark color of the sphere. */
  base: [string, string, string];
  spots: Spot[];
  trail: Trail;
  trailColor: string;
  /** Extra drawing on top (rings, glow). */
  extra?: 'planet' | 'glow' | 'shine' | 'flame' | 'frost' | 'lava';
  glowColor?: string;
}

function norm(x: number, y: number, z: number): [number, number, number] {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

/** The 12 directions of a dodecahedron's faces (the classic ball patches). */
const DODECA: Array<[number, number, number]> = (() => {
  const p = (1 + Math.sqrt(5)) / 2;
  const out: Array<[number, number, number]> = [];
  for (const a of [-1, 1]) for (const b of [-p, p]) out.push(norm(0, a, b), norm(a, b, 0), norm(b, 0, a));
  return out;
})();

/** n evenly spread directions. */
function spread(n: number): Array<[number, number, number]> {
  const out: Array<[number, number, number]> = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    out.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return out;
}

/** Points along great circles through the poles (stripes). */
function meridians(count: number, per: number, offset = 0): Array<[number, number, number]> {
  const out: Array<[number, number, number]> = [];
  for (let m = 0; m < count; m++) {
    const lon = offset + (m / count) * Math.PI * 2;
    for (let i = 1; i < per; i++) {
      const lat = -Math.PI / 2 + (i / per) * Math.PI;
      out.push([Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)]);
    }
  }
  return out;
}

const spots = (dirs: Array<[number, number, number]>, size: number, color: string | ((i: number) => string), shape: SpotShape = 'dot'): Spot[] =>
  dirs.map((v, i) => ({ v, size, color: typeof color === 'string' ? color : color(i), shape }));

const RAINBOW = ['#ff4d4d', '#ff9f1f', '#ffe14d', '#4fdf6a', '#3fb0ff', '#8a5cff'];

export const BALLS: readonly BallDef[] = [
  { id: 'classic', name: 'Klassik', price: 0, base: ['#ffffff', '#eef2f6', '#a9b6c4'], spots: spots(DODECA, 0.36, '#1d2230', 'pent'), trail: 'dust', trailColor: '#ffffff' },
  {
    id: 'street',
    name: 'Straßenkicker',
    price: 300,
    base: ['#fff4e0', '#f0dcc0', '#b89a78'],
    spots: [...spots(DODECA, 0.34, (i) => (i % 2 ? '#1f5fbf' : '#e8303a'), 'pent')],
    trail: 'dust',
    trailColor: '#f0dcc0',
  },
  {
    id: 'beach',
    name: 'Wasserball',
    price: 450,
    base: ['#ffffff', '#f4f4f4', '#c4c4c4'],
    spots: spots(meridians(6, 14), 0.2, (i) => RAINBOW[Math.floor(i / 13) % 6]),
    trail: 'bubble',
    trailColor: '#9fe8ff',
  },
  {
    id: 'melon',
    name: 'Wassermelone',
    price: 600,
    base: ['#9ee06a', '#4fae3a', '#2a6a20'],
    spots: spots(meridians(8, 16, 0.2), 0.14, '#1f5a1a'),
    trail: 'dust',
    trailColor: '#ff6f7f',
  },
  {
    id: 'tennis',
    name: 'Filzkugel',
    price: 800,
    base: ['#f4ff8a', '#d6f02f', '#8aa010'],
    spots: spots(
      Array.from({ length: 40 }, (_, i) => {
        const a = (i / 40) * Math.PI * 2;
        return norm(Math.cos(a), Math.sin(2 * a) * 0.55, Math.sin(a));
      }),
      0.09,
      '#ffffff',
    ),
    trail: 'dust',
    trailColor: '#e6ff6a',
  },
  {
    id: 'pixel',
    name: 'Pixelball',
    price: 1000,
    base: ['#7affc8', '#2ee6a0', '#14905e'],
    spots: spots(spread(26), 0.22, (i) => ['#1d2230', '#ffffff', '#ff4fd8'][i % 3], 'square'),
    trail: 'pixel',
    trailColor: '#2ee6a0',
  },
  {
    id: 'ice',
    name: 'Eiskristall',
    price: 1300,
    base: ['#ffffff', '#bfefff', '#5fb8e0'],
    spots: spots(spread(14), 0.22, '#ffffff', 'star'),
    trail: 'ice',
    trailColor: '#bfefff',
    extra: 'frost',
  },
  {
    id: 'fire',
    name: 'Feuerball',
    price: 1600,
    base: ['#ffe14d', '#ff7a1f', '#c42a0a'],
    spots: spots(spread(16), 0.24, (i) => (i % 2 ? '#ffd23f' : '#ff4d1f')),
    trail: 'fire',
    trailColor: '#ff7a1f',
    extra: 'flame',
  },
  {
    id: 'neon',
    name: 'Neonball',
    price: 2000,
    base: ['#3a2f7a', '#1a1438', '#07051a'],
    spots: spots(DODECA, 0.34, (i) => (i % 2 ? '#50f0ff' : '#ff4fd8'), 'ring'),
    trail: 'glow',
    trailColor: '#50f0ff',
    extra: 'glow',
    glowColor: '80,240,255',
  },
  {
    id: 'candy',
    name: 'Bonbon',
    price: 2500,
    base: ['#ffffff', '#ffe4f2', '#e8a0c4'],
    spots: spots(meridians(5, 16, 0), 0.16, '#ff4f9a'),
    trail: 'sparkle',
    trailColor: '#ff9fd0',
    extra: 'shine',
  },
  {
    id: 'disco',
    name: 'Discokugel',
    price: 3000,
    base: ['#e9eef5', '#a9b6c4', '#5a6474'],
    spots: spots(spread(70), 0.13, (i) => (hash(i * 7) < 0.25 ? '#ffffff' : hash(i * 3) < 0.5 ? '#c9d3e0' : '#7a8698'), 'square'),
    trail: 'sparkle',
    trailColor: '#ffffff',
    extra: 'shine',
  },
  {
    id: 'eye',
    name: 'Glubschauge',
    price: 4000,
    base: ['#ffffff', '#fff6f0', '#d8c0b8'],
    spots: [
      { v: [0, 0, 1], size: 0.62, color: '#3fb0ff', shape: 'dot' },
      { v: [0, 0, 1], size: 0.3, color: '#11131a', shape: 'dot' },
      ...spots(spread(8).map((v) => norm(v[0], v[1], v[2] - 1.2)), 0.05, '#ff6f7f'),
    ],
    trail: 'dust',
    trailColor: '#ffffff',
  },
  {
    id: 'planet',
    name: 'Mini-Planet',
    price: 5000,
    base: ['#8fd0ff', '#3f8ad9', '#1a3f7a'],
    spots: spots(spread(9), 0.45, (i) => (i % 3 === 0 ? '#e8d8a0' : '#4fbf55')),
    trail: 'sparkle',
    trailColor: '#ffe9a8',
    extra: 'planet',
  },
  {
    id: 'comet',
    name: 'Komet',
    price: 6500,
    base: ['#e9fbff', '#9fd8f0', '#4a7a9a'],
    spots: spots(spread(10), 0.24, '#6f9ab8'),
    trail: 'comet',
    trailColor: '#9fe8ff',
    extra: 'glow',
    glowColor: '159,232,255',
  },
  {
    id: 'lava',
    name: 'Lavakugel',
    price: 8000,
    base: ['#5a3a30', '#2a1a14', '#0f0806'],
    spots: spots(spread(18), 0.2, (i) => (i % 2 ? '#ff7a1f' : '#ffd23f')),
    trail: 'fire',
    trailColor: '#ff4d1f',
    extra: 'lava',
    glowColor: '255,110,30',
  },
  {
    id: 'galaxy',
    name: 'Galaxie',
    price: 10000,
    base: ['#6a4ad9', '#2a1468', '#0b0626'],
    spots: [...spots(spread(40), 0.05, '#ffffff'), ...spots(spread(5), 0.42, (i) => (i % 2 ? 'rgba(255,79,216,0.55)' : 'rgba(80,240,255,0.45)'))],
    trail: 'sparkle',
    trailColor: '#c9a8ff',
    extra: 'glow',
    glowColor: '160,120,255',
  },
  {
    id: 'gold',
    name: 'Goldball',
    price: 12500,
    base: ['#fff2a8', '#ffc21a', '#a86a00'],
    spots: spots(DODECA, 0.34, '#d99a00', 'pent'),
    trail: 'sparkle',
    trailColor: '#ffe14d',
    extra: 'shine',
  },
  {
    id: 'rainbow',
    name: 'Regenbogen',
    price: 15000,
    base: ['#ffffff', '#f4f4ff', '#c9c9e0'],
    spots: spots(spread(30), 0.26, (i) => RAINBOW[i % 6]),
    trail: 'rainbow',
    trailColor: '#ffffff',
    extra: 'shine',
  },
];

export function findBall(id: string): BallDef {
  return BALLS.find((b) => b.id === id) ?? BALLS[0];
}

function drawSpot(ctx: CanvasRenderingContext2D, s: Spot, m: Mat3, x: number, y: number, r: number): void {
  const [vx, vy, vz] = s.v;
  const qx = m[0] * vx + m[1] * vy + m[2] * vz;
  const qy = m[3] * vx + m[4] * vy + m[5] * vz;
  const qz = m[6] * vx + m[7] * vy + m[8] * vz;
  if (qz < -0.15) return;
  const k = Math.max(0.05, qz);
  const px = x + qx * r;
  const py = y + qy * r;
  const size = s.size * r;
  const ang = Math.atan2(qy, qx);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang);
  ctx.scale(0.35 + 0.65 * k, 1);
  ctx.fillStyle = s.color;
  ctx.strokeStyle = s.color;
  ctx.beginPath();
  switch (s.shape) {
    case 'pent':
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.lineTo(Math.cos(a) * size * 0.78, Math.sin(a) * size * 0.78);
      }
      ctx.closePath();
      ctx.fill();
      break;
    case 'square':
      ctx.rect(-size * 0.55, -size * 0.55, size * 1.1, size * 1.1);
      ctx.fill();
      break;
    case 'star':
      ctx.lineWidth = size * 0.22;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI;
        ctx.moveTo(Math.cos(a) * size * 0.7, Math.sin(a) * size * 0.7);
        ctx.lineTo(-Math.cos(a) * size * 0.7, -Math.sin(a) * size * 0.7);
      }
      ctx.stroke();
      break;
    case 'ring':
      ctx.lineWidth = size * 0.22;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.lineTo(Math.cos(a) * size * 0.7, Math.sin(a) * size * 0.7);
      }
      ctx.closePath();
      ctx.stroke();
      break;
    default:
      ctx.arc(0, 0, size * 0.6, 0, Math.PI * 2);
      ctx.fill();
  }
  ctx.restore();
}

/** Draws a ball centered at (x, y) with radius r and orientation m. */
export function drawBall(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, r: number, m: Mat3, t: number): void {
  const b = findBall(id);
  if (b.extra === 'glow' || b.extra === 'lava') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 2.4);
    g.addColorStop(0, `rgba(${b.glowColor ?? '255,255,255'},0.45)`);
    g.addColorStop(1, `rgba(${b.glowColor ?? '255,255,255'},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (b.extra === 'planet') drawRing(ctx, x, y, r, true);
  if (b.extra === 'flame') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + t * 3;
      const fl = r * (1.1 + 0.25 * Math.sin(t * 17 + i * 2));
      ctx.fillStyle = 'rgba(255,140,30,0.35)';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3 - r * 0.2, fl, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, b.base[0]);
  g.addColorStop(0.55, b.base[1]);
  g.addColorStop(1, b.base[2]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  for (const s of b.spots) drawSpot(ctx, s, m, x, y, r);
  // shading on the edge and a highlight
  const sh = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.4, x, y, r * 1.05);
  sh.addColorStop(0, 'rgba(255,255,255,0)');
  sh.addColorStop(0.75, 'rgba(0,0,0,0.05)');
  sh.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = sh;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.35, y - r * 0.42, r * 0.28, r * 0.17, -0.6, 0, Math.PI * 2);
  ctx.fill();
  if (b.extra === 'shine') {
    const k = (t * 0.8) % 2.2;
    if (k < 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      const sx = x - r + k * r * 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rr = i % 2 ? r * 0.12 : r * 0.45;
        ctx.lineTo(sx + Math.cos(a) * rr, y - r * 0.5 + Math.sin(a) * rr);
      }
      ctx.fill();
      ctx.restore();
    }
  }
  if (b.extra === 'frost') {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r + 1, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (b.extra === 'planet') drawRing(ctx, x, y, r, false);
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, back: boolean): void {
  ctx.save();
  ctx.strokeStyle = back ? 'rgba(230,200,140,0.55)' : 'rgba(255,230,170,0.95)';
  ctx.lineWidth = r * 0.22;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.7, r * 0.5, -0.35, back ? Math.PI : 0, back ? Math.PI * 2 : Math.PI);
  ctx.stroke();
  ctx.restore();
}
