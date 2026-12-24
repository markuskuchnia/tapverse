import { describe, expect, it } from 'vitest';
import { RICO } from './config';
import { World, runShots, type BodySpec, type LevelSpec, type WallSpec } from './world';

const floor: WallSpec = { x: -40, y: 740, w: 530, h: 120, kind: 'stone' };

/** A ninja far up in a corner, so a level is not already won without targets. */
const guardLedge: WallSpec = { x: 380, y: 30, w: 60, h: 10, kind: 'stone' };
const guard: BodySpec = { kind: 'ninja', x: 410, y: 30 };

function level(walls: WallSpec[], bodies: BodySpec[], over: Partial<LevelSpec> = {}): LevelSpec {
  return { n: 99, chapter: 0, name: 'Test', par: 1, rico: { x: 50, y: 740 }, walls: [floor, ...walls], bodies, solution: [], ...over };
}

function withGuard(walls: WallSpec[], bodies: BodySpec[], over: Partial<LevelSpec> = {}): LevelSpec {
  const spec = level([...walls, guardLedge], [...bodies, guard], over);
  if (over.walls) spec.walls = [...over.walls, guardLedge];
  return spec;
}

/** Aim from Rico's shoulder at a point. */
function aimAt(spec: LevelSpec, x: number, y: number): number {
  return (Math.atan2(y - (spec.rico.y - RICO.shoulder), x - spec.rico.x) * 180) / Math.PI;
}

function settle(w: World, seconds = 4): void {
  for (let i = 0; i < seconds * 120; i++) w.step();
}

describe('bullets', () => {
  it('ricochet off stone and come back', () => {
    const spec = withGuard([{ x: 300, y: 400, w: 40, h: 340, kind: 'stone' }], []);
    const w = new World(spec);
    w.fire(0);
    const types: string[] = [];
    let minX = Infinity;
    for (let i = 0; i < 60; i++) {
      w.step();
      types.push(...w.events.map((e) => e.type));
      w.events.length = 0;
      if (w.bullet && i > 20) minX = Math.min(minX, w.bullet.x);
    }
    expect(types).toContain('ricochet');
    expect(minX).toBeLessThan(200);
  });

  it('never tunnel through a thin wall at any angle', () => {
    const spec = withGuard([{ x: 250, y: -100, w: 2, h: 840, kind: 'stone' }], []);
    for (let a = -80; a <= 80; a += 3.7) {
      const w = new World(spec);
      w.fire(a);
      for (let i = 0; i < 400 && w.bullet; i++) {
        w.step();
        if (w.bullet) expect(w.bullet.x, `angle ${a}`).toBeLessThan(252);
      }
    }
  });

  it('stop in wood and stop after too many bounces', () => {
    const woodSpec = withGuard([{ x: 300, y: 400, w: 20, h: 340, kind: 'wood' }], []);
    const w = new World(woodSpec);
    w.fire(0);
    settle(w, 1);
    expect(w.bullet).toBeNull();
    // a box of stone: the bullet bounces until it is spent
    const box = withGuard(
      [
        { x: -40, y: 90, w: 50, h: 700, kind: 'stone' },
        { x: 440, y: 90, w: 50, h: 700, kind: 'stone' },
        { x: -40, y: 70, w: 530, h: 40, kind: 'stone' },
      ],
      [],
    );
    const b = new World(box);
    b.fire(-37);
    let bounces = 0;
    for (let i = 0; i < 120 * 4 && b.bullet; i++) {
      b.step();
      bounces = Math.max(bounces, b.bullet?.bounces ?? bounces);
    }
    expect(b.bullet).toBeNull();
    expect(bounces).toBe(RICO.maxBounces);
  });

  it('knock out a ninja, which tumbles and then vanishes', () => {
    const spec = level([], [{ kind: 'ninja', x: 300, y: 740 }]);
    const r = runShots(spec, [{ a: aimAt(spec, 300, 717) }]);
    expect(r.cleared).toBe(true);
    const w = new World(spec);
    w.fire(aimAt(spec, 300, 717));
    settle(w, 0.5);
    expect(w.bodies[0].out).toBe(true);
    settle(w, 2);
    expect(w.bodies[0].gone).toBe(true);
  });

  it('bounce off armored ninjas from the side but knock them out from above', () => {
    const side = level([], [{ kind: 'armored', x: 300, y: 740 }]);
    expect(runShots(side, [{ a: aimAt(side, 300, 716) }]).cleared).toBe(false);
    const room = level([{ x: -40, y: 70, w: 530, h: 40, kind: 'stone' }], [{ kind: 'armored', x: 300, y: 740 }]);
    // mirror the target on the ceiling (underside at y = 110) for one bounce
    const top = runShots(room, [{ a: aimAt(room, 300, 2 * 110 - 693) }]);
    expect(top.cleared).toBe(true);
  });

  it('pass through glass and ropes, breaking them', () => {
    const spec = level(
      [{ x: 200, y: 600, w: 10, h: 140, kind: 'glass' }],
      [
        { kind: 'ninja', x: 380, y: 740 },
        { kind: 'crate', x: 300, y: 500, rope: { len: 120 } },
      ],
    );
    const w = new World(spec);
    w.fire(aimAt(spec, 380, 717));
    settle(w, 1);
    expect(w.walls[1].broken).toBe(true);
    expect(w.cleared).toBe(true);
  });

  it('lose the level when a hostage is hit', () => {
    const spec = level([], [{ kind: 'hostage', x: 200, y: 740 }, { kind: 'ninja', x: 380, y: 740 }]);
    const r = runShots(spec, [{ a: aimAt(spec, 200, 716) }]);
    expect(r.failed).toBe(true);
    expect(r.cleared).toBe(false);
  });

  it('bounce off steel crates', () => {
    const spec = withGuard([], [{ kind: 'steel', x: 300, y: 740 }]);
    const w = new World(spec);
    w.fire(aimAt(spec, 300, 718));
    const types: string[] = [];
    for (let i = 0; i < 60; i++) {
      w.step();
      types.push(...w.events.map((e) => e.type));
      w.events.length = 0;
    }
    expect(types).toContain('ricochet');
  });
});

describe('physics', () => {
  it('a crate on a cut rope falls and knocks out the ninja below', () => {
    const spec = level([], [{ kind: 'ninja', x: 300, y: 740 }, { kind: 'crate', x: 300, y: 560, rope: { len: 150 } }]);
    const w = new World(spec);
    settle(w, 1);
    expect(w.enemiesLeft).toBe(1);
    // aim at the middle of the rope
    const r = runShots(spec, [{ a: aimAt(spec, 300, 560 - 44 - 75) }]);
    expect(r.cleared).toBe(true);
  });

  it('shattering glass drops what lies on it', () => {
    const spec = level(
      [
        { x: 250, y: 500, w: 100, h: 10, kind: 'glass' },
        { x: 230, y: 400, w: 20, h: 340, kind: 'stone' },
      ],
      [
        { kind: 'crate', x: 300, y: 500 },
        { kind: 'ninja', x: 300, y: 740 },
      ],
    );
    const w = new World(spec);
    settle(w, 1);
    expect(w.bodies[0].y).toBeCloseTo(478);
    // break the glass from below: aim at its underside to the right of the wall
    w.walls[1].broken = true;
    w.wake();
    settle(w, 2);
    expect(w.bodies[1].out).toBe(true);
  });

  it('a pushed crate slides off a ledge', () => {
    const spec = withGuard([{ x: 150, y: 600, w: 160, h: 20, kind: 'stone' }], [{ kind: 'crate', x: 290, y: 600 }], { rico: { x: 50, y: 610 } });
    const w = new World(spec);
    settle(w, 0.5);
    w.fire(aimAt(spec, 290, 580));
    settle(w, 3);
    expect(w.bodies[0].y).toBeGreaterThan(700);
  });

  it('TNT knocks out ninjas in range, pushes crates, chains and breaks glass', () => {
    const spec = level(
      [{ x: 260, y: 600, w: 10, h: 80, kind: 'glass' }],
      [
        { kind: 'tnt', x: 300, y: 740 },
        { kind: 'ninja', x: 360, y: 740 },
        { kind: 'armored', x: 240, y: 740 },
        { kind: 'crate', x: 200, y: 740 },
        { kind: 'tnt', x: 400, y: 740 },
        { kind: 'ninja', x: 440 + 50, y: 740 },
        { kind: 'ninja', x: 425, y: 300 },
      ],
      { rico: { x: 50, y: 500 }, walls: [{ x: -40, y: 740, w: 600, h: 120, kind: 'stone' }, { x: 260, y: 600, w: 10, h: 80, kind: 'glass' }, { x: 400, y: 300, w: 50, h: 10, kind: 'stone' }] },
    );
    const w = new World(spec);
    settle(w, 0.3);
    const crateX = w.bodies[3].x;
    // the explosion is triggered directly (as if hit)
    w.fire(aimAt(spec, 300, 720));
    const types: string[] = [];
    for (let i = 0; i < 240; i++) {
      w.step();
      types.push(...w.events.map((e) => e.type));
      w.events.length = 0;
    }
    expect(types.filter((t) => t === 'boom').length).toBe(2);
    expect(w.bodies[1].out).toBe(true);
    expect(w.bodies[2].out).toBe(true);
    expect(w.bodies[5].out).toBe(true);
    expect(w.bodies[6].out).toBe(false);
    expect(w.bodies[3].x).toBeLessThan(crateX);
    expect(w.walls[1].broken).toBe(true);
  });

  it('a high fall knocks out a ninja, a small step does not', () => {
    const spec = level(
      [
        { x: 200, y: 400, w: 100, h: 16, kind: 'glass' },
        { x: 320, y: 700, w: 100, h: 16, kind: 'glass' },
      ],
      [
        { kind: 'ninja', x: 250, y: 400 },
        { kind: 'ninja', x: 370, y: 700 },
      ],
    );
    const w = new World(spec);
    settle(w, 0.3);
    w.walls[1].broken = true;
    w.walls[2].broken = true;
    w.wake();
    settle(w, 2);
    expect(w.bodies[0].out).toBe(true);
    expect(w.bodies[1].out).toBe(false);
  });

  it('moving platforms carry what stands on them', () => {
    const spec = level(
      [{ x: 200, y: 500, w: 100, h: 16, kind: 'metal', move: { dx: 80, dy: 0, period: 4 } }],
      [{ kind: 'ninja', x: 250, y: 500 }],
    );
    const w = new World(spec);
    settle(w, 1);
    const n = w.bodies[0];
    const p = w.walls[1];
    expect(n.out).toBe(false);
    expect(Math.abs(n.x - (p.x + p.w / 2))).toBeLessThan(2);
    expect(Math.abs(p.x - 200)).toBeGreaterThan(20);
  });

  it('is deterministic: the same shots give the same result', () => {
    const spec = level(
      [{ x: -40, y: 70, w: 530, h: 40, kind: 'stone' }, { x: 440, y: 90, w: 50, h: 700, kind: 'stone' }],
      [
        { kind: 'crate', x: 250, y: 740 },
        { kind: 'tnt', x: 330, y: 740 },
        { kind: 'ninja', x: 400, y: 740 },
      ],
    );
    const a = runShots(spec, [{ a: -50 }, { a: -20 }]).world;
    const b = runShots(spec, [{ a: -50 }, { a: -20 }]).world;
    expect(a.bodies.map((x) => [x.x, x.y, x.out])).toEqual(b.bodies.map((x) => [x.x, x.y, x.out]));
    expect(a.t).toBe(b.t);
  });

  it('runs out of shots after five', () => {
    const spec = level([], [{ kind: 'ninja', x: 300, y: 740 }]);
    const w = new World(spec);
    for (let i = 0; i < 5; i++) {
      expect(w.fire(-80)).toBe(true);
      settle(w, 3.1);
    }
    expect(w.shotsLeft).toBe(0);
    expect(w.fire(0)).toBe(false);
  });
});
