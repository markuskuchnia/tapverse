/**
 * The ground of a level: grass (or snow, sand, neon floor), markings, zones, side edges and
 * the shadows of standing obstacles. Painted once in chunks and cached; animated water,
 * sea and wind are drawn on top every frame.
 */
import { shade } from '../../../core/color';
import { hash } from '../../../core/math';
import { KICK } from '../config';
import type { LevelSpec, ZoneSpec } from '../types';
import { makeCanvas, rng, SPRITE_SCALE } from './cache';
import { PALETTES, type Palette } from './palette';

const CHUNK = 200;
const MAX_CHUNKS = 12;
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

export class GroundLayer {
  private readonly level: LevelSpec;
  private readonly pal: Palette;
  private readonly chunks = new Map<number, HTMLCanvasElement | null>();
  private readonly lru: number[] = [];

  constructor(level: LevelSpec) {
    this.level = level;
    this.pal = PALETTES[level.world];
  }

  /** Draws the visible ground for the camera (world y at the top of the screen). */
  draw(ctx: CanvasRenderingContext2D, camY: number, viewH: number): void {
    const first = Math.floor((camY - GROUND_TOP) / CHUNK);
    const last = Math.floor((camY + viewH - GROUND_TOP) / CHUNK);
    for (let i = Math.max(0, first); i <= last; i++) {
      const top = GROUND_TOP + i * CHUNK;
      const img = this.chunk(i);
      // one extra row hides seams between chunks
      if (img) ctx.drawImage(img, 0, PAD * SPRITE_SCALE, 450 * SPRITE_SCALE, (CHUNK + 1) * SPRITE_SCALE, 0, top - camY, 450, CHUNK + 1);
      else {
        ctx.save();
        ctx.translate(0, -camY);
        ctx.beginPath();
        ctx.rect(0, top, 450, CHUNK);
        ctx.clip();
        this.paint(ctx, top);
        ctx.restore();
      }
    }
  }

  /** Paints the chunks around a camera position in advance. */
  warm(camY: number, viewH: number): void {
    const first = Math.floor((camY - GROUND_TOP) / CHUNK);
    const last = Math.floor((camY + viewH - GROUND_TOP) / CHUNK);
    for (let i = Math.max(0, first); i <= last; i++) this.chunk(i);
  }

  private chunk(i: number): HTMLCanvasElement | null {
    if (this.chunks.has(i)) {
      const k = this.lru.indexOf(i);
      if (k >= 0) this.lru.splice(k, 1);
      this.lru.push(i);
      return this.chunks.get(i) ?? null;
    }
    const c = makeCanvas(450 * SPRITE_SCALE, (CHUNK + PAD * 2) * SPRITE_SCALE);
    if (c) {
      const x = c.getContext('2d');
      if (x) {
        const top = GROUND_TOP + i * CHUNK;
        x.scale(SPRITE_SCALE, SPRITE_SCALE);
        x.translate(0, -top + PAD);
        this.paint(x, top - PAD, CHUNK + PAD * 2);
      }
    }
    this.chunks.set(i, c);
    this.lru.push(i);
    if (this.lru.length > MAX_CHUNKS) this.chunks.delete(this.lru.shift()!);
    return c;
  }

  // ---------------------------------------------------------------- painting

  private paint(ctx: CanvasRenderingContext2D, top: number, height = CHUNK): void {
    const L = this.level;
    const p = this.pal;
    const bottom = top + height;
    const end = L.length + KICK.backRoom;
    ctx.fillStyle = p.outside;
    ctx.fillRect(0, top, 450, height);
    this.paintOutside(ctx, top, bottom);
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
    if (L.sides === 'boards') this.paintBoards(ctx, top, Math.min(bottom, end + 10));
    if (bottom > end) this.paintBackEdge(ctx, end);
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

  private paintOutside(ctx: CanvasRenderingContext2D, top: number, bottom: number): void {
    const L = this.level;
    const w = L.world;
    if (L.sides !== 'void') return;
    // sea below the cliffs on both sides
    const g = ctx.createLinearGradient(0, 0, KICK.fieldL, 0);
    g.addColorStop(0, '#0f4d7a');
    g.addColorStop(1, '#1d6fa3');
    ctx.fillStyle = w === 5 ? '#05030f' : '#165f91';
    ctx.fillRect(0, top, KICK.fieldL, bottom - top);
    ctx.fillRect(KICK.fieldR, top, 450 - KICK.fieldR, bottom - top);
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

  private paintBoards(ctx: CanvasRenderingContext2D, top: number, bottom: number): void {
    const p = this.pal;
    const w = this.level.world;
    const y0 = Math.max(top, GROUND_TOP);
    if (bottom <= y0) return;
    for (const side of [0, 1]) {
      const x = side === 0 ? 0 : KICK.fieldR;
      const wd = side === 0 ? KICK.fieldL : 450 - KICK.fieldR;
      ctx.fillStyle = p.boardFace;
      ctx.fillRect(x, y0, wd, bottom - y0);
      const inner = side === 0 ? KICK.fieldL - 5 : KICK.fieldR;
      ctx.fillStyle = p.boardTop;
      ctx.fillRect(inner, y0, 5, bottom - y0);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(side === 0 ? KICK.fieldL : KICK.fieldR - 3, y0, 3, bottom - y0);
      switch (w) {
        case 0: {
          // ad boards with made-up names
          const names = ['TAPVERSE', 'KICK FLICK', 'LIMO+', 'SUPERSOCKE', 'BOLZ-TV', 'MAMPF'];
          const colors = ['#1e5fbf', '#e83a3a', '#ffcc33', '#2eb86a', '#7a3ce8', '#ff8a1f'];
          const seg = 110;
          for (let y = Math.floor(y0 / seg) * seg; y < bottom; y += seg) {
            const k = Math.abs(Math.floor(y / seg) + side * 3) % names.length;
            ctx.fillStyle = colors[k];
            ctx.fillRect(x + (side === 0 ? 0 : 5), y + 3, wd - 5, seg - 6);
            ctx.save();
            ctx.translate(x + (side === 0 ? (wd - 5) / 2 : 5 + (wd - 5) / 2), y + seg / 2);
            ctx.rotate(side === 0 ? -Math.PI / 2 : Math.PI / 2);
            ctx.fillStyle = k === 2 ? '#2a1a00' : '#ffffff';
            ctx.font = '900 11px ui-rounded, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(names[k], 0, 1);
            ctx.restore();
          }
          break;
        }
        case 1: {
          // wooden fence posts
          for (let y = Math.floor(y0 / 40) * 40; y < bottom; y += 40) {
            ctx.fillStyle = '#6b4a2a';
            ctx.fillRect(x + 4, y + 2, wd - 8, 8);
            ctx.fillStyle = '#a07a4e';
            ctx.fillRect(x + 4, y + 2, wd - 8, 3);
          }
          break;
        }
        case 2: {
          // snow banks
          for (let y = Math.floor(y0 / 30) * 30; y < bottom; y += 30) {
            circle(ctx, x + wd / 2 + (hash(y + side) - 0.5) * 6, y + 15, wd * 0.62, '#ffffff');
            circle(ctx, x + wd / 2 - 3, y + 11, wd * 0.25, 'rgba(160,200,240,0.4)');
          }
          break;
        }
        case 3: {
          // red canyon rock
          for (let y = Math.floor(y0 / 24) * 24; y < bottom; y += 24) {
            ctx.fillStyle = hash(y * 3 + side) < 0.5 ? '#b4602f' : '#9a4d24';
            ctx.fillRect(x + 2, y + 1, wd - 4, 20);
            ctx.fillStyle = 'rgba(255,200,140,0.35)';
            ctx.fillRect(x + 2, y + 1, wd - 4, 4);
          }
          break;
        }
        case 4: {
          // old stone wall with vines
          for (let y = Math.floor(y0 / 22) * 22; y < bottom; y += 22) {
            ctx.fillStyle = hash(y + side * 5) < 0.5 ? '#7d7a62' : '#6c6a54';
            ctx.fillRect(x + 1, y + 1, wd - 2, 20);
            if (hash(y * 7 + side) < 0.45) {
              ctx.fillStyle = '#2f8a3a';
              ctx.beginPath();
              ctx.ellipse(x + wd / 2, y + 10, wd * 0.4, 9, 0.4, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          break;
        }
        case 5: {
          // neon barrier stripes
          const g = ctx.createLinearGradient(0, 0, 0, 60);
          ctx.fillStyle = '#0d0828';
          ctx.fillRect(x, y0, wd, bottom - y0);
          for (let y = Math.floor(y0 / 60) * 60; y < bottom; y += 60) {
            ctx.fillStyle = Math.floor(y / 60) % 2 === 0 ? 'rgba(255,79,216,0.85)' : 'rgba(80,240,255,0.85)';
            ctx.fillRect(x + wd / 2 - 2, y + 6, 4, 48);
          }
          void g;
          ctx.fillStyle = 'rgba(80,240,255,0.9)';
          ctx.fillRect(inner, y0, 3, bottom - y0);
          break;
        }
      }
    }
  }

  private paintBackEdge(ctx: CanvasRenderingContext2D, end: number): void {
    const p = this.pal;
    ctx.fillStyle = p.boardFace;
    ctx.fillRect(0, end, 450, 40);
    ctx.fillStyle = p.boardTop;
    ctx.fillRect(0, end, 450, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(KICK.fieldL, end - 3, KICK.fieldR - KICK.fieldL, 3);
  }
}
