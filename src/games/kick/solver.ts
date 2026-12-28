/**
 * Level-design helper: searches key inputs that score a goal (beam search over the real simulation).
 * Only used by solver.test.ts (KICK_SOLVE=1) to write solutions.ts; not part of the game.
 */
import { CHUNK, ACTIONS, encodeSolution, keyInput } from './solution';
import { Sim } from './sim';
import type { LevelSpec } from './types';

interface Node {
  sim: Sim;
  actions: string[];
  score: number;
}

export interface SolveOptions {
  beam?: number;
  /** Seconds of play to search at most. */
  maxSeconds?: number;
  /** Try shots when the ball is this close to the goal line. */
  shotRange?: number;
  /** How many of the best nodes try a shot per round. */
  shotTries?: number;
  /** Weight of points against progress. */
  pointWeight?: number;
}

const MOVES = Object.keys(ACTIONS);

function runChunk(sim: Sim, a: string): void {
  const [dx, dy] = ACTIONS[a];
  for (let i = 0; i < CHUNK && !sim.over; i++) {
    sim.step(keyInput(sim, dx, dy, false));
    sim.events.length = 0;
  }
}

/** Shoots now with the direction of the last action and waits for the result. */
function tryShot(node: Node): Node | null {
  const s = node.sim.clone();
  const last = node.actions[node.actions.length - 1] ?? 'h';
  const [dx, dy] = ACTIONS[last];
  s.step(keyInput(s, dx, dy, true));
  for (let i = 0; i < 120 * 4 && !s.over; i++) {
    s.step(keyInput(s, 0, 0, false));
    s.events.length = 0;
  }
  if (s.status !== 'goal') return null;
  return { sim: s, actions: [...node.actions, 'x'], score: 0 };
}

export function solve(level: LevelSpec, o: SolveOptions = {}): { code: string; points: number } | null {
  const beam = o.beam ?? 140;
  const maxSeconds = o.maxSeconds ?? 60;
  const shotRange = o.shotRange ?? 420;
  const shotTries = o.shotTries ?? 14;
  const pw = o.pointWeight ?? 0.35;
  const visited = new Set<string>();
  let nodes: Node[] = [{ sim: new Sim(level), actions: [], score: 0 }];
  let best: { code: string; points: number } | null = null;
  let extra = -1;
  for (let iter = 0; iter < maxSeconds * 10 && nodes.length > 0; iter++) {
    const children: Node[] = [];
    for (const n of nodes) {
      for (const a of MOVES) {
        const s = n.sim.clone();
        runChunk(s, a);
        if (s.status === 'lost') continue;
        const actions = [...n.actions, a];
        if (s.status === 'goal') {
          const code = encodeSolution(actions);
          if (!best || s.points > best.points) best = { code, points: s.points };
          continue;
        }
        // coarse cells over half a second keep the beam diverse; on slow ground (mud, sand) the ball
        // stays in its cell, so slow nodes are only compared with the other children of this round
        const slow = Math.hypot(s.ball.vx, s.ball.vy) < 200;
        const key = slow
          ? `s${iter},${Math.floor(s.ball.x / 8)},${Math.floor(s.ball.y / 8)},${Math.round(s.ball.vx / 50)},${Math.round(s.ball.vy / 50)}`
          : `${Math.floor(s.ball.x / 16)},${Math.floor(s.ball.y / 16)},${Math.floor(s.t / 0.5)}`;
        if (visited.has(key)) continue;
        visited.add(key);
        children.push({ sim: s, actions, score: -s.ball.y + s.points * pw });
      }
    }
    children.sort((a, b) => b.score - a.score);
    nodes = children.slice(0, beam);
    let tries = 0;
    for (const n of nodes) {
      if (tries >= shotTries) break;
      if (n.sim.ball.y > shotRange) continue;
      tries++;
      const g = tryShot(n);
      if (g && (!best || g.sim.points > best.points)) best = { code: encodeSolution(g.actions), points: g.sim.points };
    }
    // after the first goal, look a little longer for one with more points
    if (best && extra < 0) extra = 25;
    if (extra > 0) extra--;
    if (extra === 0) break;
  }
  return best;
}
