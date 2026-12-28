/**
 * The ground of a level: grass (or snow, sand, neon floor), markings, zones, side edges and
 * the shadows of standing obstacles. Painted once in chunks and cached; animated water,
 * sea and wind are drawn on top every frame.
 */
import { shade } from '../../../core/color';
import { hash } from '../../../core/math';
import { KICK } from '../config';
import type { LevelSpec, ZoneSpec } from '../types';
import { W } from '../../../core/ui';
import { makeCanvas, rng } from './cache';
import { PALETTES, type Palette } from './palette';
import { sy, type View } from './view';

const PAD = 2;
export const GROUND_TOP = -80;

/** Outline of a zone with slightly organic edges (amp px), as the current path. */
export function zonePath(ctx: CanvasRenderingContext2D, z: ZoneSpec, amp: number, seed: number): void {
  ctx.beginPath();
  if (z.round) {
    const cx = z.x + z.w / 2;
    const cy = z.y + z.h / 2;
    const n = 36;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const k = 1 + (hash(seed + (i % n)) - 0.5) * (amp / Math.max(20, Math.min(z.w, z.h))) * 2;
      const x = cx + Math.cos(a) * (z.w / 2) * k;
      const y = cy + Math.sin(a) * (z.h / 2) * k;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    return;
  }
  const pts: Array<[number, number]> = [];
  const side = (x0: number, y0: number, x1: number, y1: number, s: number): void => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.round(len / 14));
    const nx = -(y1 - y0) / (len || 1);
    const ny = (x1 - x0) / (len || 1);
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const o = i === 0 ? 0 : (hash(seed + s * 97 + i) - 0.5) * amp * 2;
      pts.push([x0 + (x1 - x0) * k + nx * o, y0 + (y1 - y0) * k + ny * o]);
    }
  };
  side(z.x, z.y, z.x + z.w, z.y, 1);
  side(z.x + z.w, z.y, z.x + z.w, z.y + z.h, 2);
  side(z.x + z.w, z.y + z.h, z.x, z.y + z.h, 3);
  side(z.x, z.y + z.h, z.x, z.y, 4);
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** One resolution of the cached ground texture. */
interface Tier {
  scale: number;
  chunk: number;
  x0: number;
  x1: number;
  max: number;
  map: Map<number, HTMLCanvasElement | null>;
}

function tier(scale: number, chunk: number, x0: number, x1: number, max: number): Tier {
  return { scale, chunk, x0, x1, max, map: new Map() };
}

export class GroundLayer {
  private readonly level: LevelSpec;
  private readonly pal: Palette;
  /** Near, middle and far texture resolutions. */
  private readonly tiers: Tier[] = [tier(6, 50, -50, 500, 7), tier(3, 100, -90, 540, 5), tier(1.25, 200, -420, 870, 7), tier(0.5, 400, -900, 1350, 8)];
  private paintedOnce = false;

  constructor(level: LevelSpec) {
    this.level = level;
    this.pal = PALETTES[level.world];
  }

  /** Ground color outside the painted texture. */
  get outsideColor(): string {
    return this.level.sides === 'void' ? (this.level.world === 5 ? '#05030f' : '#165f91') : this.pal.outside;
  }

  private tierFor(d: number): Tier {
    return d < 150 ? this.tiers[0] : d < 330 ? this.tiers[1] : d < 1100 ? this.tiers[2] : this.tiers[3];
  }

  /**
   * Draws the ground in perspective as thin horizontal strips, each one a stretched row of the
   * cached top-down texture (rows near the horizon are 1 px, near the camera a few px).
   */
  drawView(ctx: CanvasRenderingContext2D, v: View, viewH: number): void {
    if (!this.paintedOnce && typeof document === 'undefined') {
      // no canvas in tests: paint one chunk directly so the painting code still runs
      this.paintedOnce = true;
      ctx.save();
      this.paint(ctx, this.level.length - 200, 200, -90, 540);
      ctx.restore();
    }
    const farRow = sy(v, GROUND_TOP);
    let row = Math.max(Math.ceil(v.hy + 1), Math.floor(farRow));
    const fills: Array<[number, number, number, number]> = [];
    while (row < viewH) {
      const off = row - v.hy;
      const step = off < 24 ? 1 : off < 80 ? 2 : off < 220 ? 3 : 4;
      const d0 = (v.h * v.f) / off;
      const d1 = (v.h * v.f) / (off + step);
      const wy0 = v.y - d0;
      const wy1 = v.y - d1;
      const k = (2 * v.f) / (d0 + d1);
      const t = this.tierFor((d0 + d1) / 2);
      const i = Math.floor(((wy0 + wy1) / 2 - GROUND_TOP) / t.chunk);
      const img = this.chunk(t, i);
      const dx = W / 2 + (t.x0 - v.x) * k;
      const dw = (t.x1 - t.x0) * k;
      if (img) {
        const top = GROUND_TOP + i * t.chunk - PAD;
        let s0 = (wy0 - top) * t.scale;
        let s1 = (wy1 - top) * t.scale;
        s0 = Math.max(0, Math.min(img.height - 1, s0));
        s1 = Math.max(s0 + 0.5, Math.min(img.height, s1));
        ctx.drawImage(img, 0, s0, img.width, s1 - s0, dx, row, dw, step + 0.6);
      }
      if (dx > 0) fills.push([0, row, dx + 0.5, step + 0.6]);
      if (dx + dw < W) fills.push([dx + dw - 0.5, row, W - dx - dw + 0.5, step + 0.6]);
      row += step;
    }
    if (fills.length) {
      ctx.fillStyle = this.outsideColor;
      ctx.beginPath();
      for (const [x, y, w, h] of fills) ctx.rect(x, y, w, h);
      ctx.fill();
    }
  }

  /** Paints the chunks a camera position needs in advance. */
  warm(v: View, viewH: number): void {
    for (let row = Math.ceil(v.hy + 2); row < viewH; row += 6) {
      const d = (v.h * v.f) / (row - v.hy);
      const t = this.tierFor(d);
      const wy = v.y - d;
      if (wy < GROUND_TOP) continue;
      this.chunk(t, Math.floor((wy - GROUND_TOP) / t.chunk));
    }
  }

  private chunk(t: Tier, i: number): HTMLCanvasElement | null {
    const hit = t.map.get(i);
    if (hit !== undefined) {
      t.map.delete(i);
      t.map.set(i, hit);
      return hit;
    }
    const c = makeCanvas((t.x1 - t.x0) * t.scale, (t.chunk + PAD * 2) * t.scale);
    if (c) {
      const x = c.getContext('2d');
      if (x) {
        const top = GROUND_TOP + i * t.chunk;
        x.scale(t.scale, t.scale);
        x.translate(-t.x0, -top + PAD);
        this.paint(x, top - PAD, t.chunk + PAD * 2, t.x0, t.x1);
      }
    }
    t.map.set(i, c);
    if (t.map.size > t.max) t.map.delete(t.map.keys().next().value as number);
    return c;
  }

  // ---------------------------------------------------------------- painting

  private paint(ctx: CanvasRenderingContext2D, top: number, height: number, x0: number, x1: number): void {
    const L = this.level;
    const bottom = top + height;
    const end = L.length + KICK.backRoom;
    ctx.fillStyle = this.outsideColor;
    ctx.fillRect(x0, top, x1 - x0, height);
    this.paintApron(ctx, top, bottom, x0, x1);
    // field
    const fy0 = Math.max(top, GROUND_TOP);
    const fy1 = Math.min(bottom, end);
    if (fy1 > fy0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(KICK.fieldL, fy0, KICK.fieldR - KICK.fieldL, fy1 - fy0);
      ctx.clip();
      this.paintField(ctx, fy0, fy1);
      this.paintMarkings(ctx);
      this.paintZones(ctx, top, bottom);
      this.paintShadows(ctx, top, bottom);
      ctx.restore();
      if (L.sides === 'void') this.paintCliffEdges(ctx, fy0, fy1);
    }
  }

  private stripe(y: number): boolean {
    return Math.floor((y + 4000) / 50) % 2 === 0;
  }

  private paintField(ctx: CanvasRenderingContext2D, y0: number, y1: number): void {
    const p = this.pal;
    const w = this.level.world;
    for (let y = Math.floor(y0 / 50) * 50; y < y1; y += 50) {
      ctx.fillStyle = this.stripe(y) ? p.fieldA : p.fieldB;
      ctx.fillRect(KICK.fieldL, y, KICK.fieldR - KICK.fieldL, 50);
    }
    const r = rng(Math.floor(y0) * 7 + w * 1013 + 3);
    const area = ((KICK.fieldR - KICK.fieldL) * (y1 - y0)) / 1000;
    const px = (): number => KICK.fieldL + r() * (KICK.fieldR - KICK.fieldL);
    const py = (): number => y0 + r() * (y1 - y0);
    switch (w) {
      case 0: {
        // park grass: tufts, clover, a few daisies
        for (let i = 0; i < area * 1.6; i++) {
          const x = px();
          const y = py();
          ctx.strokeStyle = r() < 0.5 ? 'rgba(20,90,20,0.35)' : 'rgba(170,230,120,0.35)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 2, y - 4);
          ctx.moveTo(x + 2, y);
          ctx.lineTo(x + 3, y - 4);
          ctx.stroke();
        }
        for (let i = 0; i < area * 0.12; i++) {
          const x = px();
          const y = py();
          for (let k = 0; k < 5; k++) circle(ctx, x + Math.cos(k * 1.26) * 2.2, y + Math.sin(k * 1.26) * 2.2, 1.6, '#ffffff');
          circle(ctx, x, y, 1.3, '#ffd23f');
        }
        break;
      }
      case 1: {
        // windswept coastal grass with pebbles
        for (let i = 0; i < area * 1.4; i++) {
          const x = px();
          const y = py();
          ctx.strokeStyle = r() < 0.5 ? 'rgba(60,100,30,0.4)' : 'rgba(220,240,150,0.35)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + 3, y - 3, x + 6, y - 4);
          ctx.stroke();
        }
        for (let i = 0; i < area * 0.18; i++) {
          const x = px();
          const y = py();
          circle(ctx, x, y + 1, 2.6, 'rgba(0,0,0,0.15)');
          circle(ctx, x, y, 2.4, r() < 0.5 ? '#bdb7a8' : '#d8d2c2');
        }
        for (let i = 0; i < area * 0.08; i++) {
          const x = px();
          const y = py();
          circle(ctx, x, y, 1.7, r() < 0.5 ? '#ff8fc8' : '#fff1a0');
        }
        break;
      }
      case 2: {
        // snow: soft dents and sparkles
        for (let i = 0; i < area * 0.5; i++) {
          const x = px();
          const y = py();
          ctx.fillStyle = 'rgba(150,185,225,0.18)';
          ctx.beginPath();
          ctx.ellipse(x, y, 6 + r() * 10, 3 + r() * 4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        for (let i = 0; i < area * 1.2; i++) circle(ctx, px(), py(), 0.9, 'rgba(255,255,255,0.95)');
        break;
      }
      case 3: {
        // dry desert floor with cracks and stones
        ctx.strokeStyle = 'rgba(120,60,20,0.28)';
        ctx.lineWidth = 1;
        for (let i = 0; i < area * 0.35; i++) {
          let x = px();
          let y = py();
          ctx.beginPath();
          ctx.moveTo(x, y);
          for (let k = 0; k < 4; k++) {
            x += (r() - 0.5) * 22;
            y += (r() - 0.5) * 22;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        for (let i = 0; i < area * 0.2; i++) {
          const x = px();
          const y = py();
          circle(ctx, x, y + 1, 2.4, 'rgba(80,30,0,0.2)');
          circle(ctx, x, y, 2.2, r() < 0.5 ? '#b77a48' : '#e6b27a');
        }
        break;
      }
      case 4: {
        // jungle floor: leaves and small ferns
        for (let i = 0; i < area * 0.6; i++) {
          const x = px();
          const y = py();
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(r() * Math.PI * 2);
          ctx.fillStyle = r() < 0.6 ? 'rgba(30,80,30,0.45)' : 'rgba(160,170,60,0.4)';
          ctx.beginPath();
          ctx.ellipse(0, 0, 5, 2.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        for (let i = 0; i < area * 0.9; i++) {
          const x = px();
          const y = py();
          ctx.strokeStyle = 'rgba(120,200,100,0.3)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 2, y - 5);
          ctx.stroke();
        }
        break;
      }
      case 5: {
        // neon floor: glowing grid tiles
        ctx.strokeStyle = 'rgba(120,80,255,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = KICK.fieldL; x <= KICK.fieldR; x += 29) {
          ctx.moveTo(x, y0);
          ctx.lineTo(x, y1);
        }
        for (let y = Math.floor(y0 / 29) * 29; y <= y1; y += 29) {
          ctx.moveTo(KICK.fieldL, y);
          ctx.lineTo(KICK.fieldR, y);
        }
        ctx.stroke();
        for (let i = 0; i < area * 0.15; i++) {
          const x = KICK.fieldL + Math.floor(r() * 14) * 29;
          const y = Math.floor(py() / 29) * 29;
          ctx.fillStyle = r() < 0.5 ? 'rgba(255,79,216,0.08)' : 'rgba(80,240,255,0.07)';
          ctx.fillRect(x + 1, y + 1, 27, 27);
        }
        break;
      }
    }
  }

  private paintMarkings(ctx: CanvasRenderingContext2D): void {
    const L = this.level;
    const neon = L.world === 5;
    ctx.save();
    ctx.strokeStyle = this.pal.line;
    ctx.lineWidth = neon ? 2.5 : 3;
    if (neon) {
      ctx.shadowColor = 'rgba(80,240,255,0.9)';
      ctx.shadowBlur = 8;
    }
    const sideL = KICK.fieldL + 9;
    const sideR = KICK.fieldR - 9;
    const end = L.length + KICK.backRoom - 14;
    ctx.beginPath();
    ctx.moveTo(sideL, 0);
    ctx.lineTo(sideR, 0);
    ctx.moveTo(sideL, 0);
    ctx.lineTo(sideL, end);
    ctx.lineTo(sideR, end);
    ctx.lineTo(sideR, 0);
    // penalty box, goal box, spot and arc
    const gx = L.goalX;
    ctx.rect(gx - 125, 0, 250, 135);
    ctx.rect(gx - 62, 0, 124, 52);
    ctx.moveTo(gx + 42, 135);
    ctx.arc(gx, 100, 55, 0.88, Math.PI - 0.88);
    // start circle and a center line in long levels
    const sy = L.length - 60;
    ctx.moveTo(L.startX + 46, sy);
    ctx.arc(L.startX, sy, 46, 0, Math.PI * 2);
    if (L.length > 1300) {
      const my = Math.round(L.length / 2 / 50) * 50;
      ctx.moveTo(sideL, my);
      ctx.lineTo(sideR, my);
      ctx.moveTo(225 + 40, my);
      ctx.arc(225, my, 40, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = this.pal.line;
    ctx.beginPath();
    ctx.arc(gx, 100, 3, 0, Math.PI * 2);
    ctx.arc(L.startX, sy, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private paintZones(ctx: CanvasRenderingContext2D, top: number, bottom: number): void {
    const L = this.level;
    L.zones.forEach((z, i) => {
      if (z.y > bottom + 20 || z.y + z.h < top - 20) return;
      const seed = i * 131 + L.n * 7;
      switch (z.kind) {
        case 'ice':
          this.paintIce(ctx, z, seed);
          break;
        case 'sand':
          this.paintSand(ctx, z, seed);
          break;
        case 'mud':
          this.paintMud(ctx, z, seed);
          break;
        case 'water':
          this.paintWater(ctx, z, seed);
          break;
        case 'void':
          this.paintVoid(ctx, z, seed);
          break;
        case 'wind':
          this.paintWindPad(ctx, z);
          break;
      }
    });
  }

  private paintIce(ctx: CanvasRenderingContext2D, z: ZoneSpec, seed: number): void {
    const p = this.pal;
    const neon = this.level.world === 5;
    ctx.save();
    zonePath(ctx, z, 3, seed);
    const g = ctx.createLinearGradient(z.x, z.y, z.x + z.w, z.y + z.h);
    g.addColorStop(0, neon ? 'rgba(71,214,255,0.35)' : shade(p.ice, 0.25));
    g.addColorStop(0.5, neon ? 'rgba(40,140,230,0.3)' : p.ice);
    g.addColorStop(1, neon ? 'rgba(71,214,255,0.4)' : shade(p.ice, -0.12));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = neon ? 'rgba(160,240,255,0.9)' : p.iceEdge;
    ctx.stroke();
    ctx.clip();
    // reflections and cracks
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 6;
    const r = rng(seed);
    for (let i = 0; i < Math.max(2, (z.w * z.h) / 9000); i++) {
      const x = z.x + r() * z.w;
      const y = z.y + r() * z.h;
      ctx.globalAlpha = 0.25 + r() * 0.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 30, y - 22);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
    ctx.strokeStyle = neon ? 'rgba(200,250,255,0.5)' : 'rgba(255,255,255,0.8)';
    for (let i = 0; i < Math.max(2, (z.w * z.h) / 7000); i++) {
      let x = z.x + r() * z.w;
      let y = z.y + r() * z.h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (r() - 0.5) * 30;
        y += (r() - 0.5) * 30;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  private paintSand(ctx: CanvasRenderingContext2D, z: ZoneSpec, seed: number): void {
    const p = this.pal;
    ctx.save();
    zonePath(ctx, z, 6, seed);
    ctx.fillStyle = p.sand;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = p.sandDark;
    ctx.globalAlpha = 0.6;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.clip();
    ctx.strokeStyle = p.sandDark;
    ctx.lineWidth = 1.6;
    for (let y = z.y + 8; y < z.y + z.h; y += 11) {
      ctx.beginPath();
      for (let x = z.x - 10; x <= z.x + z.w + 10; x += 8) {
        const yy = y + Math.sin(x * 0.08 + y * 0.3 + seed) * 2.5;
        if (x === z.x - 10) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.globalAlpha = 0.45;
      ctx.stroke();
    }
    ctx.restore();
  }

  private paintMud(ctx: CanvasRenderingContext2D, z: ZoneSpec, seed: number): void {
    const p = this.pal;
    const quick = this.level.world === 3;
    ctx.save();
    zonePath(ctx, z, 6, seed);
    ctx.fillStyle = p.mud;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = p.mudDark;
    ctx.stroke();
    ctx.clip();
    const r = rng(seed + 5);
    if (quick) {
      // quicksand swirls
      const cx = z.x + z.w / 2;
      const cy = z.y + z.h / 2;
      ctx.strokeStyle = p.mudDark;
      ctx.lineWidth = 2;
      for (let k = 1; k < 6; k++) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, (z.w / 12) * k, (z.h / 12) * k, k * 0.6, 0.3, Math.PI * 1.6);
        ctx.stroke();
      }
    } else {
      for (let i = 0; i < (z.w * z.h) / 900; i++) {
        const x = z.x + r() * z.w;
        const y = z.y + r() * z.h;
        ctx.fillStyle = r() < 0.5 ? p.mudDark : shade(p.mud, 0.15);
        ctx.beginPath();
        ctx.ellipse(x, y, 4 + r() * 9, 2 + r() * 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < (z.w * z.h) / 5000; i++) {
        const x = z.x + r() * z.w;
        const y = z.y + r() * z.h;
        ctx.fillStyle = 'rgba(150,200,220,0.35)';
        ctx.beginPath();
        ctx.ellipse(x, y, 7, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private paintWater(ctx: CanvasRenderingContext2D, z: ZoneSpec, seed: number): void {
    const p = this.pal;
    const w = this.level.world;
    ctx.save();
    // bank
    zonePath(ctx, { ...z, x: z.x - 4, y: z.y - 4, w: z.w + 8, h: z.h + 8 }, 3, seed);
    ctx.fillStyle = w === 2 ? '#ffffff' : w === 5 ? 'rgba(80,240,255,0.6)' : w === 4 ? '#5d4a2a' : '#b9a57a';
    ctx.fill();
    zonePath(ctx, z, 3, seed);
    const g = ctx.createLinearGradient(0, z.y, 0, z.y + z.h);
    g.addColorStop(0, p.waterDeep);
    g.addColorStop(0.25, p.water);
    g.addColorStop(1, shade(p.water, 0.08));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();
    // shadow of the far bank
    ctx.fillStyle = 'rgba(0,20,40,0.28)';
    ctx.fillRect(z.x - 10, z.y - 10, z.w + 20, 16);
    const r = rng(seed + 9);
    if (w === 4) {
      // lily pads
      for (let i = 0; i < (z.w * z.h) / 3500; i++) {
        const x = z.x + r() * z.w;
        const y = z.y + 12 + r() * (z.h - 14);
        ctx.fillStyle = '#3f9a3a';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, 6, 0.4, Math.PI * 2 - 0.1);
        ctx.closePath();
        ctx.fill();
        if (r() < 0.3) circle(ctx, x + 1, y - 1, 2, '#ff9fd0');
      }
    }
    if (w === 2) {
      // ice shards around the hole
      ctx.fillStyle = 'rgba(230,248,255,0.9)';
      for (let i = 0; i < 10; i++) {
        const x = z.x + r() * z.w;
        const y = z.y + r() * z.h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 10, y + 3);
        ctx.lineTo(x + 4, y + 8);
        ctx.closePath();
        ctx.globalAlpha = 0.5;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  private paintVoid(ctx: CanvasRenderingContext2D, z: ZoneSpec, seed: number): void {
    const p = this.pal;
    const w = this.level.world;
    ctx.save();
    zonePath(ctx, z, w === 5 ? 0 : 4, seed);
    ctx.fillStyle = p.voidDeep;
    ctx.fill();
    ctx.clip();
    if (w === 1) {
      // the sea far below
      const g = ctx.createLinearGradient(0, z.y, 0, z.y + z.h);
      g.addColorStop(0, '#0d3f66');
      g.addColorStop(1, '#1f78ad');
      ctx.fillStyle = g;
      ctx.fillRect(z.x - 10, z.y - 10, z.w + 20, z.h + 20);
      const r = rng(seed);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < (z.w * z.h) / 1600; i++) {
        const x = z.x + r() * z.w;
        const y = z.y + 20 + r() * z.h;
        ctx.beginPath();
        ctx.arc(x, y, 5, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    } else if (w === 5) {
      const g = ctx.createLinearGradient(0, z.y, 0, z.y + z.h);
      g.addColorStop(0, '#000000');
      g.addColorStop(1, '#14063a');
      ctx.fillStyle = g;
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = 'rgba(255,79,216,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = z.x; x < z.x + z.w; x += 18) {
        ctx.moveTo(x, z.y + 30);
        ctx.lineTo(z.x + z.w / 2 + (x - z.x - z.w / 2) * 0.4, z.y + z.h);
      }
      ctx.stroke();
    } else {
      const g = ctx.createRadialGradient(z.x + z.w / 2, z.y + z.h / 2, 4, z.x + z.w / 2, z.y + z.h / 2, Math.max(z.w, z.h) * 0.6);
      g.addColorStop(0, p.voidDeep);
      g.addColorStop(1, p.voidTop);
      ctx.fillStyle = g;
      ctx.fillRect(z.x - 10, z.y - 10, z.w + 20, z.h + 20);
    }
    // the near (top) wall of the drop: a band of rock below the top edge
    const rock = w === 1 ? '#9b8a72' : w === 2 ? '#9fc3e3' : w === 3 ? '#9a4a24' : w === 5 ? '#3b2d7a' : '#4f4232';
    const g2 = ctx.createLinearGradient(0, z.y, 0, z.y + 26);
    g2.addColorStop(0, rock);
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(z.x - 10, z.y - 4, z.w + 20, 30);
    ctx.restore();
    // bright rim
    ctx.save();
    zonePath(ctx, z, w === 5 ? 0 : 4, seed);
    ctx.lineWidth = w === 5 ? 2.5 : 3;
    ctx.strokeStyle = w === 5 ? 'rgba(255,79,216,0.9)' : w === 2 ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.stroke();
    ctx.restore();
  }

  private paintWindPad(ctx: CanvasRenderingContext2D, z: ZoneSpec): void {
    // faint arrows on the ground show the wind direction
    const a = Math.atan2(z.ay ?? 0, z.ax ?? 0);
    ctx.save();
    ctx.strokeStyle = this.level.world === 5 ? 'rgba(80,240,255,0.25)' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let y = z.y + 30; y < z.y + z.h; y += 60) {
      for (let x = z.x + 30; x < z.x + z.w; x += 70) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(-12, -8);
        ctx.lineTo(0, 0);
        ctx.lineTo(-12, 8);
        ctx.moveTo(2, -8);
        ctx.lineTo(14, 0);
        ctx.lineTo(2, 8);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  private paintShadows(ctx: CanvasRenderingContext2D, top: number, bottom: number): void {
    const L = this.level;
    ctx.fillStyle = this.pal.shadow;
    for (const o of L.props) {
      if (o.move || o.kind === 'bumper' || o.y < top - 60 || o.y > bottom + 60) continue;
      ctx.beginPath();
      ctx.ellipse(o.x + o.r * 0.35, o.y + 2, o.r * 1.15, o.r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const o of L.blocks) {
      if (o.move || o.y > bottom + 60 || o.y + o.h < top - 60) continue;
      ctx.beginPath();
      ctx.moveTo(o.x, o.y + o.h);
      ctx.lineTo(o.x + o.w, o.y + o.h);
      ctx.lineTo(o.x + o.w + 12, o.y + o.h - 6);
      ctx.lineTo(o.x + o.w + 12, o.y - 6);
      ctx.lineTo(o.x + o.w, o.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  /** The ground outside the field: an apron around the boards, or the sea below the cliffs. */
  private paintApron(ctx: CanvasRenderingContext2D, top: number, bottom: number, x0: number, x1: number): void {
    const L = this.level;
    const r = rng(Math.floor(top) * 3 + L.world * 17 + 9);
    if (L.sides === 'void') {
      // waves far below
      ctx.strokeStyle = L.world === 5 ? 'rgba(120,80,255,0.25)' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < ((x1 - x0) * (bottom - top)) / 900; i++) {
        const x = x0 + r() * (x1 - x0);
        const y = top + r() * (bottom - top);
        if (x > KICK.fieldL - 4 && x < KICK.fieldR + 4) continue;
        ctx.beginPath();
        ctx.moveTo(x - 7, y);
        ctx.quadraticCurveTo(x, y - 3, x + 7, y);
        ctx.stroke();
      }
      return;
    }
    // a slightly darker apron with speckles
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let i = 0; i < ((x1 - x0) * (bottom - top)) / 260; i++) {
      const x = x0 + r() * (x1 - x0);
      if (x > KICK.fieldL - 2 && x < KICK.fieldR + 2) continue;
      ctx.fillRect(x, top + r() * (bottom - top), 1.5, 1.5);
    }
  }

  private paintCliffEdges(ctx: CanvasRenderingContext2D, y0: number, y1: number): void {
    const w = this.level.world;
    const rock = w === 2 ? '#a9c9e6' : w === 5 ? '#2c2166' : '#8f7f69';
    const dark = w === 2 ? '#6f97bd' : w === 5 ? '#120c33' : '#5f5243';
    for (const side of [-1, 1]) {
      const edge = side < 0 ? KICK.fieldL : KICK.fieldR;
      ctx.save();
      ctx.beginPath();
      for (let y = Math.floor(y0 / 10) * 10; y <= y1 + 10; y += 10) {
        const o = (hash(Math.floor(y / 10) * 3 + side * 7) - 0.5) * 5;
        const x = edge + side * (2 + o);
        if (y === Math.floor(y0 / 10) * 10) ctx.moveTo(edge - side * 4, y);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(edge + side * 22, y1 + 10);
      ctx.lineTo(edge + side * 22, y0 - 10);
      ctx.closePath();
      const g = ctx.createLinearGradient(edge, 0, edge + side * 22, 0);
      g.addColorStop(0, rock);
      g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
      // grass lip
      ctx.strokeStyle = w === 2 ? '#ffffff' : w === 5 ? 'rgba(80,240,255,0.9)' : '#9ccc5a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(edge, y0);
      ctx.lineTo(edge, y1);
      ctx.stroke();
      // foam at the bottom of the cliff
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let y = Math.floor(y0 / 26) * 26; y < y1; y += 26) {
        const x = edge + side * (16 + hash(y) * 4);
        ctx.beginPath();
        ctx.ellipse(x, y, 3, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
