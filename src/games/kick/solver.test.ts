/**
 * Level design helper (skipped normally). Searches key inputs that score a goal and prints them.
 *   KICK_SOLVE=1 KICK_LEVELS=1-10 npx vitest run src/games/kick/solver.test.ts
 * Lines "SOLUTION <n> <code> <points>" go into solutions.ts.
 */
import { describe, expect, it } from 'vitest';
import { LEVELS } from './levels';
import { replay } from './solution';
import { solve } from './solver';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};

function wanted(): number[] {
  const spec = env.KICK_LEVELS ?? `1-${LEVELS.length}`;
  const out: number[] = [];
  for (const part of spec.split(',')) {
    const [a, b] = part.split('-').map(Number);
    for (let n = a; n <= (b || a); n++) out.push(n);
  }
  return out;
}

describe.skipIf(!env.KICK_SOLVE)('solver', () => {
  it('finds solutions', () => {
    for (const n of wanted()) {
      const l = LEVELS[n - 1];
      if (!l) continue;
      const t0 = Date.now();
      const r = solve(l, { beam: Number(env.KICK_BEAM ?? 140), maxSeconds: Number(env.KICK_MAX ?? 70), power: env.KICK_POWER === '1' });
      const ok = r ? replay(l, r.code).status === 'goal' : false;
      console.log(r && ok ? `SOLUTION ${n} ${r.code} ${r.points}` : `UNSOLVED ${n}`, `${Date.now() - t0}ms`);
      expect(true).toBe(true);
    }
  }, 3_600_000);
});
