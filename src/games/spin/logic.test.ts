import { describe, expect, it } from 'vitest';
import { clamp } from '../../core/math';
import { SPIN } from './config';
import {
  TAU,
  angleDiff,
  arcCenter,
  arcContains,
  arcsOverlap,
  cellAt,
  generateLevel,
  levelBonusCoins,
  levelParams,
  localUnderBall,
  moverArc,
  moverSweep,
  paletteFor,
  ringCoins,
  ringPoints,
  startBall,
  stepBall,
  timeToReach,
  trackFor,
  type Ball,
  type BallEvent,
  type Level,
  type Ring,
} from './logic';
import { PALETTES } from './palettes';

const DT = 1 / 120;

function ring(over: Partial<Ring> = {}, index = 0): Ring {
  return { y: index * SPIN.ringSpacing, gaps: [{ start: 0, size: 0.8 }], dangers: [], movers: [], spin: 0, coin: null, ...over };
}

function level(rings: Ring[]): Level {
  return {
    number: 1,
    rings,
    finishY: rings.length * SPIN.ringSpacing,
    startRot: 0,
    palette: 0,
    music: 'spin-1',
  };
}

/** Tower rotation that puts ring angle a under the ball. */
function rotFor(a: number): number {
  return SPIN.ballAngle - a;
}

function fallUntil(lv: Level, ball: Ball, rot: number, stop: (e: BallEvent) => boolean, seconds = 3): BallEvent[] {
  const all: BallEvent[] = [];
  for (let i = 0; i < seconds * 120; i++) {
    const ev = stepBall(lv, ball, rot, 0, DT);
    all.push(...ev);
    if (ev.some(stop)) break;
  }
  return all;
}

describe('angles', () => {
  it('finds angles inside arcs, also across 0', () => {
    expect(arcContains({ start: 1, size: 0.5 }, 1.2)).toBe(true);
    expect(arcContains({ start: 1, size: 0.5 }, 1.6)).toBe(false);
    expect(arcContains({ start: TAU - 0.2, size: 0.5 }, 0.1)).toBe(true);
    expect(arcContains({ start: -0.2, size: 0.5 }, TAU - 0.1)).toBe(true);
  });

  it('detects overlapping arcs', () => {
    expect(arcsOverlap({ start: 0, size: 1 }, { start: 0.5, size: 1 })).toBe(true);
    expect(arcsOverlap({ start: 0, size: 1 }, { start: 1.2, size: 1 })).toBe(false);
    expect(arcsOverlap({ start: TAU - 0.3, size: 0.5 }, { start: 0.1, size: 0.2 })).toBe(true);
  });

  it('computes the shortest angle difference', () => {
    expect(angleDiff(0.1, TAU - 0.1)).toBeCloseTo(-0.2);
    expect(angleDiff(TAU - 0.1, 0.1)).toBeCloseTo(0.2);
    expect(arcCenter({ start: TAU - 0.2, size: 0.4 })).toBeCloseTo(0);
  });

  it('turning the tower changes the angle under the ball', () => {
    const r = ring();
    expect(localUnderBall(r, rotFor(1), 0)).toBeCloseTo(1);
    expect(localUnderBall(r, rotFor(1) - 0.5, 0)).toBeCloseTo(1.5);
    // a spinning ring moves by itself
    expect(localUnderBall({ ...r, spin: 1 }, rotFor(1), 0.5)).toBeCloseTo(0.5);
  });

  it('tells gap, solid and danger apart, with moving dangers', () => {
    const r = ring({
      gaps: [{ start: 0, size: 0.5 }],
      dangers: [{ start: 2, size: 0.5 }],
      movers: [{ base: 4, size: 0.4, amp: 0.5, speed: 1, phase: 0 }],
    });
    expect(cellAt(r, 0.2, 0)).toBe('gap');
    expect(cellAt(r, 1, 0)).toBe('solid');
    expect(cellAt(r, 2.2, 0)).toBe('danger');
    expect(cellAt(r, 4, 0)).toBe('danger');
    const t = Math.PI / 2; // mover is at base + amp now
    expect(cellAt(r, 4, t)).toBe('solid');
    expect(cellAt(r, 4.5, t)).toBe('danger');
    expect(arcContains(moverSweep(r.movers[0]), arcCenter(moverArc(r.movers[0], t)))).toBe(true);
  });
});

describe('the ball', () => {
  it('bounces on a solid ring back to the same height', () => {
    const lv = level([ring()]);
    const ball = startBall();
    const ev = fallUntil(lv, ball, rotFor(3), (e) => e.type === 'bounce');
    expect(ev.find((e) => e.type === 'bounce')).toMatchObject({ ring: 0, streak: 0 });
    expect(ball.vy).toBe(-SPIN.bounceVelocity);
    expect(ball.ring).toBe(0);
    let top = ball.y;
    for (let i = 0; i < 60; i++) {
      stepBall(lv, ball, rotFor(3), 0, DT);
      top = Math.min(top, ball.y);
    }
    expect(-top).toBeGreaterThan(110);
  });

  it('falls through a gap and counts the streak', () => {
    const lv = level([ring({}, 0), ring({}, 1), ring({ gaps: [{ start: 2, size: 0.5 }] }, 2)]);
    const ball = startBall();
    const ev = fallUntil(lv, ball, rotFor(0.4), (e) => e.type === 'bounce');
    expect(ev.filter((e) => e.type === 'pass').map((e) => (e as { streak: number }).streak)).toEqual([1, 2]);
    expect(ev.at(-1)).toMatchObject({ type: 'bounce', ring: 2, streak: 2 });
    expect(ball.streak).toBe(0);
  });

  it('dies on a danger field', () => {
    const lv = level([ring({ dangers: [{ start: 2, size: 1 }] })]);
    const ball = startBall();
    const ev = fallUntil(lv, ball, rotFor(2.5), (e) => e.type === 'die');
    expect(ev.at(-1)).toMatchObject({ type: 'die', ring: 0 });
  });

  it('catches fire after three rings and smashes the next one, then lands safely', () => {
    const danger = { dangers: [{ start: 0, size: TAU - 1 }], gaps: [{ start: TAU - 1, size: 0.5 }] };
    const lv = level([
      ring({}, 0),
      ring({}, 1),
      ring({}, 2),
      ring({ dangers: [{ start: 0.1, size: 0.6 }], gaps: [{ start: 3, size: 0.5 }] }, 3),
      ring(danger, 4),
      ring({}, 5),
    ]);
    const ball = startBall();
    const ev = fallUntil(lv, ball, rotFor(0.4), (e) => e.type === 'bounce' || e.type === 'die');
    const types = ev.map((e) => e.type);
    expect(types).toEqual(['pass', 'pass', 'pass', 'fire', 'smash', 'bounce']);
    expect(ev.at(-1)).toMatchObject({ ring: 4, shielded: true });
    expect(ball.burning).toBe(false);
    expect(ball.shield).toBe(false);
  });

  it('finishes on the platform below the last ring', () => {
    const lv = level([ring({ gaps: [{ start: 0, size: 1 }] })]);
    const ball = startBall();
    const ev = fallUntil(lv, ball, rotFor(0.5), (e) => e.type === 'finish');
    expect(ev.at(-1)).toEqual({ type: 'finish' });
  });

  it('predicts when it reaches a height', () => {
    const lv = level([ring()]);
    const ball = startBall();
    const predicted = timeToReach(ball, 0);
    let t = 0;
    while (stepBall(lv, ball, rotFor(3), 0, DT).length === 0) t += DT;
    expect(Math.abs(t - predicted)).toBeLessThan(0.02);
  });
});

describe('levels', () => {
  const LEVELS = Array.from({ length: 80 }, (_, i) => generateLevel(i + 1));

  it('are the same every time', () => {
    expect(generateLevel(7)).toEqual(generateLevel(7));
    expect(generateLevel(7)).not.toEqual(generateLevel(8));
  });

  it('get longer and harder, within limits', () => {
    expect(generateLevel(1).rings.length).toBe(SPIN.ringsStart);
    expect(generateLevel(2).rings.length).toBe(SPIN.ringsStart + SPIN.ringsPerLevel);
    expect(generateLevel(200).rings.length).toBe(SPIN.ringsMax);
    expect(levelParams(10).gap).toBeLessThan(levelParams(1).gap);
    expect(levelParams(500).gap).toBe(SPIN.gapMin);
    expect(levelParams(10).dangerCount).toBeGreaterThan(levelParams(1).dangerCount);
    expect(levelParams(1).moverChance).toBe(0);
    expect(levelParams(1).spinChance).toBe(0);
    const before = (from: number): Level[] => LEVELS.slice(0, from - 1);
    const movers = before(SPIN.moverFromLevel).flatMap((l) => l.rings.flatMap((r) => r.movers));
    expect(movers).toHaveLength(0);
    const spins = before(SPIN.spinFromLevel).flatMap((l) => l.rings.filter((r) => r.spin !== 0));
    expect(spins).toHaveLength(0);
    expect(LEVELS[SPIN.moverFromLevel - 1].rings.some((r) => r.movers.length > 0)).toBe(true);
    expect(LEVELS.slice(SPIN.spinFromLevel - 1, 12).some((l) => l.rings.some((r) => r.spin !== 0))).toBe(true);
    // moving danger gets faster later
    expect(levelParams(30).moverSpeed).toBeGreaterThan(levelParams(SPIN.moverFromLevel).moverSpeed);
    // some rings have two small gaps (both smaller than a normal gap of that level)
    const twins = LEVELS.slice(SPIN.twinFromLevel - 1, 40).flatMap((l) =>
      l.rings.filter((r) => r.gaps.length === 2 && r.gaps.every((g) => g.size < levelParams(l.number).gap * 0.85)),
    );
    expect(twins.length).toBeGreaterThan(20);
    const early = before(SPIN.twinFromLevel).flatMap((l) =>
      l.rings.filter((r) => r.gaps.length === 2 && r.gaps.every((g) => g.size < levelParams(l.number).gap * 0.85)),
    );
    expect(early).toHaveLength(0);
  });

  it('every ring has a gap, and danger never covers a whole ring', () => {
    for (const lv of LEVELS) {
      for (const [i, r] of lv.rings.entries()) {
        expect(r.gaps.length, `level ${lv.number} ring ${i}`).toBeGreaterThan(0);
        // small gaps come only in pairs (two small gaps instead of one normal gap)
        const min = r.gaps.length === 2 && r.gaps.some((g) => g.size < SPIN.gapMin) ? SPIN.twinGapMin : SPIN.gapMin;
        for (const g of r.gaps) expect(g.size).toBeGreaterThanOrEqual(min);
        const danger = r.dangers.reduce((s, d) => s + d.size, 0);
        expect(danger).toBeLessThanOrEqual(SPIN.dangerShareMax * TAU + 1e-9);
        let solid = 0;
        for (let k = 0; k < 360; k++) if (cellAt(r, (k / 360) * TAU, 0) === 'solid') solid++;
        expect(solid, `level ${lv.number} ring ${i}`).toBeGreaterThan(90);
        // gaps and danger fields never overlap
        for (const d of [...r.dangers, ...r.movers.map(moverSweep)]) {
          for (const g of r.gaps) expect(arcsOverlap(d, g)).toBe(false);
        }
      }
    }
  });

  it('the ball starts on a safe spot and the first ring has no danger', () => {
    for (const lv of LEVELS) {
      const first = lv.rings[0];
      expect(first.dangers.length + first.movers.length).toBe(0);
      expect(cellAt(first, localUnderBall(first, lv.startRot, 0), 0)).toBe('solid');
    }
  });

  it('a straight fall through a gap never lands on danger', () => {
    for (const lv of LEVELS) {
      for (let i = 0; i < lv.rings.length - 1; i++) {
        const upper = lv.rings[i];
        const lower = lv.rings[i + 1];
        if (upper.spin !== 0 || lower.spin !== 0) {
          // below or on a spinning ring the landing spot is unknown, so there is no danger at all
          expect(lower.dangers.length + lower.movers.length, `level ${lv.number} ring ${i + 1}`).toBe(0);
          if (upper.spin !== 0) expect(upper.dangers.length + upper.movers.length).toBe(0);
          continue;
        }
        for (const g of upper.gaps) {
          const from = g.start - SPIN.safeMargin * 0.95;
          const to = g.start + g.size + SPIN.safeMargin * 0.95;
          for (let a = from; a <= to; a += 0.01) {
            const hit =
              lower.dangers.some((d) => arcContains(d, a)) || lower.movers.some((m) => arcContains(moverSweep(m), a));
            if (hit) expect.fail(`level ${lv.number} ring ${i + 1} angle ${a.toFixed(2)}`);
          }
        }
      }
    }
  });

  it('cycle through palettes and change the music every few levels', () => {
    const used = new Set(LEVELS.slice(0, PALETTES.length).map((l) => l.palette));
    expect(used.size).toBe(PALETTES.length);
    expect(PALETTES.length).toBeGreaterThanOrEqual(8);
    expect(trackFor(1)).toBe('spin-1');
    expect(trackFor(SPIN.levelsPerTrack)).toBe('spin-1');
    expect(trackFor(SPIN.levelsPerTrack + 1)).toBe('spin-2');
    expect(new Set(LEVELS.map((l) => l.music)).size).toBe(4);
    expect(paletteFor(PALETTES.length + 1)).toBe(0);
  });
});

describe('rewards', () => {
  it('gives points by combo and level', () => {
    expect(ringPoints(1, 1)).toBe(1);
    expect(ringPoints(3, 2)).toBe(6);
    expect(ringPoints(0, 4)).toBe(4);
  });

  it('gives a coin every few rings and a level bonus', () => {
    expect(ringCoins(0, SPIN.ringsPerCoin - 1)).toBe(0);
    expect(ringCoins(SPIN.ringsPerCoin - 1, SPIN.ringsPerCoin)).toBe(1);
    expect(ringCoins(0, SPIN.ringsPerCoin * 3)).toBe(3);
    expect(levelBonusCoins(5)).toBeGreaterThan(levelBonusCoins(1));
  });
});

// ------------------------------------------------------------ playability

/** For every ring angle: how many bounces a player needs to reach a gap (static view). */
const ROUTE_STEPS = 360;
const routeCache = new WeakMap<Ring, number[]>();

function routeMap(r: Ring, speed: number): number[] {
  const cached = routeCache.get(r);
  if (cached) return cached;
  const step = TAU / ROUTE_STEPS;
  const angle = (k: number): number => k * step;
  const blocked = (a: number): boolean =>
    [-0.12, 0, 0.12].some((d) => r.dangers.some((x) => arcContains(x, a + d)));
  const isGap = (a: number): boolean => [-0.05, 0, 0.05].every((d) => r.gaps.some((g) => arcContains(g, a + d)));
  const period = (2 * SPIN.bounceVelocity) / SPIN.gravity;
  const reach = Math.floor((speed * period * 0.8) / step);
  const dist = new Array<number>(ROUTE_STEPS).fill(Infinity);
  let frontier: number[] = [];
  for (let k = 0; k < ROUTE_STEPS; k++) {
    if (isGap(angle(k))) {
      dist[k] = 0;
      frontier.push(k);
    }
  }
  for (let level = 1; frontier.length > 0; level++) {
    const next: number[] = [];
    for (const k of frontier) {
      for (let d = -reach; d <= reach; d++) {
        const j = (k + d + ROUTE_STEPS) % ROUTE_STEPS;
        if (dist[j] === Infinity && !blocked(angle(j))) {
          dist[j] = level;
          next.push(j);
        }
      }
    }
    frontier = next;
  }
  routeCache.set(r, dist);
  return dist;
}

/**
 * A simple player: before each landing it picks a reachable spot that is a gap,
 * or else a safe spot with the shortest route to a gap, and turns there at keyboard speed.
 */
function plan(lv: Level, ball: Ball, rot: number, t: number, speed: number, prevTarget: number): number {
  if (ball.ring >= lv.rings.length || ball.burning) return rot;
  const r = lv.rings[ball.ring];
  const T = timeToReach(ball, r.y);
  if (!Number.isFinite(T)) return rot;
  const reach = speed * T * 0.85;
  const at = t + T;
  const route = routeMap(r, speed);
  let best = rot;
  let bestScore = Infinity;
  const safe = (a: number): boolean =>
    [-0.12, 0, 0.12].every((d) => [-0.04, 0, 0.04].every((dt) => cellAt(r, a + d, at + dt) !== 'danger'));
  for (let d = -reach; d <= reach + 1e-9; d += 0.02) {
    const target = rot + d;
    const a = localUnderBall(r, target, at);
    const tie = Math.abs(target - prevTarget) * 0.01;
    let score: number;
    if (cellAt(r, a, at) === 'gap' && cellAt(r, a - 0.05, at) === 'gap' && cellAt(r, a + 0.05, at) === 'gap') {
      score = -100 + Math.abs(d) * 0.1 + tie;
    } else if (ball.shield || safe(a)) {
      const bounces = route[Math.round((a / TAU) * ROUTE_STEPS) % ROUTE_STEPS];
      const near = Math.min(...r.gaps.map((g) => Math.abs(angleDiff(a, arcCenter(g)))));
      score = (Number.isFinite(bounces) ? bounces * 10 : 1000) + near + tie;
    } else {
      continue;
    }
    if (score < bestScore) {
      bestScore = score;
      best = target;
    }
  }
  return best;
}

function botPlays(lv: Level, maxSeconds = 300): 'finish' | 'die' | 'timeout' {
  const ball = startBall();
  let rot = lv.startRot;
  let target = rot;
  let t = 0;
  const speed = SPIN.keySpeed * 0.75;
  for (let step = 0; step < maxSeconds * 120; step++) {
    if (step % 3 === 0) target = plan(lv, ball, rot, t, speed, target);
    rot += clamp(target - rot, -speed * DT, speed * DT);
    const ev = stepBall(lv, ball, rot, t, DT);
    t += DT;
    if (ev.some((e) => e.type === 'die')) return 'die';
    if (ev.some((e) => e.type === 'finish')) return 'finish';
  }
  return 'timeout';
}

describe('playability', () => {
  it('a careful player can finish every one of the first 60 levels with the keyboard', () => {
    for (let n = 1; n <= 60; n++) {
      expect(botPlays(generateLevel(n)), `level ${n}`).toBe('finish');
    }
  }, 30_000);
});
