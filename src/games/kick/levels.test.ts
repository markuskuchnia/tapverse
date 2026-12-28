import { describe, expect, it } from 'vitest';
import { KICK, WORLD_STARS } from './config';
import { LEVELS } from './levels';
import { keyShot, starThresholds, starsFor, superShot, type Shot } from './logic';
import { NO_INPUT, Sim } from './sim';
import { decodeSolution, replay } from './solution';
import { LEVELS_PER_WORLD, WORLDS } from './worlds';

/**
 * Shooting only, never dribbling: shoots from the start spot, and whenever the ball is free again
 * (a shot is no longer the end of the level) shoots once more from where it lies, up to 8 shots.
 */
function shootOnly(level: (typeof LEVELS)[number], first: Shot, side: number, power: boolean): boolean {
  const sim = new Sim(level);
  sim.step({ move: null, hold: true, shot: first });
  let shots = 1;
  for (let i = 0; i < 120 * 30 && !sim.over; i++) {
    if (!sim.ball.shooting && shots < 8) {
      const b = sim.ball;
      const s = keyShot(b, side, level.goalX, level.goalW);
      sim.step({ move: null, hold: true, shot: power ? superShot(s) : s });
      shots++;
    } else sim.step({ move: null, hold: true, shot: null });
  }
  return sim.status === 'goal';
}

function scoresFromStart(level: (typeof LEVELS)[number]): boolean {
  const ball = { x: level.startX, y: level.length - 60 };
  const firsts: Shot[] = [];
  for (const side of [-1, 0, 1]) firsts.push(keyShot(ball, side, level.goalX, level.goalW));
  for (let tx = level.goalX - level.goalW / 2; tx <= level.goalX + level.goalW / 2; tx += level.goalW / 8) {
    for (const power of [KICK.shotMin, (KICK.shotMin + KICK.shotMax) / 2, KICK.shotMax]) {
      const dx = tx - ball.x;
      const dy = -10 - ball.y;
      const d = Math.hypot(dx, dy);
      firsts.push({ dx: dx / d, dy: dy / d, power });
    }
  }
  for (const f of firsts) {
    for (const side of [-1, 0, 1]) {
      for (const power of [false, true]) {
        if (shootOnly(level, power ? superShot(f) : f, side, power)) return true;
      }
    }
  }
  return false;
}

describe('Kick Flick levels', () => {
  it('has 6 worlds with 10 levels each, the 10th of each world is a boss level', () => {
    expect(LEVELS).toHaveLength(WORLDS.length * LEVELS_PER_WORLD);
    expect(WORLDS).toHaveLength(6);
    LEVELS.forEach((l, i) => {
      expect(l.n).toBe(i + 1);
      expect(l.world).toBe(Math.floor(i / LEVELS_PER_WORLD));
      const isBoss = l.n % LEVELS_PER_WORLD === 0;
      expect(Boolean(l.boss), `level ${l.n}`).toBe(isBoss);
      expect(l.defs.filter((d) => d.kind === 'boss').length, `level ${l.n}`).toBe(isBoss ? 1 : 0);
      if (isBoss) {
        expect(l.boss).toBe(WORLDS[l.world].boss);
        expect(l.defs.length, `level ${l.n}`).toBeGreaterThanOrEqual(15);
        expect(l.defs.length, `level ${l.n}`).toBeLessThanOrEqual(26);
      }
    });
  });

  it('boss levels have more defenders than the other levels of their world', () => {
    for (let w = 0; w < WORLDS.length; w++) {
      const levels = LEVELS.filter((l) => l.world === w);
      const boss = levels[levels.length - 1];
      for (const l of levels.slice(0, -1)) expect(l.defs.length, `level ${l.n}`).toBeLessThan(boss.defs.length);
    }
  });

  it('levels get longer: from about 1.5 to about 4 screens', () => {
    expect(LEVELS[0].length).toBeLessThanOrEqual(1200);
    expect(LEVELS[LEVELS.length - 1].length).toBeGreaterThanOrEqual(3000);
    for (let w = 1; w < WORLDS.length; w++) {
      const prevBoss = LEVELS[w * LEVELS_PER_WORLD - 1];
      const boss = LEVELS[(w + 1) * LEVELS_PER_WORLD - 1];
      expect(boss.length).toBeGreaterThanOrEqual(prevBoss.length);
    }
  });

  it('keeps everything inside the field and away from the start', () => {
    for (const l of LEVELS) {
      for (const d of l.defs) {
        expect(d.x, `level ${l.n}`).toBeGreaterThanOrEqual(KICK.fieldL);
        expect(d.x, `level ${l.n}`).toBeLessThanOrEqual(KICK.fieldR);
        expect(d.y, `level ${l.n}`).toBeGreaterThan(40);
        expect(d.y, `level ${l.n}`).toBeLessThan(l.length - 160);
      }
      expect(l.goalX - l.goalW / 2).toBeGreaterThan(KICK.fieldL);
      expect(l.goalX + l.goalW / 2).toBeLessThan(KICK.fieldR);
      expect(starThresholds(l.defs)[0]).toBeGreaterThanOrEqual(KICK.goalPoints);
    }
  });

  it('nothing happens before the player touches the ball', () => {
    for (const l of LEVELS) {
      const sim = new Sim(l);
      for (let i = 0; i < 120 * 6; i++) sim.step(NO_INPUT);
      expect(sim.status, `level ${l.n}`).toBe('play');
      expect(sim.ball.y).toBe(l.length - 60);
    }
  });

  it('every level has a stored solution that scores a goal in the real simulation', () => {
    for (const l of LEVELS) {
      expect(l.solution, `level ${l.n}`).not.toBe('');
      const sim = replay(l, l.solution);
      expect(sim.status, `level ${l.n}: ${sim.reason}`).toBe('goal');
    }
  }, 60_000);

  it('the solutions dribble past defenders: most earn at least 2 stars', () => {
    let starred = 0;
    for (const l of LEVELS) {
      const sim = replay(l, l.solution);
      if (sim.points >= starThresholds(l.defs)[0]) starred++;
    }
    expect(starred).toBeGreaterThanOrEqual(LEVELS.length * 0.8);
  }, 60_000);

  it('the levels take a while: even the perfect solver paths need more than 7 minutes of pure play', () => {
    // without intros, win screens, replays for stars and the many tries a player needs, so the real game takes far longer
    const seconds = LEVELS.reduce((sum, l) => sum + decodeSolution(l.solution).length * KICK.dt, 0);
    expect(seconds).toBeGreaterThan(7 * 60);
  });

  it('the stars the stored solutions earn open every world, with room to spare', () => {
    const perWorld = WORLDS.map(() => 0);
    for (const l of LEVELS) {
      const sim = replay(l, l.solution);
      perWorld[l.world] += starsFor(sim.status === 'goal', sim.points, starThresholds(l.defs));
    }
    let total = 0;
    for (let w = 1; w < WORLDS.length; w++) {
      total += perWorld[w - 1];
      expect(total, `world ${w + 1}`).toBeGreaterThanOrEqual(WORLD_STARS[w]);
      // a player needs clearly fewer stars than the bot gets
      expect(WORLD_STARS[w], `world ${w + 1}`).toBeLessThanOrEqual(total * 0.8);
    }
  }, 60_000);

  it('from world 2 on, only shooting (also several shots in a row) without dribbling almost never scores', () => {
    const easy = LEVELS.filter((l) => l.world >= 1 && scoresFromStart(l)).map((l) => l.n);
    expect(easy.length, `easy: ${easy.join(', ')}`).toBeLessThanOrEqual(2);
  }, 600_000);
});
