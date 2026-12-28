/** Animated mini scene for the home tile and the hub: dribble, two ankle breaks, goal. */
import type { Box } from '../types';
import { IDENTITY, drawBall, rotate } from './balls';
import { drawDefender, drawKeeper } from './draw/people';
import { drawGoalBack, drawGoalFront } from './draw/goal';

/** Virtual size of the scene; it is scaled to cover the box. */
const VW = 200;
const VH = 170;
const CYCLE = 3.4;

const PATH: Array<[number, number]> = [
  [100, 168],
  [96, 140],
  [76, 124],
  [94, 104],
  [130, 92],
  [122, 76],
  [96, 70],
];

function along(k: number): [number, number] {
  const n = PATH.length - 1;
  const f = Math.max(0, Math.min(0.9999, k)) * n;
  const i = Math.floor(f);
  const u = f - i;
  const s = u * u * (3 - 2 * u);
  const [ax, ay] = PATH[i];
  const [bx, by] = PATH[i + 1];
  return [ax + (bx - ax) * s, ay + (by - ay) * s];
}

export function drawKickPreview(ctx: CanvasRenderingContext2D, box: Box, t: number, ballId: string, world = 0): void {
  const s = Math.max(box.w / VW, box.h / VH);
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  ctx.translate(box.x + (box.w - VW * s) / 2, box.y + (box.h - VH * s) / 2);
  ctx.scale(s, s);
  // grass stripes and lines
  const stripes = world === 5 ? ['#1a1438', '#17122f'] : ['#4fb446', '#46a73f'];
  for (let y = -40; y < VH + 20; y += 20) {
    ctx.fillStyle = Math.floor((y + 40) / 20) % 2 ? stripes[0] : stripes[1];
    ctx.fillRect(-20, y, VW + 40, 20);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-10, 40);
  ctx.lineTo(VW + 10, 40);
  ctx.rect(48, 40, 104, 44);
  ctx.moveTo(130, 140);
  ctx.arc(100, 140, 30, 0, Math.PI * 2);
  ctx.stroke();
  // crowd strip
  ctx.fillStyle = '#26364d';
  ctx.fillRect(-20, -30, VW + 40, 44);
  for (let i = 0; i < 26; i++) {
    const x = i * 8 + 2;
    const jump = Math.max(0, Math.sin(t * 10 + i)) * (t % CYCLE > 1.9 ? 3 : 0.6);
    ctx.fillStyle = ['#e8303a', '#ffd21f', '#3fb0ff', '#ffffff', '#7ee04f'][i % 5];
    ctx.fillRect(x - 3, 4 - jump, 6, 7);
    ctx.fillStyle = '#f2c29b';
    ctx.beginPath();
    ctx.arc(x, 1 - jump, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#1e5fbf';
  ctx.fillRect(-20, 12, VW + 40, 6);

  const c = t % CYCLE;
  const run = Math.min(1, c / 1.5);
  let [bx, by] = along(run);
  let z = 0;
  const shotT = c - 1.55;
  const goalX = 92;
  if (shotT > 0) {
    const k = Math.min(1, shotT / 0.28);
    bx = 96 + (goalX - 96) * k;
    by = 70 + (30 - 70) * k;
    z = Math.sin(k * Math.PI) * 6;
    if (k >= 1) {
      by = 30 - Math.min(6, (shotT - 0.28) * 30);
      z = 0;
    }
  }
  const net = shotT > 0.28 ? { x: goalX, amount: Math.max(0, 1 - (shotT - 0.28) * 1.2), age: shotT - 0.28 } : null;
  // goal (0 = goal line at y 40); the goal helpers draw at world y 0 minus camY
  const camY = -40;
  ctx.save();
  ctx.translate(100, 0);
  ctx.scale(0.62, 0.62);
  ctx.translate(-100, 40 / 0.62 - 40);
  drawGoalBack(ctx, 100, 120, camY, net ? { ...net, x: 100 + (net.x - 100) / 0.62 } : null, world);
  ctx.restore();
  // defenders: one lunges and falls, then the second
  const d1 = c > 0.55 ? 'down' : c > 0.35 ? 'windup' : 'idle';
  const d2 = c > 1.05 ? 'down' : c > 0.85 ? 'alert' : 'idle';
  const fig = (x: number, y: number, pose: 'idle' | 'down' | 'windup' | 'alert', st: number, seed: number, face: number): void =>
    drawDefender(ctx, { x, y, s: 0.62, face, pose, walk: 0, t, st, seed, world, boss: false });
  const items: Array<{ y: number; d: () => void }> = [
    { y: 120, d: () => fig(102, 120, d1, d1 === 'down' ? c - 0.55 : c - 0.35, 3, Math.atan2(by - 120, bx - 102)) },
    { y: 84, d: () => fig(104, 84, d2, d2 === 'down' ? c - 1.05 : c - 0.85, 8, Math.atan2(by - 84, bx - 104)) },
    {
      y: 48,
      d: () => {
        const kx = 100 + Math.sin(t * 2) * 6 + (shotT > 0.1 ? Math.min(1, (shotT - 0.1) / 0.2) * 14 : 0);
        ctx.save();
        ctx.translate(kx, 46);
        ctx.scale(0.62, 0.62);
        drawKeeper(ctx, 0, 0, shotT > 0.12 ? 'dive' : 'track', 1, Math.max(0, shotT - 0.12), t, 0);
        ctx.restore();
      },
    },
    {
      y: by,
      d: () => {
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(bx + 1, by + 1, 5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        const m = rotate(IDENTITY, 1, 0, 0, -t * 9);
        drawBall(ctx, ballId, bx, by - 5 - z, 5, m, t);
      },
    },
    {
      y: 40.5,
      d: () => {
        ctx.save();
        ctx.translate(100, 0);
        ctx.scale(0.62, 0.62);
        ctx.translate(-100, 40 / 0.62 - 40);
        drawGoalFront(ctx, 100, 120, camY, null, world, t);
        ctx.restore();
      },
    },
  ];
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.d();
  if (shotT > 0.3) {
    const k = Math.min(1, (shotT - 0.3) / 0.15);
    ctx.save();
    ctx.font = `900 ${Math.round(22 * k)}px ui-rounded, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(20,10,30,0.8)';
    ctx.strokeText('TOR!', 100, 100);
    ctx.fillStyle = '#ffe14d';
    ctx.fillText('TOR!', 100, 100);
    ctx.restore();
  }
  ctx.restore();
}
