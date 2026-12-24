/** Drawing of the tower in pseudo 3D: rings, pillar, finish platform, background. */
import { rgba, shade } from '../../core/color';
import { hash, mod } from '../../core/math';
import { H, W, drawCircle, drawGlow } from '../../core/ui';
import { drawBall } from './balls';
import { SPIN } from './config';
import { TAU, arcCenter, generateLevel, moverArc, ringOffset, type Arc, type Ring } from './logic';
import { DANGER, PALETTES, type Palette } from './palettes';

/** Where and how big the tower is drawn. */
export interface TowerView {
  cx: number;
  /** Scale: 1 in the game, smaller in previews. */
  s: number;
}

export type Half = 'back' | 'front';

const TILT = SPIN.tilt;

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

/** Gradients that depend only on x, shared by all rings of a frame. */
export interface RingPaint {
  top: CanvasGradient;
  /** Shadow near the pillar and a light rim, in ring-local coordinates (see drawRing). */
  shading: CanvasGradient;
  side: CanvasGradient;
  danger: CanvasGradient;
  dangerSide: CanvasGradient;
}

export function ringPaint(ctx: CanvasRenderingContext2D, view: TowerView, pal: Palette, color = pal.ring, sideColor = pal.ringSide): RingPaint {
  const r = SPIN.ringOuter * view.s;
  const x0 = view.cx - r;
  const x1 = view.cx + r;
  const top = ctx.createLinearGradient(x0, 0, x1, 0);
  top.addColorStop(0, shade(color, -0.25));
  top.addColorStop(0.42, shade(color, 0.18));
  top.addColorStop(0.6, color);
  top.addColorStop(1, shade(color, -0.35));
  const side = ctx.createLinearGradient(x0, 0, x1, 0);
  side.addColorStop(0, shade(sideColor, -0.45));
  side.addColorStop(0.4, sideColor);
  side.addColorStop(1, shade(sideColor, -0.55));
  const danger = ctx.createLinearGradient(x0, 0, x1, 0);
  danger.addColorStop(0, shade(DANGER.hot, -0.2));
  danger.addColorStop(0.45, DANGER.core);
  danger.addColorStop(0.6, DANGER.hot);
  danger.addColorStop(1, shade(DANGER.hot, -0.35));
  const dangerSide = ctx.createLinearGradient(x0, 0, x1, 0);
  dangerSide.addColorStop(0, shade(DANGER.side, -0.4));
  dangerSide.addColorStop(0.45, DANGER.side);
  dangerSide.addColorStop(1, shade(DANGER.side, -0.5));
  const shading = ctx.createRadialGradient(0, 0, SPIN.pillarRadius * view.s, 0, 0, r);
  shading.addColorStop(0, 'rgba(0,0,0,0.34)');
  shading.addColorStop(0.3, 'rgba(0,0,0,0.06)');
  shading.addColorStop(0.55, 'rgba(255,255,255,0)');
  shading.addColorStop(0.9, 'rgba(255,255,255,0.06)');
  shading.addColorStop(1, 'rgba(255,255,255,0.28)');
  return { top, shading, side, danger, dangerSide };
}

function dangerStripes(ctx: CanvasRenderingContext2D, view: TowerView, y0: number, a0: number, a1: number, t: number): void {
  ctx.save();
  topPath(ctx, view, y0, a0, a1);
  ctx.clip();
  ctx.fillStyle = DANGER.stripe;
  ctx.beginPath();
  const step = 0.17;
  const shift = (t * 0.25) % step;
  for (let a = a0 - step * 2 + shift; a < a1 + step; a += step) {
    const p1 = ringPoint(view, y0, a, SPIN.pillarRadius);
    const p2 = ringPoint(view, y0, a + 0.06, SPIN.pillarRadius);
    const p3 = ringPoint(view, y0, a + 0.15, SPIN.ringOuter + 4);
    const p4 = ringPoint(view, y0, a + 0.09, SPIN.ringOuter + 4);
    ctx.moveTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.lineTo(p3[0], p3[1]);
    ctx.lineTo(p4[0], p4[1]);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

export interface RingStyle {
  /** Finish platform: a full ring in the accent color with a checker pattern. */
  finish?: boolean;
  /** 0..1: the ring lights up (e.g. right after a bounce). */
  flash?: number;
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
  const solids = style.finish ? [{ start: 0, size: TAU }] : solidArcs(ring);
  const dangers: Arc[] = style.finish ? [] : [...ring.dangers, ...ring.movers.map((m) => moverArc(m, t))];
  const th = SPIN.ringThickness * view.s;

  // 1) outer walls (only the near side shows them)
  if (half === 'front') {
    ctx.fillStyle = paint.side;
    for (const arc of solids) {
      for (const [a0, a1] of inHalf(arc.start + w, arc.size, half)) {
        sidePath(ctx, view, y0, a0, a1);
        ctx.fill();
      }
    }
    ctx.fillStyle = paint.dangerSide;
    for (const arc of dangers) {
      for (const [a0, a1] of inHalf(arc.start + w, arc.size, half)) {
        sidePath(ctx, view, y0, a0, a1);
        ctx.fill();
      }
    }
    // thin dark line at the bottom edge
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1.5;
    for (const arc of solids) {
      for (const [a0, a1] of inHalf(arc.start + w, arc.size, half)) {
        ctx.beginPath();
        ctx.ellipse(view.cx, y0 + th, SPIN.ringOuter * view.s, SPIN.ringOuter * view.s * TILT, 0, a0, a1);
        ctx.stroke();
      }
    }
  }

  // 2) cut faces at the edges of the gaps, where they face the viewer
  if (!style.finish) {
    ctx.fillStyle = shade(pal.ringSide, -0.2);
    for (const arc of solids) {
      const a = mod(arc.start + w, TAU);
      const b = mod(arc.start + arc.size + w, TAU);
      const inThisHalf = (x: number): boolean => (half === 'front' ? x <= Math.PI : x > Math.PI);
      if (Math.cos(a) < 0 && inThisHalf(a)) {
        capPath(ctx, view, y0, a);
        ctx.fill();
      }
      if (Math.cos(b) > 0 && inThisHalf(b)) {
        capPath(ctx, view, y0, b);
        ctx.fill();
      }
    }
  }

  // 3) top faces
  if (style.finish) {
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
    for (const arc of solids) {
      for (const [a0, a1] of inHalf(arc.start + w, arc.size, half)) {
        topPath(ctx, view, y0, a0, a1);
        ctx.fill();
      }
    }
  }
  // round shading: darker next to the pillar, light at the rim
  ctx.save();
  ctx.translate(view.cx, y0);
  ctx.scale(1, TILT);
  ctx.fillStyle = paint.shading;
  const ri = SPIN.pillarRadius * view.s;
  const ro = SPIN.ringOuter * view.s;
  for (const arc of solids) {
    for (const [a0, a1] of inHalf(arc.start + w, arc.size, half)) {
      ctx.beginPath();
      ctx.arc(0, 0, ro, a0, a1, false);
      ctx.arc(0, 0, ri, a1, a0, true);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  if (half === 'back') {
    // the far side is a little darker
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (const arc of solids) {
      for (const [a0, a1] of inHalf(arc.start + w, arc.size, half)) {
        topPath(ctx, view, y0, a0, a1);
        ctx.fill();
      }
    }
  }

  // 4) danger fields: red-hot with dark stripes and a pulsing glow
  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  for (const arc of dangers) {
    for (const [a0, a1] of inHalf(arc.start + w, arc.size, half)) {
      topPath(ctx, view, y0, a0, a1);
      ctx.fillStyle = paint.danger;
      ctx.fill();
      dangerStripes(ctx, view, y0, a0, a1, t);
      topPath(ctx, view, y0, a0, a1, SPIN.pillarRadius + 6, SPIN.ringOuter - 6);
      ctx.fillStyle = `rgba(255,220,120,${0.12 + pulse * 0.18})`;
      ctx.fill();
    }
    const mid = arcCenter(arc) + w;
    if ((half === 'front') === Math.sin(mid) > 0 && view.s > 0.7) {
      const [gx, gy] = ringPoint(view, y0, mid, (SPIN.ringOuter + SPIN.pillarRadius) / 2);
      drawGlow(ctx, gx, gy, 34 * view.s + pulse * 10, 'rgba(255,70,40,0.35)', 0.6 + pulse * 0.4);
    }
  }

  // 5) bright rim and markings
  ctx.strokeStyle = style.finish ? pal.accent : 'rgba(255,255,255,0.38)';
  ctx.lineWidth = style.finish ? 3 : 1.5;
  for (const arc of solids) {
    for (const [a0, a1] of inHalf(arc.start + w, arc.size, half)) {
      ctx.beginPath();
      ctx.ellipse(view.cx, y0, SPIN.ringOuter * view.s - 1, (SPIN.ringOuter * view.s - 1) * TILT, 0, a0, a1);
      ctx.stroke();
    }
  }
  if (ring.spin !== 0 && !style.finish) {
    // spinning rings get a dashed line in the middle
    ctx.save();
    ctx.setLineDash([6 * view.s, 8 * view.s]);
    ctx.lineDashOffset = -t * 30 * Math.sign(ring.spin);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2.5 * view.s;
    const r = ((SPIN.ringOuter + SPIN.pillarRadius) / 2) * view.s;
    for (const arc of solids) {
      for (const [a0, a1] of inHalf(arc.start + w, arc.size, half)) {
        ctx.beginPath();
        ctx.ellipse(view.cx, y0, r, r * TILT, 0, a0, a1);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  if (style.flash && style.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${style.flash * 0.35})`;
    for (const arc of solids) {
      for (const [a0, a1] of inHalf(arc.start + w, arc.size, half)) {
        topPath(ctx, view, y0, a0, a1);
        ctx.fill();
      }
    }
  }
}

/** The central pillar from screen y top to bottom, with stripes that turn with the tower. */
export function drawPillar(
  ctx: CanvasRenderingContext2D,
  view: TowerView,
  top: number,
  bottom: number,
  rot: number,
  pal: Palette,
  withCap = false,
): void {
  const r = SPIN.pillarRadius * view.s;
  const x0 = view.cx - r;
  const g = ctx.createLinearGradient(x0, 0, x0 + r * 2, 0);
  g.addColorStop(0, shade(pal.pillarSide, -0.35));
  g.addColorStop(0.35, pal.pillar);
  g.addColorStop(0.55, shade(pal.pillar, 0.2));
  g.addColorStop(1, shade(pal.pillarSide, -0.5));
  ctx.fillStyle = g;
  ctx.fillRect(x0, top, r * 2, bottom - top);
  // stripes
  ctx.fillStyle = rgba(shade(pal.pillarSide, -0.3), 0.32);
  ctx.beginPath();
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = mod((i * TAU) / n + rot, TAU);
    const b = a + 0.22;
    if (Math.sin(a) <= 0 && Math.sin(b) <= 0) continue;
    const xa = view.cx + Math.cos(Math.min(Math.PI, a)) * r;
    const xb = view.cx + Math.cos(Math.min(Math.PI, b)) * r;
    ctx.rect(Math.min(xa, xb), top, Math.abs(xb - xa), bottom - top);
  }
  ctx.fill();
  // shiny streak
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(view.cx - r * 0.42, top, r * 0.16, bottom - top);
  if (withCap) {
    const cap = ctx.createLinearGradient(x0, 0, x0 + r * 2, 0);
    cap.addColorStop(0, shade(pal.pillar, -0.1));
    cap.addColorStop(0.5, shade(pal.pillar, 0.35));
    cap.addColorStop(1, shade(pal.pillar, -0.2));
    ctx.fillStyle = cap;
    ctx.beginPath();
    ctx.ellipse(view.cx, top, r, r * TILT, 0, 0, TAU);
    ctx.fill();
  }
}

/** Night sky of a palette with soft light spots that drift past while the camera falls. */
export function drawBackground(ctx: CanvasRenderingContext2D, pal: Palette, camY: number, t: number, w = W, h = H, x = 0, y = 0): void {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, pal.bgTop);
  g.addColorStop(1, pal.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  const big = Math.max(w, h);
  for (let i = 0; i < 4; i++) {
    const span = h + big * 0.8;
    const gy = y + mod(hash(i * 5 + 1) * span - camY * (0.12 + i * 0.05) - t * 6, span) - big * 0.4;
    const gx = x + hash(i * 5 + 2) * w + Math.sin(t * 0.3 + i) * w * 0.06;
    drawGlow(ctx, gx, gy, big * (0.32 + hash(i * 5 + 3) * 0.2), rgba(pal.glow, 0.16));
  }
  // drifting dust: parallax with the camera
  const count = Math.round(34 * (w / W));
  for (let i = 0; i < count; i++) {
    const depth = 0.25 + hash(i * 3 + 7) * 0.6;
    const py = y + mod(hash(i * 3 + 8) * h - camY * depth - t * 10 * depth, h);
    const px = x + hash(i * 3 + 9) * w;
    const a = 0.2 + 0.5 * depth * Math.abs(Math.sin(t * (0.5 + depth) + i));
    drawCircle(ctx, px, py, 0.6 + depth * 1.6, rgba(i % 3 === 0 ? pal.glow : '#ffffff', a));
  }
}

// ------------------------------------------------------------ previews (hub and home card)

const DEMO_RINGS = generateLevel(4).rings.slice(1, 7).map((r, i) => ({ ...r, y: i * SPIN.ringSpacing, spin: 0 }));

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
  drawPillar(ctx, view, topY - 70 * s, bottomY, rot, pal, true);
  list.forEach((r, i) => drawRing(ctx, view, r, ys[i], rot, t, 'front', pal, paint));
  // bouncing ball
  const period = (2 * SPIN.bounceVelocity) / SPIN.gravity;
  const k = mod(t, period) / period;
  const height = 4 * k * (1 - k) * 110 * s;
  const squash = k < 0.08 ? (1 - k / 0.08) * 0.6 : k > 0.94 ? ((k - 0.94) / 0.06) * 0.4 : -0.15 * Math.sin(k * Math.PI);
  const contact = topY + SPIN.ballPath * s * TILT;
  const r = SPIN.ballRadius * s * 1.15;
  ctx.fillStyle = `rgba(0,0,0,${0.35 - height / (110 * s) * 0.2})`;
  ctx.beginPath();
  ctx.ellipse(cx, contact, r * (1 - height / (300 * s)), r * 0.3, 0, 0, TAU);
  ctx.fill();
  drawBall(ctx, ballId, cx, contact - height - r * (1 - Math.max(0, squash) * 0.3), r, t, -rot, squash);
}
