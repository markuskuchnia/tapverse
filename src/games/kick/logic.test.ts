import { describe, expect, it } from 'vitest';
import { KICK, WORLD_STARS } from './config';
import {
  angleDiff,
  applyFriction,
  breakPoints,
  circleVsCircle,
  circleVsRect,
  circleVsSegment,
  coinsFor,
  crossingX,
  firstLevelOf,
  flickShot,
  followAnchor,
  joystickDesired,
  keyShotFor,
  levelPlayable,
  nextOpenLevel,
  starsMissing,
  strokeLength,
  superShot,
  swipeShot,
  syncWorlds,
  worldOpen,
  goalPoints,
  inCone,
  isAnkleBreak,
  keeperCatches,
  keeperStats,
  keyDesired,
  keyShot,
  laserOn,
  moveOffset,
  nextCombo,
  nextLevelToPlay,
  reflect,
  starThresholds,
  starsFor,
  steer,
  surfaceParams,
  totalStars,
  unlockAfter,
  zoneContains,
  type PointerSample,
} from './logic';

/** Pointer samples of a straight drag from (x0, y0) by (dx, dy) over seconds, one sample per 1/60 s. */
function drag(x0: number, y0: number, dx: number, dy: number, seconds: number, t0 = 0): PointerSample[] {
  const n = Math.max(1, Math.round(seconds * 60));
  const out: PointerSample[] = [];
  for (let i = 0; i <= n; i++) out.push({ t: t0 + (seconds * i) / n, x: x0 + (dx * i) / n, y: y0 + (dy * i) / n });
  return out;
}

describe('flick detection', () => {
  it('a fast flick upwards is a shot in the flick direction', () => {
    const s = drag(200, 600, 30, -120, 0.08);
    const shot = flickShot(s, 0.08);
    expect(shot).not.toBeNull();
    expect(shot!.dy).toBeLessThan(-0.9);
    expect(shot!.dx).toBeGreaterThan(0.1);
    expect(shot!.power).toBeGreaterThanOrEqual(KICK.shotMin);
    expect(shot!.power).toBeLessThanOrEqual(KICK.shotMax);
  });

  it('a slow drag is no shot, even a long one', () => {
    expect(flickShot(drag(200, 600, 0, -150, 1.0), 1.0)).toBeNull();
    expect(flickShot(drag(200, 600, 40, -60, 0.4), 0.4)).toBeNull();
  });

  it('only the last moment counts: slow drag that ends with a flick shoots, a flick that stops first does not', () => {
    const slowThenFast = [...drag(200, 700, 0, -60, 0.6), ...drag(200, 640, 0, -110, 0.07, 0.6).slice(1)];
    expect(flickShot(slowThenFast, 0.67)).not.toBeNull();
    const fastThenStop = drag(200, 700, 0, -150, 0.08);
    // finger rests 0.3 s before it is lifted
    expect(flickShot(fastThenStop, 0.38)).toBeNull();
  });

  it('stronger flicks shoot harder, and backward flicks do not shoot', () => {
    const soft = flickShot(drag(200, 600, 0, -60, 0.08), 0.08)!;
    const hard = flickShot(drag(200, 600, 0, -220, 0.08), 0.08)!;
    expect(hard.power).toBeGreaterThan(soft.power);
    expect(flickShot(drag(200, 600, 0, 200, 0.08), 0.08)).toBeNull();
    expect(flickShot(drag(200, 600, 200, 0, 0.08), 0.08)).toBeNull();
  });

  it('several pointer events in one frame (mouse) still give a sensible speed', () => {
    const s: PointerSample[] = [
      { t: 1, x: 100, y: 500 },
      { t: 1, x: 100, y: 470 },
      { t: 1, x: 100, y: 440 },
    ];
    const shot = flickShot(s, 1);
    expect(shot).not.toBeNull();
  });
});

describe('dribbling', () => {
  it('a small push of the finger is enough for full speed (floating joystick)', () => {
    const a = { x: 200, y: 600 };
    expect(joystickDesired(a, { x: 201, y: 600 })).toBeNull();
    const half = joystickDesired(a, { x: 200, y: 600 - KICK.joyLeash / 2 });
    expect(half).not.toBeNull();
    expect(half!.y).toBeLessThan(0);
    expect(Math.abs(half!.y)).toBeLessThan(KICK.maxDribble);
    const full = joystickDesired(a, { x: 200 + KICK.joyLeash, y: 600 });
    expect(full!.x).toBeCloseTo(KICK.maxDribble);
    const far = joystickDesired(a, { x: 200 + 300, y: 600 });
    expect(Math.hypot(far!.x, far!.y)).toBeCloseTo(KICK.maxDribble);
    expect(KICK.joyLeash).toBeLessThanOrEqual(60);
  });

  it('the joystick anchor follows the finger on a leash', () => {
    const a = { x: 0, y: 0 };
    expect(followAnchor(a, { x: 10, y: 0 })).toEqual(a);
    const moved = followAnchor(a, { x: 0, y: -200 });
    expect(Math.hypot(moved.x, moved.y + 200)).toBeCloseTo(KICK.joyLeash);
    // turning back changes direction at once
    const back = joystickDesired(moved, { x: 0, y: moved.y + KICK.joyLeash });
    expect(back!.y).toBeGreaterThan(0);
  });

  it('steering has inertia and reaches the wanted speed', () => {
    let v = { x: 0, y: 0 };
    v = steer(v, { x: 0, y: -300 }, KICK.dribbleAccel, KICK.dt);
    expect(v.y).toBeLessThan(0);
    expect(v.y).toBeGreaterThan(-300);
    for (let i = 0; i < 240; i++) v = steer(v, { x: 0, y: -300 }, KICK.dribbleAccel, KICK.dt);
    expect(v.y).toBeCloseTo(-300, 0);
  });

  it('keys give the top speed in 8 directions', () => {
    expect(keyDesired(0, 0)).toBeNull();
    const d = keyDesired(1, -1)!;
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(KICK.maxDribble);
  });

  it('a rolling ball slows down and stops, never reverses', () => {
    let v = { x: 200, y: 0 };
    for (let i = 0; i < 120; i++) v = applyFriction(v, KICK.friction, KICK.dt);
    expect(v.x).toBe(0);
  });

  it('ice is slippery, sand and mud slow the ball', () => {
    const grass = surfaceParams('grass');
    const ice = surfaceParams('ice');
    const sand = surfaceParams('sand');
    const mud = surfaceParams('mud');
    expect(ice.friction).toBeLessThan(grass.friction / 5);
    expect(ice.accel).toBeLessThan(grass.accel / 3);
    expect(sand.max).toBeLessThan(1);
    expect(mud.max).toBeLessThan(sand.max);
    expect(sand.friction).toBeGreaterThan(grass.friction);
    // on ice a rolling ball goes much further
    const roll = (f: number): number => {
      let v = { x: 300, y: 0 };
      let x = 0;
      for (let i = 0; i < 1200 && v.x > 0; i++) {
        v = applyFriction(v, f, KICK.dt);
        x += v.x * KICK.dt;
      }
      return x;
    };
    expect(roll(ice.friction)).toBeGreaterThan(roll(grass.friction) * 5);
    expect(roll(sand.friction)).toBeLessThan(roll(grass.friction));
  });
});

describe('collisions', () => {
  it('circle against circle, box and bar', () => {
    expect(circleVsCircle(0, 0, 9, 30, 0, 10)).toBeNull();
    const p = circleVsCircle(0, 0, 9, 15, 0, 10)!;
    expect(p.nx).toBeCloseTo(-1);
    expect(p.depth).toBeCloseTo(4);
    expect(circleVsRect(0, 0, 9, 20, -10, 40, 20)).toBeNull();
    const q = circleVsRect(15, 0, 9, 20, -10, 40, 20)!;
    expect(q.nx).toBeCloseTo(-1);
    expect(q.depth).toBeCloseTo(4);
    const inside = circleVsRect(22, 0, 9, 20, -10, 40, 20)!;
    expect(inside.nx).toBe(-1);
    const bar = circleVsSegment(0, 5, 9, -50, 0, 50, 0, 4)!;
    expect(bar.ny).toBeCloseTo(1);
    expect(circleVsSegment(0, 30, 9, -50, 0, 50, 0, 4)).toBeNull();
  });

  it('bounces reflect the speed into the surface only', () => {
    const v = reflect({ x: 100, y: 50 }, -1, 0, 0.5);
    expect(v.x).toBeCloseTo(-50);
    expect(v.y).toBeCloseTo(50);
    expect(reflect({ x: -100, y: 0 }, -1, 0, 0.5)).toEqual({ x: -100, y: 0 });
  });

  it('zones: boxes and ellipses', () => {
    expect(zoneContains({ kind: 'ice', x: 0, y: 0, w: 100, h: 50 }, 99, 49)).toBe(true);
    expect(zoneContains({ kind: 'ice', x: 0, y: 0, w: 100, h: 50, round: true }, 99, 49)).toBe(false);
    expect(zoneContains({ kind: 'ice', x: 0, y: 0, w: 100, h: 50, round: true }, 50, 25)).toBe(true);
  });

  it('moving obstacles and lasers follow time', () => {
    expect(moveOffset({ dx: 100, dy: 0, period: 2 }, 0).x).toBeCloseTo(0);
    expect(moveOffset({ dx: 100, dy: 0, period: 2 }, 1).x).toBeCloseTo(100);
    expect(moveOffset({ dx: 100, dy: 0, period: 2, loop: true }, 1).x).toBeCloseTo(50);
    expect(laserOn({ period: 2, duty: 0.5, phase: 0 }, 0.5)).toBe(true);
    expect(laserOn({ period: 2, duty: 0.5, phase: 0 }, 1.5)).toBe(false);
  });
});

describe('defenders and points', () => {
  it('view cone', () => {
    expect(inCone(0, 0, Math.PI / 2, 0, 100, 150, 0.5)).toBe(true);
    expect(inCone(0, 0, Math.PI / 2, 100, 10, 150, 0.5)).toBe(false);
    expect(inCone(0, 0, Math.PI / 2, 0, 200, 150, 0.5)).toBe(false);
    expect(angleDiff(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2);
  });

  it('an ankle break needs a reacting defender, speed and going around him', () => {
    expect(isAnkleBreak(true, Math.PI / 2, -Math.PI / 2, 250)).toBe(true);
    expect(isAnkleBreak(true, Math.PI / 2, Math.PI / 2 - 0.3, 250)).toBe(false); // backed off the same way
    expect(isAnkleBreak(false, Math.PI / 2, -Math.PI / 2, 250)).toBe(false); // he did not react
    expect(isAnkleBreak(true, Math.PI / 2, -Math.PI / 2, 40)).toBe(false); // too slow
  });

  it('combo grows for quick breaks and starts over after a pause', () => {
    expect(nextCombo(0, -99, 1)).toBe(1);
    expect(nextCombo(1, 1, 2)).toBe(2);
    expect(nextCombo(2, 1, 1 + KICK.comboWindow + 0.1)).toBe(1);
    expect(nextCombo(KICK.comboMax, 1, 2)).toBe(KICK.comboMax);
    expect(breakPoints(false, 3, false)).toBe(KICK.breakPoints * 3);
    expect(breakPoints(true, 1, true)).toBe(KICK.bossPoints + KICK.closeBonus);
    expect(goalPoints(0)).toBe(KICK.goalPoints);
    expect(goalPoints(10_000)).toBe(KICK.goalPoints + KICK.longShotMax);
  });

  it('stars: a goal gives one, points give more', () => {
    const defs = Array.from({ length: 6 }, () => ({ kind: 'stand' as const, x: 0, y: 0 }));
    const th = starThresholds(defs);
    expect(th[0]).toBeGreaterThan(KICK.goalPoints);
    expect(th[1]).toBeGreaterThan(th[0]);
    expect(starsFor(false, 99_999, th)).toBe(0);
    expect(starsFor(true, KICK.goalPoints, th)).toBe(1);
    expect(starsFor(true, th[0], th)).toBe(2);
    expect(starsFor(true, th[1], th)).toBe(3);
    // a level without defenders: every goal is 3 stars
    expect(starsFor(true, KICK.goalPoints, starThresholds([]))).toBe(3);
  });

  it('coins for a clear', () => {
    expect(coinsFor({ stars: 0, previousStars: 0, breaks: 5, firstClear: false, boss: false })).toBe(0);
    const first = coinsFor({ stars: 2, previousStars: 0, breaks: 3, firstClear: true, boss: false });
    expect(first).toBe(KICK.coinsGoal + 3 * KICK.coinsPerBreak + 2 * KICK.coinsPerNewStar + KICK.coinsFirstClear);
    const again = coinsFor({ stars: 2, previousStars: 2, breaks: 3, firstClear: false, boss: false });
    expect(again).toBeLessThan(first);
    expect(coinsFor({ stars: 1, previousStars: 0, breaks: 0, firstClear: true, boss: true })).toBeGreaterThan(first);
  });
});

describe('goalkeeper and keyboard shots', () => {
  it('predicts where a shot crosses his line', () => {
    expect(crossingX(100, 300, 100, -300, 0)).toBeCloseTo(200);
    expect(crossingX(100, 300, 100, 300, 0)).toBeNull();
  });

  it('gets better with skill', () => {
    const a = keeperStats(0);
    const b = keeperStats(1);
    expect(b.speed).toBeGreaterThan(a.speed);
    expect(b.reaction).toBeLessThan(a.reaction);
    expect(b.dive).toBeGreaterThan(a.dive);
  });

  it('space aims at the goal, sideways movement aims at a corner', () => {
    const c = keyShot({ x: 225, y: 300 }, 0, 225, 140);
    expect(c.dx).toBeCloseTo(0);
    expect(c.dy).toBeCloseTo(-1);
    const l = keyShot({ x: 225, y: 300 }, -1, 225, 140);
    expect(l.dx).toBeLessThan(0);
    const r = keyShot({ x: 225, y: 300 }, 1, 225, 140);
    expect(r.dx).toBeGreaterThan(0);
  });
});

describe('progress', () => {
  it('unlocks in order and picks the next level', () => {
    expect(unlockAfter(1, 1, 60)).toBe(2);
    expect(unlockAfter(5, 2, 60)).toBe(5);
    expect(unlockAfter(60, 60, 60)).toBe(60);
    expect(nextLevelToPlay({ 'stars-1': 3, 'stars-2': 1 }, 3, 60)).toBe(3);
    expect(nextLevelToPlay({ 'stars-1': 3 }, 1, 60)).toBe(1);
    expect(totalStars({ 'stars-1': 3, 'stars-2': 1, 'points-1': 900 })).toBe(4);
  });
});

describe('power shot', () => {
  it('a long fast swipe is a power shot, a short flick a normal one', () => {
    const short = drag(200, 700, 0, -90, 0.12);
    const shortShot = swipeShot(short, short[short.length - 1].t);
    expect(shortShot).not.toBeNull();
    expect(shortShot!.super).toBeFalsy();
    const long = drag(200, 750, 0, -320, 0.25);
    const longShot = swipeShot(long, long[long.length - 1].t);
    expect(longShot!.super).toBe(true);
    expect(longShot!.power).toBeGreaterThan(shortShot!.power);
    expect(strokeLength(long, long[long.length - 1].t)).toBeGreaterThanOrEqual(KICK.superStroke);
  });

  it('a slow drag before a short flick does not count as a long stroke', () => {
    const slow = drag(200, 750, 0, -200, 2);
    const t = slow[slow.length - 1].t;
    const flick = drag(200, 550, 0, -80, 0.1, t + 1 / 60);
    const all = [...slow, ...flick];
    expect(strokeLength(all, all[all.length - 1].t)).toBeLessThan(KICK.superStroke);
  });

  it('holding Space long makes a power shot', () => {
    const ball = { x: 225, y: 300 };
    expect(keyShotFor(ball, 0, 225, 140, 0.1).super).toBeFalsy();
    const s = keyShotFor(ball, 0, 225, 140, KICK.superHold);
    expect(s.super).toBe(true);
    expect(superShot({ dx: 0, dy: -1, power: KICK.shotMax }).power).toBeLessThanOrEqual(KICK.shotMax * KICK.superPower + 1e-9);
  });
});

describe('world star locks', () => {
  const stars = (n: number): Record<string, number> => {
    const p: Record<string, number> = { gates: 1 };
    for (let i = 1; i <= n; i++) p[`stars-${i}`] = 1;
    return p;
  };

  it('a world needs its boss beaten and enough stars', () => {
    expect(firstLevelOf(1)).toBe(11);
    expect(worldOpen(0, {}, 1)).toBe(true);
    const need = WORLD_STARS[1];
    expect(worldOpen(1, stars(need - 1), 11)).toBe(false);
    expect(starsMissing(1, stars(need - 1))).toBe(1);
    expect(worldOpen(1, stars(need), 11)).toBe(true);
    expect(worldOpen(1, stars(need), 10)).toBe(false);
    expect(levelPlayable(11, stars(need - 1), 11)).toBe(false);
    expect(levelPlayable(10, stars(need - 1), 11)).toBe(true);
  });

  it('the thresholds grow from world to world', () => {
    for (let w = 1; w < WORLD_STARS.length; w++) expect(WORLD_STARS[w]).toBeGreaterThan(WORLD_STARS[w - 1]);
    expect(WORLD_STARS[0]).toBe(0);
  });

  it('old saves keep the worlds they had reached; opened worlds stay open', () => {
    const old: Record<string, number> = { 'stars-1': 1 };
    expect(syncWorlds(old, 31, 6)).toBe(true);
    expect(old.gates).toBe(1);
    expect(worldOpen(1, old, 31)).toBe(true);
    expect(worldOpen(3, old, 31)).toBe(true);
    expect(worldOpen(4, old, 31)).toBe(false);
    const p = stars(WORLD_STARS[1]);
    expect(syncWorlds(p, 11, 6)).toBe(true);
    expect(p['open-1']).toBe(1);
    expect(syncWorlds(p, 11, 6)).toBe(false);
  });

  it('the next level to play skips locked worlds', () => {
    const p = stars(10);
    for (let i = 1; i <= 10; i++) p[`stars-${i}`] = 1;
    expect(nextOpenLevel(p, 11, 60)).toBe(10);
    p['open-1'] = 1;
    expect(nextOpenLevel(p, 11, 60)).toBe(11);
  });
});

describe('keeper catch or parry', () => {
  it('slow shots at his body are caught; power shots and fast shots at full stretch are parried', () => {
    expect(keeperCatches(600, 0, false, 0.5)).toBe(true);
    expect(keeperCatches(1100, 0, true, 1)).toBe(false);
    expect(keeperCatches(1100, 0, false, 1)).toBe(true);
    expect(keeperCatches(1200, 0, false, 0)).toBe(false);
    expect(keeperCatches(600, KICK.keeperR + 6, false, 0.5)).toBe(false);
    expect(keeperCatches(250, KICK.keeperR + 6, false, 0.5)).toBe(true);
    // a better keeper catches more
    expect(keeperCatches(1100, 0, false, 1)).toBe(true);
  });
});
