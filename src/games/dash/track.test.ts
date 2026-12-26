/**
 * Fairness of the generated tracks: a bot that only uses the real game rules searches a
 * way through, with one decision every 0.15 s (like a fast human). It never needs power-ups,
 * never stumbles and never crashes.
 */
import { describe, expect, it } from 'vitest';
import { DASH } from './config';
import {
  blockedSpan,
  bottomOf,
  cloneRunner,
  frontAt,
  newRunner,
  pushAction,
  speedAt,
  stepRunner,
  topAt,
  type Action,
  type Obstacle,
  type Runner,
} from './logic';
import { DashSim } from './sim';
import { TrackGen, type TrackOut } from './track';

const DT = 1 / 120;
const DECISION_STEPS = 18;
const ACTIONS: Array<Action | null> = [null, 'left', 'right', 'jump', 'roll'];

function generate(seed: number, startZ: number, length: number): TrackOut {
  const out: TrackOut = { obstacles: [], coins: [], powers: [] };
  new TrackGen(seed, startZ).fill(startZ + length, out);
  return out;
}

function key(r: Runner): string {
  return [
    r.lane,
    r.fromLane,
    Math.round(r.switchT * 4),
    Math.round(r.y * 4),
    Math.round(r.vy / 2),
    r.grounded ? 1 : 0,
    Math.round(r.roll * 8),
    r.rollHold ? 1 : 0,
    r.buffered ?? '-',
  ].join(',');
}

/** Breadth-first search over all decision sequences. Returns where it got stuck, or null. */
function findWay(obstacles: Obstacle[], startZ: number, length: number): number | null {
  let frontier: Runner[] = [newRunner(startZ, 0)];
  let z = startZ;
  while (z < startZ + length) {
    const speed = speedAt(z);
    const reach = speed * DECISION_STEPS * DT + 2;
    const near = obstacles.filter((o) => {
      const s = blockedSpan(o);
      return s.to >= z - 1 && s.from <= z + reach;
    });
    const next = new Map<string, Runner>();
    for (const state of frontier) {
      for (const a of ACTIONS) {
        const r = cloneRunner(state);
        if (a) pushAction(r, a);
        let ok = true;
        for (let i = 0; i < DECISION_STEPS && ok; i++) {
          const res = stepRunner(r, near, { speed: speedAt(r.z), superJump: false }, DT);
          if (res.crashed || res.bumped || res.tripped) ok = false;
        }
        if (ok) {
          const k = key(r);
          if (!next.has(k)) next.set(k, r);
        }
      }
    }
    if (next.size === 0) return z;
    frontier = [...next.values()].slice(0, 300);
    z = frontier[0].z;
  }
  return null;
}

describe('Street Dash track', () => {
  it('is the same for the same seed', () => {
    const a = generate(42, 0, 800);
    const b = generate(42, 0, 800);
    expect(a.obstacles).toEqual(b.obstacles);
    expect(a.coins).toEqual(b.coins);
    expect(generate(43, 0, 800).obstacles).not.toEqual(a.obstacles);
  });

  it('nothing pops up in view: everything appears beyond the view distance, also at top speed', () => {
    for (const startZ of [0, 2500, 6000]) {
      const sim = new DashSim(31 + startZ, startZ);
      const seenObstacles = new Set(sim.obstacles);
      const seenCoins = new Set(sim.coins);
      const seenPowers = new Set(sim.powers);
      let checked = 0;
      for (let i = 0; i < 120 * 40; i++) {
        sim.safe = 5; // keep running through everything
        sim.step(DT);
        const camZ = sim.runner.z - DASH.camBack;
        for (const o of sim.obstacles) {
          if (seenObstacles.has(o)) continue;
          seenObstacles.add(o);
          checked++;
          expect(frontAt(o, sim.runner.z) - camZ, `obstacle at ${o.z}`).toBeGreaterThanOrEqual(DASH.far);
        }
        for (const c of sim.coins) {
          if (seenCoins.has(c)) continue;
          seenCoins.add(c);
          if (c.born !== undefined) continue; // jetpack coins fade in on purpose
          expect(c.z - camZ).toBeGreaterThanOrEqual(DASH.far);
        }
        for (const p of sim.powers) {
          if (seenPowers.has(p)) continue;
          seenPowers.add(p);
          expect(p.z - camZ).toBeGreaterThanOrEqual(DASH.far);
        }
      }
      expect(checked).toBeGreaterThan(20);
      if (startZ >= 6000) expect(sim.speed).toBe(DASH.speedMax);
    }
  });

  it('starts with a calm stretch', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { obstacles } = generate(seed, 0, 300);
      expect(Math.min(...obstacles.map((o) => o.z))).toBeGreaterThanOrEqual(DASH.introLength);
    }
  });

  it('has varied obstacles, coins and power-ups', () => {
    const { obstacles, coins, powers } = generate(7, 0, 6000);
    const kinds = new Set(obstacles.map((o) => o.kind));
    for (const k of ['hurdle', 'barrier', 'bar', 'block', 'vehicle', 'ramp']) expect(kinds.has(k as Obstacle['kind']), k).toBe(true);
    expect(obstacles.some((o) => o.moving)).toBe(true);
    expect(coins.length).toBeGreaterThan(600);
    expect(new Set(powers.map((p) => p.kind)).size).toBe(5);
    expect(coins.some((c) => c.y > DASH.vehicleH)).toBe(true);
  });

  it('never puts two things into each other in one lane', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { obstacles } = generate(seed, 0, 4000);
      for (const lane of [-1, 0, 1]) {
        const list = obstacles.filter((o) => o.lane === lane).sort((a, b) => a.z - b.z);
        for (let i = 1; i < list.length; i++) {
          const prev = blockedSpan(list[i - 1]);
          expect(list[i].z, `seed ${seed} lane ${lane} at ${list[i].z}`).toBeGreaterThanOrEqual(prev.to - 1e-6);
        }
      }
    }
  });

  it('every ramp leads onto a standing vehicle', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { obstacles } = generate(seed, 0, 4000);
      for (const ramp of obstacles.filter((o) => o.kind === 'ramp')) {
        const v = obstacles.find((o) => o.kind === 'vehicle' && o.lane === ramp.lane && Math.abs(o.z - (ramp.z + ramp.len)) < 1e-6);
        expect(v, `seed ${seed} ramp at ${ramp.z}`).toBeDefined();
        expect(v!.moving).toBe(false);
      }
    }
  });

  it('keeps the lane of an oncoming vehicle empty while it drives', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { obstacles, coins } = generate(seed, 0, 5000);
      for (const m of obstacles.filter((o) => o.moving)) {
        // everything the vehicle could drive through, seen from the runner
        const until = m.z + (DASH.far * DASH.movingRatio) / (1 + DASH.movingRatio) + m.len;
        const inWay = obstacles.filter((o) => o !== m && o.lane === m.lane && o.z >= m.z && o.z < until);
        expect(inWay, `seed ${seed} moving at ${m.z}`).toEqual([]);
        expect(coins.filter((c) => c.lane === m.lane && c.z >= m.z && c.z < until)).toEqual([]);
        // and it never drives into something placed before it
        const before = obstacles.filter((o) => o !== m && o.lane === m.lane && o.z < m.z);
        for (const o of before) {
          const passed = blockedSpan(o).to;
          expect(frontAt(m, passed), `seed ${seed}`).toBeGreaterThan(passed);
        }
      }
    }
  });

  it('puts every coin where it can be collected', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { obstacles, coins } = generate(seed, 0, 4000);
      for (const c of coins) {
        for (const o of obstacles) {
          if (o.lane !== c.lane || o.moving) continue;
          if (c.z < o.z || c.z > o.z + o.len) continue;
          const inside = c.y > bottomOf(o) && c.y < topAt(o, c.z - o.z);
          expect(inside, `seed ${seed} coin at ${c.z.toFixed(1)} in ${o.kind}`).toBe(false);
        }
      }
    }
  });

  it('the bot is not too clever: it gets stuck at walls and needs to jump and roll', () => {
    const ob = (kind: Obstacle['kind'], lane: number, z: number, len = 1): Obstacle => ({ kind, lane, z, len, moving: false, style: 0 });
    expect(findWay([ob('block', -1, 60), ob('block', 0, 60), ob('block', 1, 60)], 0, 120)).not.toBeNull();
    expect(findWay([ob('vehicle', -1, 60, 20), ob('vehicle', 0, 60, 20), ob('vehicle', 1, 60, 20)], 0, 120)).not.toBeNull();
    // jump over, roll under, ramp up
    expect(findWay([ob('barrier', -1, 60), ob('barrier', 0, 60), ob('barrier', 1, 60)], 0, 120)).toBeNull();
    expect(findWay([ob('bar', -1, 60), ob('bar', 0, 60), ob('bar', 1, 60)], 0, 120)).toBeNull();
    expect(
      findWay([ob('ramp', 0, 55, DASH.rampLen), ob('vehicle', 0, 60, 30), ob('vehicle', -1, 50, 40), ob('vehicle', 1, 50, 40)], 0, 120),
    ).toBeNull();
    // a moving vehicle in the only free lane is a wall
    const moving: Obstacle = { ...ob('vehicle', 0, 60, 14), moving: true };
    expect(findWay([ob('vehicle', -1, 40, 40), moving, ob('vehicle', 1, 40, 40)], 0, 120)).not.toBeNull();
  });

  it('a bot always finds a way through at the start', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { obstacles } = generate(seed, 0, 1600);
      expect(findWay(obstacles, 0, 1400), `seed ${seed}`).toBeNull();
    }
  }, 60_000);

  it('a bot always finds a way through at top speed', () => {
    for (let seed = 100; seed <= 111; seed++) {
      const start = 5000;
      expect(speedAt(start)).toBe(DASH.speedMax);
      const { obstacles } = generate(seed, start, 1800);
      expect(findWay(obstacles, start, 1600), `seed ${seed}`).toBeNull();
    }
  }, 60_000);
});
