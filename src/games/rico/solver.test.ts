/**
 * Level design helper (skipped normally). Searches aim angles that clear a level and prints
 * them with the width of their success window. Run:
 *   RICO_SOLVE=1 RICO_LEVEL=3 npx vitest run src/games/rico/solver.test.ts
 */
import { describe, it } from 'vitest';
import { LEVELS } from './levels';
import { runShots, type LevelSpec, type ShotSpec } from './world';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const STEP = Number(env.RICO_STEP ?? 0.2);
/** Narrower success windows do not count for par (too hard to hit by hand). */
const MINW = Number(env.RICO_MINW ?? 0.8);

interface Outcome {
  left: number;
  cleared: boolean;
  failed: boolean;
}

function outcome(spec: LevelSpec, shots: ShotSpec[]): Outcome {
  const r = runShots(spec, shots);
  return { left: r.world.enemiesLeft, cleared: r.cleared, failed: r.failed };
}

interface Window {
  from: number;
  to: number;
  left: number;
  cleared: boolean;
}

/** Scans the next shot after a prefix; returns windows of equal outcome. */
function scan(spec: LevelSpec, prefix: ShotSpec[], t?: number): Window[] {
  const wins: Window[] = [];
  let cur: Window | null = null;
  for (let a = -180; a < 180; a += STEP) {
    const ang = Math.round(a * 100) / 100;
    const o = outcome(spec, [...prefix, t === undefined ? { a: ang } : { a: ang, t }]);
    const key = o.failed ? -1 : o.left;
    if (cur && cur.left === key && cur.cleared === o.cleared) {
      cur.to = ang;
    } else {
      if (cur) wins.push(cur);
      cur = { from: ang, to: ang, left: key, cleared: o.cleared };
    }
  }
  if (cur) wins.push(cur);
  return wins;
}

function hasMovers(spec: LevelSpec): boolean {
  return spec.walls.some((w) => w.move) || spec.bodies.some((b) => b.rope && (b.rope.amp ?? 0) !== 0);
}

function solve(spec: LevelSpec): void {
  const start = runShots(spec, []).world.enemiesLeft;
  const lines: string[] = [`Level ${spec.n} "${spec.name}" par ${spec.par}, enemies ${start}`];
  const stored = runShots(spec, spec.solution);
  lines.push(`  stored solution: cleared=${stored.cleared} used=${stored.used} failed=${stored.failed}`);
  const times = hasMovers(spec) ? [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1, 2.4, 2.7, 3.0, 3.3] : [undefined];
  let beams: { shots: ShotSpec[]; left: number; width: number }[] = [{ shots: [], left: start, width: 0 }];
  for (let depth = 1; depth <= 3; depth++) {
    const next: { shots: ShotSpec[]; left: number; width: number }[] = [];
    let found = false;
    const clears: { shots: ShotSpec[]; width: number }[] = [];
    for (const beam of beams) {
      for (const t of depth === 1 ? times : [undefined]) {
        const wins = scan(spec, beam.shots, t);
        for (const w of wins) {
          const width = w.to - w.from + STEP;
          const mid = Math.round(((w.from + w.to) / 2) * 100) / 100;
          const shot: ShotSpec = t === undefined ? { a: mid } : { a: mid, t };
          if (w.cleared) {
            const both = Math.min(beam.shots.length ? beam.width : Infinity, width);
            if (both >= MINW) found = true;
            clears.push({ shots: [...beam.shots, shot], width: both });
          } else if (w.left >= 0 && w.left < beam.left) {
            next.push({ shots: [...beam.shots, shot], left: w.left, width: Math.min(beam.shots.length ? beam.width : Infinity, width) });
          }
        }
      }
    }
    if (found) {
      clears.sort((a, b) => b.width - a.width);
      lines.push(`  CLEAR in ${depth} (${clears.length} windows):`);
      for (const c of clears.slice(0, 5)) lines.push(`    ${JSON.stringify(c.shots)} window ${c.width.toFixed(2)}°`);
      lines.push(`SOLUTION ${spec.n} ${depth} ${JSON.stringify(clears[0].shots)}`);
      break;
    }
    if (!found && clears.length) lines.push(`  narrow clears in ${depth}: ${clears.map((c) => `${JSON.stringify(c.shots)}(${c.width.toFixed(2)})`).join(' ')}`);
    next.sort((a, b) => a.left - b.left || b.width - a.width);
    beams = next.slice(0, Number(env.RICO_BEAM ?? 8));
    lines.push(`  depth ${depth}: no clear; best partial ${beams.map((b) => `${b.left}@${JSON.stringify(b.shots)}(${b.width.toFixed(1)})`).join(' ')}`);
    if (beams.length === 0) break;
  }
  console.log(lines.join('\n'));
}

describe.skipIf(!env.RICO_SOLVE)('level solver', () => {
  it('prints solutions', () => {
    const only = env.RICO_LEVEL?.split(',').map(Number);
    for (const spec of LEVELS) if (!only || only.includes(spec.n)) solve(spec);
  }, 3_600_000);
});
