/**
 * Guards the tuning in config.ts: even at maximum difficulty (narrowest gap, top speed)
 * the worst situations the level generator can produce must stay doable, with margin.
 * If this fails after changing config.ts, the game can produce unfair spots.
 */
import { describe, expect, it } from 'vitest';
import { PILOT } from './config';

const DT = 1 / 120;
const HITBOX = PILOT.playerSize - 2 * PILOT.hitboxInset;
/** A player who taps fast, but not superhumanly: 6 taps per second. */
const TAP_INTERVAL = 1 / 6;
/** Required safety factor. */
const MARGIN = 1.5;

/** Time between leaving one pillar and entering the next one at top speed. */
const freeTime = (PILOT.pillarSpacing - PILOT.pillarWidth - HITBOX) / PILOT.speedMax;
/** How far the player can move up and down inside the narrowest gap. */
const slack = PILOT.gapMin - HITBOX;
/** Worst case: the next gap is as far away as allowed, minus what the slack covers. */
const requiredMove = PILOT.maxGapShift - slack;

function simulate(seconds: number, tapEvery: number | null, vy0: number): number {
  let y = 0;
  let vy = vy0;
  let sinceTap = 0;
  for (let t = 0; t < seconds; t += DT) {
    if (tapEvery !== null && sinceTap >= tapEvery) {
      vy = PILOT.flapVelocity;
      sinceTap = 0;
    }
    vy = Math.min(vy + PILOT.gravity * DT, PILOT.maxFallSpeed);
    y += vy * DT;
    sinceTap += DT;
  }
  return y;
}

describe('Pixel Pilot fairness', () => {
  it('a higher next gap can be reached in time by tapping', () => {
    const climbed = -simulate(freeTime, TAP_INTERVAL, PILOT.flapVelocity);
    expect(climbed).toBeGreaterThan(requiredMove * MARGIN);
  });

  it('a lower next gap can be reached in time by stopping to tap', () => {
    // The player has to stop tapping in time; tapping right at the exit is a mistake.
    const fallen = simulate(freeTime, null, 0);
    expect(fallen).toBeGreaterThan(requiredMove * MARGIN);
  });

  it('one tap fits inside the narrowest gap', () => {
    const flapHeight = PILOT.flapVelocity ** 2 / (2 * PILOT.gravity);
    // the gap must leave room for the up-and-down of a tap plus some aiming error
    expect(flapHeight * 1.4).toBeLessThan(slack);
  });
});
