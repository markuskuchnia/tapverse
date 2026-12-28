import { describe, expect, it } from 'vitest';
import { L, MID, R, makeLevel, type LevelBuilder, type LevelOptions } from './build';
import { KICK } from './config';
import { keyDesired, type Shot } from './logic';
import { NO_INPUT, Sim, type StepInput } from './sim';

function level(o: Partial<LevelOptions>, build: (b: LevelBuilder) => void = () => undefined, world = 0) {
  return makeLevel(1, world, 'Test', { length: 1000, keeper: 0, goalW: 160, ...o }, build, '');
}

const key = (dx: number, dy: number): StepInput => ({ move: keyDesired(dx, dy), hold: true, shot: null });

function run(sim: Sim, input: StepInput | ((s: Sim) => StepInput), seconds: number): void {
  const n = Math.round(seconds / KICK.dt);
  for (let i = 0; i < n && !sim.over; i++) {
    sim.step(typeof input === 'function' ? input(sim) : input);
  }
}

function shoot(sim: Sim, tx: number, ty: number, power: number = KICK.shotMax): void {
  const dx = tx - sim.ball.x;
  const dy = ty - sim.ball.y;
  const d = Math.hypot(dx, dy);
  const shot: Shot = { dx: dx / d, dy: dy / d, power };
  sim.step({ move: null, hold: true, shot });
  run(sim, NO_INPUT, 4);
}

describe('Kick Flick simulation', () => {
  it('dribbles where the keys point, no faster than the top speed, and rolls out after release', () => {
    const sim = new Sim(level({}));
    const y0 = sim.ball.y;
    run(sim, key(0, -1), 1);
    expect(sim.ball.y).toBeLessThan(y0 - 150);
    expect(Math.abs(sim.ball.x - MID)).toBeLessThan(1);
    expect(sim.speed).toBeLessThanOrEqual(KICK.maxDribble + 1);
    const y1 = sim.ball.y;
    run(sim, NO_INPUT, 2);
    expect(sim.ball.y).toBeLessThan(y1 - 20);
    expect(sim.speed).toBe(0);
    expect(sim.status).toBe('play');
  });

  it('holding the ball without moving brakes it to a stop', () => {
    const sim = new Sim(level({}));
    run(sim, key(1, 0), 0.5);
    run(sim, { move: null, hold: true, shot: null }, 0.5);
    expect(sim.speed).toBeLessThan(1);
  });

  it('keeps the ball inside the boards at the field borders', () => {
    for (const dir of [-1, 1]) {
      const sim = new Sim(level({}));
      run(sim, key(dir, 0), 3);
      expect(sim.status).toBe('play');
      expect(sim.ball.x).toBeGreaterThanOrEqual(L + KICK.ballR - 0.5);
      expect(sim.ball.x).toBeLessThanOrEqual(R - KICK.ballR + 0.5);
      // pushing along the border still works
      const y = sim.ball.y;
      run(sim, key(dir, -1), 1);
      expect(sim.ball.y).toBeLessThan(y - 100);
    }
  });

  it('a ball that leaves a cliff field falls into the sea', () => {
    const sim = new Sim(level({ sides: 'void' }));
    run(sim, key(1, 0), 3);
    expect(sim.status).toBe('lost');
    expect(sim.reason).toBe('fall');
  });

  it('touching a defender loses the level', () => {
    const sim = new Sim(level({}, (b) => b.stand(MID, 780)));
    run(sim, key(0, -1), 3);
    expect(sim.status).toBe('lost');
    expect(sim.reason).toBe('tackle');
  });

  it('dribbling close past a defender with a sharp turn is an ankle break with points', () => {
    const sim = new Sim(level({}, (b) => b.stand(MID, 700)));
    const def = sim.defs[0];
    let breaks = 0;
    run(sim, key(0, -1), 0.6);
    run(
      sim,
      (s) => {
        for (const e of s.events) if (e.type === 'break') breaks++;
        s.events.length = 0;
        if (s.ball.y > def.hy + 50) return key(0, -1);
        return s.ball.x < def.hx + 45 && s.breaks === 0 ? key(1, 0) : key(0, -1);
      },
      2,
    );
    expect(sim.status).toBe('play');
    expect(breaks).toBe(1);
    expect(sim.breaks).toBe(1);
    expect(sim.points).toBeGreaterThanOrEqual(KICK.breakPoints);
    expect(def.state).toBe('down');
  });

  it('ice lets the ball slide much further, sand and mud slow it down', () => {
    const rollOut = (build: (b: LevelBuilder) => void): { dist: number; top: number } => {
      const sim = new Sim(level({ length: 1600 }, build));
      run(sim, key(0, -1), 1.5);
      const top = sim.speed;
      const y = sim.ball.y;
      run(sim, NO_INPUT, 6);
      return { dist: y - sim.ball.y, top };
    };
    const grass = rollOut(() => undefined);
    const ice = rollOut((b) => b.ice(L, 0, R - L, 1600));
    const sand = rollOut((b) => b.sand(L, 0, R - L, 1600));
    const mud = rollOut((b) => b.mud(L, 0, R - L, 1600));
    expect(ice.dist).toBeGreaterThan(grass.dist * 3);
    expect(sand.top).toBeLessThan(grass.top * 0.7);
    expect(mud.top).toBeLessThan(sand.top);
    expect(sand.dist).toBeLessThan(grass.dist);
  });

  it('water and holes lose the ball', () => {
    const wet = new Sim(level({}, (b) => b.water(L, 700, R - L, 80)));
    run(wet, key(0, -1), 3);
    expect(wet.reason).toBe('water');
    const hole = new Sim(level({}, (b) => b.hole(L, 700, R - L, 80)));
    run(hole, key(0, -1), 3);
    expect(hole.reason).toBe('fall');
    // a bridge over the river is safe
    const bridge = new Sim(level({}, (b) => b.river('water', 700, 80, [[MID - 60, 120]])));
    run(bridge, key(0, -1), 2);
    expect(bridge.status).toBe('play');
    expect(bridge.ball.y).toBeLessThan(650);
  });

  it('wind pushes the ball sideways', () => {
    const sim = new Sim(level({}, (b) => b.wind(L, 0, R - L, 1000, 900)));
    run(sim, key(0, -1), 1);
    expect(sim.ball.x).toBeGreaterThan(MID + 30);
  });

  it('a laser that is on zaps the ball', () => {
    const sim = new Sim(level({}, (b) => b.laserRow(700, L, R, 2, 0.98)));
    run(sim, key(0, -1), 3);
    expect(sim.status).toBe('lost');
    expect(sim.reason).toBe('zap');
  });

  it('a bumper throws the ball back hard', () => {
    const sim = new Sim(level({}, (b) => b.bumper(MID, 700)));
    run(sim, (s) => (s.ball.vy <= 0 && s.ball.y > 700 ? key(0, -1) : NO_INPUT), 2);
    expect(sim.status).toBe('play');
    expect(sim.ball.y).toBeGreaterThan(730);
  });

  it('a shot into the corner from close up scores', () => {
    const sim = new Sim(level({ keeper: 0.3 }));
    sim.ball.y = 150;
    sim.ball.x = MID + 40;
    shoot(sim, MID + 65, -10);
    expect(sim.status).toBe('goal');
    expect(sim.points).toBeGreaterThanOrEqual(KICK.goalPoints);
  });

  it('a good keeper saves a slow shot from far away', () => {
    const sim = new Sim(level({ keeper: 1, goalW: 120 }));
    sim.ball.y = 520;
    shoot(sim, MID + 30, -10, KICK.shotMin);
    expect(sim.status).toBe('lost');
    expect(['saved', 'keeper']).toContain(sim.reason);
  });

  it('a shot next to the goal misses', () => {
    const sim = new Sim(level({}));
    sim.ball.y = 200;
    shoot(sim, L + 40, -10);
    expect(sim.status).toBe('lost');
    expect(sim.reason).toBe('miss');
  });

  it('nothing happens to a ball nobody touches', () => {
    const sim = new Sim(level({}, (b) => b.stand(MID, 600).patrol(100, 500, 350, 500).watch(MID, 300)));
    run(sim, NO_INPUT, 5);
    expect(sim.status).toBe('play');
    expect(sim.ball.y).toBe(1000 - 60);
  });

  it('clones run on independently and give the same result', () => {
    const a = new Sim(level({}, (b) => b.chase(MID, 600, 150, 160)));
    run(a, key(0, -1), 0.5);
    const b = a.clone();
    run(a, key(1, -1), 1.5);
    run(b, key(1, -1), 1.5);
    expect(b.ball).toEqual(a.ball);
    expect(b.defs[0].x).toBe(a.defs[0].x);
    expect(b.status).toBe(a.status);
  });
});
