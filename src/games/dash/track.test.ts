/**
 * Fairness of the generated tracks: a bot that only uses the real game rules searches a
 * way through, with one decision every 0.15 s (like a fast human). It never needs power-ups,
 * never stumbles, never crashes and never uses the double jump (that is only an extra option).
 */
import { describe, expect, it } from 'vitest';
import { DASH } from './config';
import {
  blockedSpan,
  bottomOf,
  cloneRunner,
  coinZ,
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
import { TrackGen, type Pattern, type TrackOut } from './track';

const DT = 1 / 120;
const DECISION_STEPS = 18;
const ACTIONS: Array<Action | null> = [null, 'left', 'right', 'jump', 'roll'];

function generate(seed: number, startZ: number, length: number, only: Pattern | null = null): TrackOut {
  const out: TrackOut = { obstacles: [], coins: [], powers: [] };
  new TrackGen(seed, startZ, only).fill(startZ + length, out);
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

/**
 * Breadth-first search over all decision sequences. Returns where it got stuck, or null.
 * reject: states that do not count as a way (e.g. "never touch the ground here").
 */
function findWay(obstacles: Obstacle[], startZ: number, length: number, reject?: (r: Runner) => boolean): number | null {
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
          const res = stepRunner(r, near, { speed: speedAt(r.z), superJump: false, doubleJump: false }, DT);
          if (res.crashed || res.bumped || reject?.(r)) ok = false;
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

  it('nothing pops up in view: everything appears beyond the view distance, also at high speed', () => {
    for (const startZ of [0, 2500, 6000, 14000]) {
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
          if (c.born !== undefined) continue; // jetpack and pogo coins fade in on purpose
          expect(coinZ(c, sim.runner.z) - camZ).toBeGreaterThanOrEqual(DASH.far);
        }
        for (const p of sim.powers) {
          if (seenPowers.has(p)) continue;
          seenPowers.add(p);
          if (p.born !== undefined) continue; // the gift after a pogo landing fades in on purpose
          expect(p.z - camZ).toBeGreaterThanOrEqual(DASH.far);
        }
      }
      expect(checked).toBeGreaterThan(20);
      if (startZ >= 6000) expect(sim.speed).toBeGreaterThan(speedAt(startZ));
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
    // the five power-ups and the pogo stick (the hoverboard is bought, never on the track)
    const more = [...generate(8, 0, 6000).powers, ...generate(9, 0, 6000).powers];
    expect(new Set([...powers, ...more].map((p) => p.kind))).toEqual(new Set(['magnet', 'jump', 'shield', 'double', 'jetpack', 'pogo']));
    expect(coins.some((c) => c.y > DASH.vehicleH)).toBe(true);
    // coins on moving trains
    expect(coins.some((c) => c.moving)).toBe(true);
  });

  it('never puts an obstacle on a roof: trains only carry coins', () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const start of [0, 5000, 14_000]) {
        const { obstacles } = generate(seed, start, 3000);
        expect(obstacles.filter((o) => o.base !== undefined), `seed ${seed} from ${start}`).toEqual([]);
        // and nothing small stands where a train is in the same lane
        const trains = obstacles.filter((o) => o.kind === 'vehicle' && !o.moving);
        for (const o of obstacles.filter((x) => x.kind !== 'vehicle' && x.kind !== 'ramp')) {
          const under = trains.find((t) => t.lane === o.lane && o.z + o.len > t.z && o.z < t.z + t.len);
          expect(under, `seed ${seed} ${o.kind} at ${o.z.toFixed(1)}`).toBeUndefined();
        }
      }
    }
  });

  it('never puts two things into each other in one lane', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { obstacles } = generate(seed, 0, 4000);
      for (const lane of [-1, 0, 1]) {
        const list = obstacles.filter((o) => o.lane === lane && o.base === undefined).sort((a, b) => a.z - b.z);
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
        // (other oncoming trains drive at the same speed and never touch it)
        const inWay = obstacles.filter((o) => !o.moving && o.lane === m.lane && o.z >= m.z && o.z < until);
        expect(inWay, `seed ${seed} moving at ${m.z}`).toEqual([]);
        expect(coins.filter((c) => !c.moving && c.lane === m.lane && c.z >= m.z && c.z < until)).toEqual([]);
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

  it('roof hopping: a ramp, then short oncoming trains; one jump from anywhere on a roof reaches the next one', () => {
    for (const start of [400, 4000, 13_000]) {
      for (let seed = 1; seed <= 6; seed++) {
        const { obstacles, coins } = generate(seed, start, 700, 'hop');
        const ramps = obstacles.filter((o) => o.kind === 'ramp').sort((a, b) => a.z - b.z);
        expect(ramps.length).toBeGreaterThan(0);
        // the stretches where the way stays on the roofs: from the top of the ramp to the end of the last train
        const regions = ramps.map((ramp, i) => {
          const next = ramps[i + 1]?.z ?? Infinity;
          const trains = obstacles.filter((o) => o.moving && o.z > ramp.z && o.z < next);
          expect(trains.length).toBeGreaterThanOrEqual(3);
          for (const t of trains) {
            // short trains: one or two wagons
            expect(t.len).toBeLessThanOrEqual(26.5);
            expect(coins.some((c) => c.moving && c.lane === t.lane && c.z > t.z && c.z < blockedSpan(t).to)).toBe(true);
          }
          return { from: ramp.z + ramp.len + 1, to: Math.max(...trains.map((t) => blockedSpan(t).to)) - 1 };
        });
        const onGround = (r: Runner): boolean =>
          r.y < DASH.vehicleH - 0.5 && regions.some((g) => r.z > g.from && r.z < g.to);
        const end = regions[regions.length - 1].to + 5;
        expect(findWay(obstacles, start, end - start, onGround), `seed ${seed} from ${start}`).toBeNull();
        // and there is always a way on the ground, too
        expect(findWay(obstacles, start, end - start), `ground, seed ${seed} from ${start}`).toBeNull();
      }
    }
  }, 120_000);

  it('roof hopping: clearly visible gaps between the mini trains, still reachable with one jump', () => {
    const air = (2 * DASH.jumpV) / DASH.gravity;
    for (const pattern of ['hop', 'climb'] as const) {
      for (const start of [500, 4000, 13_000]) {
        for (let seed = 1; seed <= 8; seed++) {
          const { obstacles } = generate(seed, start, 600, pattern);
          // (not the oncoming walls of the forced climb beside the ramp)
          const ramps = obstacles.filter((o) => o.kind === 'ramp');
          const wall = (o: Obstacle): boolean => ramps.some((r) => r.lane !== o.lane && o.z < r.z && blockedSpan(o).to >= r.z + r.len);
          const trains = obstacles.filter((o) => o.moving && !wall(o)).sort((a, b) => a.z - b.z);
          // consecutive mini trains of one group (one right behind the other, in runner positions)
          for (let i = 1; i < trains.length; i++) {
            const a = trains[i - 1];
            const b = trains[i];
            const gap = b.z - blockedSpan(a).to;
            if (gap > speedAt(a.z) * 0.6) continue; // the next group
            const v = speedAt(a.z);
            // in the world both drive towards the runner: the gap you see is 1.5 times as long
            const worldGap = gap * (1 + DASH.movingRatio);
            expect(worldGap, `${pattern} seed ${seed} at ${a.z.toFixed(0)}`).toBeGreaterThan(Math.max(7.5, v * 0.44));
            // the gap plus the roof after it take about one jump
            const cycle = (gap + blockedSpan(b).to - b.z) / v;
            expect(cycle).toBeLessThan(air * 1.06);
          }
        }
      }
    }
  });

  it('standing trains are short; most obstacles stand on the ground and there are many of them', () => {
    const { obstacles } = generate(9, 0, 12_000);
    const standing = obstacles.filter((o) => o.kind === 'vehicle' && !o.moving);
    // (the walls of the forced climb are the longest: ramp plus roof)
    expect(Math.max(...standing.map((o) => o.len))).toBeLessThanOrEqual(23);
    const small = obstacles.filter((o) => o.kind === 'hurdle' || o.kind === 'barrier' || o.kind === 'bar' || o.kind === 'block');
    // well over one ground obstacle every 20 m on average
    expect(small.length).toBeGreaterThan(12_000 / 20);
  });

  it('the forced climb comes regularly', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const { obstacles } = generate(seed, 0, 6000);
      // a ramp with trains in both other lanes right next to it
      const climbs = obstacles.filter((r) => r.kind === 'ramp').filter((r) =>
        [-1, 0, 1].filter((l) => l !== r.lane).every((l) => obstacles.some((o) => o.kind === 'vehicle' && o.lane === l && o.z <= r.z && blockedSpan(o).to >= r.z + r.len)),
      );
      expect(climbs.length, `seed ${seed}`).toBeGreaterThanOrEqual(6);
      expect(Math.min(...climbs.map((c) => c.z)), `seed ${seed}`).toBeLessThan(1400);
    }
  });

  it('forced climb: dense ground, then only a ramp leads on; from the roof mini trains, one jump reaches the next', () => {
    for (const start of [450, 4000, 13_000]) {
      for (let seed = 1; seed <= 6; seed++) {
        const { obstacles, coins } = generate(seed, start, 800, 'climb');
        const ramps = obstacles.filter((o) => o.kind === 'ramp').sort((a, b) => a.z - b.z);
        expect(ramps.length).toBeGreaterThan(0);
        const regions = ramps.map((ramp, i) => {
          const next = ramps[i + 1]?.z ?? Infinity;
          const roof = obstacles.find((o) => o.kind === 'vehicle' && !o.moving && o.lane === ramp.lane && Math.abs(o.z - ramp.z - ramp.len) < 1e-6)!;
          expect(roof).toBeDefined();
          const roofEnd = roof.z + roof.len;
          // the two other lanes are blocked by trains without a ramp from before the ramp until the end of the roof
          for (const l of [-1, 0, 1].filter((x) => x !== ramp.lane)) {
            const wall = obstacles.find((o) => o.kind === 'vehicle' && o.lane === l && o.z < ramp.z && blockedSpan(o).to >= roofEnd - 1e-6);
            expect(wall, `seed ${seed} from ${start} lane ${l}`).toBeDefined();
            expect(obstacles.some((o) => o.kind === 'ramp' && o.lane === l && Math.abs(o.z + o.len - wall!.z) < 1)).toBe(false);
          }
          // a dense stretch of ground obstacles before it
          const ground = obstacles.filter((o) => o.base === undefined && o.kind !== 'vehicle' && o.kind !== 'ramp' && o.z < ramp.z && o.z > ramp.z - 40 - speedAt(ramp.z) * 4);
          expect(ground.length, `seed ${seed} from ${start}`).toBeGreaterThanOrEqual(4);
          // then the short oncoming mini trains with coins on their roofs
          const trains = obstacles.filter((o) => o.moving && o.z >= roofEnd && o.z < next - 3);
          expect(trains.length).toBeGreaterThanOrEqual(3);
          for (const t of trains) {
            expect(t.len).toBeLessThanOrEqual(26.5);
            expect(coins.some((c) => c.moving && c.lane === t.lane && c.z > t.z && c.z < blockedSpan(t).to)).toBe(true);
          }
          return { ramp, roofEnd, from: ramp.z + ramp.len + 1, to: Math.max(...trains.map((t) => blockedSpan(t).to)) - 1 };
        });
        const end = regions[regions.length - 1].to + 5;
        // there is a way that stays on the roofs the whole time
        const onGround = (r: Runner): boolean => r.y < DASH.vehicleH - 0.5 && regions.some((g) => r.z > g.from && r.z < g.to);
        expect(findWay(obstacles, start, end - start, onGround), `roofs, seed ${seed} from ${start}`).toBeNull();
        // and there is no way past the wall without going up
        const r0 = regions[0];
        const stayDown = (r: Runner): boolean => r.y > 0.6 && r.z > r0.ramp.z - 1 && r.z < r0.roofEnd - 1;
        expect(findWay(obstacles, start, r0.roofEnd + 5 - start, stayDown), `forced, seed ${seed} from ${start}`).not.toBeNull();
      }
    }
  }, 180_000);

  it('gets denser with the distance', () => {
    const count = (from: number, to: number): number => {
      let n = 0;
      for (let seed = 1; seed <= 10; seed++) {
        const { obstacles } = generate(seed, 0, to + 50);
        n += obstacles.filter((o) => o.z >= from && o.z < to && o.kind !== 'ramp').length;
      }
      return n;
    };
    // obstacles per second at the speed of that stretch
    const perSecond = (from: number, to: number): number => (count(from, to) / (to - from)) * speedAt((from + to) / 2);
    const start = perSecond(100, 1000);
    const mid = perSecond(3000, 4500);
    const late = perSecond(10_000, 11_500);
    expect(mid).toBeGreaterThan(start * 1.35);
    expect(late).toBeGreaterThan(mid * 1.2);
  });

  it('a bot always finds a way through at the start', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { obstacles } = generate(seed, 0, 1600);
      expect(findWay(obstacles, 0, 1400), `seed ${seed}`).toBeNull();
    }
  }, 60_000);

  it('a bot always finds a way through at full difficulty', () => {
    for (let seed = 100; seed <= 111; seed++) {
      const start = 5000;
      const { obstacles } = generate(seed, start, 1800);
      expect(findWay(obstacles, start, 1600), `seed ${seed}`).toBeNull();
    }
  }, 120_000);

  it('a bot always finds a way through at very high speed (endless world)', () => {
    for (const start of [12_000, 20_000]) {
      for (let seed = 200; seed <= 207; seed++) {
        const { obstacles } = generate(seed, start, 1500);
        expect(findWay(obstacles, start, 1300), `seed ${seed} from ${start}`).toBeNull();
      }
    }
  }, 120_000);
});
