/** The goal with a net that bulges when the ball goes in. */
import { KICK } from '../config';
import { NEAR, kAt, project, thickSeg, type View } from './view';

const HG = 58;
const HB = 44;

export interface Bulge {
  /** World x of the impact. */
  x: number;
  /** 0..1, fades out. */
  amount: number;
  age: number;
}

function netOffset(b: Bulge | null, x: number, h: number, maxH: number): number {
  if (!b || b.amount <= 0) return 0;
  const dx = (x - b.x) / 34;
  const fall = Math.exp(-dx * dx);
  const prof = Math.sin(Math.min(1, h / maxH) * Math.PI) * 0.6 + 0.4 * (1 - h / maxH);
  const wob = Math.cos(b.age * 22) * Math.exp(-b.age * 4);
  return -b.amount * 22 * fall * prof * (0.75 + 0.25 * wob);
}

function frameColor(world: number): string {
  return world === 5 ? '#e9fbff' : '#ffffff';
}

/** Back of the goal: back frame and back net (drawn before the ball in the net). */
export function drawGoalBack(ctx: CanvasRenderingContext2D, gx: number, gw: number, camY: number, bulge: Bulge | null, world: number): void {
  const gl = gx - gw / 2;
  const gr = gx + gw / 2;
  const by = -KICK.goalDepth - camY;
  ctx.save();
  // ground shadow inside the goal
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(gl, by, gw, KICK.goalDepth);
  // back net
  ctx.strokeStyle = world === 5 ? 'rgba(160,240,255,0.55)' : 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = gl; x <= gr + 0.1; x += 7) {
    for (let h = 0; h <= HB; h += 4) {
      const y = by - h + netOffset(bulge, x, h, HB);
      if (h === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }
  for (let h = 0; h <= HB; h += 6) {
    for (let x = gl; x <= gr + 0.1; x += 3.5) {
      const y = by - h + netOffset(bulge, x, h, HB);
      if (x === gl) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
  // back frame
  ctx.strokeStyle = 'rgba(200,210,220,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(gl, by);
  ctx.lineTo(gl, by - HB);
  ctx.lineTo(gr, by - HB);
  ctx.lineTo(gr, by);
  ctx.stroke();
  ctx.restore();
}

/** Front of the goal: posts, crossbar, roof and side nets (drawn after the ball in the net). */
export function drawGoalFront(ctx: CanvasRenderingContext2D, gx: number, gw: number, camY: number, bulge: Bulge | null, world: number, t: number): void {
  const gl = gx - gw / 2;
  const gr = gx + gw / 2;
  const fy = -camY;
  const by = -KICK.goalDepth - camY;
  ctx.save();
  ctx.strokeStyle = world === 5 ? 'rgba(160,240,255,0.45)' : 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  // roof net: from the crossbar back to the top of the back frame
  ctx.beginPath();
  for (let x = gl; x <= gr + 0.1; x += 7) {
    const o = netOffset(bulge, x, HB, HB) * 0.6;
    ctx.moveTo(x, fy - HG);
    ctx.lineTo(x, by - HB + o);
  }
  for (let k = 0; k <= 1; k += 0.25) {
    ctx.moveTo(gl, fy - HG + (by - HB - (fy - HG)) * k);
    ctx.lineTo(gr, fy - HG + (by - HB - (fy - HG)) * k);
  }
  // side nets
  for (const x of [gl, gr]) {
    for (let k = 0; k <= 1.001; k += 0.2) {
      const y = fy + (by - fy) * k;
      const top = fy - HG + (by - HB - (fy - HG)) * k;
      ctx.moveTo(x, y);
      ctx.lineTo(x, top);
    }
    for (let h = 0; h <= 1; h += 0.2) {
      ctx.moveTo(x, fy - HG * h);
      ctx.lineTo(x, by - HB * h);
    }
  }
  ctx.stroke();
  // posts and crossbar with a little shading
  const col = frameColor(world);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(gl + 2, fy + 2);
  ctx.lineTo(gl + 2, fy - HG + 2);
  ctx.lineTo(gr + 2, fy - HG + 2);
  ctx.lineTo(gr + 2, fy + 2);
  ctx.stroke();
  ctx.strokeStyle = col;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(gl, fy);
  ctx.lineTo(gl, fy - HG);
  ctx.lineTo(gr, fy - HG);
  ctx.lineTo(gr, fy);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160,175,190,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gl + 1.8, fy);
  ctx.lineTo(gl + 1.8, fy - HG + 2);
  ctx.moveTo(gr + 1.8, fy);
  ctx.lineTo(gr + 1.8, fy - HG + 2);
  ctx.stroke();
  if (world === 5) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(80,240,255,${0.35 + 0.15 * Math.sin(t * 4)})`;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(gl, fy);
    ctx.lineTo(gl, fy - HG);
    ctx.lineTo(gr, fy - HG);
    ctx.lineTo(gr, fy);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- seen from the camera behind the ball

/** Crossbar and back frame heights in the camera view (world px). */
export const GOAL_H = 70;
const BACK_H3 = 52;

function line3(ctx: CanvasRenderingContext2D, v: View, pts: ReadonlyArray<readonly [number, number, number]>): void {
  pts.forEach((p, i) => {
    const q = project(v, p[0], p[1], p[2]);
    if (i === 0) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
  });
}

/** Back net, back frame and the ground inside the goal (before the ball in the net). */
export function drawGoalBack3D(ctx: CanvasRenderingContext2D, v: View, gx: number, gw: number, bulge: Bulge | null, world: number): void {
  const gl = gx - gw / 2;
  const gr = gx + gw / 2;
  const by = -KICK.goalDepth;
  if (v.y - by < NEAR) return;
  ctx.save();
  // ground shadow inside the goal
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  line3(ctx, v, [[gl, 0, 0], [gr, 0, 0], [gr, by, 0], [gl, by, 0]]);
  ctx.fill();
  const k = kAt(v, by);
  ctx.strokeStyle = world === 5 ? 'rgba(160,240,255,0.6)' : 'rgba(255,255,255,0.6)';
  ctx.lineWidth = Math.max(0.5, 0.7 * k);
  ctx.beginPath();
  for (let x = gl; x <= gr + 0.1; x += 6) {
    for (let h = 0; h <= BACK_H3; h += 4) {
      const q = project(v, x, by + netOffset(bulge, x, h, BACK_H3), h);
      if (h === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    }
  }
  for (let h = 0; h <= BACK_H3; h += 5) {
    for (let x = gl; x <= gr + 0.1; x += 3) {
      const q = project(v, x, by + netOffset(bulge, x, h, BACK_H3), h);
      if (x === gl) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    }
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(200,210,220,0.95)';
  ctx.lineWidth = Math.max(1, 2.4 * k);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  line3(ctx, v, [[gl, by, 0], [gl, by, BACK_H3], [gr, by, BACK_H3], [gr, by, 0]]);
  // ground bars back to the posts
  line3(ctx, v, [[gl, 0, 0], [gl, by, 0], [gr, by, 0], [gr, 0, 0]]);
  ctx.stroke();
  ctx.restore();
}

/** Side nets, roof net, posts and crossbar (after the ball in the net). */
export function drawGoalFront3D(ctx: CanvasRenderingContext2D, v: View, gx: number, gw: number, bulge: Bulge | null, world: number, t: number): void {
  const gl = gx - gw / 2;
  const gr = gx + gw / 2;
  const by = -KICK.goalDepth;
  if (v.y < NEAR) return;
  const k = kAt(v, 0);
  ctx.save();
  ctx.strokeStyle = world === 5 ? 'rgba(160,240,255,0.5)' : 'rgba(255,255,255,0.5)';
  ctx.lineWidth = Math.max(0.5, 0.7 * k);
  ctx.beginPath();
  // roof net from the crossbar to the back frame
  for (let x = gl; x <= gr + 0.1; x += 6) {
    const o = netOffset(bulge, x, BACK_H3, BACK_H3) * 0.6;
    line3(ctx, v, [[x, 0, GOAL_H], [x, by + o, BACK_H3]]);
  }
  for (let f = 0; f <= 1.001; f += 0.2) line3(ctx, v, [[gl, by * f, GOAL_H + (BACK_H3 - GOAL_H) * f], [gr, by * f, GOAL_H + (BACK_H3 - GOAL_H) * f]]);
  // side nets
  for (const x of [gl, gr]) {
    for (let f = 0; f <= 1.001; f += 0.2) line3(ctx, v, [[x, by * f, 0], [x, by * f, GOAL_H + (BACK_H3 - GOAL_H) * f]]);
    for (let f = 0; f <= 1.001; f += 0.125) line3(ctx, v, [[x, 0, GOAL_H * f], [x, by, BACK_H3 * f]]);
  }
  ctx.stroke();
  // posts and crossbar: round white tubes with a shaded side
  const col = frameColor(world);
  const r = 3.2 * k;
  const pl = project(v, gl, 0, 0);
  const plt = project(v, gl, 0, GOAL_H);
  const pr = project(v, gr, 0, 0);
  const prt = project(v, gr, 0, GOAL_H);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(pl.x, pl.y, r * 1.6, r * 0.6, 0, 0, Math.PI * 2);
  ctx.ellipse(pr.x, pr.y, r * 1.6, r * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = col;
  thickSeg(ctx, pl.x, pl.y, plt.x, plt.y, r * 2, r * 2);
  ctx.fill();
  thickSeg(ctx, pr.x, pr.y, prt.x, prt.y, r * 2, r * 2);
  ctx.fill();
  thickSeg(ctx, plt.x, plt.y, prt.x, prt.y, r * 2, r * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(150,165,185,0.75)';
  ctx.fillRect(pl.x + r * 0.2, plt.y, r * 0.8, pl.y - plt.y);
  ctx.fillRect(pr.x + r * 0.2, prt.y, r * 0.8, pr.y - prt.y);
  ctx.fillRect(plt.x, plt.y + r * 0.2, prt.x - plt.x, r * 0.8);
  if (world === 5) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(80,240,255,${0.35 + 0.15 * Math.sin(t * 4)})`;
    ctx.lineWidth = r * 4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pl.x, pl.y);
    ctx.lineTo(plt.x, plt.y);
    ctx.lineTo(prt.x, prt.y);
    ctx.lineTo(pr.x, pr.y);
    ctx.stroke();
  }
  ctx.restore();
}
