import { describe, expect, it } from 'vitest';
import { RICO } from './config';
import {
  aimFromDrag,
  coinsFor,
  dirOf,
  keyTurnSign,
  nextLevelToPlay,
  normalizeDeg,
  overlapCentered,
  pointBoxDistance,
  pointSegmentDistance,
  rayAabb,
  raySegment,
  reflect,
  starsFor,
  totalStars,
  unlockAfter,
} from './logic';

describe('ray against box', () => {
  it('hits the left face of a box with a normal pointing back', () => {
    const h = rayAabb(0, 50, 1, 0, 1000, 100, 0, 40, 100);
    expect(h).not.toBeNull();
    expect(h!.t).toBeCloseTo(100);
    expect(h!.nx).toBe(-1);
    expect(h!.ny).toBe(0);
  });

  it('hits the top face when coming from above', () => {
    const d = dirOf(60);
    const h = rayAabb(100, 0, d.x, d.y, 1000, 100, 200, 300, 50);
    expect(h).not.toBeNull();
    expect(h!.ny).toBe(-1);
    expect(0 + d.y * h!.t).toBeCloseTo(200);
  });

  it('misses, ignores boxes behind or too far, and lets a ray inside escape', () => {
    expect(rayAabb(0, 0, 1, 0, 1000, 100, 20, 40, 40)).toBeNull();
    expect(rayAabb(200, 50, 1, 0, 1000, 100, 0, 40, 100)).toBeNull();
    expect(rayAabb(0, 50, 1, 0, 50, 100, 0, 40, 100)).toBeNull();
    expect(rayAabb(120, 50, 1, 0, 1000, 100, 0, 40, 100)).toBeNull();
  });
});

describe('ray against segment and reflection', () => {
  it('hits a slanted plate with the normal facing the ray', () => {
    const h = raySegment(0, 0, 1, 0, 500, 100, -50, 150, 50);
    expect(h).not.toBeNull();
    expect(h!.t).toBeCloseTo(125);
    expect(h!.nx).toBeLessThan(0);
  });

  it('misses past the end of the segment', () => {
    expect(raySegment(0, 100, 1, 0, 500, 100, -50, 150, 50)).toBeNull();
  });

  it('mirrors a direction on a surface', () => {
    const r = reflect(Math.SQRT1_2, Math.SQRT1_2, 0, -1);
    expect(r.x).toBeCloseTo(Math.SQRT1_2);
    expect(r.y).toBeCloseTo(-Math.SQRT1_2);
    const back = reflect(1, 0, -1, 0);
    expect(back.x).toBeCloseTo(-1);
    // a 45° plate turns a horizontal shot straight down
    const n = { x: -Math.SQRT1_2, y: Math.SQRT1_2 };
    const down = reflect(1, 0, n.x, n.y);
    expect(down.x).toBeCloseTo(0);
    expect(down.y).toBeCloseTo(1);
  });
});

describe('small geometry helpers', () => {
  it('overlap does not count touching boxes', () => {
    expect(overlapCentered(0, 0, 10, 10, 10, 0, 10, 10)).toBe(false);
    expect(overlapCentered(0, 0, 10, 10, 9, 0, 10, 10)).toBe(true);
  });

  it('measures distances to boxes and segments', () => {
    expect(pointBoxDistance(5, 5, { x: 0, y: 0, w: 10, h: 10 })).toBe(0);
    expect(pointBoxDistance(13, 14, { x: 0, y: 0, w: 10, h: 10 })).toBeCloseTo(5);
    expect(pointSegmentDistance(5, 3, 0, 0, 10, 0)).toBeCloseTo(3);
    expect(pointSegmentDistance(-4, 3, 0, 0, 10, 0)).toBeCloseTo(5);
  });

  it('normalizes angles', () => {
    expect(normalizeDeg(190)).toBe(-170);
    expect(normalizeDeg(-190)).toBe(170);
    expect(normalizeDeg(180)).toBe(180);
  });
});

describe('stars, coins and progress', () => {
  it('gives 3 stars at par, 2 for one more shot, else 1', () => {
    expect(starsFor(2, 1)).toBe(3);
    expect(starsFor(2, 2)).toBe(3);
    expect(starsFor(2, 3)).toBe(2);
    expect(starsFor(2, 5)).toBe(1);
  });

  it('pays new stars and spare shots only', () => {
    expect(coinsFor(0, 3, 4)).toBe(3 * RICO.coinsPerStar + 4 * RICO.coinsPerSpareShot);
    expect(coinsFor(3, 3, 0)).toBe(0);
    expect(coinsFor(3, 2, 1)).toBe(RICO.coinsPerSpareShot);
    expect(coinsFor(1, 3, 0)).toBe(2 * RICO.coinsPerStar);
  });

  it('sums stars like the home card and unlocks the next level', () => {
    expect(totalStars({ 'stars-1': 3, 'stars-2': 1, other: 9 })).toBe(4);
    expect(unlockAfter(1, 1, 30)).toBe(2);
    expect(unlockAfter(5, 2, 30)).toBe(5);
    expect(unlockAfter(30, 30, 30)).toBe(30);
  });

  it('continues at the first unsolved level, then the first one below 3 stars', () => {
    expect(nextLevelToPlay({}, 1, 30)).toBe(1);
    expect(nextLevelToPlay({ 'stars-1': 3, 'stars-2': 2 }, 3, 30)).toBe(3);
    expect(nextLevelToPlay({ 'stars-1': 3, 'stars-2': 2, 'stars-3': 1 }, 3, 30)).toBe(2);
    expect(nextLevelToPlay({ 'stars-1': 3 }, 1, 30)).toBe(1);
  });
});

describe('aiming', () => {
  it('turns the laser in the direction of the drag, finer when slow', () => {
    // aiming right, dragging down turns the laser down (angle grows)
    const slow = aimFromDrag(0, 0, 10, 50);
    const fast = aimFromDrag(0, 0, 10, 2000);
    expect(slow).toBeGreaterThan(0);
    expect(fast).toBeGreaterThan(slow);
    expect(slow).toBeLessThan(2);
    // dragging along the laser does not turn it
    expect(aimFromDrag(0, 10, 0, 50)).toBeCloseTo(0);
  });

  it('arrow keys move the laser tip that way', () => {
    expect(keyTurnSign(0, 'up')).toBe(-1);
    expect(keyTurnSign(0, 'down')).toBe(1);
    expect(keyTurnSign(180, 'up')).toBe(1);
    expect(keyTurnSign(-90, 'right')).toBe(1);
    expect(keyTurnSign(-90, 'left')).toBe(-1);
    // already pointing up: up does nothing
    expect(keyTurnSign(-90, 'up')).toBe(0);
    // pointing down and pressing up still starts turning
    expect(keyTurnSign(90, 'up')).not.toBe(0);
  });
});
