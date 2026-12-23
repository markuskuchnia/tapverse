import { describe, expect, it } from 'vitest';
import { PILOT } from './config';
import {
  difficulty,
  groundTop,
  hitsGround,
  hitsPillar,
  nextGapY,
  touchesCoin,
  type Pillar,
} from './logic';

function pillar(over: Partial<Pillar> = {}): Pillar {
  return {
    x: PILOT.playerX - PILOT.pillarWidth / 2,
    gapY: 400,
    gapH: 200,
    scored: false,
    coinY: null,
    coinTaken: false,
    ...over,
  };
}

describe('difficulty', () => {
  it('starts easy and gets harder, within limits', () => {
    expect(difficulty(0)).toEqual({ gap: PILOT.gapStart, speed: PILOT.speedStart });
    expect(difficulty(10).gap).toBeLessThan(PILOT.gapStart);
    expect(difficulty(10).speed).toBeGreaterThan(PILOT.speedStart);
    expect(difficulty(10_000)).toEqual({ gap: PILOT.gapMin, speed: PILOT.speedMax });
  });
});

describe('hitsPillar', () => {
  it('is safe in the middle of the gap', () => {
    expect(hitsPillar(400, pillar())).toBe(false);
  });

  it('hits the upper and the lower part', () => {
    expect(hitsPillar(310, pillar())).toBe(true);
    expect(hitsPillar(490, pillar())).toBe(true);
  });

  it('is safe when the pillar is not at the player', () => {
    expect(hitsPillar(100, pillar({ x: PILOT.playerX + 100 }))).toBe(false);
  });
});

describe('hitsGround', () => {
  it('detects the ground', () => {
    expect(hitsGround(groundTop() - PILOT.playerSize / 2)).toBe(true);
    expect(hitsGround(groundTop() - PILOT.playerSize)).toBe(false);
  });
});

describe('touchesCoin', () => {
  it('collects a coin the player flies through, but only once', () => {
    expect(touchesCoin(400, pillar({ coinY: 410 }))).toBe(true);
    expect(touchesCoin(400, pillar({ coinY: 410, coinTaken: true }))).toBe(false);
    expect(touchesCoin(300, pillar({ coinY: 460 }))).toBe(false);
  });
});

describe('nextGapY', () => {
  it('stays inside the safe area', () => {
    const gap = 200;
    const min = PILOT.gapMargin + gap / 2;
    const max = groundTop() - PILOT.gapMargin - gap / 2;
    expect(nextGapY(null, gap, () => 0)).toBe(min);
    expect(nextGapY(null, gap, () => 1)).toBe(max);
  });

  it('does not jump too far from the previous gap', () => {
    const y = nextGapY(200, 160, () => 1);
    expect(y).toBeLessThanOrEqual(200 + PILOT.maxGapShift);
  });
});
