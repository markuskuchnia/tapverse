/** A small animated street scene for the hub and the home screen tile. */
import { shade } from '../../core/color';
import { hash, mod } from '../../core/math';
import { drawCircle, drawCoin, fillRoundRect } from '../../core/ui';
import type { Box } from '../types';
import { drawRunner } from './runners';

interface PreviewOptions {
  runner: string;
  /** Runner seen from behind and switching lanes (tile), or from the front (hub). */
  facing: 'back' | 'front';
  /** Height of the runner relative to the box height. */
  runnerScale: number;
}

const HOUSE_COLORS = ['#ff8a73', '#ffd166', '#7fdcc0', '#8ecbff', '#f7f2e8', '#ffb3c7'];

export function drawStreetPreview(ctx: CanvasRenderingContext2D, box: Box, t: number, o: PreviewOptions): void {
  const { x, y, w, h } = box;
  const hy = y + h * 0.36;
  const cx = x + w / 2;
  // sky
  const sky = ctx.createLinearGradient(0, y, 0, hy);
  sky.addColorStop(0, '#2f9cf5');
  sky.addColorStop(1, '#d9f3ff');
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, hy - y + 1);
  drawCircle(ctx, x + w * 0.8, y + h * 0.12, h * 0.07, '#fffbe6');
  // sea on the horizon
  ctx.fillStyle = '#3f9fd6';
  ctx.fillRect(x, hy - h * 0.03, w, h);
  // perspective helpers: depth d in 0 (horizon) .. 1 (bottom)
  const yAt = (d: number) => hy + (y + h - hy) * d;
  const halfAt = (d: number, half: number) => half * d;
  const roadHalf = w * 0.62;
  const walkHalf = w * 0.95;
  // sidewalks and road
  const trap = (half: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - 1, hy);
    ctx.lineTo(cx + 1, hy);
    ctx.lineTo(cx + half, y + h);
    ctx.lineTo(cx - half, y + h);
    ctx.closePath();
    ctx.fill();
  };
  trap(walkHalf, '#e6d9bf');
  trap(roadHalf, '#a39d92');
  // houses on both sides, moving towards the viewer
  const speed = o.facing === 'back' ? 0.35 : -0.25;
  for (let i = 0; i < 7; i++) {
    const k = mod(i / 7 + t * speed, 1);
    const d = k * k;
    for (const side of [-1, 1]) {
      const near = Math.min(1.3, d * 1.15 + 0.02);
      const hx = cx + side * halfAt(near, walkHalf);
      const top = yAt(near) - (h * 0.9) * near * (0.55 + hash(i * 3 + side) * 0.4);
      const bw = w * 0.5 * near;
      const color = HOUSE_COLORS[(i * 2 + (side > 0 ? 1 : 0)) % HOUSE_COLORS.length];
      const left = side < 0 ? hx - bw : hx;
      ctx.fillStyle = shade(color, -0.12);
      ctx.fillRect(left, top, bw, yAt(near) - top);
      ctx.fillStyle = '#2c4a63';
      const ww = bw * 0.16;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          ctx.fillRect(left + bw * (0.12 + c * 0.3), top + (yAt(near) - top) * (0.12 + r * 0.28), ww, (yAt(near) - top) * 0.14);
        }
      }
    }
  }
  // cross lines on the road
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 9; i++) {
    const k = mod(i / 9 + t * speed * 1.4, 1);
    const d = k * k;
    const yy = yAt(d);
    ctx.fillRect(cx - halfAt(d, roadHalf), yy, halfAt(d, roadHalf) * 2, Math.max(0.5, d * h * 0.02));
  }
  // rails
  ctx.strokeStyle = '#e8edf2';
  ctx.lineWidth = Math.max(0.6, h * 0.008);
  ctx.beginPath();
  for (const lane of [-1, 0, 1]) {
    for (const off of [-0.17, 0.17]) {
      const f = (lane * 0.62 + off) * 0.62;
      ctx.moveTo(cx, hy);
      ctx.lineTo(cx + f * roadHalf * 1.6, y + h);
    }
  }
  ctx.stroke();
  // coins coming closer in the lane the runner will take
  const lanePos = (lane: number, d: number) => cx + lane * roadHalf * 0.62 * d;
  const runLane = o.facing === 'back' ? [0, 1, 0, -1][Math.floor(t / 1.6) % 4] : 0;
  for (let i = 0; i < 4; i++) {
    const k = mod(i / 4 + t * speed * 1.4, 1);
    const d = k * k;
    if (d < 0.05) continue;
    drawCoin(ctx, lanePos(runLane, d), yAt(d) - h * 0.12 * d, Math.max(1, h * 0.06 * d), t + i, 'silver');
  }
  // a tram in another lane
  const tramLane = runLane === -1 ? 1 : -1;
  const tk = mod(t * speed * 0.9, 1);
  const td = tk * tk;
  if (td > 0.04) {
    const tw = roadHalf * 0.5 * td;
    const th = h * 0.55 * td;
    const tx = lanePos(tramLane, td);
    fillRoundRect(ctx, tx - tw / 2, yAt(td) - th, tw, th, tw * 0.15, '#f4ead2');
    ctx.fillStyle = '#e2402c';
    ctx.fillRect(tx - tw / 2, yAt(td) - th * 0.4, tw, th * 0.08);
    fillRoundRect(ctx, tx - tw * 0.4, yAt(td) - th * 0.82, tw * 0.8, th * 0.3, tw * 0.05, '#26445e');
  }
  // the runner
  const rh = h * o.runnerScale;
  if (o.facing === 'back') {
    const prevLane = [0, 1, 0, -1][(Math.floor(t / 1.6) + 3) % 4];
    const k = Math.min(1, (t % 1.6) / 0.18);
    const lane = prevLane + (runLane - prevLane) * (k * k * (3 - 2 * k));
    const rx = lanePos(lane, 0.92);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(rx, y + h * 0.95, rh * 0.26, rh * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    drawRunner(ctx, o.runner, rx, y + h * 0.95, rh, { phase: t * 14, pose: 'run', facing: 'back', lean: (runLane - prevLane) * Math.sin(k * Math.PI) * 0.8, t });
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, y + h * 0.93, rh * 0.28, rh * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
    drawRunner(ctx, o.runner, cx, y + h * 0.93, rh, { phase: t * 11, pose: 'run', facing: 'front', t });
  }
}
