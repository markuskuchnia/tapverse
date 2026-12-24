/** Scenery next to the track: houses, towers, lamps, trees, boats, bridges and tunnels. Looks only. */
import { shade } from '../../core/color';
import { hash } from '../../core/math';
import { W, drawCircle, drawGlow, drawText, fillRoundRect } from '../../core/ui';
import { DASH } from './config';
import { frontRect, kAt, nearZ, pathFlat, pathSide, px, py, type View } from './draw';
import { makeRng } from './logic';
import { ZONES, lookIndex, type ZoneLook } from './zones';

export type PropKind =
  | 'house'
  | 'tower'
  | 'shack'
  | 'chalet'
  | 'quay'
  | 'lamp'
  | 'palm'
  | 'pine'
  | 'cactus'
  | 'rock'
  | 'pole'
  | 'billboard'
  | 'bridge'
  | 'tunnel';

export interface Prop {
  kind: PropKind;
  /** -1 left, 1 right, 0 across the track. */
  side: number;
  z: number;
  len: number;
  /** Distance of the inner face (or center) from the middle of the track. */
  x: number;
  h: number;
  look: number;
  seed: number;
}

const HOUSE_DEPTH = 7;
const SHOP_NAMES = ['CAFÉ', 'EIS', 'FISCH', 'BÄCKER', 'SURF', 'PIZZA', 'KIOSK', 'HAFENBAR'];
const NEON_NAMES = ['RAMEN', 'ARCADE', 'NEON', '24/7', 'BEATS', 'HOTEL', 'SUSHI', 'GAMES', 'TAPS'];
const ADS = ['TURBO-SAFT', 'PIXEL-PIZZA', 'SPRING!', 'STREET DASH', 'LAUF!', 'MEGA-EIS', 'FLITZ-SCHUH'];
const DESERT_NAMES = ['LADEN', 'WASSER', 'TANKE', 'POST'];

export class SceneryGen {
  private readonly rng: () => number;
  private spanZ: number;
  private readonly sideZ: [number, number];
  private propZ: number;
  private readonly tunnels: Array<{ z0: number; z1: number }> = [];
  private n = 0;

  constructor(seed: number, startZ = 0) {
    this.rng = makeRng(seed * 7 + 3);
    this.spanZ = startZ + 110 + this.rng() * 100;
    this.sideZ = [startZ - 20, startZ - 20];
    this.propZ = startZ - 20;
  }

  private r(a: number, b: number): number {
    return a + this.rng() * (b - a);
  }

  private inTunnel(z0: number, z1: number): { z0: number; z1: number } | undefined {
    return this.tunnels.find((t) => z1 > t.z0 - 3 && z0 < t.z1 + 3);
  }

  private push(out: Prop[], p: Omit<Prop, 'seed' | 'look'>): void {
    out.push({ ...p, look: lookIndex(p.z), seed: this.n++ * 31 + Math.floor(this.rng() * 1000) });
  }

  fill(z: number, out: Prop[]): void {
    while (this.spanZ < z + 260) {
      const tunnel = this.rng() < 0.33;
      if (tunnel) {
        const len = this.r(36, 64);
        this.tunnels.push({ z0: this.spanZ, z1: this.spanZ + len });
        this.push(out, { kind: 'tunnel', side: 0, z: this.spanZ, len, x: 4.3, h: 6.3 });
        this.spanZ += len;
      } else {
        this.push(out, { kind: 'bridge', side: 0, z: this.spanZ, len: 3.5, x: 0, h: 7 });
      }
      this.spanZ += this.r(150, 380);
    }
    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? -1 : 1;
      while (this.sideZ[s] < z) this.sideZ[s] = this.building(out, side, this.sideZ[s]);
    }
    while (this.propZ < z) {
      this.props(out, this.propZ);
      this.propZ += 6.5;
    }
  }

  /** One building (or open stretch) on one side. Returns where the next starts. */
  private building(out: Prop[], side: number, z: number): number {
    const L = ZONES[lookIndex(z)];
    const x = DASH.buildingX;
    const blocked = this.inTunnel(z, z + 14);
    if (blocked) return blocked.z1 + 4;
    switch (L.id) {
      case 'harbor': {
        if (this.rng() < 0.16) {
          const len = this.r(24, 40);
          if (this.inTunnel(z, z + len)) return z + 6;
          this.push(out, { kind: 'quay', side, z, len, x, h: 0 });
          return z + len;
        }
        const len = this.r(6, 11);
        this.push(out, { kind: 'house', side, z, len, x, h: 6 + Math.floor(this.rng() * 3) * 2.8 + this.r(0, 0.6) });
        return z + len + this.r(0, 0.6);
      }
      case 'neon': {
        const len = this.r(7, 12);
        this.push(out, { kind: 'tower', side, z, len, x, h: this.r(12, 30) });
        return z + len + this.r(0, 0.5);
      }
      case 'desert': {
        if (this.rng() < 0.38) {
          const len = this.r(5, 8);
          this.push(out, { kind: 'shack', side, z, len, x: x + this.r(0, 2), h: this.r(3.6, 5) });
          return z + len + this.r(4, 12);
        }
        // open desert with rocks and cacti
        const len = this.r(10, 18);
        const count = 1 + Math.floor(this.rng() * 3);
        for (let i = 0; i < count; i++) {
          const pz = z + this.r(0, len);
          const far = this.r(7.5, 26);
          this.push(out, { kind: this.rng() < 0.6 ? 'cactus' : 'rock', side, z: pz, len: 0, x: far, h: this.r(1.6, 3.6) });
        }
        if (this.rng() < 0.18) this.push(out, { kind: 'billboard', side, z: z + len / 2, len: 0, x: this.r(10, 14), h: 4.5 });
        return z + len;
      }
      case 'snow': {
        const len = this.r(6, 9);
        this.push(out, { kind: 'chalet', side, z, len, x: x + this.r(0, 1.5), h: this.r(4.6, 7) });
        const gap = this.r(3, 9);
        for (let pz = z + len + 1.5; pz < z + len + gap - 1; pz += 2.5) {
          this.push(out, { kind: 'pine', side, z: pz, len: 0, x: this.r(6.5, 12), h: this.r(4, 7) });
        }
        return z + len + gap;
      }
    }
  }

  private props(out: Prop[], z: number): void {
    if (this.inTunnel(z, z)) return;
    const L = ZONES[lookIndex(z)];
    const lampSpot = Math.round(z / 6.5) % 2 === 0;
    const sx = DASH.trackHalf + 0.95;
    for (const side of [-1, 1]) {
      switch (L.id) {
        case 'harbor':
          if (lampSpot) this.push(out, { kind: 'lamp', side, z, len: 0, x: sx, h: 4.2 });
          else if (this.rng() < 0.7) this.push(out, { kind: 'palm', side, z, len: 0, x: sx + 0.4, h: this.r(4.5, 6) });
          break;
        case 'neon':
          if (lampSpot) this.push(out, { kind: 'lamp', side, z, len: 0, x: sx, h: 4.6 });
          break;
        case 'desert':
          if (side === 1 && Math.round(z / 6.5) % 3 === 0) this.push(out, { kind: 'pole', side, z, len: 19.5, x: sx + 1, h: 5.5 });
          break;
        case 'snow':
          if (lampSpot) this.push(out, { kind: 'lamp', side, z, len: 0, x: sx, h: 4 });
          else if (this.rng() < 0.5) this.push(out, { kind: 'pine', side, z, len: 0, x: sx + 0.6, h: this.r(2.6, 3.6) });
          break;
      }
    }
  }
}

// ---------------------------------------------------------------- drawing

function fillPath(ctx: CanvasRenderingContext2D, color: string | CanvasGradient, build: () => void): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  build();
  ctx.fill();
}

/** A quad from 4 world points [x, y, z] (skipped if it reaches behind the near plane). */
function quad(ctx: CanvasRenderingContext2D, v: View, pts: Array<[number, number, number]>): void {
  const n = nearZ(v);
  for (const p of pts) if (p[2] < n) return;
  pts.forEach(([x, y, z], i) => {
    const sx = px(v, x, z);
    const sy = py(v, y, z);
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
}

/** Distance of the nearest visible point. */
function nearDist(v: View, p: Prop): number {
  return Math.max(DASH.near, p.z - v.z);
}

export function propKey(p: Prop): number {
  return p.z + p.len;
}

/** Is any part of the prop in front of the camera and not too far? */
export function propVisible(v: View, p: Prop): boolean {
  return p.z + p.len > nearZ(v) && p.z < v.z + DASH.far;
}

export function drawProp(ctx: CanvasRenderingContext2D, v: View, p: Prop, t: number): void {
  const L = ZONES[p.look];
  switch (p.kind) {
    case 'house':
      drawHouse(ctx, v, p, L);
      break;
    case 'tower':
      drawTower(ctx, v, p, L, t);
      break;
    case 'shack':
      drawShack(ctx, v, p, L);
      break;
    case 'chalet':
      drawChalet(ctx, v, p, L);
      break;
    case 'quay':
      drawQuay(ctx, v, p, t);
      break;
    case 'lamp':
      drawLamp(ctx, v, p, L);
      break;
    case 'palm':
      drawPalm(ctx, v, p, t);
      break;
    case 'pine':
      drawPine(ctx, v, p);
      break;
    case 'cactus':
      drawCactus(ctx, v, p);
      break;
    case 'rock':
      drawRock(ctx, v, p);
      break;
    case 'pole':
      drawPole(ctx, v, p);
      break;
    case 'billboard':
      drawBillboard(ctx, v, p.side * p.x, p.z, p.h, 6, 3, ADS[p.seed % ADS.length], p.seed, L, t);
      break;
    case 'bridge':
      drawBridge(ctx, v, p, L);
      break;
    case 'tunnel':
      break;
  }
}

/** Gable end of a house facing the camera. */
function drawEnd(ctx: CanvasRenderingContext2D, v: View, p: Prop, color: string, roof: string, gable: number): void {
  const X = p.side * p.x;
  const X2 = p.side * (p.x + HOUSE_DEPTH);
  const r = frontRect(v, p.z, Math.min(X, X2), Math.max(X, X2), 0, p.h);
  if (!r) return;
  ctx.fillStyle = shade(color, -0.18);
  ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  if (gable > 0) {
    const apex = py(v, p.h + gable, p.z);
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(r.x0 - (r.x1 - r.x0) * 0.04, r.y0);
    ctx.lineTo((r.x0 + r.x1) / 2, apex);
    ctx.lineTo(r.x1 + (r.x1 - r.x0) * 0.04, r.y0);
    ctx.closePath();
    ctx.fill();
  }
}

function windowsOnFacade(
  ctx: CanvasRenderingContext2D,
  v: View,
  X: number,
  z0: number,
  z1: number,
  y0: number,
  y1: number,
  colW: number,
  rowH: number,
  winW: number,
  winH: number,
  color: (i: number, j: number) => number,
  colors: string[],
): void {
  const cols = Math.max(1, Math.floor((z1 - z0) / colW));
  const pad = (z1 - z0 - cols * colW) / 2;
  const rows = Math.max(0, Math.floor((y1 - y0) / rowH));
  colors.forEach((c, ci) => {
    fillPath(ctx, c, () => {
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          if (color(i, j) !== ci) continue;
          const za = z0 + pad + i * colW + (colW - winW) / 2;
          const ya = y0 + j * rowH + (rowH - winH) / 2;
          pathSide(ctx, v, X, ya, ya + winH, za, za + winW);
        }
      }
    });
  });
}

function drawHouse(ctx: CanvasRenderingContext2D, v: View, p: Prop, L: ZoneLook): void {
  const X = p.side * p.x;
  const z0 = p.z;
  const z1 = p.z + p.len;
  const color = L.building[p.seed % L.building.length];
  const dist = nearDist(v, p);
  drawEnd(ctx, v, p, color, L.roof, 2.2);
  fillPath(ctx, p.side < 0 ? color : shade(color, -0.06), () => pathSide(ctx, v, X, 0, p.h, z0, z1));
  // cornice and base
  fillPath(ctx, shade(color, -0.25), () => {
    pathSide(ctx, v, X, p.h - 0.35, p.h, z0, z1);
    pathSide(ctx, v, X, 0, 0.35, z0, z1);
  });
  if (dist > 85) return;
  const shop = p.seed % 3 !== 0;
  const accent = ['#2a7fbf', '#3a9a5b', '#c0392b', '#8e5ad6', '#e67e22'][p.seed % 5];
  // upper windows: shutters (only close up), frames, glass, reflection
  const win = (w: number, h: number, color: string) =>
    windowsOnFacade(ctx, v, X, z0 + 0.3, z1 - 0.3, 2.9, p.h - 0.4, 2.1, 2.8, w, h, () => 0, [color]);
  if (dist < 45) win(2.05, 1.6, accent);
  win(1.5, 1.8, '#ffffff');
  win(1.2, 1.55, L.window);
  if (dist < 45) win(1.2, 0.5, 'rgba(255,255,255,0.25)');
  if (shop) {
    // shop window, door and awning
    fillPath(ctx, '#ffffff', () => pathSide(ctx, v, X, 0.35, 2.55, z0 + 0.6, z1 - 2.1));
    fillPath(ctx, '#2c4a63', () => pathSide(ctx, v, X, 0.5, 2.4, z0 + 0.75, z1 - 2.25));
    fillPath(ctx, 'rgba(255,255,255,0.22)', () => pathSide(ctx, v, X, 1.6, 2.4, z0 + 0.75, z1 - 2.25));
    fillPath(ctx, '#6b3f22', () => pathSide(ctx, v, X, 0, 2.4, z1 - 1.8, z1 - 0.7));
    const ax = X - p.side * 1.2;
    const stripes = Math.floor((z1 - z0 - 0.8) / 0.7);
    for (let c = 0; c < 2; c++) {
      fillPath(ctx, c === 0 ? accent : '#ffffff', () => {
        for (let i = c; i < stripes; i += 2) {
          const za = z0 + 0.4 + i * 0.7;
          quad(ctx, v, [
            [X, 3.1, za],
            [ax, 2.6, za],
            [ax, 2.6, za + 0.7],
            [X, 3.1, za + 0.7],
          ]);
        }
      });
    }
    // hanging sign that faces the street
    const sz = z0 + 0.5;
    if (dist < 60) {
      const r = frontRect(v, sz, Math.min(X - p.side * 1.7, X - p.side * 0.1), Math.max(X - p.side * 1.7, X - p.side * 0.1), 3.3, 4.1);
      if (r && r.k > 6) {
        fillRoundRect(ctx, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0, r.k * 0.12, accent);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, r.k * 0.05);
        ctx.strokeRect(r.x0 + 1, r.y0 + 1, r.x1 - r.x0 - 2, r.y1 - r.y0 - 2);
        if (r.k > 14) {
          drawText(ctx, SHOP_NAMES[p.seed % SHOP_NAMES.length], (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2 + 1, {
            size: Math.min((r.y1 - r.y0) * 0.6, ((r.x1 - r.x0) / 6) * 1.4),
            weight: 900,
          });
        }
      }
    }
  } else {
    fillPath(ctx, shade(color, -0.12), () => pathSide(ctx, v, X, 0.35, 2.4, z0 + 0.5, z1 - 0.5));
    fillPath(ctx, '#6b3f22', () => pathSide(ctx, v, X, 0, 2.3, (z0 + z1) / 2 - 0.55, (z0 + z1) / 2 + 0.55));
  }
  // flower boxes
  if (dist < 40) {
    fillPath(ctx, '#ff5d8f', () => {
      const cols = Math.max(1, Math.floor((p.len - 0.6) / 2.1));
      const pad = (p.len - 0.6 - cols * 2.1) / 2;
      for (let i = 0; i < cols; i++) {
        const za = z0 + 0.3 + pad + i * 2.1 + 0.3;
        pathSide(ctx, v, X - p.side * 0.05, 3.05, 3.3, za, za + 1.5);
      }
    });
  }
  if (p.seed % 4 === 0 && dist > 12) {
    drawBillboard(ctx, v, p.side * (p.x + 3.5), z0 + p.len / 2, p.h + 0.6, 5.5, 2.6, ADS[p.seed % ADS.length], p.seed, L, 0);
  }
}

function drawTower(ctx: CanvasRenderingContext2D, v: View, p: Prop, L: ZoneLook, t: number): void {
  const X = p.side * p.x;
  const z0 = p.z;
  const z1 = p.z + p.len;
  const color = L.building[p.seed % L.building.length];
  const dist = nearDist(v, p);
  drawEnd(ctx, v, p, color, color, 0);
  fillPath(ctx, color, () => pathSide(ctx, v, X, 0, p.h, z0, z1));
  if (dist < 95) {
    const lit = (i: number, j: number) => {
      const k = hash(p.seed * 0.37 + i * 7.1 + j * 13.3);
      return k < 0.45 ? 0 : k < 0.75 ? 1 : k < 0.9 ? 2 : 3;
    };
    windowsOnFacade(ctx, v, X, z0 + 0.3, z1 - 0.3, 3.2, p.h - 0.5, 1.7, 2.2, 1.1, 1.3, lit, [L.window, ...L.windowLit]);
    // glowing shop front
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const shopColor = ['rgba(46,242,255,0.35)', 'rgba(255,61,240,0.35)', 'rgba(182,255,61,0.3)'][p.seed % 3];
    fillPath(ctx, shopColor, () => pathSide(ctx, v, X, 0.3, 2.7, z0 + 0.6, z1 - 0.6));
    // video wall
    if (p.seed % 3 === 0 && p.h > 16) {
      const hue = Math.floor((t * 40 + p.seed * 50) % 360);
      fillPath(ctx, `hsla(${hue},90%,60%,0.55)`, () => pathSide(ctx, v, X, 6.5, 11, z0 + 1, z1 - 1));
      fillPath(ctx, `hsla(${(hue + 120) % 360},90%,60%,0.5)`, () => pathSide(ctx, v, X, 8, 9.5, z0 + 1.5 + ((t * 2) % 3), z0 + 3 + ((t * 2) % 3)));
    }
    ctx.restore();
  }
  // vertical neon sign
  if (dist < 70 && p.seed % 2 === 0) {
    const name = NEON_NAMES[p.seed % NEON_NAMES.length];
    const top = 4 + name.length * 1.05;
    const xa = X - p.side * 1.0;
    const xb = X - p.side * 0.15;
    const r = frontRect(v, z0 + 0.6, Math.min(xa, xb), Math.max(xa, xb), 3.6, top);
    if (r && r.k > 4) {
      const c = ['#ff3df0', '#2ef2ff', '#b6ff3d', '#ffd66b'][p.seed % 4];
      fillRoundRect(ctx, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0, r.k * 0.15, '#0b0816');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = c;
      ctx.lineWidth = Math.max(1, r.k * 0.06);
      ctx.strokeRect(r.x0 + 2, r.y0 + 2, r.x1 - r.x0 - 4, r.y1 - r.y0 - 4);
      ctx.restore();
      if (r.k > 9) {
        const flicker = Math.sin(t * 17 + p.seed) > -0.9 ? 1 : 0.3;
        const step = (r.y1 - r.y0 - r.k * 0.6) / name.length;
        for (let i = 0; i < name.length; i++) {
          drawText(ctx, name[i], (r.x0 + r.x1) / 2, r.y0 + r.k * 0.3 + step * (i + 0.5), {
            size: Math.min(step * 0.85, (r.x1 - r.x0) * 0.7),
            color: c,
            weight: 900,
            alpha: flicker,
          });
        }
      }
    }
  }
}

function drawShack(ctx: CanvasRenderingContext2D, v: View, p: Prop, L: ZoneLook): void {
  const X = p.side * p.x;
  const z0 = p.z;
  const z1 = p.z + p.len;
  const color = L.building[p.seed % L.building.length];
  drawEnd(ctx, v, p, color, L.roof, 1.2);
  fillPath(ctx, color, () => pathSide(ctx, v, X, 0, p.h, z0, z1));
  const dist = nearDist(v, p);
  if (dist > 80) return;
  fillPath(ctx, shade(color, -0.2), () => {
    for (let z = z0 + 0.5; z < z1; z += 0.6) pathSide(ctx, v, X, 0, p.h, z, z + 0.05);
  });
  fillPath(ctx, L.window, () => {
    pathSide(ctx, v, X, 1, 2.2, z0 + 1, z0 + 2.2);
    pathSide(ctx, v, X, 0, 2.3, z1 - 2.2, z1 - 1.2);
  });
  // porch roof
  const ax = X - p.side * 1.6;
  fillPath(ctx, L.roof, () =>
    quad(ctx, v, [
      [X, 2.9, z0],
      [ax, 2.5, z0],
      [ax, 2.5, z1],
      [X, 2.9, z1],
    ]),
  );
  // sign board on the facade top
  const r = frontRect(v, z0 + 0.4, Math.min(X, X - p.side * 1.6), Math.max(X, X - p.side * 1.6), p.h - 0.2, p.h + 0.7);
  if (r && r.k > 8) {
    fillRoundRect(ctx, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0, 2, '#f2e2c0');
    if (r.k > 15) {
      drawText(ctx, DESERT_NAMES[p.seed % DESERT_NAMES.length], (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2 + 1, {
        size: (r.y1 - r.y0) * 0.6,
        color: '#7a3b1a',
        weight: 900,
      });
    }
  }
}

function drawChalet(ctx: CanvasRenderingContext2D, v: View, p: Prop, L: ZoneLook): void {
  const X = p.side * p.x;
  const z0 = p.z;
  const z1 = p.z + p.len;
  const color = L.building[p.seed % L.building.length];
  drawEnd(ctx, v, p, color, '#ffffff', 3);
  fillPath(ctx, color, () => pathSide(ctx, v, X, 0, p.h, z0, z1));
  const dist = nearDist(v, p);
  // snowy eave
  fillPath(ctx, '#ffffff', () => pathSide(ctx, v, X - p.side * 0.3, p.h - 0.2, p.h + 0.5, z0 - 0.3, z1 + 0.3));
  if (dist > 85) return;
  fillPath(ctx, shade(color, -0.22), () => {
    for (let y = 0.6; y < p.h - 0.3; y += 0.55) pathSide(ctx, v, X, y, y + 0.05, z0, z1);
  });
  windowsOnFacade(ctx, v, X, z0 + 0.5, z1 - 0.5, 0.8, p.h - 0.6, 2.4, 2.4, 1.4, 1.5, () => 0, ['#5a3a22']);
  windowsOnFacade(ctx, v, X, z0 + 0.5, z1 - 0.5, 0.8, p.h - 0.6, 2.4, 2.4, 1.15, 1.25, () => 0, [L.window]);
  if (dist < 45) {
    // window crosses and a balcony
    windowsOnFacade(ctx, v, X, z0 + 0.5, z1 - 0.5, 0.8, p.h - 0.6, 2.4, 2.4, 0.1, 1.25, () => 0, ['#5a3a22']);
    fillPath(ctx, '#5a3a22', () => pathSide(ctx, v, X - p.side * 0.4, 2.6, 2.75, z0 + 0.5, z1 - 0.5));
    fillPath(ctx, '#ffffff', () => pathSide(ctx, v, X - p.side * 0.4, 2.75, 2.9, z0 + 0.5, z1 - 0.5));
  }
}

function drawQuay(ctx: CanvasRenderingContext2D, v: View, p: Prop, t: number): void {
  const X = p.side * (DASH.buildingX + 0.7);
  const z0 = p.z;
  const z1 = p.z + p.len;
  // sparkles on the water
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  for (let i = 0; i < 14; i++) {
    const wz = z0 + hash(p.seed + i) * p.len;
    const wx = p.side * (9 + hash(p.seed + i * 3) * 30);
    if (Math.sin(t * 3 + i * 1.7) < 0.3) continue;
    pathFlat(ctx, v, 0.01, wx, wx + 0.8, wz, wz + 0.1);
  }
  ctx.fill();
  // boats
  for (let i = 0; i < 2; i++) {
    const bz = z0 + p.len * (0.3 + i * 0.4);
    const bx = p.side * (11 + hash(p.seed + i * 7) * 12);
    if (bz < nearZ(v)) continue;
    const k = kAt(v, bz);
    const bob = Math.sin(t * 1.5 + i * 2) * 0.12;
    const sx = px(v, bx, bz);
    const sy = py(v, bob, bz);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(k, k);
    ctx.rotate(Math.sin(t * 1.2 + i) * 0.04);
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#e8412e';
    ctx.beginPath();
    ctx.moveTo(-2.2, -0.8);
    ctx.lineTo(2.2, -0.8);
    ctx.lineTo(1.6, 0);
    ctx.lineTo(-1.6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2f4858';
    ctx.fillRect(-0.06, -5, 0.12, 4.2);
    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.moveTo(0.1, -4.8);
    ctx.lineTo(1.9, -1.1);
    ctx.lineTo(0.1, -1.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = i % 2 === 0 ? '#2fb6a5' : '#ffd166';
    ctx.beginPath();
    ctx.moveTo(-0.1, -4.2);
    ctx.lineTo(-1.5, -1.1);
    ctx.lineTo(-0.1, -1.1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // railing
  fillPath(ctx, '#2f4858', () => {
    pathSide(ctx, v, X, 0.95, 1.08, z0, z1);
    pathSide(ctx, v, X, 0.5, 0.56, z0, z1);
  });
  ctx.fillStyle = '#2f4858';
  for (let z = Math.ceil(z0 / 1.6) * 1.6; z < z1; z += 1.6) {
    const r = frontRect(v, z, X - 0.05, X + 0.05, 0, 1.08);
    if (r) ctx.fillRect(r.x0, r.y0, Math.max(1, r.x1 - r.x0), r.y1 - r.y0);
  }
}

/** A sprite that faces the camera: draw(ctx) works in world units with the foot at 0,0 and y up negative. */
function sprite(ctx: CanvasRenderingContext2D, v: View, x: number, z: number, width: number, draw: (ctx: CanvasRenderingContext2D) => void): void {
  if (z < nearZ(v)) return;
  const k = kAt(v, z);
  const sx = px(v, x, z);
  if (sx + width * k < 0 || sx - width * k > W) return;
  ctx.save();
  ctx.translate(sx, py(v, 0, z));
  ctx.scale(k, k);
  draw(ctx);
  ctx.restore();
}

function drawLamp(ctx: CanvasRenderingContext2D, v: View, p: Prop, L: ZoneLook): void {
  const x = p.side * p.x;
  sprite(ctx, v, x, p.z, 2, (g) => {
    g.fillStyle = L.lamp;
    g.fillRect(-0.07, -p.h, 0.14, p.h);
    g.fillRect(-0.16, -0.5, 0.32, 0.5);
    // arm towards the track
    const dir = -p.side;
    g.fillRect(Math.min(0, dir * 0.9), -p.h, 0.9, 0.1);
    fillRoundRect(g, dir * 0.9 - 0.25, -p.h - 0.05, 0.5, 0.22, 0.08, L.lamp);
    g.fillStyle = L.light;
    g.fillRect(dir * 0.9 - 0.18, -p.h + 0.15, 0.36, 0.08);
    if (L.night) {
      drawGlow(g, dir * 0.9, -p.h + 0.3, 1.6, 'rgba(127,247,255,0.6)');
    }
  });
}

function drawPalm(ctx: CanvasRenderingContext2D, v: View, p: Prop, t: number): void {
  const x = p.side * p.x;
  sprite(ctx, v, x, p.z, 4, (g) => {
    const h = p.h;
    const lean = p.side * 0.5;
    g.strokeStyle = '#a0703f';
    g.lineWidth = 0.32;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(lean * 0.2, -h * 0.5, lean, -h);
    g.stroke();
    g.strokeStyle = '#7f5530';
    g.lineWidth = 0.05;
    g.beginPath();
    for (let i = 1; i < 8; i++) {
      const k = i / 8;
      const cx = lean * k * k;
      g.moveTo(cx - 0.16, -h * k);
      g.lineTo(cx + 0.16, -h * k - 0.1);
    }
    g.stroke();
    const sway = Math.sin(t * 1.3 + p.seed) * 0.1;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.55 + sway;
      const len = 2 + (i % 2) * 0.4;
      g.fillStyle = i % 2 === 0 ? '#2f9e44' : '#3cb95a';
      g.beginPath();
      g.moveTo(lean, -h);
      g.quadraticCurveTo(lean + Math.cos(a - 0.4) * len * 0.6, -h + Math.sin(a - 0.4) * len * 0.6 - 0.4, lean + Math.cos(a) * len, -h + Math.sin(a) * len + 0.9);
      g.quadraticCurveTo(lean + Math.cos(a + 0.3) * len * 0.5, -h + Math.sin(a + 0.3) * len * 0.5, lean, -h);
      g.fill();
    }
    drawCircle(g, lean + 0.1, -h + 0.15, 0.16, '#6b4a2a');
    drawCircle(g, lean - 0.15, -h + 0.2, 0.15, '#6b4a2a');
  });
}

function drawPine(ctx: CanvasRenderingContext2D, v: View, p: Prop): void {
  const x = p.side * p.x;
  sprite(ctx, v, x, p.z, 3, (g) => {
    const h = p.h;
    g.fillStyle = '#5d4030';
    g.fillRect(-0.15, -h * 0.25, 0.3, h * 0.25);
    for (let i = 0; i < 3; i++) {
      const base = -h * (0.18 + i * 0.25);
      const w = h * (0.34 - i * 0.08);
      g.fillStyle = i % 2 === 0 ? '#2e6b4f' : '#357a5a';
      g.beginPath();
      g.moveTo(-w, base);
      g.lineTo(0, base - h * 0.42);
      g.lineTo(w, base);
      g.closePath();
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(-w * 0.45, base - h * 0.23);
      g.lineTo(0, base - h * 0.42);
      g.lineTo(w * 0.45, base - h * 0.23);
      g.lineTo(w * 0.2, base - h * 0.2);
      g.lineTo(0, base - h * 0.25);
      g.lineTo(-w * 0.2, base - h * 0.2);
      g.closePath();
      g.fill();
    }
  });
}

function drawCactus(ctx: CanvasRenderingContext2D, v: View, p: Prop): void {
  const x = p.side * p.x;
  sprite(ctx, v, x, p.z, 2, (g) => {
    const h = p.h;
    const c = '#3f9a52';
    fillRoundRect(g, -0.25, -h, 0.5, h, 0.25, c);
    fillRoundRect(g, -0.85, -h * 0.72, 0.36, h * 0.38, 0.18, c);
    fillRoundRect(g, -0.85, -h * 0.4, 0.75, 0.3, 0.15, c);
    fillRoundRect(g, 0.5, -h * 0.85, 0.36, h * 0.35, 0.18, c);
    fillRoundRect(g, 0.1, -h * 0.55, 0.75, 0.3, 0.15, c);
    g.fillStyle = 'rgba(255,255,255,0.15)';
    g.fillRect(-0.12, -h + 0.2, 0.08, h - 0.4);
    if (p.seed % 3 === 0) drawCircle(g, 0, -h, 0.18, '#ff5d8f');
  });
}

function drawRock(ctx: CanvasRenderingContext2D, v: View, p: Prop): void {
  const x = p.side * p.x;
  sprite(ctx, v, x, p.z, 3, (g) => {
    const h = p.h * 0.55;
    g.fillStyle = '#b8683f';
    g.beginPath();
    g.moveTo(-1.4, 0);
    g.lineTo(-1.1, -h * 0.7);
    g.lineTo(-0.3, -h);
    g.lineTo(0.8, -h * 0.85);
    g.lineTo(1.4, 0);
    g.closePath();
    g.fill();
    g.fillStyle = '#d98a5a';
    g.beginPath();
    g.moveTo(-1.1, -h * 0.7);
    g.lineTo(-0.3, -h);
    g.lineTo(0.2, -h * 0.5);
    g.lineTo(-0.8, -h * 0.35);
    g.closePath();
    g.fill();
  });
}

function drawPole(ctx: CanvasRenderingContext2D, v: View, p: Prop): void {
  const x = p.side * p.x;
  // wires to the next pole
  const z2 = p.z + p.len;
  if (p.z > nearZ(v) + 1) {
    const za = p.z;
    ctx.strokeStyle = 'rgba(60,40,30,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const off of [-0.6, 0.6]) {
      const ya = p.h - 0.2;
      const x1 = px(v, x + off, za);
      const y1 = py(v, ya, za);
      const x2 = px(v, x + off, z2);
      const y2 = py(v, p.h - 0.2, z2);
      const mx = px(v, x + off, (za + z2) / 2);
      const my = py(v, p.h - 1, (za + z2) / 2);
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx * 2 - (x1 + x2) / 2, my * 2 - (y1 + y2) / 2, x2, y2);
    }
    ctx.stroke();
  }
  sprite(ctx, v, x, p.z, 2, (g) => {
    g.fillStyle = '#6b4a32';
    g.fillRect(-0.09, -p.h, 0.18, p.h);
    g.fillRect(-0.8, -p.h + 0.3, 1.6, 0.14);
    g.fillStyle = '#d8e0e6';
    for (const off of [-0.6, 0.6]) g.fillRect(off - 0.05, -p.h + 0.12, 0.1, 0.18);
  });
}

function drawBillboard(
  ctx: CanvasRenderingContext2D,
  v: View,
  x: number,
  z: number,
  bottom: number,
  w: number,
  h: number,
  text: string,
  seed: number,
  L: ZoneLook,
  t: number,
): void {
  const r = frontRect(v, z, x - w / 2, x + w / 2, bottom, bottom + h);
  if (!r || r.x1 < 0 || r.x0 > W) return;
  const gy = py(v, 0, z);
  ctx.fillStyle = '#3b3f4a';
  const legW = Math.max(1, r.k * 0.15);
  ctx.fillRect(r.x0 + (r.x1 - r.x0) * 0.2, r.y1, legW, gy - r.y1);
  ctx.fillRect(r.x0 + (r.x1 - r.x0) * 0.8 - legW, r.y1, legW, gy - r.y1);
  const colors = [
    ['#ff5d73', '#ffd166'],
    ['#3fb0ff', '#ffffff'],
    ['#7cff4d', '#14301a'],
    ['#ffc21a', '#3a1c00'],
    ['#b38bff', '#ffffff'],
  ][seed % 5];
  const g = ctx.createLinearGradient(r.x0, r.y0, r.x1, r.y1);
  g.addColorStop(0, colors[0]);
  g.addColorStop(1, shade(colors[0], -0.3));
  fillRoundRect(ctx, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0, r.k * 0.1, g);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1, r.k * 0.08);
  ctx.strokeRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  if (r.k > 5) {
    drawText(ctx, text, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2 + 1, {
      size: Math.min((r.y1 - r.y0) * 0.42, ((r.x1 - r.x0) / Math.max(4, text.length)) * 1.6),
      weight: 900,
      color: colors[1],
    });
  }
  if (L.night) drawGlow(ctx, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, (r.x1 - r.x0) * 0.7, 'rgba(255,255,255,0.15)');
  void t;
}

function drawBridge(ctx: CanvasRenderingContext2D, v: View, p: Prop, L: ZoneLook): void {
  const z0 = p.z;
  const z1 = p.z + p.len;
  const y0 = p.h;
  const y1 = p.h + 1.4;
  const color = { harbor: '#c98a5a', neon: '#2a2540', desert: '#7a5233', snow: '#8d99a6' }[L.id];
  // pillars
  for (const side of [-1, 1]) {
    const xi = side * (DASH.trackHalf + 0.5);
    const xo = side * (DASH.trackHalf + 1.4);
    const xa = Math.min(xi, xo);
    const xb = Math.max(xi, xo);
    if (side < 0) fillPath(ctx, shade(color, -0.25), () => pathSide(ctx, v, xb, 0, y0, z0 + 0.6, z1 - 0.6));
    else fillPath(ctx, shade(color, -0.25), () => pathSide(ctx, v, xa, 0, y0, z0 + 0.6, z1 - 0.6));
    const r = frontRect(v, z0 + 0.6, xa, xb, 0, y0);
    if (r) {
      ctx.fillStyle = shade(color, -0.1);
      ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
    }
  }
  // deck underside and front
  fillPath(ctx, shade(color, -0.4), () => pathFlat(ctx, v, y0, -40, 40, z0, z1));
  const r = frontRect(v, z0, -40, 40, y0, y1);
  if (!r) return;
  ctx.fillStyle = color;
  ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  const h = r.y1 - r.y0;
  ctx.fillStyle = shade(color, -0.2);
  ctx.fillRect(r.x0, r.y1 - h * 0.2, r.x1 - r.x0, h * 0.2);
  // railing on top
  const rail = frontRect(v, z0, -40, 40, y1, y1 + 1);
  if (rail) {
    ctx.fillStyle = shade(color, -0.3);
    ctx.fillRect(rail.x0, rail.y0, rail.x1 - rail.x0, Math.max(1, rail.k * 0.12));
    const step = rail.k * 1.2;
    for (let x = Math.max(rail.x0, -step) - (rail.x0 % step); x < Math.min(rail.x1, W + step); x += step) {
      ctx.fillRect(x, rail.y0, Math.max(1, rail.k * 0.1), rail.y1 - rail.y0);
    }
  }
  if (L.id === 'neon') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(46,242,255,0.8)';
    ctx.fillRect(r.x0, r.y1 - Math.max(1, h * 0.08), r.x1 - r.x0, Math.max(1, h * 0.08));
    ctx.restore();
  } else if (L.id === 'snow') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(r.x0, r.y0 - h * 0.15, r.x1 - r.x0, h * 0.2);
  } else if (L.id === 'desert') {
    ctx.strokeStyle = shade(color, -0.35);
    ctx.lineWidth = Math.max(1, r.k * 0.1);
    ctx.beginPath();
    const step = r.k * 2.5;
    for (let x = r.x0; x < r.x1; x += step) {
      if (x + step < 0 || x > W) continue;
      ctx.moveTo(x, r.y0);
      ctx.lineTo(x + step, r.y1);
      ctx.moveTo(x + step, r.y0);
      ctx.lineTo(x, r.y1);
    }
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- tunnels (two layers)

function tunnelColors(L: ZoneLook): { wall: string; inner: string; top: string } {
  switch (L.id) {
    case 'harbor':
      return { wall: '#b89f80', inner: '#5a4c3e', top: '#4caf50' };
    case 'neon':
      return { wall: '#221d36', inner: '#141022', top: '#2a2540' };
    case 'desert':
      return { wall: '#c07a4c', inner: '#5e3a22', top: '#d98a5a' };
    case 'snow':
      return { wall: '#8d99a6', inner: '#3e4a56', top: '#ffffff' };
  }
}

/** Inside of a tunnel: walls, ceiling, lights. Drawn before everything inside it. */
export function drawTunnelInside(ctx: CanvasRenderingContext2D, v: View, p: Prop, t: number): void {
  const L = ZONES[p.look];
  const c = tunnelColors(L);
  const z0 = p.z;
  const z1 = p.z + p.len;
  const X = p.x;
  const top = p.h;
  fillPath(ctx, c.inner, () => {
    pathSide(ctx, v, -X, 0, top, z0, z1);
    pathSide(ctx, v, X, 0, top, z0, z1);
  });
  fillPath(ctx, shade(c.inner, -0.25), () => pathFlat(ctx, v, top, -X, X, z0, z1));
  // darker floor
  fillPath(ctx, 'rgba(0,0,0,0.38)', () => pathFlat(ctx, v, 0.03, -X, X, z0, z1));
  // ribs and lights
  fillPath(ctx, shade(c.inner, 0.12), () => {
    for (let z = Math.ceil(z0 / 4) * 4; z < z1; z += 4) {
      pathSide(ctx, v, -X, 0, top, z, z + 0.3);
      pathSide(ctx, v, X, 0, top, z, z + 0.3);
      pathFlat(ctx, v, top, -X, X, z, z + 0.3);
    }
  });
  const lightColor = L.id === 'neon' ? (Math.sin(t * 2) > 0 ? '#ff3df0' : '#2ef2ff') : '#ffe9a8';
  fillPath(ctx, lightColor, () => {
    for (let z = Math.ceil(z0 / 4) * 4 + 2; z < z1; z += 4) {
      pathSide(ctx, v, -X + 0.02, 4.2, 4.5, z, z + 1.2);
      pathSide(ctx, v, X - 0.02, 4.2, 4.5, z, z + 1.2);
    }
  });
}

/** Entrance of a tunnel: a big wall with an arch-shaped hole. */
export function drawTunnelPortal(ctx: CanvasRenderingContext2D, v: View, p: Prop): void {
  const L = ZONES[p.look];
  const c = tunnelColors(L);
  const r = frontRect(v, p.z, -30, 30, 0, 12);
  if (!r) return;
  const hole = frontRect(v, p.z, -p.x, p.x, 0, p.h - p.x * 0.6)!;
  const archR = (hole.x1 - hole.x0) / 2;
  const archCy = hole.y0;
  ctx.fillStyle = c.wall;
  ctx.beginPath();
  // hill top line
  ctx.moveTo(r.x0, r.y1);
  ctx.lineTo(r.x0, r.y0 + (r.y1 - r.y0) * 0.25);
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const x = r.x0 + ((r.x1 - r.x0) * i) / steps;
    const bump = Math.sin(i * 1.3 + p.seed) * 0.08 + Math.cos(i * 0.7) * 0.05;
    ctx.lineTo(x, r.y0 + (r.y1 - r.y0) * (0.12 + bump));
  }
  ctx.lineTo(r.x1, r.y1);
  ctx.closePath();
  // the hole (reverse direction)
  ctx.moveTo(hole.x1, hole.y1);
  ctx.lineTo(hole.x1, archCy);
  ctx.arc((hole.x0 + hole.x1) / 2, archCy, archR, 0, Math.PI, true);
  ctx.lineTo(hole.x0, hole.y1);
  ctx.closePath();
  ctx.fill('evenodd');
  // stone ring around the arch
  ctx.strokeStyle = shade(c.wall, -0.25);
  ctx.lineWidth = Math.max(2, r.k * 0.5);
  ctx.beginPath();
  ctx.moveTo(hole.x1 + ctx.lineWidth / 2, hole.y1);
  ctx.lineTo(hole.x1 + ctx.lineWidth / 2, archCy);
  ctx.arc((hole.x0 + hole.x1) / 2, archCy, archR + ctx.lineWidth / 2, 0, Math.PI, true);
  ctx.lineTo(hole.x0 - ctx.lineWidth / 2, hole.y1);
  ctx.stroke();
  // grass/sand/snow on top
  ctx.fillStyle = c.top;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const x = r.x0 + ((r.x1 - r.x0) * i) / steps;
    const bump = Math.sin(i * 1.3 + p.seed) * 0.08 + Math.cos(i * 0.7) * 0.05;
    const y = r.y0 + (r.y1 - r.y0) * (0.12 + bump);
    if (i === 0) ctx.moveTo(x, y - r.k * 0.2);
    else ctx.lineTo(x, y - r.k * 0.2);
  }
  for (let i = steps; i >= 0; i--) {
    const x = r.x0 + ((r.x1 - r.x0) * i) / steps;
    const bump = Math.sin(i * 1.3 + p.seed) * 0.08 + Math.cos(i * 0.7) * 0.05;
    ctx.lineTo(x, r.y0 + (r.y1 - r.y0) * (0.12 + bump) + r.k * 0.6);
  }
  ctx.closePath();
  ctx.fill();
  // name plate (not when it is right in front of the camera)
  if (r.k > 10 && r.k < 45) {
    const pr = frontRect(v, p.z, -1.8, 1.8, p.h + 0.4, p.h + 1.3);
    if (pr) {
      fillRoundRect(ctx, pr.x0, pr.y0, pr.x1 - pr.x0, pr.y1 - pr.y0, 3, L.night ? '#0b0816' : '#f2e8d2');
      if (pr.k > 14) {
        drawText(ctx, L.name.toUpperCase(), (pr.x0 + pr.x1) / 2, (pr.y0 + pr.y1) / 2 + 1, {
          size: (pr.y1 - pr.y0) * 0.5,
          weight: 900,
          color: L.night ? '#ff3df0' : '#5a3a22',
        });
      }
    }
  }
}
