/** Animated mini scene for the home tile and the hub: dribble, two ankle breaks, goal, seen from behind the ball. */
import type { Box } from '../types';
import { IDENTITY, drawBall, rotate } from './balls';
import { drawBackdrop3D } from './draw/backdrop';
import { drawGoalBack3D, drawGoalFront3D } from './draw/goal';
import { PALETTES } from './draw/palette';
import { drawDizzy, drawFigure, drawKeeperFigure, lookFor, type Pose } from './draw/people';
import { NEAR, flatness, kAt, makeView, project, type View } from './draw/view';

/** Virtual size of the scene (game coordinates); it is scaled to cover the box. */
const VW = 450;
const VH = 380;
const CYCLE = 3.4;
const GOAL_X = 225;
const GOAL_W = 150;

/** Ball path in world coordinates (goal line at y 0). */
const PATH: Array<[number, number]> = [
  [225, 420],
  [218, 360],
  [185, 300],
  [215, 250],
  [270, 205],
  [262, 160],
  [238, 130],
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

function quad(ctx: CanvasRenderingContext2D, v: View, x0: number, y0: number, x1: number, y1: number): void {
  const lim = v.y - NEAR;
  const a = project(v, x0, Math.min(y0, lim));
  const b = project(v, x1, Math.min(y0, lim));
  const c = project(v, x1, Math.min(y1, lim));
  const d = project(v, x0, Math.min(y1, lim));
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
}

export function drawKickPreview(ctx: CanvasRenderingContext2D, box: Box, t: number, ballId: string, world = 0): void {
  const s = Math.max(box.w / VW, box.h / VH);
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  ctx.translate(box.x + (box.w - VW * s) / 2, box.y + (box.h - VH * s) / 2);
  ctx.scale(s, s);

  const c = t % CYCLE;
  let [bx, by] = along(Math.min(1, c / 1.5));
  let z = 0;
  const shotT = c - 1.55;
  const aimX = GOAL_X - 40;
  if (shotT > 0) {
    const k = Math.min(1, shotT / 0.3);
    bx = 238 + (aimX - 238) * k;
    by = 130 - (130 + 18) * k;
    z = Math.sin(k * Math.PI) * 16 + k * 22;
    if (k >= 1) {
      by = -18 - Math.min(10, (shotT - 0.3) * 40);
      z = Math.max(0, 22 - (shotT - 0.3) * 60);
    }
  }
  const camY = Math.max(215, Math.min(420, by + 110) + (shotT > 0 ? 0 : 0));
  const v = makeView(225 + (Math.min(260, bx) - 225) * 0.6, shotT > 0 ? 240 : camY, 105, 260, 112);
  const pal = PALETTES[world];

  // sky, stand and the field in perspective
  const sky = ctx.createLinearGradient(0, 0, 0, v.hy);
  sky.addColorStop(0, pal.sky[0]);
  sky.addColorStop(1, pal.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(-10, -10, VW + 20, v.hy + 20);
  ctx.fillStyle = pal.outside;
  ctx.fillRect(-10, v.hy, VW + 20, VH - v.hy + 10);
  drawBackdrop3D(ctx, v, world, t, shotT > 0.3 ? 1 : 0.2);
  for (let y = -80; y < v.y - NEAR; y += 50) {
    ctx.fillStyle = Math.floor((y + 4000) / 50) % 2 === 0 ? pal.fieldA : pal.fieldB;
    ctx.beginPath();
    quad(ctx, v, 22, y, 428, y + 50.5);
    ctx.fill();
  }
  ctx.fillStyle = pal.line;
  ctx.beginPath();
  quad(ctx, v, 22, -1.5, 428, 1.5);
  quad(ctx, v, GOAL_X - 110, 88.5, GOAL_X + 110, 91.5);
  quad(ctx, v, GOAL_X - 111.5, 0, GOAL_X - 108.5, 90);
  quad(ctx, v, GOAL_X + 108.5, 0, GOAL_X + 111.5, 90);
  quad(ctx, v, GOAL_X - 50, 38.5, GOAL_X + 50, 41.5);
  quad(ctx, v, GOAL_X - 51.5, 0, GOAL_X - 48.5, 40);
  quad(ctx, v, GOAL_X + 48.5, 0, GOAL_X + 51.5, 40);
  ctx.fill();

  const net = shotT > 0.3 ? { x: aimX, amount: Math.max(0, 1 - (shotT - 0.3) * 1.2), age: shotT - 0.3 } : null;
  // defenders: one lunges and falls, then the second
  const d1: Pose = c > 0.75 ? 'down' : c > 0.5 ? 'windup' : 'idle';
  const d2: Pose = c > 1.25 ? 'down' : c > 1.0 ? 'alert' : 'idle';
  const fig = (x: number, y: number, pose: Pose, st: number, seed: number): void => {
    if (y > v.y - NEAR) return;
    const k = kAt(v, y);
    const q = project(v, x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(q.x, q.y, 16 * k, 16 * k * flatness(v, y), 0, 0, Math.PI * 2);
    ctx.fill();
    drawFigure(ctx, { x: q.x, y: q.y, scale: k * 1.05, look: lookFor(world, seed, 'def'), pose, facing: 'front', mirror: false, phase: 0, st, t, alpha: 1 });
    if (pose === 'down') drawDizzy(ctx, q.x, q.y - 34 * k, k, t);
  };
  const items: Array<{ y: number; d: () => void }> = [
    { y: 290, d: () => fig(205, 290, d1, d1 === 'down' ? c - 0.75 : c - 0.5, 3) },
    { y: 190, d: () => fig(240, 190, d2, d2 === 'down' ? c - 1.25 : c - 1.0, 8) },
    { y: -35, d: () => drawGoalBack3D(ctx, v, GOAL_X, GOAL_W, net, world) },
    {
      y: 6,
      d: () => {
        const kx = GOAL_X + Math.sin(t * 2) * 8 + (shotT > 0.1 ? Math.min(1, (shotT - 0.1) / 0.2) * 40 : 0);
        const k = kAt(v, 6);
        const q = project(v, kx, 6);
        drawKeeperFigure(ctx, q.x, q.y, k * 1.08, lookFor(world, 0, 'keeper'), shotT > 0.12 ? 'dive' : 'ready', 1, t, Math.max(0, shotT - 0.12));
      },
    },
    {
      y: by,
      d: () => {
        if (by > v.y - NEAR) return;
        const k = kAt(v, by);
        const g = project(v, bx, by);
        const q = project(v, bx, by, z + 9);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(g.x, g.y, 9 * k, 9 * k * flatness(v, by), 0, 0, Math.PI * 2);
        ctx.fill();
        drawBall(ctx, ballId, q.x, q.y, 9 * k, rotate(IDENTITY, 1, 0, 0, -t * 9), t);
      },
    },
    { y: 0.5, d: () => drawGoalFront3D(ctx, v, GOAL_X, GOAL_W, net, world, t) },
  ];
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.d();
  if (shotT > 0.32) {
    const k = Math.min(1, (shotT - 0.32) / 0.15);
    ctx.save();
    ctx.font = `900 ${Math.round(64 * k)}px ui-rounded, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(20,10,30,0.8)';
    ctx.strokeText('TOR!', VW / 2, VH * 0.62);
    ctx.fillStyle = '#ffe14d';
    ctx.fillText('TOR!', VW / 2, VH * 0.62);
    ctx.restore();
  }
  ctx.restore();
}
