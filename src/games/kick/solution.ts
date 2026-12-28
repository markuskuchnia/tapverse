/**
 * Stored level solutions are key inputs, the same a player could type:
 * a letter for the held arrow keys plus how many tenths of a second, 'x' for Space (shoot) and
 * 'X' for a power shot (Space held long).
 * Example: "u12e4h2x" = up 1.2 s, up+right 0.4 s, nothing 0.2 s, shoot.
 */
import { keyDesired, keyShotFor } from './logic';
import { KICK } from './config';
import { NO_INPUT, Sim, type StepInput } from './sim';
import type { LevelSpec } from './types';

/** Steps per solution time unit (0.1 s at 120 steps per second). */
export const CHUNK = 12;

export const ACTIONS: Record<string, [number, number]> = {
  h: [0, 0],
  u: [0, -1],
  d: [0, 1],
  l: [-1, 0],
  r: [1, 0],
  q: [-1, -1],
  e: [1, -1],
  z: [-1, 1],
  c: [1, 1],
};

export interface KeyStep {
  dx: number;
  dy: number;
  shoot: boolean;
  /** The shot is a power shot. */
  power?: boolean;
}

/** How long Space counts as held for a stored power shot. */
export const POWER_HOLD = KICK.superHold;

/** Turns a solution string into one key state per simulation step. */
export function decodeSolution(code: string): KeyStep[] {
  const out: KeyStep[] = [];
  const re = /([hudlrqezc])(\d+)|([xX])/g;
  let m: RegExpExecArray | null;
  let last: [number, number] = [0, 0];
  while ((m = re.exec(code))) {
    if (m[3]) {
      out.push({ dx: last[0], dy: last[1], shoot: true, power: m[3] === 'X' });
      continue;
    }
    const [dx, dy] = ACTIONS[m[1]];
    last = [dx, dy];
    const n = Number(m[2]) * CHUNK;
    for (let i = 0; i < n; i++) out.push({ dx, dy, shoot: false });
  }
  return out;
}

/**
 * The simulation input for held arrow keys (dx, dy in -1..1) and Space. Keyboard play always holds
 * the ball. held = how long Space was held (long = power shot).
 */
export function keyInput(sim: Sim, dx: number, dy: number, shoot: boolean, held = 0): StepInput {
  if (sim.over) return NO_INPUT;
  const move = keyDesired(dx, dy);
  if (shoot && !sim.ball.shooting) {
    const b = sim.ball;
    const side = dx !== 0 ? dx : Math.abs(b.vx) > 40 ? Math.sign(b.vx) : 0;
    return { move, hold: true, shot: keyShotFor(b, side, sim.level.goalX, sim.level.goalW, held) };
  }
  return { move, hold: true, shot: null };
}

/** Plays a level with a solution and lets the result settle. */
export function replay(level: LevelSpec, code: string, tail = 3): Sim {
  const sim = new Sim(level);
  for (const k of decodeSolution(code)) {
    if (sim.over) break;
    sim.step(keyInput(sim, k.dx, k.dy, k.shoot, k.power ? POWER_HOLD : 0));
    sim.events.length = 0;
  }
  const end = sim.t + tail;
  while (!sim.over && sim.t < end) {
    sim.step(keyInput(sim, 0, 0, false));
    sim.events.length = 0;
  }
  return sim;
}

/** Encodes chunked actions back into a string (used by the solver). */
export function encodeSolution(actions: readonly string[]): string {
  let out = '';
  let i = 0;
  while (i < actions.length) {
    const a = actions[i];
    if (a === 'x' || a === 'X') {
      out += a;
      i++;
      continue;
    }
    let n = 0;
    while (i < actions.length && actions[i] === a) {
      n++;
      i++;
    }
    out += a + n;
  }
  return out;
}
