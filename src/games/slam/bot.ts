/**
 * A test player for Slam Hop: it looks a little ahead by trying "tap now" against "wait"
 * in copies of the run. Only used by tests (fairness: the game is playable).
 */
import { cloneRun, rimY, stepRun, type Run } from './logic';

const DT = 1 / 120;

/** Simulates taps at the given step offsets; returns the step of the first dunk or -1. */
function tryPlan(run: Run, taps: number[], horizon: number): number {
  const sim = cloneRun(run);
  const dunks = sim.dunks;
  for (let i = 0; i < horizon; i++) {
    stepRun(sim, DT, taps.includes(i));
    if (sim.dunks > dunks) return i;
    if (sim.over) return -1;
  }
  return -1;
}

export interface BotOptions {
  /** Decide every n steps (12 = 10 times per second, like a quick human). */
  every?: number;
  /** How far the bot looks ahead (steps). */
  horizon?: number;
}

/** Decides whether to tap now. */
export function botWantsTap(run: Run, step: number, o: BotOptions = {}): boolean {
  const every = o.every ?? 6;
  const horizon = o.horizon ?? 170;
  if (step % every !== 0) return false;
  if (!run.started) return true;
  const now = tryPlan(run, [0], horizon);
  const wait = tryPlan(run, [], horizon);
  if (now >= 0 && (wait < 0 || now < wait)) return true;
  if (wait >= 0) return false;
  // two taps: now and a bit later
  for (const later of [18, 30, 42, 54]) if (tryPlan(run, [0, later], horizon) >= 0) return true;
  for (const later of [6, 18, 30, 42, 54]) if (tryPlan(run, [later], horizon) >= 0) return false;
  // nothing found: keep the ball about at rim height and moving towards it
  const b = run.ball;
  const ry = rimY(run.hoop, run.t);
  return b.vy > 0 && b.y > ry - 40;
}

/** Plays for the given seconds; returns the run at the end. */
export function botPlay(run: Run, seconds: number, o: BotOptions = {}): Run {
  const steps = Math.round(seconds * 120);
  for (let i = 0; i < steps && !run.over; i++) stepRun(run, DT, botWantsTap(run, i, o));
  return run;
}
