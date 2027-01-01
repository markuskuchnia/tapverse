/**
 * A short demo loop for the home tile and the hub: the real physics with three taps,
 * ending in a swish. Recorded once, then replayed.
 */
import type { Box } from '../types';
import { drawBall, findBall } from './balls';
import { SLAM } from './config';
import { ZONES, drawCourt, drawHoopBack, drawHoopFront } from './court';
import { newRun, rimY, stepRun, type Hoop } from './logic';

/** Taps (in steps of 1/120 s) that swish the first hoop of the demo run. */
export const DEMO_TAPS = [0, 24];
const DEMO_STEPS = 270;

interface Demo {
  frames: Array<{ x: number; y: number; rot: number }>;
  hoop: Hoop;
  ry: number;
  /** Frame of the dunk, -1 if none. */
  dunk: number;
}

let demo: Demo | null = null;

export function demoPath(): Demo {
  if (demo) return demo;
  const run = newRun(7);
  run.hoop.coin = null;
  run.hoop.baseY = 580;
  const hoop = { ...run.hoop };
  const frames: Demo['frames'] = [];
  let dunk = -1;
  for (let i = 0; i < DEMO_STEPS; i++) {
    const events = stepRun(run, 1 / 120, DEMO_TAPS.includes(i));
    if (dunk < 0 && events.some((e) => e.kind === 'dunk')) dunk = frames.length;
    frames.push({ x: run.ball.x, y: run.ball.y, rot: run.ball.rot });
  }
  demo = { frames, hoop, ry: rimY(hoop, 0), dunk };
  return demo;
}

/**
 * Draws the demo into box: the part of the court around the hoop (world rect
 * view = x, y, w, h), scaled to fit. ballId = the chosen ball.
 */
export function drawDemo(ctx: CanvasRenderingContext2D, box: Box, t: number, ballId: string, zone = 0, view = { x: 20, y: 400, w: 430, h: 380 }): void {
  const d = demoPath();
  const s = Math.max(box.w / view.w, box.h / view.h);
  const loop = d.frames.length / 120 + 0.5;
  const lt = t % loop;
  const f = Math.min(d.frames.length - 1, Math.floor(lt * 120));
  const p = d.frames[f];
  const since = d.dunk >= 0 && f >= d.dunk ? (f - d.dunk) / 120 : -1;
  const net = { pulse: since >= 0 ? Math.max(0, 1 - since * 2.2) : 0, sway: since >= 0 ? Math.sin(since * 14) * 6 * Math.max(0, 1 - since * 2) : 0 };
  const z = ZONES[zone] ?? ZONES[0];
  ctx.save();
  ctx.translate(box.x + box.w / 2, box.y + box.h / 2);
  ctx.scale(s, s);
  ctx.translate(-(view.x + view.w / 2), -(view.y + view.h / 2));
  drawCourt(ctx, zone, t);
  drawHoopBack(ctx, d.hoop, d.ry, z, net, 0);
  const fade = lt > loop - 0.35 ? Math.max(0, (loop - lt) / 0.35) : lt < 0.15 ? lt / 0.15 : 1;
  ctx.globalAlpha = fade;
  // shadow
  const h = SLAM.floorY - (p.y + SLAM.ballR);
  const k = Math.max(0.2, 1 - h / 500);
  ctx.fillStyle = `rgba(0,0,0,${0.35 * k})`;
  ctx.beginPath();
  ctx.ellipse(p.x, SLAM.floorY + 4, SLAM.ballR * 1.1 * k, 6 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  drawBall(ctx, findBall(ballId).id, p.x, p.y, SLAM.ballR, p.rot, t, 0.5);
  ctx.globalAlpha = 1;
  drawHoopFront(ctx, d.hoop, d.ry, z, net, since >= 0 ? Math.max(0, 1 - since * 1.5) : 0);
  ctx.restore();
}
