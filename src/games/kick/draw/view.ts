/**
 * The camera behind the ball: a simple perspective projection of the flat 2D world.
 * World x goes right, world y goes towards the start (the camera looks towards -y, the goal),
 * z is height above the ground. Screen x = centre + (x - cam x) * k, screen y = horizon + (cam height - z) * k,
 * with k = focal / distance ahead of the camera.
 */
import { W } from '../../../core/ui';
import { KICK } from '../config';

export interface View {
  /** Camera position on the ground plane (world px). */
  x: number;
  y: number;
  /** Camera height (world px). */
  h: number;
  /** Focal length (logical px). */
  f: number;
  /** Screen row of the horizon. */
  hy: number;
}

/** Nothing closer than this to the camera is drawn. */
export const NEAR = 22;

export function makeView(x: number, y: number, h: number = KICK.camHeight, f: number = KICK.camFocal, hy: number = KICK.horizonY): View {
  return { x, y, h, f, hy };
}

/** Distance ahead of the camera. */
export function dist(v: View, y: number): number {
  return v.y - y;
}

/** Screen px per world px at world y. */
export function kAt(v: View, y: number): number {
  return v.f / Math.max(NEAR, v.y - y);
}

export function sx(v: View, x: number, y: number): number {
  return W / 2 + (x - v.x) * kAt(v, y);
}

export function sy(v: View, y: number, z = 0): number {
  return v.hy + (v.h - z) * kAt(v, y);
}

/** World y of the ground seen at a screen row below the horizon. */
export function groundY(v: View, row: number): number {
  return v.y - (v.h * v.f) / Math.max(0.01, row - v.hy);
}

export interface Pt {
  x: number;
  y: number;
}

export function project(v: View, x: number, y: number, z = 0): Pt {
  const k = kAt(v, y);
  return { x: W / 2 + (x - v.x) * k, y: v.hy + (v.h - z) * k };
}

/** Clips a world segment on the ground to the part in front of the near plane; null if all behind. */
export function clipNear(v: View, x0: number, y0: number, x1: number, y1: number): [number, number, number, number] | null {
  const lim = v.y - NEAR;
  if (y0 > lim && y1 > lim) return null;
  if (y0 > lim) {
    const t = (lim - y0) / (y1 - y0);
    x0 += (x1 - x0) * t;
    y0 = lim;
  } else if (y1 > lim) {
    const t = (lim - y1) / (y0 - y1);
    x1 += (x0 - x1) * t;
    y1 = lim;
  }
  return [x0, y0, x1, y1];
}

/** Fills a quad of four world points (x, y, z), clipped at the near plane by a small step. */
export function fillQuad(ctx: CanvasRenderingContext2D, v: View, pts: ReadonlyArray<readonly [number, number, number]>, fill: string | CanvasGradient): void {
  const lim = v.y - NEAR;
  if (pts.every((p) => p[1] > lim)) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const y = Math.min(p[1], lim);
    const q = project(v, p[0], y, p[2]);
    if (i === 0) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
  });
  ctx.closePath();
  ctx.fill();
}

/** A painted line on the ground of world width w (stays a band, thinner far away). */
export function groundLine(ctx: CanvasRenderingContext2D, v: View, x0: number, y0: number, x1: number, y1: number, w: number): void {
  const c = clipNear(v, x0, y0, x1, y1);
  if (!c) return;
  const [ax, ay, bx, by] = c;
  const dx = bx - ax;
  const dy = by - ay;
  const l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * (w / 2);
  const ny = (dx / l) * (w / 2);
  const p1 = project(v, ax + nx, ay + ny);
  const p2 = project(v, bx + nx, by + ny);
  const p3 = project(v, bx - nx, by - ny);
  const p4 = project(v, ax - nx, ay - ny);
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.lineTo(p3.x, p3.y);
  ctx.lineTo(p4.x, p4.y);
  ctx.closePath();
}

/** The camera for a ball position: behind and above it, following sideways in part. */
export function followView(ballX: number, ballY: number): View {
  const mid = (KICK.fieldL + KICK.fieldR) / 2;
  return makeView(mid + (ballX - mid) * KICK.camFollowX, ballY + KICK.camBack);
}

/** How flat a ground circle looks at world y (screen height / screen width). */
export function flatness(v: View, y: number): number {
  return Math.min(1, v.h / Math.max(NEAR, v.y - y));
}

/** Is world y in front of the near plane? */
export function inFront(v: View, y: number): boolean {
  return v.y - y > NEAR;
}

/** A tapered thick segment between two screen points (round ends), for logs, beams and posts. */
export function thickSeg(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, wa: number, wb: number): void {
  const dx = bx - ax;
  const dy = by - ay;
  const l = Math.hypot(dx, dy) || 0.001;
  const nx = -dy / l;
  const ny = dx / l;
  const an = Math.atan2(ny, nx);
  ctx.beginPath();
  ctx.moveTo(ax + (nx * wa) / 2, ay + (ny * wa) / 2);
  ctx.lineTo(bx + (nx * wb) / 2, by + (ny * wb) / 2);
  ctx.arc(bx, by, wb / 2, an, an - Math.PI, true);
  ctx.lineTo(ax - (nx * wa) / 2, ay - (ny * wa) / 2);
  ctx.arc(ax, ay, wa / 2, an + Math.PI, an, true);
  ctx.closePath();
}
