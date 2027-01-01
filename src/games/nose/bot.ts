/**
 * A simple test player (only for tests and the demo): it picks the highest platform it can
 * still reach on the way down, steers towards it and shoots monsters above it.
 */
import { clamp } from '../../core/math';
import { H } from '../../core/ui';
import { NOSE } from './config';
import { heroBody, platformPos, wrapDx, type Input, type Platform, type Run } from './logic';

export interface BotOptions {
  /** Shoot at monsters (default true). */
  shoot?: boolean;
  /** Only use platforms of the guaranteed way (default false). */
  pathOnly?: boolean;
}

/** Seconds until the feet fall back down to height top, -1 if they never get there. */
function fallTime(y: number, vy: number, top: number): number {
  const g = NOSE.gravity;
  const d = vy * vy + 2 * g * (y - top);
  if (d < 0) return -1;
  return (vy + Math.sqrt(d)) / g;
}

/** The platform the bot aims for, with where it will be when the hero gets there. */
export function botTarget(run: Run, opts: BotOptions = {}): { p: Platform; x: number } | null {
  const h = run.hero;
  const apex = h.vy > 0 ? h.y + (h.vy * h.vy) / (2 * NOSE.gravity) : h.y;
  const lowest = Math.max(run.camY, apex - H * NOSE.cameraLine) - NOSE.fallOut + 30;
  let best: { p: Platform; x: number } | null = null;
  let bestScore = -Infinity;
  for (const p of run.platforms) {
    if (p.state !== 'ok' || p.kind === 'break') continue;
    if (opts.pathOnly && !p.path) continue;
    if (p.kind === 'bomb' && p.fuse >= 0 && p.fuse < 1.2) continue;
    if (p.y > apex - 4 || p.y < lowest) continue;
    const t = fallTime(h.y, h.vy, p.y);
    if (t < 0) continue;
    const x = platformPos(p, run.t + t).x;
    const need = Math.abs(wrapDx(x - h.x)) - p.w / 2 + 4;
    if (need > NOSE.maxVx * Math.max(0, t - 0.06) * 0.9) continue;
    // avoid vortices and monsters sitting on the way
    let danger = 0;
    for (const m of run.monsters) {
      if (m.dead) continue;
      const near = Math.hypot(wrapDx(m.x - x), m.y - p.y);
      if (m.kind === 'vortex' && near < NOSE.monsters.vortexPull + 40) danger += 5000;
      else if (m.kind === 'spiky' && near < m.r + 60) danger += 800;
    }
    const s = p.y - danger + (p.item?.kind === 'spring' || p.item?.kind === 'trampoline' ? 60 : 0);
    if (s > bestScore) {
      bestScore = s;
      best = { p, x };
    }
  }
  return best;
}

export function botInput(run: Run, opts: BotOptions = {}): Input {
  const h = run.hero;
  let steer = 0;
  if (!h.fly) {
    const target = botTarget(run, opts);
    if (target) steer = clamp(wrapDx(target.x - h.x) / 22, -1, 1);
  }
  let shoot: number | null = null;
  if (opts.shoot !== false) {
    const body = heroBody(h);
    let best = Infinity;
    for (const m of run.monsters) {
      if (m.dead || m.kind === 'vortex') continue;
      const dy = m.y - (h.y + NOSE.noseTipY);
      if (dy < -10 || dy > 640) continue;
      const dx = wrapDx(m.x - body.x);
      const angle = Math.atan2(dx, Math.max(dy, 1));
      if (Math.abs(angle) > NOSE.shot.maxAngle) continue;
      if (dy < best) {
        best = dy;
        shoot = angle;
      }
    }
  }
  return { steer, shoot };
}
