import { describe, expect, it } from 'vitest';
import { DASH } from './config';
import {
  blockedSpan,
  frontAt,
  musicAt,
  newRunner,
  pushAction,
  runnerLane,
  speedAt,
  stepRunner,
  zoneCount,
  type Obstacle,
  type Runner,
  type StepResult,
} from './logic';
import { DashSim } from './sim';

const DT = 1 / 120;

function ob(kind: Obstacle['kind'], lane: number, z: number, len?: number, moving = false): Obstacle {
  const depth = { hurdle: DASH.hurdleD, barrier: DASH.barrierD, bar: DASH.barD, block: DASH.blockD, ramp: DASH.rampLen, vehicle: 12 }[kind];
  return { kind, lane, z, len: len ?? depth, moving, style: 0 };
}

/** Runs until the runner reaches z (or something happens). */
function runTo(r: Runner, obstacles: Obstacle[], z: number, speed = 15, superJump = false): StepResult[] {
  const out: StepResult[] = [];
  for (let i = 0; i < 20_000 && r.z < z; i++) {
    const res = stepRunner(r, obstacles, { speed, superJump }, DT);
    out.push(res);
    if (res.crashed) break;
  }
  return out;
}

const crashed = (list: StepResult[]) => list.some((r) => r.crashed);
const tripped = (list: StepResult[]) => list.some((r) => r.tripped);
const bumped = (list: StepResult[]) => list.some((r) => r.bumped);

describe('speed, zones and music', () => {
  it('speeds up with the distance up to a limit', () => {
    expect(speedAt(0)).toBe(DASH.speedStart);
    expect(speedAt(1000)).toBeGreaterThan(speedAt(100));
    expect(speedAt(1e6)).toBe(DASH.speedMax);
  });

  it('changes the world and the music by distance', () => {
    expect(zoneCount(0)).toBe(0);
    expect(zoneCount(DASH.zoneLength + 1)).toBe(1);
    expect(musicAt(0)).toBe('dash-1');
    expect(musicAt(DASH.zoneLength + 1)).toBe('dash-2');
    expect(musicAt(DASH.zoneLength * 2 + 1)).toBe('dash-3');
    expect(musicAt(DASH.zoneLength * 3 + 1)).toBe('dash-1');
  });
});

describe('runner moves', () => {
  it('switches lanes smoothly, but not beyond the outer lanes', () => {
    const r = newRunner();
    pushAction(r, 'left');
    stepRunner(r, [], { speed: 15, superJump: false }, DT);
    expect(r.lane).toBe(-1);
    expect(r.x).toBeGreaterThan(-DASH.laneW);
    runTo(r, [], 10);
    expect(r.x).toBeCloseTo(-DASH.laneW);
    pushAction(r, 'left');
    const res = stepRunner(r, [], { speed: 15, superJump: false }, DT);
    expect(res.edge).toBe(true);
    expect(r.lane).toBe(-1);
  });

  it('jumps about 1.5 high and lands again', () => {
    const r = newRunner();
    pushAction(r, 'jump');
    let top = 0;
    let landed = false;
    for (let i = 0; i < 120; i++) {
      const res = stepRunner(r, [], { speed: 15, superJump: false }, DT);
      top = Math.max(top, r.y);
      if (res.landed) landed = true;
    }
    expect(top).toBeGreaterThan(1.45);
    expect(top).toBeLessThan(1.7);
    expect(landed).toBe(true);
    expect(r.y).toBe(0);
  });

  it('jumps much higher with the spring shoes', () => {
    const r = newRunner();
    pushAction(r, 'jump');
    let top = 0;
    for (let i = 0; i < 150; i++) {
      stepRunner(r, [], { speed: 15, superJump: true }, DT);
      top = Math.max(top, r.y);
    }
    expect(top).toBeGreaterThan(3.8);
  });

  it('a jump in the air waits until the landing (buffer)', () => {
    const r = newRunner();
    pushAction(r, 'jump');
    for (let i = 0; i < 50; i++) stepRunner(r, [], { speed: 15, superJump: false }, DT);
    expect(r.grounded).toBe(false);
    pushAction(r, 'jump');
    let jumps = 0;
    for (let i = 0; i < 40; i++) if (stepRunner(r, [], { speed: 15, superJump: false }, DT).jumped) jumps++;
    expect(jumps).toBe(1);
  });

  it('rolling in the air drops fast and keeps rolling after the landing', () => {
    const r = newRunner();
    pushAction(r, 'jump');
    for (let i = 0; i < 20; i++) stepRunner(r, [], { speed: 15, superJump: false }, DT);
    const high = r.y;
    pushAction(r, 'roll');
    let steps = 0;
    while (!r.grounded && steps < 100) {
      stepRunner(r, [], { speed: 15, superJump: false }, DT);
      steps++;
    }
    expect(high).toBeGreaterThan(1);
    expect(steps).toBeLessThan(12);
    expect(r.roll).toBeGreaterThan(DASH.rollTime - 0.05);
  });
});

describe('obstacles', () => {
  it('crashes into a barrier, but jumps over it', () => {
    expect(crashed(runTo(newRunner(), [ob('barrier', 0, 10)], 20))).toBe(true);
    const r = newRunner();
    const res: StepResult[] = runTo(r, [ob('barrier', 0, 10)], 5.5);
    pushAction(r, 'jump');
    res.push(...runTo(r, [ob('barrier', 0, 10)], 20));
    expect(crashed(res)).toBe(false);
  });

  it('trips over a hurdle (no crash)', () => {
    const res = runTo(newRunner(), [ob('hurdle', 0, 10)], 20);
    expect(tripped(res)).toBe(true);
    expect(crashed(res)).toBe(false);
  });

  it('must roll under a bar', () => {
    expect(crashed(runTo(newRunner(), [ob('bar', 0, 10)], 20))).toBe(true);
    const r = newRunner();
    runTo(r, [], 7);
    pushAction(r, 'roll');
    expect(crashed(runTo(r, [ob('bar', 0, 10)], 20))).toBe(false);
  });

  it('cannot jump over a tall block or a vehicle', () => {
    for (const o of [ob('block', 0, 10), ob('vehicle', 0, 10, 20)]) {
      const r = newRunner();
      runTo(r, [], 6);
      pushAction(r, 'jump');
      expect(crashed(runTo(r, [o], 40)), o.kind).toBe(true);
    }
  });

  it('runs up a ramp onto the roof and drops down at the end', () => {
    const r = newRunner();
    const list = [ob('ramp', 0, 10, DASH.rampLen), ob('vehicle', 0, 10 + DASH.rampLen, 15)];
    const res = runTo(r, list, 20);
    expect(crashed(res)).toBe(false);
    expect(r.y).toBeCloseTo(DASH.vehicleH);
    const after = runTo(r, list, 50);
    expect(crashed(after)).toBe(false);
    expect(after.some((x) => x.landed)).toBe(true);
    expect(r.y).toBe(0);
  });

  it('bounces back from the side of a vehicle and stumbles', () => {
    const r = newRunner();
    const list = [ob('vehicle', 1, 0, 40)];
    runTo(r, list, 10);
    pushAction(r, 'right');
    const res = runTo(r, list, 20);
    expect(bumped(res)).toBe(true);
    expect(crashed(res)).toBe(false);
    expect(runnerLane(r)).toBe(0);
  });

  it('jumps from roof to roof', () => {
    const r = newRunner();
    const list = [ob('ramp', 0, 5, DASH.rampLen), ob('vehicle', 0, 10, 30), ob('vehicle', 1, 12, 30)];
    runTo(r, list, 20);
    pushAction(r, 'right');
    const res = runTo(r, list, 35);
    expect(crashed(res) || bumped(res)).toBe(false);
    expect(r.y).toBeCloseTo(DASH.vehicleH);
    expect(runnerLane(r)).toBe(1);
  });

  it('oncoming vehicles drive towards the runner', () => {
    const m = ob('vehicle', 0, 50, 12, true);
    expect(frontAt(m, 0)).toBeGreaterThan(50);
    expect(frontAt(m, 50)).toBe(50);
    expect(blockedSpan(m).to).toBeCloseTo(50 + 12 / (1 + DASH.movingRatio));
    expect(crashed(runTo(newRunner(), [m], 60))).toBe(true);
    const r = newRunner();
    runTo(r, [], 10);
    pushAction(r, 'left');
    expect(crashed(runTo(r, [m], 80))).toBe(false);
  });
});

describe('a run', () => {
  it('counts distance and coins, doubled with the x2 power-up', () => {
    const sim = new DashSim(1);
    for (let i = 0; i < 120; i++) sim.step(DT);
    const one = sim.score;
    expect(one).toBeGreaterThan(DASH.speedStart * 0.95);
    sim.active.double = 5;
    const before = sim.score;
    for (let i = 0; i < 120; i++) sim.step(DT);
    expect(sim.score - before).toBeGreaterThan(one * 1.9);
  });

  it('two stumbles close together: the drone catches you', () => {
    const sim = new DashSim(2);
    sim.obstacles.length = 0;
    sim.obstacles.push(ob('hurdle', 0, 20), ob('hurdle', 0, 40));
    for (let i = 0; i < 600 && !sim.over; i++) sim.step(DT);
    expect(sim.over).toBe('caught');
  });

  it('two stumbles far apart are fine', () => {
    const sim = new DashSim(3);
    sim.obstacles.length = 0;
    sim.obstacles.push(ob('hurdle', 0, 20), ob('hurdle', 0, 20 + DASH.stumbleWindow * 16 + 40));
    let stumbles = 0;
    for (let i = 0; i < 120 * 12 && !sim.over; i++) {
      sim.step(DT);
      stumbles += sim.events.filter((e) => e.type === 'stumble').length;
      sim.events = [];
      // keep the rest of the track out of the way
      for (let k = sim.obstacles.length - 1; k >= 0; k--) if (sim.obstacles[k].kind !== 'hurdle') sim.obstacles.splice(k, 1);
    }
    expect(stumbles).toBe(2);
    expect(sim.over).toBeNull();
  });

  it('the shield takes one crash', () => {
    const sim = new DashSim(4);
    sim.obstacles.length = 0;
    sim.obstacles.push(ob('block', 0, 20), ob('block', 0, 60));
    sim.active.shield = 30;
    for (let i = 0; i < 120 * 2.5 && !sim.over; i++) sim.step(DT);
    expect(sim.events.some((e) => e.type === 'shield')).toBe(true);
    expect(sim.active.shield).toBe(0);
    for (let i = 0; i < 120 * 4 && !sim.over; i++) sim.step(DT);
    expect(sim.over).toBe('crash');
  });

  it('the magnet pulls coins from other lanes', () => {
    const sim = new DashSim(5);
    sim.obstacles.length = 0;
    sim.coins.length = 0;
    sim.coins.push({ lane: 1, z: 20, y: 0.8, taken: false, pull: 0 }, { lane: -1, z: 22, y: 3.4, taken: false, pull: 0 });
    sim.active.magnet = 10;
    for (let i = 0; i < 200; i++) sim.step(DT);
    expect(sim.coinsRun).toBe(2);
  });

  it('collects a power-up and its timer runs out', () => {
    const sim = new DashSim(6);
    sim.obstacles.length = 0;
    sim.powers.push({ kind: 'jump', lane: 0, z: 10, y: 1, taken: false });
    for (let i = 0; i < 120; i++) sim.step(DT);
    expect(sim.active.jump).toBeGreaterThan(DASH.powerTime.jump - 1);
    for (let i = 0; i < 120 * (DASH.powerTime.jump + 1); i++) {
      sim.step(DT);
      if (sim.over) break;
    }
    expect(sim.active.jump === 0 || sim.over !== null).toBe(true);
  });
});
