/** Drawing of the tower in pseudo 3D: rings, pillar, finish platform, previews. */
import { rgba } from '../../core/color';
import { hash, mod } from '../../core/math';
import { glow } from './backdrop';
import { drawBall } from './balls';
import { SPIN } from './config';
import { TAU, generateLevel, moverArc, ringOffset, type Arc, type Ring } from './logic';
import { DANGER, PALETTES, type Palette, type RingPattern } from './palettes';
import { mixHex, shadeHex } from './tint';

/** Where and how big the tower is drawn. */
export interface TowerView {
  cx: number;
  /** Scale: 1 in the game, smaller in previews. */
  s: number;
}

export type Half = 'back' | 'front';

const TILT = SPIN.tilt;
/** Angle between two tile seams on the rings (they turn with the ring and show the rotation). */
const SEAM = TAU / 20;
/** Size of one crust plate on the lava fields. */
const CRUST = 0.2;

/** Screen point on a ring at world angle a and radius r (unscaled). */
export function ringPoint(view: TowerView, y0: number, a: number, r: number): [number, number] {
  return [view.cx + Math.cos(a) * r * view.s, y0 + Math.sin(a) * r * view.s * TILT];
}

/** Splits a world arc into the parts that lie in one half (back = far side, front = near side). */
function inHalf(start: number, size: number, half: Half): [number, number][] {
  const lo = half === 'front' ? 0 : Math.PI;
  const hi = half === 'front' ? Math.PI : TAU;
  const s0 = mod(start, TAU);
  const pieces: [number, number][] = s0 + size <= TAU ? [[s0, s0 + size]] : [[s0, TAU], [0, s0 + size - TAU]];
  const out: [number, number][] = [];
  for (const [a, b] of pieces) {
    const a0 = Math.max(a, lo);
    const a1 = Math.min(b, hi);
    if (a1 - a0 > 0.002) out.push([a0, a1]);
  }
  return out;
}

/** The solid parts of a ring: everything that is not a gap. */
export function solidArcs(ring: Ring): Arc[] {
  if (ring.gaps.length === 0) return [{ start: 0, size: TAU }];
  const gaps = [...ring.gaps].map((g) => ({ start: mod(g.start, TAU), size: g.size })).sort((a, b) => a.start - b.start);
  const out: Arc[] = [];
  for (let i = 0; i < gaps.length; i++) {
    const g = gaps[i];
    const next = gaps[(i + 1) % gaps.length];
    const start = g.start + g.size;
    let end = next.start + (i + 1 >= gaps.length ? TAU : 0);
    if (gaps.length === 1) end = g.start + TAU;
    if (end - start > 0.001) out.push({ start, size: end - start });
  }
  return out;
}

function topPath(ctx: CanvasRenderingContext2D, view: TowerView, y0: number, a0: number, a1: number, inner: number = SPIN.pillarRadius, outer: number = SPIN.ringOuter): void {
  const s = view.s;
  ctx.beginPath();
  ctx.ellipse(view.cx, y0, outer * s, outer * s * TILT, 0, a0, a1, false);
  ctx.ellipse(view.cx, y0, inner * s, inner * s * TILT, 0, a1, a0, true);
  ctx.closePath();
}

/** The same piece in ring space (after translate + scale(1, TILT)), where the ring is a circle. */
function localPiece(ctx: CanvasRenderingContext2D, ri: number, ro: number, a0: number, a1: number): void {
  ctx.moveTo(Math.cos(a0) * ro, Math.sin(a0) * ro);
  ctx.arc(0, 0, ro, a0, a1, false);
  ctx.arc(0, 0, ri, a1, a0, true);
  ctx.closePath();
}

function sidePath(ctx: CanvasRenderingContext2D, view: TowerView, y0: number, a0: number, a1: number): void {
  const s = view.s;
  const r = SPIN.ringOuter * s;
  ctx.beginPath();
  ctx.ellipse(view.cx, y0, r, r * TILT, 0, a0, a1, false);
  ctx.ellipse(view.cx, y0 + SPIN.ringThickness * s, r, r * TILT, 0, a1, a0, true);
  ctx.closePath();
}

function capPath(ctx: CanvasRenderingContext2D, view: TowerView, y0: number, a: number): void {
  const th = SPIN.ringThickness * view.s;
  const [ix, iy] = ringPoint(view, y0, a, SPIN.pillarRadius);
  const [ox, oy] = ringPoint(view, y0, a, SPIN.ringOuter);
  ctx.beginPath();
  ctx.moveTo(ix, iy);
  ctx.lineTo(ox, oy);
  ctx.lineTo(ox, oy + th);
  ctx.lineTo(ix, iy + th);
  ctx.closePath();
}

/** Strokes the outer edge of several pieces at screen height y in one go. */
function strokeEdges(ctx: CanvasRenderingContext2D, cx: number, y: number, r: number, pieces: [number, number][], color: string, width: number): void {
  if (pieces.length === 0) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (const [a0, a1] of pieces) {
    ctx.moveTo(cx + Math.cos(a0) * r, y + Math.sin(a0) * r * TILT);
    ctx.ellipse(cx, y, r, r * TILT, 0, a0, a1);
  }
  ctx.stroke();
}

/** Every seam angle (w + k · step + offset) that lies inside [a0, a1]. */
function seamAngles(w: number, a0: number, a1: number, step = SEAM, offset = 0): number[] {
  const out: number[] = [];
  const k0 = Math.ceil((a0 - w - offset) / step);
  for (let k = k0; ; k++) {
    const a = w + offset + k * step;
    if (a > a1) break;
    out.push(a);
  }
  return out;
}

/** Gradients and colors shared by all rings of a world. Cached per canvas, they only depend on x. */
export interface RingPaint {
  top: CanvasGradient;
  /** Shadow next to the pillar and a light rim, in ring space (see drawRing). */
  shading: CanvasGradient;
  /** Glossy highlight at the front left, fixed on screen while the ring turns under it. */
  spec: CanvasGradient;
  side: CanvasGradient;
  cap: CanvasGradient;
  danger: CanvasGradient;
  dangerSide: CanvasGradient;
  pillar: CanvasGradient;
  pillarCap: CanvasGradient;
  seamDark: string;
  seamLight: string;
  pattern: RingPattern;
}

const paintCache = new WeakMap<object, Map<string, RingPaint>>();

export function ringPaint(ctx: CanvasRenderingContext2D, view: TowerView, pal: Palette, color = pal.ring, sideColor = pal.ringSide): RingPaint {
  const key = `${pal.name}|${color}|${sideColor}|${view.cx}|${view.s}`;
  let cache = paintCache.get(ctx);
  if (!cache) {
    cache = new Map();
    paintCache.set(ctx, cache);
  }
  const hit = cache.get(key);
  if (hit) return hit;
  const s = view.s;
  const r = SPIN.ringOuter * s;
  const ri = SPIN.pillarRadius * s;
  const x0 = view.cx - r;
  const x1 = view.cx + r;
  const top = ctx.createLinearGradient(x0, 0, x1, 0);
  top.addColorStop(0, shadeHex(color, -0.32));
  top.addColorStop(0.3, shadeHex(color, 0.1));
  top.addColorStop(0.42, shadeHex(color, 0.24));
  top.addColorStop(0.62, color);
  top.addColorStop(1, shadeHex(color, -0.42));
  const side = ctx.createLinearGradient(x0, 0, x1, 0);
  side.addColorStop(0, shadeHex(sideColor, -0.55));
  side.addColorStop(0.32, shadeHex(sideColor, 0.12));
  side.addColorStop(0.5, sideColor);
  side.addColorStop(1, shadeHex(sideColor, -0.62));
  const cap = ctx.createLinearGradient(x0, 0, x1, 0);
  cap.addColorStop(0, shadeHex(sideColor, -0.1));
  cap.addColorStop(0.5, shadeHex(sideColor, -0.3));
  cap.addColorStop(1, shadeHex(sideColor, -0.5));
  const danger = ctx.createRadialGradient(0, 0, ri, 0, 0, r);
  danger.addColorStop(0, '#b3122c');
  danger.addColorStop(0.3, DANGER.hot);
  danger.addColorStop(0.55, DANGER.core);
  danger.addColorStop(0.8, '#ff5a2a');
  danger.addColorStop(1, '#c8102e');
  const dangerSide = ctx.createLinearGradient(x0, 0, x1, 0);
  dangerSide.addColorStop(0, shadeHex(DANGER.side, -0.45));
  dangerSide.addColorStop(0.4, '#d81e30');
  dangerSide.addColorStop(1, shadeHex(DANGER.side, -0.55));
  const shading = ctx.createRadialGradient(0, 0, ri, 0, 0, r);
  shading.addColorStop(0, 'rgba(0,0,0,0.5)');
  shading.addColorStop(0.14, 'rgba(0,0,0,0.18)');
  shading.addColorStop(0.36, 'rgba(0,0,0,0)');
  shading.addColorStop(0.86, 'rgba(255,255,255,0)');
  shading.addColorStop(0.95, 'rgba(255,255,255,0.14)');
  shading.addColorStop(1, 'rgba(255,255,255,0.34)');
  const sa = 2.2;
  const sx = Math.cos(sa) * r * 0.62;
  const sy = Math.sin(sa) * r * 0.62;
  const spec = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 0.62);
  spec.addColorStop(0, 'rgba(255,255,255,0.42)');
  spec.addColorStop(0.35, 'rgba(255,255,255,0.16)');
  spec.addColorStop(1, 'rgba(255,255,255,0)');
  const pr = SPIN.pillarRadius * s;
  const pillar = ctx.createLinearGradient(view.cx - pr, 0, view.cx + pr, 0);
  pillar.addColorStop(0, shadeHex(pal.pillarSide, -0.5));
  pillar.addColorStop(0.18, shadeHex(pal.pillarSide, -0.1));
  pillar.addColorStop(0.36, shadeHex(pal.pillar, 0.25));
  pillar.addColorStop(0.5, pal.pillar);
  pillar.addColorStop(0.8, pal.pillarSide);
  pillar.addColorStop(1, shadeHex(pal.pillarSide, -0.6));
  const pillarCap = ctx.createLinearGradient(view.cx - pr, 0, view.cx + pr, 0);
  pillarCap.addColorStop(0, shadeHex(pal.pillar, -0.15));
  pillarCap.addColorStop(0.4, shadeHex(pal.pillar, 0.4));
  pillarCap.addColorStop(1, shadeHex(pal.pillar, -0.25));
  const paint: RingPaint = {
    top,
    shading,
    spec,
    side,
    cap,
    danger,
    dangerSide,
    pillar,
    pillarCap,
    seamDark: rgba(shadeHex(sideColor, -0.5), 0.32),
    seamLight: rgba(mixHex(color, '#ffffff', 0.7), 0.28),
    pattern: pal.pattern,
  };
  if (cache.size > 40) cache.clear();
  cache.set(key, paint);
  return paint;
}

export interface RingStyle {
  /** Finish platform: a full ring in the accent color with a checker pattern. */
  finish?: boolean;
  /** 0..1: the ring lights up (e.g. right after a bounce). */
  flash?: number;
}

const FULL: Arc[] = [{ start: 0, size: TAU }];

interface DangerPiece {
  a0: number;
  a1: number;
  /** Start of the whole field (normalized) and its size: the crust plates stick to the field. */
  start: number;
  size: number;
  seed: number;
}

/** Engraved tile seams and the world's surface pattern on the ring tops (ring space). */
function drawPattern(ctx: CanvasRenderingContext2D, paint: RingPaint, pieces: [number, number][], w: number, ri: number, ro: number, s: number): void {
  const lw = Math.max(0.8, 1.3 * s);
  const dark = new Path2DLike();
  const light = new Path2DLike();
  for (const [a0, a1] of pieces) {
    for (const a of seamAngles(w, a0 + 0.02, a1 - 0.02)) {
      dark.line(Math.cos(a) * (ri + 3 * s), Math.sin(a) * (ri + 3 * s), Math.cos(a) * (ro - 2 * s), Math.sin(a) * (ro - 2 * s));
      const b = a + 0.014;
      light.line(Math.cos(b) * (ri + 3 * s), Math.sin(b) * (ri + 3 * s), Math.cos(b) * (ro - 2 * s), Math.sin(b) * (ro - 2 * s));
    }
  }
  if (paint.pattern === 'grooves') {
    for (const k of [0.36, 0.7]) {
      const r = ri + (ro - ri) * k;
      for (const [a0, a1] of pieces) {
        dark.arc(r, a0, a1);
        light.arc(r + 1.6 * s, a0, a1);
      }
    }
  }
  ctx.lineWidth = lw;
  ctx.strokeStyle = paint.seamDark;
  dark.stroke(ctx);
  ctx.strokeStyle = paint.seamLight;
  light.stroke(ctx);
  if (paint.pattern === 'studs') {
    const r = (ri + ro) / 2;
    const rad = 3.4 * s;
    ctx.fillStyle = paint.seamDark;
    ctx.beginPath();
    for (const [a0, a1] of pieces) {
      for (const a of seamAngles(w, a0 + 0.06, a1 - 0.06, SEAM, SEAM / 2)) {
        const x = Math.cos(a) * r + 0.8 * s;
        const y = Math.sin(a) * r + 1.6 * s;
        ctx.moveTo(x + rad, y);
        ctx.arc(x, y, rad, 0, TAU);
      }
    }
    ctx.fill();
    ctx.fillStyle = paint.seamLight;
    ctx.beginPath();
    for (const [a0, a1] of pieces) {
      for (const a of seamAngles(w, a0 + 0.06, a1 - 0.06, SEAM, SEAM / 2)) {
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        ctx.moveTo(x + rad * 0.8, y);
        ctx.arc(x, y, rad * 0.8, 0, TAU);
      }
    }
    ctx.fill();
  }
  if (paint.pattern === 'hex') {
    ctx.strokeStyle = paint.seamLight;
    ctx.lineWidth = lw * 0.8;
    ctx.beginPath();
    for (const [a0, a1] of pieces) {
      for (const [k, off] of [
        [0.33, SEAM / 2],
        [0.72, 0],
      ] as const) {
        const r = ri + (ro - ri) * k;
        const size = (ro - ri) * 0.13;
        for (const a of seamAngles(w, a0 + 0.08, a1 - 0.08, SEAM, off)) {
          const cx = Math.cos(a) * r;
          const cy = Math.sin(a) * r;
          for (let i = 0; i <= 6; i++) {
            const h = a + (i * TAU) / 6;
            const x = cx + Math.cos(h) * size;
            const y = cy + Math.sin(h) * size;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
        }
      }
    }
    ctx.stroke();
  }
}

/** Collects lines and arcs and strokes them with one call. */
class Path2DLike {
  private readonly ops: number[] = [];
  line(x0: number, y0: number, x1: number, y1: number): void {
    this.ops.push(0, x0, y0, x1, y1);
  }
  arc(r: number, a0: number, a1: number): void {
    this.ops.push(1, r, a0, a1, 0);
  }
  stroke(ctx: CanvasRenderingContext2D): void {
    if (this.ops.length === 0) return;
    ctx.beginPath();
    for (let i = 0; i < this.ops.length; i += 5) {
      if (this.ops[i] === 0) {
        ctx.moveTo(this.ops[i + 1], this.ops[i + 2]);
        ctx.lineTo(this.ops[i + 3], this.ops[i + 4]);
      } else {
        const r = this.ops[i + 1];
        ctx.moveTo(Math.cos(this.ops[i + 2]) * r, Math.sin(this.ops[i + 2]) * r);
        ctx.arc(0, 0, r, this.ops[i + 2], this.ops[i + 3]);
      }
    }
    ctx.stroke();
  }
}

/** Glowing lava with a dark crust of plates that bubble and glow through the cracks (ring space). */
function drawLava(ctx: CanvasRenderingContext2D, paint: RingPaint, pieces: DangerPiece[], ri: number, ro: number, s: number, t: number): void {
  ctx.fillStyle = paint.danger;
  ctx.beginPath();
  for (const d of pieces) localPiece(ctx, ri, ro, d.a0, d.a1);
  ctx.fill();
  if (s < 0.3) return;
  // heat pulse over the whole field
  const pulse = 0.5 + 0.5 * Math.sin(t * 5);
  ctx.fillStyle = `rgba(255,190,80,${(0.08 + pulse * 0.14).toFixed(3)})`;
  ctx.fill();
  const span = ro - ri;
  const radii = [ri + 2.5 * s, ri + span * 0.5, ro - 2.5 * s];
  for (let bucket = 0; bucket < 3; bucket++) {
    const alpha = 0.7 + 0.18 * Math.sin(t * 2.6 + bucket * 2.1);
    ctx.fillStyle = rgba(DANGER.crust, alpha);
    ctx.beginPath();
    for (const d of pieces) {
      const n = Math.max(1, Math.round(d.size / CRUST));
      const cs = d.size / n;
      for (let band = 0; band < 2; band++) {
        const shift = band * 0.5;
        for (let k = -1; k <= n; k++) {
          const seed = d.seed + k * 7.3 + band * 13.1;
          if (Math.floor(hash(seed) * 3) !== bucket) continue;
          // an uneven plate: corners wobble a little, cracks stay open between plates
          const c0 = d.start + (k + shift) * cs;
          const c1 = c0 + cs;
          const crack = Math.min(0.035, cs * 0.16);
          const j = (i: number): number => (hash(seed + i * 3.7) - 0.5) * cs * 0.3;
          const rj = (i: number): number => (hash(seed + i * 5.1) - 0.5) * span * 0.12;
          const r0 = radii[band] + (band === 1 ? 1.5 * s : 0) + rj(1) * (band === 1 ? 1 : 0);
          const r1 = radii[band + 1] - (band === 0 ? 1.5 * s : 0) + rj(2) * (band === 0 ? 1 : 0);
          const pts: [number, number][] = [
            [c0 + crack + j(1), r0],
            [(c0 + c1) / 2 + j(2) * 0.5, r0 + span * 0.03],
            [c1 - crack + j(3), r0],
            [c1 - crack + j(4), (r0 + r1) / 2],
            [c1 - crack + j(5), r1],
            [(c0 + c1) / 2 + j(6) * 0.5, r1 - span * 0.03],
            [c0 + crack + j(7), r1],
            [c0 + crack + j(8), (r0 + r1) / 2],
          ];
          for (const wrap of [0, -TAU, TAU]) {
            // keep the plate inside the field and inside this half
            const lo = Math.max(d.a0, d.start + wrap);
            const hi = Math.min(d.a1, d.start + d.size + wrap);
            if (hi - lo < 0.02) continue;
            let first = true;
            let any = false;
            for (const [a, r] of pts) {
              const aa = Math.min(hi - 0.004, Math.max(lo + 0.004, a + wrap));
              if (aa > lo + 0.004 && aa < hi - 0.004) any = true;
              const x = Math.cos(aa) * r;
              const y = Math.sin(aa) * r;
              if (first) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
              first = false;
            }
            if (any) ctx.closePath();
          }
        }
      }
    }
    ctx.fill();
  }
  // bright bubbles that pop up between the plates
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(255,230,140,0.85)';
  ctx.beginPath();
  for (const d of pieces) {
    const n = Math.max(1, Math.round(d.size / 0.25));
    for (let k = 0; k < n; k++) {
      const seed = d.seed + k * 11.7;
      const life = (t * (0.6 + hash(seed) * 0.6) + hash(seed + 1)) % 1;
      const a = d.start + ((k + hash(seed + 2)) / n) * d.size;
      if (a < d.a0 || a > d.a1) continue;
      const r = ri + span * (0.2 + hash(seed + 3) * 0.6);
      const rr = Math.sin(life * Math.PI) * 2.4 * s;
      if (rr < 0.3) continue;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      ctx.moveTo(x + rr, y);
      ctx.arc(x, y, rr, 0, TAU);
    }
  }
  ctx.fill();
  ctx.restore();
}

/**
 * Draws one half of a ring. y0 = screen y of the ring's top (center of the ellipse).
 * rot = tower rotation, t = level time.
 */
export function drawRing(
  ctx: CanvasRenderingContext2D,
  view: TowerView,
  ring: Ring,
  y0: number,
  rot: number,
  t: number,
  half: Half,
  pal: Palette,
  paint: RingPaint,
  style: RingStyle = {},
): void {
  const w = rot + ringOffset(ring, t);
  const finish = style.finish === true;
  const s = view.s;
  const th = SPIN.ringThickness * s;
  const ri = SPIN.pillarRadius * s;
  const ro = SPIN.ringOuter * s;
  const detail = s > 0.45;
  const pieces: [number, number][] = [];
  for (const arc of finish ? FULL : solidArcs(ring)) pieces.push(...inHalf(arc.start + w, arc.size, half));
  const dpieces: DangerPiece[] = [];
  if (!finish) {
    const fields = [...ring.dangers, ...ring.movers.map((m) => moverArc(m, t))];
    fields.forEach((arc, i) => {
      const start = mod(arc.start + w, TAU);
      for (const [a0, a1] of inHalf(arc.start + w, arc.size, half)) {
        dpieces.push({ a0, a1, start, size: arc.size, seed: ring.y * 0.37 + i * 19 });
      }
    });
  }
  const dEdges: [number, number][] = dpieces.map((d) => [d.a0, d.a1]);

  // 1) outer walls (only the near side shows them)
  if (half === 'front') {
    ctx.fillStyle = paint.side;
    for (const [a0, a1] of pieces) {
      sidePath(ctx, view, y0, a0, a1);
      ctx.fill();
    }
    if (dpieces.length > 0) {
      ctx.fillStyle = paint.dangerSide;
      for (const d of dpieces) {
        sidePath(ctx, view, y0, d.a0, d.a1);
        ctx.fill();
      }
    }
    if (detail) {
      // vertical seams on the wall, matching the tiles on top
      ctx.strokeStyle = paint.seamDark;
      ctx.lineWidth = Math.max(0.8, 1.2 * s);
      ctx.beginPath();
      for (const [a0, a1] of pieces) {
        for (const a of seamAngles(w, a0 + 0.02, a1 - 0.02)) {
          const x = view.cx + Math.cos(a) * ro;
          const y = y0 + Math.sin(a) * ro * TILT;
          ctx.moveTo(x, y + 2 * s);
          ctx.lineTo(x, y + th - 1 * s);
        }
      }
      ctx.stroke();
    }
    // bevel: bright top edge of the wall, dark bottom edge
    strokeEdges(ctx, view.cx, y0 + 1.4 * s, ro, pieces, 'rgba(255,255,255,0.32)', Math.max(1, 1.6 * s));
    strokeEdges(ctx, view.cx, y0 + th, ro, pieces, 'rgba(0,0,0,0.35)', Math.max(1, 1.8 * s));
    strokeEdges(ctx, view.cx, y0 + 1.6 * s, ro, dEdges, 'rgba(255,200,90,0.85)', Math.max(1, 2 * s));
  }

  // 2) cut faces at the edges of the gaps, where they face the viewer
  if (!finish) {
    const inThisHalf = (x: number): boolean => (half === 'front' ? x <= Math.PI : x > Math.PI);
    for (const arc of solidArcs(ring)) {
      const a = mod(arc.start + w, TAU);
      const b = mod(arc.start + arc.size + w, TAU);
      for (const [edge, show] of [
        [a, Math.cos(a) < 0],
        [b, Math.cos(b) > 0],
      ] as const) {
        if (!show || !inThisHalf(edge)) continue;
        capPath(ctx, view, y0, edge);
        ctx.fillStyle = paint.cap;
        ctx.fill();
        // light bevel along the top of the cut
        const [ix, iy] = ringPoint(view, y0, edge, SPIN.pillarRadius);
        const [ox, oy] = ringPoint(view, y0, edge, SPIN.ringOuter);
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = Math.max(1, 1.4 * s);
        ctx.beginPath();
        ctx.moveTo(ix, iy + 0.8 * s);
        ctx.lineTo(ox, oy + 0.8 * s);
        ctx.stroke();
      }
    }
  }

  // 3) top faces
  if (finish) {
    const n = 16;
    for (let i = 0; i < n; i++) {
      for (const [a0, a1] of inHalf((i * TAU) / n + w, TAU / n, half)) {
        topPath(ctx, view, y0, a0, a1);
        ctx.fillStyle = i % 2 === 0 ? '#1a1f2e' : '#f4f6ff';
        ctx.fill();
      }
    }
  } else {
    ctx.fillStyle = paint.top;
    for (const [a0, a1] of pieces) {
      topPath(ctx, view, y0, a0, a1);
      ctx.fill();
    }
  }

  // 4) everything else in ring space, where the ring is a plain circle
  ctx.save();
  ctx.translate(view.cx, y0);
  ctx.scale(1, TILT);
  if (pieces.length > 0) {
    if (detail && !finish) drawPattern(ctx, paint, pieces, w, ri, ro, s);
    ctx.fillStyle = paint.shading;
    ctx.beginPath();
    for (const [a0, a1] of pieces) localPiece(ctx, ri, ro, a0, a1);
    ctx.fill();
    if (half === 'front') {
      ctx.fillStyle = paint.spec;
      ctx.fill();
    } else {
      // the far side is a little darker
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fill();
    }
    if (style.flash && style.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(style.flash * 0.4).toFixed(3)})`;
      ctx.fill();
    }
  }
  if (dpieces.length > 0) drawLava(ctx, paint, dpieces, ri, ro, s, t);
  if (ring.spin !== 0 && !finish && detail) {
    // turning rings carry bright arrows that point where they turn
    const dir = Math.sign(ring.spin);
    const r = (ri + ro) / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 3.6 * s;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const [a0, a1] of pieces) {
      for (const a of seamAngles(w, a0 + 0.12, a1 - 0.12, SEAM * 2, SEAM / 2)) {
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        const tx = -Math.sin(a) * dir;
        const ty = Math.cos(a) * dir;
        const nx = Math.cos(a);
        const ny = Math.sin(a);
        const k = 9 * s;
        ctx.moveTo(px - tx * k + nx * k, py - ty * k + ny * k);
        ctx.lineTo(px + tx * k * 0.6, py + ty * k * 0.6);
        ctx.lineTo(px - tx * k - nx * k, py - ty * k - ny * k);
      }
    }
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
  }
  ctx.restore();

  // 5) rims: a bright outer edge and a dark line where the ring meets the pillar
  if (finish) {
    strokeEdges(ctx, view.cx, y0, ro - 1, pieces, pal.accent, 3 * s);
  } else {
    strokeEdges(ctx, view.cx, y0, ro - 1.2 * s, pieces, half === 'front' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.25)', Math.max(1, 1.5 * s));
    strokeEdges(ctx, view.cx, y0, ri + 1 * s, pieces, 'rgba(0,0,0,0.3)', Math.max(1, 1.6 * s));
  }

  // 6) the lava glows
  if (half === 'front' && s > 0.6) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 5 + ring.y);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const d of dpieces) {
      const mid = (d.a0 + d.a1) / 2;
      const [gx, gy] = ringPoint(view, y0, mid, (SPIN.ringOuter + SPIN.pillarRadius) / 2);
      glow(ctx, gx, gy, (30 + (d.a1 - d.a0) * 20) * s + pulse * 8, '#ff5a2a', 0.35 + pulse * 0.25);
    }
    ctx.restore();
  }
}

/**
 * The central pillar from screen y top to bottom: metal panels that turn with the tower,
 * bands with rivets between the rings and soft shadows under every ring.
 * bandOrigin = screen y of the first ring (bands line up with the rings), ringTops = screen y of visible rings.
 */
export function drawPillar(
  ctx: CanvasRenderingContext2D,
  view: TowerView,
  top: number,
  bottom: number,
  rot: number,
  pal: Palette,
  withCap = false,
  bandOrigin = 0,
  ringTops: readonly number[] = [],
): void {
  if (bottom <= top) return;
  const s = view.s;
  const r = SPIN.pillarRadius * s;
  const x0 = view.cx - r;
  const paint = ringPaint(ctx, view, pal);
  ctx.fillStyle = paint.pillar;
  ctx.fillRect(x0, top, r * 2, bottom - top);

  // panel seams that turn with the tower
  const n = 12;
  const dark = rgba(shadeHex(pal.pillarSide, -0.45), 0.4);
  ctx.lineWidth = Math.max(1, 1.5 * s);
  ctx.strokeStyle = dark;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = mod((i * TAU) / n + rot, TAU);
    if (Math.sin(a) <= 0.08) continue;
    const x = view.cx + Math.cos(a) * r;
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = mod((i * TAU) / n + rot + 0.07, TAU);
    if (Math.sin(a) <= 0.08) continue;
    const x = view.cx + Math.cos(a) * r;
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
  }
  ctx.stroke();

  // bands with rivets halfway between two rings
  if (s > 0.35) {
    const spacing = SPIN.ringSpacing * s;
    const k0 = Math.floor((top - bandOrigin) / spacing) - 1;
    for (let k = k0; ; k++) {
      const y = bandOrigin + (k + 0.58) * spacing;
      if (y > bottom) break;
      if (y < top - 10 * s) continue;
      const bh = 7 * s;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x0, y, r * 2, bh);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(x0, y - 1 * s, r * 2, 1.2 * s);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = mod((i * TAU) / 8 + rot + 0.2, TAU);
        if (Math.sin(a) <= 0.25) continue;
        const x = view.cx + Math.cos(a) * r * 0.9;
        const rr = 1.6 * s * (0.6 + 0.4 * Math.sin(a));
        ctx.moveTo(x + rr, y + bh / 2);
        ctx.arc(x, y + bh / 2, rr, 0, TAU);
      }
      ctx.fill();
    }
  }

  // soft shadow under every ring
  const th = SPIN.ringThickness * s;
  for (const y of ringTops) {
    const sy = y + r * TILT + th - 2 * s;
    if (sy > bottom || sy + 34 * s < top) continue;
    const g = ctx.createLinearGradient(0, sy, 0, sy + 34 * s);
    g.addColorStop(0, 'rgba(0,0,0,0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x0, Math.max(top, sy), r * 2, Math.min(bottom, sy + 34 * s) - Math.max(top, sy));
  }

  // glossy streak and a colored rim light from the world
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(view.cx - r * 0.5, top, Math.max(1, r * 0.09), bottom - top);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(view.cx - r * 0.62, top, r * 0.34, bottom - top);
  ctx.fillStyle = rgba(pal.glow, 0.28);
  ctx.fillRect(view.cx + r - 2.5 * s, top, 1.8 * s, bottom - top);

  if (withCap) {
    ctx.fillStyle = paint.pillarCap;
    ctx.beginPath();
    ctx.ellipse(view.cx, top, r, r * TILT, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = Math.max(1, 1.5 * s);
    ctx.beginPath();
    ctx.ellipse(view.cx, top, r * 0.7, r * 0.7 * TILT, 0, 0, TAU);
    ctx.stroke();
    glow(ctx, view.cx, top, r * 0.8, pal.accent, 0.5);
  }
}

// ------------------------------------------------------------ previews (hub and home card)

const DEMO_RINGS = generateLevel(5).rings.slice(1, 7).map((r, i) => ({ ...r, y: i * SPIN.ringSpacing, spin: 0 }));

/**
 * A small spinning tower with the ball bouncing on the top ring.
 * cx/topY = center of the top ring, s = scale.
 */
export function drawDemoTower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  s: number,
  t: number,
  ballId: string,
  paletteIndex: number,
  rings = 4,
  bottomY = topY + 400,
): void {
  const pal = PALETTES[paletteIndex % PALETTES.length];
  const view: TowerView = { cx, s };
  const rot = t * 0.9;
  const paint = ringPaint(ctx, view, pal);
  const list = DEMO_RINGS.slice(0, rings);
  const ys = list.map((_, i) => topY + i * SPIN.ringSpacing * s);
  list.forEach((r, i) => drawRing(ctx, view, r, ys[i], rot, t, 'back', pal, paint));
  drawPillar(ctx, view, topY - 70 * s, bottomY, rot, pal, true, topY, ys);
  list.forEach((r, i) => drawRing(ctx, view, r, ys[i], rot, t, 'front', pal, paint));
  // bouncing ball with a little trail
  const period = (2 * SPIN.bounceVelocity) / SPIN.gravity;
  const k = mod(t, period) / period;
  const height = 4 * k * (1 - k) * 110 * s;
  const squash = k < 0.08 ? (1 - k / 0.08) * 0.6 : k > 0.94 ? ((k - 0.94) / 0.06) * 0.4 : -0.15 * Math.sin(k * Math.PI);
  const contact = topY + SPIN.ballPath * s * TILT;
  const r = SPIN.ballRadius * s * 1.15;
  ctx.fillStyle = `rgba(0,0,0,${0.35 - (height / (110 * s)) * 0.2})`;
  ctx.beginPath();
  ctx.ellipse(cx, contact, r * (1 - height / (300 * s)), r * 0.3, 0, 0, TAU);
  ctx.fill();
  const by = contact - height - r * (1 - Math.max(0, squash) * 0.3);
  glow(ctx, cx, by, r * 2.6, pal.accent, 0.35);
  drawBall(ctx, ballId, cx, by, r, t, -rot, squash);
}
