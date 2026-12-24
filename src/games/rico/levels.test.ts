/**
 * Fairness: every level is replayed from scratch with its stored solution and must be
 * cleared within par shots, without hitting a hostage. If this fails after changing
 * config.ts, world.ts or levels.ts, a level became impossible or easier than its par says.
 */
import { describe, expect, it } from 'vitest';
import { RICO } from './config';
import { CHAPTERS, LEVELS } from './levels';
import { World, isEnemy, runShots } from './world';

describe('levels', () => {
  it('has at least 30 levels in 3 chapters, numbered in order', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(30);
    LEVELS.forEach((l, i) => expect(l.n).toBe(i + 1));
    for (let c = 0; c < CHAPTERS.length; c++) expect(LEVELS.filter((l) => l.chapter === c).length).toBeGreaterThanOrEqual(10);
    // chapters come one after another
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i].chapter).toBeGreaterThanOrEqual(LEVELS[i - 1].chapter);
  });

  it('every level has ninjas, a par between 1 and the shots, and a solution of par shots', () => {
    for (const l of LEVELS) {
      expect(l.bodies.some((b) => isEnemy(b.kind)), `level ${l.n}`).toBe(true);
      expect(l.par, `level ${l.n}`).toBeGreaterThanOrEqual(1);
      expect(l.par, `level ${l.n}`).toBeLessThan(RICO.shots);
      expect(l.solution.length, `level ${l.n}`).toBeLessThanOrEqual(l.par);
    }
  });

  it('nothing moves or breaks in a level before the first shot', () => {
    for (const l of LEVELS) {
      const w = new World(l);
      for (let i = 0; i < 120 * 3; i++) w.step();
      expect(w.enemiesLeft, `level ${l.n}`).toBe(l.bodies.filter((b) => isEnemy(b.kind)).length);
      expect(w.failed, `level ${l.n}`).toBe(false);
      expect(w.walls.every((x) => !x.broken), `level ${l.n}`).toBe(true);
    }
  });

  for (const l of LEVELS) {
    it(`level ${l.n} "${l.name}" is cleared with its solution in ${l.par} shot(s)`, () => {
      const r = runShots(l, l.solution);
      expect(r.failed).toBe(false);
      expect(r.cleared).toBe(true);
      expect(r.used).toBeLessThanOrEqual(l.par);
    });
  }
});
