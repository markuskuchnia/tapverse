/** Fairness of Slam Hop: test players get through the first minute and later stages. */
import { describe, expect, it } from 'vitest';
import { botPlay } from './bot';
import { makeHoop, newRun, random, rimY, stepRun } from './logic';

describe('Slam Hop playability', () => {
  it('a test player (deciding 10 times per second) plays the first minute without running out of time', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const run = botPlay(newRun(seed), 60, { every: 12 });
      expect(run.over, `seed ${seed}`).toBe(false);
      expect(run.dunks, `seed ${seed}`).toBeGreaterThanOrEqual(25);
      expect(run.swishes).toBeGreaterThan(0);
    }
  }, 60_000);

  it('a simple player without looking ahead still scores in the first minute', () => {
    let total = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const run = newRun(seed);
      let lastTap = -99;
      for (let i = 0; i < 120 * 60 && !run.over; i++) {
        const b = run.ball;
        const ry = rimY(run.hoop, run.t);
        const dx = (run.hoop.cx - b.x) * run.hoop.side;
        // keep the ball above the rim, stop tapping when it is over the hoop
        const want = i - lastTap > 20 && b.vy > 0 && b.y > ry - 100 && !(dx < 30 && dx > -40 && b.y < ry);
        if (want) lastTap = i;
        stepRun(run, 1 / 120, want || !run.started);
      }
      expect(run.dunks, `seed ${seed}`).toBeGreaterThanOrEqual(8);
      total += run.dunks;
    }
    expect(total / 8).toBeGreaterThanOrEqual(12);
  });

  it('later stages (moving hoops, bumpers, narrow rims, less time) stay playable', () => {
    for (const start of [30, 60, 90]) {
      for (let seed = 1; seed <= 3; seed++) {
        const run = newRun(seed);
        run.dunks = start;
        run.hoop = makeHoop(start, 1, () => random(run));
        botPlay(run, 30, { every: 12 });
        expect(run.over, `start ${start} seed ${seed}`).toBe(false);
        expect(run.dunks - start).toBeGreaterThanOrEqual(12);
      }
    }
  }, 60_000);
});
