import { describe, expect, it } from 'vitest';
import { DASH } from './config';
import { TRACKS } from '../../audio/music';
import {
  ENDLESS,
  bottomOf,
  WORLD_MUSIC,
  blockedSpan,
  fogAlpha,
  nextZoneStart,
  worldAt,
  zoneStart,
  frontAt,
  musicAt,
  newRunner,
  pushAction,
  runnerLane,
  speedAt,
  stepRunner,
  switchDuration,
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
const bumped = (list: StepResult[]) => list.some((r) => r.bumped);

describe('speed, zones and music', () => {
  it('keeps getting faster forever: no top speed', () => {
    expect(speedAt(0)).toBe(DASH.speedStart);
    expect(speedAt(-50)).toBe(DASH.speedStart);
    // the start is the same as before: 14 -> 26 in the first 3000 m
    expect(speedAt(1000)).toBeCloseTo(18);
    expect(speedAt(3000)).toBeCloseTo(26);
    // strictly increasing everywhere, also very far
    let last = speedAt(0);
    for (let z = 50; z <= 100_000; z += 50) {
      const v = speedAt(z);
      expect(v, `at ${z}`).toBeGreaterThan(last);
      last = v;
    }
    // clearly faster from world to world, also in the late worlds and the endless world
    const w = DASH.worldStarts;
    for (const [a, b] of [
      [w[5], w[7]],
      [w[7], w[9]],
      [w[9], w[10]],
      [w[10], w[10] + 5000],
    ]) {
      expect(speedAt(b) - speedAt(a), `${a} -> ${b}`).toBeGreaterThan(1.5);
    }
    // no plateau: still at least +1 per 2000 m at 20000 m
    expect(speedAt(22_000) - speedAt(20_000)).toBeGreaterThan(1);
    // and no jump in the curve where the late growth starts
    expect(speedAt(DASH.speedBend + 1) - speedAt(DASH.speedBend)).toBeCloseTo(DASH.speedGain, 4);
  });

  it('switches lanes a little quicker at high speed, never too quick', () => {
    expect(switchDuration(14)).toBe(DASH.switchTime);
    expect(switchDuration(29)).toBe(DASH.switchTime);
    expect(switchDuration(45)).toBeLessThan(DASH.switchTime);
    expect(switchDuration(45)).toBeGreaterThan(DASH.switchMin);
    expect(switchDuration(500)).toBe(DASH.switchMin);
  });

  it('has ten worlds and then the endless world, never the first world again', () => {
    expect(worldAt(0)).toBe(0);
    const starts = DASH.worldStarts;
    expect(starts.length).toBe(11);
    for (let i = 1; i < starts.length; i++) {
      expect(worldAt(starts[i] - 0.01)).toBe(i - 1);
      expect(worldAt(starts[i] + 0.01)).toBe(i);
      // later worlds are longer: an achievement
      if (i > 1) expect(starts[i] - starts[i - 1]).toBeGreaterThan(starts[i - 1] - starts[i - 2]);
    }
    expect(worldAt(1e7)).toBe(ENDLESS);
    expect(zoneCount(starts[ENDLESS] + DASH.endlessLength * 3 + 1)).toBe(ENDLESS + 3);
    expect(zoneStart(ENDLESS + 2)).toBe(starts[ENDLESS] + DASH.endlessLength * 2);
    expect(nextZoneStart(10)).toBe(starts[1]);
  });

  it('every world has its own music from the existing tracks', () => {
    expect(musicAt(0)).toBe('dash-1');
    const ids = DASH.worldStarts.map((s) => musicAt(s + 1));
    expect(new Set(ids).size).toBe(11);
    for (const id of ids) expect(TRACKS[id], id).toBeDefined();
    expect(musicAt(1e7)).toBe(WORLD_MUSIC[ENDLESS]);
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

  it('jumps about 2.1 high, about 0.75 s in the air, and lands again', () => {
    const r = newRunner();
    pushAction(r, 'jump');
    let top = 0;
    let air = 0;
    let landed = false;
    for (let i = 0; i < 150; i++) {
      const res = stepRunner(r, [], { speed: 15, superJump: false }, DT);
      top = Math.max(top, r.y);
      if (!r.grounded) air += DT;
      if (res.landed) landed = true;
    }
    expect(top).toBeGreaterThan(2);
    expect(top).toBeLessThan(2.2);
    expect(air).toBeGreaterThan(0.72);
    expect(air).toBeLessThan(0.78);
    expect(landed).toBe(true);
    expect(r.y).toBe(0);
    // still not high enough for a bar, a block or a train roof: those need rolling or a ramp
    expect(top).toBeLessThan(DASH.barTop);
    expect(top).toBeLessThan(DASH.blockH - DASH.stepUp);
    expect(top).toBeLessThan(DASH.vehicleH - DASH.stepUp);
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

  it('a roll lasts a fixed short time, then the runner stands up by itself', () => {
    const r = newRunner();
    pushAction(r, 'roll');
    let rolling = 0;
    for (let i = 0; i < 240; i++) {
      stepRunner(r, [], { speed: 15, superJump: false }, DT);
      if (r.roll > 0) rolling += DT;
    }
    expect(rolling).toBeGreaterThan(0.6);
    expect(rolling).toBeLessThan(0.7);
    expect(r.roll).toBe(0);
  });

  it('holding or repeating roll cannot roll forever', () => {
    const r = newRunner();
    let standing = 0;
    let rolls = 0;
    for (let i = 0; i < 120 * 4; i++) {
      pushAction(r, 'roll'); // a new roll input every single step
      if (stepRunner(r, [], { speed: 15, superJump: false }, DT).rolled) rolls++;
      if (r.roll === 0) standing += DT;
    }
    // at most one roll per roll time plus pause, and the runner stands up in between
    expect(rolls).toBeLessThanOrEqual(Math.ceil(4 / (DASH.rollTime + DASH.rollCooldown)));
    expect(standing).toBeGreaterThan(0.3);
  });

  it('spamming roll does not get through a row of bars', () => {
    const bars = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ob('bar', 0, 12 + i * 2.6));
    const r = newRunner();
    runTo(r, [], 10);
    let crash = false;
    for (let i = 0; i < 120 * 3 && !crash; i++) {
      pushAction(r, 'roll');
      crash = stepRunner(r, bars, { speed: 15, superJump: false }, DT).crashed !== null;
    }
    expect(crash).toBe(true);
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

  it('running head-on into any obstacle is a crash (hurdles too)', () => {
    for (const o of [ob('hurdle', 0, 10), ob('barrier', 0, 10), ob('bar', 0, 10), ob('block', 0, 10), ob('vehicle', 0, 10, 20), ob('vehicle', 0, 30, 12, true)]) {
      const res = runTo(newRunner(), [o], 40);
      expect(crashed(res), `${o.kind}${o.moving ? ' (moving)' : ''}`).toBe(true);
    }
    // a ramp is no obstacle from the front: it lifts the runner up
    expect(crashed(runTo(newRunner(), [ob('ramp', 0, 10, DASH.rampLen), ob('vehicle', 0, 10 + DASH.rampLen, 10)], 40))).toBe(false);
  });

  it('the raised hurdle can be jumped over or rolled under', () => {
    expect(bottomOf(ob('hurdle', 0, 10))).toBeGreaterThan(DASH.rollH);
    const roll = newRunner();
    runTo(roll, [], 8);
    pushAction(roll, 'roll');
    const a = runTo(roll, [ob('hurdle', 0, 10)], 20);
    expect(crashed(a)).toBe(false);
    const jump = newRunner();
    runTo(jump, [], 6.5);
    pushAction(jump, 'jump');
    const b = runTo(jump, [ob('hurdle', 0, 10)], 20);
    expect(crashed(b)).toBe(false);
  });

  it('double jump: one more jump in the air, but only above an obstacle', () => {
    const opts = { speed: 15, superJump: false };
    // in the open: a second swipe in the air does nothing (it waits for the landing)
    const free = newRunner();
    pushAction(free, 'jump');
    for (let i = 0; i < 30; i++) stepRunner(free, [], opts, DT);
    pushAction(free, 'jump');
    expect(stepRunner(free, [], opts, DT).doubled).toBe(false);
    // above a barrier: a double jump, higher than a normal jump
    const list = [ob('barrier', 0, 12)];
    const r = newRunner();
    runTo(r, list, 6);
    pushAction(r, 'jump');
    runTo(r, list, 12.2);
    expect(r.y).toBeGreaterThan(DASH.barrierH);
    pushAction(r, 'jump');
    const res = stepRunner(r, list, opts, DT);
    expect(res.doubled).toBe(true);
    expect(res.jumped).toBe(true);
    const after = runTo(r, list, 40);
    expect(crashed(after)).toBe(false);
    // only once per jump
    const r2 = newRunner();
    runTo(r2, list, 6);
    pushAction(r2, 'jump');
    runTo(r2, list, 12.2);
    pushAction(r2, 'jump');
    stepRunner(r2, list, opts, DT);
    pushAction(r2, 'jump');
    expect(stepRunner(r2, list, opts, DT).doubled).toBe(false);
  });

  it('double jump goes higher than a normal jump and can reach the top of a block', () => {
    const opts = { speed: 15, superJump: false };
    const list = [ob('barrier', 0, 12), ob('block', 0, 17, 6)];
    const r = newRunner();
    runTo(r, list, 6.5);
    pushAction(r, 'jump');
    runTo(r, list, 12.1);
    pushAction(r, 'jump');
    let top = 0;
    let onBlock = false;
    const res: StepResult[] = [];
    for (let i = 0; i < 200 && r.z < 30; i++) {
      res.push(stepRunner(r, list, opts, DT));
      top = Math.max(top, r.y);
      if (r.grounded && Math.abs(r.y - DASH.blockH) < 0.01) onBlock = true;
    }
    expect(crashed(res)).toBe(false);
    expect(top).toBeGreaterThan(3);
    expect(onBlock).toBe(true);
  });

  it('a jump swiped too early for the landing never turns into a double jump on the way', () => {
    const list = [ob('hurdle', 0, 14)];
    const r = newRunner();
    runTo(r, list, 6);
    pushAction(r, 'jump');
    runTo(r, list, 12.5);
    pushAction(r, 'jump'); // in the air, nothing below yet: waits for the landing
    const res = runTo(r, list, 30);
    expect(res.some((x) => x.doubled)).toBe(false);
    expect(res.filter((x) => x.jumped).length).toBe(1);
  });

  it('the double jump can be switched off (the fairness tests never use it)', () => {
    const list = [ob('barrier', 0, 12)];
    const r = newRunner();
    const opts = { speed: 15, superJump: false, doubleJump: false };
    for (let i = 0; i < 2000 && r.z < 6; i++) stepRunner(r, list, opts, DT);
    pushAction(r, 'jump');
    for (let i = 0; i < 2000 && r.z < 12.2; i++) stepRunner(r, list, opts, DT);
    pushAction(r, 'jump');
    expect(stepRunner(r, list, opts, DT).doubled).toBe(false);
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

  it('jumping anywhere on a ramp never kills, at any speed (start, middle, end)', () => {
    for (const speed of [14, 20, 29]) {
      for (const at of [-1.5, -0.5, 0, 0.3, 1, 2, 2.5, 3.5, 4.5, 4.9, 5.2]) {
        for (const superJump of [false, true]) {
          const r = newRunner();
          const list = [ob('ramp', 0, 20, DASH.rampLen), ob('vehicle', 0, 20 + DASH.rampLen, 20)];
          const res = runTo(r, list, 20 + at, speed, superJump);
          pushAction(r, 'jump');
          res.push(...runTo(r, list, 70, speed, superJump));
          expect(crashed(res), `speed ${speed} jump at ${at}`).toBe(false);
          expect(r.y).toBe(0);
          expect(r.grounded).toBe(true);
        }
      }
    }
  });

  it('jumping twice on a ramp and rolling down onto it is safe', () => {
    for (const speed of [14, 29]) {
      const r = newRunner();
      const list = [ob('ramp', 0, 20, DASH.rampLen), ob('vehicle', 0, 20 + DASH.rampLen, 20)];
      const res = runTo(r, list, 17, speed);
      pushAction(r, 'jump');
      res.push(...runTo(r, list, 20.5, speed));
      pushAction(r, 'roll'); // fast drop onto the slope
      res.push(...runTo(r, list, 22, speed));
      pushAction(r, 'jump');
      res.push(...runTo(r, list, 60, speed));
      expect(crashed(res), `speed ${speed}`).toBe(false);
    }
  });

  it('a jump from a ramp lands on the roof', () => {
    const r = newRunner();
    const list = [ob('ramp', 0, 20, DASH.rampLen), ob('vehicle', 0, 20 + DASH.rampLen, 40)];
    runTo(r, list, 22, 20);
    pushAction(r, 'jump');
    const res = runTo(r, list, 50, 20);
    expect(crashed(res)).toBe(false);
    const landing = res.find((x) => x.landed);
    expect(landing?.landY).toBeCloseTo(DASH.vehicleH);
    expect(r.y).toBeCloseTo(DASH.vehicleH);
  });

  it('jumps on the roof and lands on the roof again', () => {
    const r = newRunner();
    const list = [ob('ramp', 0, 10, DASH.rampLen), ob('vehicle', 0, 15, 50)];
    runTo(r, list, 25, 25);
    pushAction(r, 'jump');
    const res = runTo(r, list, 45, 25);
    expect(crashed(res)).toBe(false);
    expect(res.some((x) => x.landed && Math.abs(x.landY - DASH.vehicleH) < 0.01)).toBe(true);
  });

  it('a jump next to a vehicle lands beside it without harm', () => {
    for (const lane of [-1, 1]) {
      const r = newRunner();
      const list = [ob('vehicle', lane, 5, 60), ob('ramp', -lane, 15, DASH.rampLen), ob('vehicle', -lane, 20, 20)];
      runTo(r, list, 10, 22);
      for (let k = 0; k < 4; k++) {
        pushAction(r, 'jump');
        const res = runTo(r, list, r.z + 9, 22);
        expect(crashed(res) || bumped(res)).toBe(false);
      }
      runTo(r, list, r.z + 20, 22);
      expect(r.y).toBe(0);
    }
  });

  it('jumping off a roof sideways lands on the ground beside the vehicle', () => {
    const r = newRunner();
    const list = [ob('ramp', 0, 10, DASH.rampLen), ob('vehicle', 0, 15, 40)];
    runTo(r, list, 25, 20);
    pushAction(r, 'jump');
    runTo(r, list, 26, 20);
    pushAction(r, 'right');
    const res = runTo(r, list, 50, 20);
    expect(crashed(res) || bumped(res)).toBe(false);
    expect(runnerLane(r)).toBe(1);
    expect(r.y).toBe(0);
  });

  it('switching onto the low end of a ramp from the side lifts the runner onto it', () => {
    const r = newRunner();
    const list = [ob('ramp', 1, 10, DASH.rampLen), ob('vehicle', 1, 10 + DASH.rampLen, 20)];
    runTo(r, list, 9.5, 15);
    pushAction(r, 'right');
    const res = runTo(r, list, 30, 15);
    expect(crashed(res) || bumped(res)).toBe(false);
    expect(r.y).toBeCloseTo(DASH.vehicleH);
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

describe('high speed and new obstacles', () => {
  it('never tunnels through thin obstacles, even at 60 units per second', () => {
    // the hurdle is only 0.35 deep; one step at 60/s is 0.5 long. Try many starting offsets.
    for (let k = 0; k < 40; k++) {
      const r = newRunner(k * 0.0137);
      expect(crashed(runTo(r, [ob('hurdle', 0, 20)], 30, 60)), `hurdle, offset ${k}`).toBe(true);
      const r2 = newRunner(k * 0.0137);
      expect(crashed(runTo(r2, [ob('bar', 0, 20)], 30, 60)), `bar, offset ${k}`).toBe(true);
      const r3 = newRunner(k * 0.0137);
      expect(crashed(runTo(r3, [ob('barrier', 0, 20)], 30, 80)), `barrier at 80/s, offset ${k}`).toBe(true);
    }
    // and an oncoming train at 60/s (it comes even faster) is hit, not skipped
    const m = ob('vehicle', 0, 50, 8, true);
    expect(crashed(runTo(newRunner(), [m], 60, 60))).toBe(true);
    // jumping and rolling still work at that speed
    const j = newRunner();
    runTo(j, [], 10, 60);
    pushAction(j, 'jump');
    expect(crashed(runTo(j, [ob('barrier', 0, 20)], 30, 60))).toBe(false);
    const rl = newRunner();
    runTo(rl, [], 15, 60);
    pushAction(rl, 'roll');
    expect(crashed(runTo(rl, [ob('bar', 0, 25)], 35, 60))).toBe(false);
  });

  it('a hurdle on a roof: jump over it or roll under it', () => {
    const roofHurdle = (): Obstacle => ({ ...ob('hurdle', 0, 30), base: DASH.vehicleH });
    const track = (): Obstacle[] => [ob('ramp', 0, 5, DASH.rampLen), ob('vehicle', 0, 10, 30), roofHurdle()];
    // running into it: crash
    expect(crashed(runTo(newRunner(), track(), 38))).toBe(true);
    // jumping
    const a = newRunner();
    const list = track();
    runTo(a, list, 25);
    pushAction(a, 'jump');
    expect(crashed(runTo(a, list, 38))).toBe(false);
    // rolling
    const b = newRunner();
    runTo(b, list, 27);
    pushAction(b, 'roll');
    expect(crashed(runTo(b, list, 38))).toBe(false);
    expect(b.y).toBeCloseTo(DASH.vehicleH);
    // on the ground it does not matter: it is up on the roof
    const roofBar: Obstacle = { ...ob('bar', 1, 30), base: DASH.vehicleH };
    const c = newRunner(0, 1);
    expect(crashed(runTo(c, [roofBar], 40))).toBe(false);
  });

  it('roof hopping: jump from a moving train to the next; missing it is not instant death when you switch', () => {
    const v = 20;
    const s = 12 / (1 + DASH.movingRatio);
    // the generator's plan: roof plus gap take a little more than one jump's time in the air
    const gap = 1.03 * ((2 * DASH.jumpV) / DASH.gravity) * v - s;
    const a = ob('vehicle', 0, 20, 12, true);
    const b = ob('vehicle', 0, 20 + s + gap, 12, true);
    const c = ob('vehicle', 0, 20 + 2 * (s + gap), 12, true);
    const start = (): Runner => ({ ...newRunner(20.5, 0), y: DASH.vehicleH });
    // jumping on every roof (whenever possible) keeps the runner up
    const r = start();
    let lowest = Infinity;
    for (let i = 0; i < 400 && r.z < blockedSpan(c).to - 1; i++) {
      if (r.grounded) pushAction(r, 'jump');
      const res = stepRunner(r, [a, b, c], { speed: v, superJump: false }, DT);
      expect(res.crashed).toBeNull();
      if (r.z > 22) lowest = Math.min(lowest, r.y);
    }
    expect(lowest).toBeGreaterThan(DASH.vehicleH - 0.36);
    // not jumping: off the roof, and the next train comes. Switching right away saves the runner,
    // who drops down to the ground next to it.
    const f = start();
    runTo(f, [a, b, c], blockedSpan(a).to - 0.2, v);
    pushAction(f, 'left');
    const res = runTo(f, [a, b, c], blockedSpan(c).to + 5, v);
    expect(crashed(res) || bumped(res)).toBe(false);
    expect(f.y).toBe(0);
    expect(runnerLane(f)).toBe(-1);
  });

  it('forced climb: from the roof, a jump sideways lands on a short oncoming train in the next lane', () => {
    const v = 20;
    const wall = ob('vehicle', 0, 10, 14);
    const mini = ob('vehicle', 1, 30, 9, true);
    const list = [ob('ramp', 0, 10 - DASH.rampLen, DASH.rampLen), wall, mini];
    const r = newRunner();
    runTo(r, list, 20, v);
    expect(r.y).toBeCloseTo(DASH.vehicleH);
    pushAction(r, 'jump');
    runTo(r, list, 21, v);
    pushAction(r, 'right');
    const res = runTo(r, list, blockedSpan(mini).to - 1, v);
    expect(crashed(res) || bumped(res)).toBe(false);
    expect(runnerLane(r)).toBe(1);
    expect(r.grounded).toBe(true);
    expect(r.y).toBeCloseTo(DASH.vehicleH);
  });
});

describe('fog', () => {
  it('fades in with the distance instead of popping up', () => {
    expect(fogAlpha(10)).toBe(1);
    expect(fogAlpha(DASH.far - DASH.fogLength)).toBe(1);
    expect(fogAlpha(DASH.far - DASH.fogLength / 2)).toBeCloseTo(0.5);
    expect(fogAlpha(DASH.far)).toBe(0);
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

  /** Runs with only a long train in the right lane; bumps into its side at the given run times. */
  function sideBumps(seed: number, at: number[], seconds: number): { sim: DashSim; stumbles: number } {
    const sim = new DashSim(seed);
    const wall = ob('vehicle', 1, 0, 100_000);
    let stumbles = 0;
    for (let i = 0; i < 120 * seconds && !sim.over; i++) {
      sim.obstacles.length = 0;
      sim.obstacles.push(wall);
      sim.powers.length = 0;
      if (at.some((t) => Math.abs(sim.time - t) < DT / 2)) sim.input('right');
      sim.step(DT);
      stumbles += sim.events.filter((e) => e.type === 'stumble').length;
      sim.events = [];
    }
    return { sim, stumbles };
  }

  it('bumping into the side of something twice close together: the drone catches you', () => {
    const { sim } = sideBumps(2, [3, 5], 8);
    expect(sim.over).toBe('caught');
  });

  it('two stumbles far apart are fine', () => {
    const { sim, stumbles } = sideBumps(3, [3, 3 + DASH.stumbleWindow + 1], 12);
    expect(stumbles).toBe(2);
    expect(sim.over).toBeNull();
  });

  it('a double jump above an obstacle in a run: event and counter, never a crash', () => {
    const sim = new DashSim(26);
    const wall = ob('barrier', 0, 30);
    let doubled = 0;
    let jumpedAt = -1;
    for (let i = 0; i < 120 * 3 && !sim.over; i++) {
      sim.obstacles.length = 0;
      sim.obstacles.push(wall);
      const r = sim.runner;
      if (jumpedAt < 0 && r.z > 30 - sim.speed * 0.35) {
        sim.input('jump');
        jumpedAt = r.z;
      } else if (jumpedAt > 0 && r.z > 30.1 && !r.grounded && doubled === 0 && r.y > DASH.barrierH) sim.input('jump');
      sim.step(DT);
      doubled += sim.events.filter((e) => e.type === 'doubleJump').length;
      sim.events = [];
    }
    expect(doubled).toBe(1);
    expect(sim.stats.doubleJumps).toBe(1);
    expect(sim.stats.jumps).toBe(2);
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

  it('the jetpack flies high over everything, collects air coins and lands safely', () => {
    const sim = new DashSim(8);
    sim.obstacles.length = 0;
    sim.coins.length = 0;
    sim.powers.length = 0;
    sim.powers.push({ kind: 'jetpack', lane: 0, z: 10, y: 1, taken: false });
    for (let i = 0; i < 120 && !sim.flying; i++) sim.step(DT);
    expect(sim.flying).toBe(true);
    const airCoins = sim.coins.filter((c) => c.y > DASH.flyY).length;
    expect(airCoins).toBeGreaterThan(20);
    // a wall of blocks and vehicles below: no harm while flying
    const z = sim.runner.z;
    for (let k = 0; k < 6; k++) for (const lane of [-1, 0, 1]) sim.obstacles.push(ob('block', lane, z + 20 + k * 12));
    let top = 0;
    for (let i = 0; i < 120 * 4; i++) {
      // steer along the coin trail like a player
      const next = sim.coins.find((c) => !c.taken && c.y > DASH.flyY && c.z > sim.runner.z + 1);
      const r = sim.runner;
      if (next && r.switchT >= 1 && next.lane !== r.lane) sim.input(next.lane < r.lane ? 'left' : 'right');
      sim.step(DT);
      top = Math.max(top, sim.runner.y);
    }
    expect(top).toBeGreaterThan(DASH.flyY - 0.2);
    expect(sim.over).toBeNull();
    expect(sim.coinsRun).toBeGreaterThan(airCoins * 0.4);
    // landing: a row of bars where it comes down is smashed, not deadly
    const land = sim.runner.z + sim.speed * (sim.active.jetpack + 0.6);
    for (const lane of [-1, 0, 1]) sim.obstacles.push(ob('bar', lane, land), ob('hurdle', lane, land + 6));
    let landed = false;
    for (let i = 0; i < 120 * 6 && !sim.over; i++) {
      sim.step(DT);
      if (sim.events.some((e) => e.type === 'land')) landed = true;
      sim.events = [];
    }
    expect(landed).toBe(true);
    expect(sim.over).toBeNull();
    expect(sim.runner.y).toBe(0);
    expect(sim.stats.jetpacks).toBe(1);
  });

  it('lands in a lane without an oncoming vehicle', () => {
    const sim = new DashSim(9);
    sim.obstacles.length = 0;
    sim.powers.length = 0;
    sim.powers.push({ kind: 'jetpack', lane: 0, z: 10, y: 1, taken: false });
    for (let i = 0; i < 120 * 2; i++) sim.step(DT);
    expect(sim.flying).toBe(true);
    const landZ = sim.runner.z + sim.speed * (sim.active.jetpack + DASH.flyDescend);
    sim.obstacles.push(ob('vehicle', 0, landZ + 40, 14, true), ob('bar', -1, landZ + 2));
    for (let i = 0; i < 120 * 8 && !sim.over; i++) sim.step(DT);
    expect(sim.over).toBeNull();
    expect(sim.runner.lane).toBe(1);
  });

  it('the pogo stick: about 7 s high in the air, coins up there, safe landing and a gift ahead', () => {
    const sim = new DashSim(21, 2000);
    sim.obstacles.length = 0;
    sim.coins.length = 0;
    sim.powers.length = 0;
    sim.powers.push({ kind: 'pogo', lane: 0, z: 2010, y: 1, taken: false });
    for (let i = 0; i < 120 && !sim.pogo; i++) sim.step(DT);
    expect(sim.pogo).toBe(true);
    const airCoins = sim.coins.filter((c) => c.y > 4).length;
    expect(airCoins).toBeGreaterThan(30);
    // a wall of blocks and trains everywhere below: no harm up there
    const z = sim.runner.z;
    for (let k = 0; k < 12; k++) for (const lane of [-1, 0, 1]) sim.obstacles.push(ob('block', lane, z + 15 + k * 14));
    let high = 0;
    let top = 0;
    let steps = 0;
    while (sim.pogo && steps < 120 * 9) {
      const next = sim.coins.find((c) => !c.taken && c.y > DASH.flyY && c.z > sim.runner.z + 1);
      const r = sim.runner;
      if (next && r.switchT >= 1 && next.lane !== r.lane) sim.input(next.lane < r.lane ? 'left' : 'right');
      sim.step(DT);
      steps++;
      if (sim.runner.y > 4) high += DT;
      top = Math.max(top, sim.runner.y);
      expect(sim.over).toBeNull();
    }
    expect(steps * DT).toBeGreaterThan(DASH.powerTime.pogo - 0.1);
    expect(high).toBeGreaterThan(6);
    // higher than a jump with the spring shoes
    expect(top).toBeGreaterThan(4.5);
    expect(sim.coinsRun).toBeGreaterThan(airCoins * 0.5);
    // the landing: obstacles where it comes down do no harm, then a power-up appears right ahead
    sim.obstacles.length = 0;
    const land = sim.runner.z + sim.speed * 0.8;
    for (const lane of [-1, 0, 1]) sim.obstacles.push(ob('bar', lane, land));
    let gift = null as null | { kind: string };
    for (let i = 0; i < 120 * 5 && !sim.over; i++) {
      sim.step(DT);
      for (const e of sim.events) if (e.type === 'gift') gift = e.item;
      sim.events = [];
    }
    expect(sim.over).toBeNull();
    expect(sim.runner.y).toBe(0);
    expect(gift).not.toBeNull();
    expect(['magnet', 'jump', 'shield', 'double']).toContain(gift!.kind);
    expect(sim.active[gift!.kind as 'magnet']).toBeGreaterThan(0);
    expect(sim.stats.pogos).toBe(1);
  });

  it('no jetpack in the middle of a pogo ride and no pogo stick during a jetpack flight', () => {
    const sim = new DashSim(22);
    sim.obstacles.length = 0;
    sim.powers.length = 0;
    sim.powers.push({ kind: 'pogo', lane: 0, z: 10, y: 1, taken: false });
    for (let i = 0; i < 120; i++) sim.step(DT);
    expect(sim.pogo).toBe(true);
    const r = sim.runner;
    sim.powers.push({ kind: 'jetpack', lane: 0, z: r.z + 5, y: r.y + 0.5, taken: false });
    for (let i = 0; i < 60; i++) sim.step(DT);
    expect(sim.flying).toBe(false);
  });

  it('the hoverboard takes one crash, then breaks; then the next crash ends the run', () => {
    const sim = new DashSim(23);
    sim.obstacles.length = 0;
    expect(sim.activateHover()).toBe(true);
    expect(sim.active.hover).toBe(DASH.powerTime.hover);
    // only one at a time
    expect(sim.activateHover()).toBe(false);
    sim.obstacles.push(ob('block', 0, 20), ob('block', 0, 70));
    const events: string[] = [];
    for (let i = 0; i < 120 * 2 && !sim.over; i++) {
      sim.step(DT);
      events.push(...sim.events.map((e) => e.type));
      sim.events = [];
    }
    expect(events).toContain('hoverBreak');
    expect(sim.over).toBeNull();
    expect(sim.active.hover).toBe(0);
    for (let i = 0; i < 120 * 4 && !sim.over; i++) sim.step(DT);
    expect(sim.over).toBe('crash');
  });

  it('several hoverboards in one run: a new one after the last ran out or broke (short pause after a break)', () => {
    const sim = new DashSim(25);
    const clear = (s: number): void => {
      for (let i = 0; i < 120 * s && !sim.over; i++) {
        sim.obstacles.length = 0;
        sim.step(DT);
      }
    };
    expect(sim.activateHover()).toBe(true);
    clear(DASH.powerTime.hover + 0.2);
    expect(sim.active.hover).toBe(0);
    // the first one ran out: the second starts right away
    expect(sim.activateHover()).toBe(true);
    // it breaks on a block
    const wall = ob('block', 0, sim.runner.z + 8);
    for (let i = 0; i < 120 && sim.active.hover > 0; i++) {
      sim.obstacles.length = 0;
      sim.obstacles.push(wall);
      sim.step(DT);
    }
    expect(sim.active.hover).toBe(0);
    expect(sim.over).toBeNull();
    expect(sim.hoverLock).toBeGreaterThan(0);
    expect(sim.activateHover()).toBe(false);
    clear(DASH.hoverLock + 0.1);
    // the third one
    expect(sim.activateHover()).toBe(true);
    expect(sim.stats.hovers).toBe(3);
    // not high up on the jetpack
    sim.active.hover = 0;
    sim.active.jetpack = 3;
    expect(sim.canHover).toBe(false);
  });

  it('the hoverboard runs out after its time', () => {
    const sim = new DashSim(24);
    sim.activateHover();
    for (let i = 0; i < 120 * (DASH.powerTime.hover + 0.5); i++) {
      sim.obstacles.length = 0;
      sim.step(DT);
    }
    expect(sim.active.hover).toBe(0);
    expect(sim.over).toBeNull();
  });

  it('counts jumps, rolls and roof landings for the quests', () => {
    const sim = new DashSim(10);
    sim.obstacles.length = 0;
    sim.obstacles.push(ob('ramp', 0, 30, DASH.rampLen), ob('vehicle', 0, 35, 30));
    sim.input('jump');
    for (let i = 0; i < 120; i++) sim.step(DT);
    sim.input('roll');
    for (let i = 0; i < 120 * 2; i++) sim.step(DT);
    sim.input('jump');
    for (let i = 0; i < 120; i++) sim.step(DT);
    expect(sim.stats.jumps).toBe(2);
    expect(sim.stats.rolls).toBe(1);
    expect(sim.stats.roofs).toBeGreaterThanOrEqual(1);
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
