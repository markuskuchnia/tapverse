/** The goal with a net that bulges when the ball goes in. */
import { KICK } from '../config';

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
