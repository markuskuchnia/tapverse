import { describe, expect, it } from 'vitest';
import { DASH } from './config';
import { paintOrder, paintRule, type Paintable } from './paint';

/** A box in a lane, with a rough screen rectangle from the real projection. */
function box(name: string, lane: number, z0: number, z1: number, camX: number, o: { y0?: number; h?: number; w?: number; sprite?: boolean } = {}) {
  const camZ = 0;
  const camY = DASH.camHeight;
  const w = o.w ?? 0.9;
  const x0 = lane * 2 - w;
  const x1 = lane * 2 + w;
  const y0 = o.y0 ?? 0;
  const y1 = y0 + (o.h ?? DASH.vehicleH);
  const ks = [Math.max(z0, 1) - camZ, z1 - camZ].map((d) => DASH.focal / d);
  const xs = ks.flatMap((k) => [225 + (x0 - camX) * k, 225 + (x1 - camX) * k]);
  const ys = ks.flatMap((k) => [DASH.horizonY + (camY - y0) * k, DASH.horizonY + (camY - y1) * k]);
  const p: Paintable & { name: string } = {
    name,
    x0,
    x1,
    y0,
    z0,
    z1,
    sprite: o.sprite,
    sx0: Math.min(...xs),
    sx1: Math.max(...xs),
    sy0: Math.min(...ys),
    sy1: Math.max(...ys),
  };
  return p;
}

const names = (l: Array<{ name: string }>) => l.map((p) => p.name);

describe('painter order', () => {
  it('a long vehicle next to the runner hides the vehicle in the far lane (no see-through)', () => {
    const camX = 2 * DASH.camFollowX; // runner in the right lane
    // middle vehicle is long and reaches far; left vehicle starts nearer but ends earlier
    const middle = box('middle', 0, 8, 60, camX);
    const left = box('left', -1, 4, 30, camX);
    const order = names(paintOrder([middle, left], camX));
    expect(order).toEqual(['left', 'middle']);
    // also when the left one is the longer one
    const left2 = box('left', -1, 12, 90, camX);
    expect(names(paintOrder([left2, box('middle', 0, 6, 40, camX)], camX))).toEqual(['left', 'middle']);
  });

  it('the runner beside a vehicle is drawn after it, the drone and pet after the runner', () => {
    const camX = 2 * DASH.camFollowX;
    const vehicle = box('vehicle', 0, 3, 40, camX);
    const runner = box('runner', 1, 5.6, 6, camX, { w: 0.45, h: 1.7, sprite: true });
    const pet = box('pet', 1, 4.4, 4.8, camX, { w: 0.3, h: 0.6, sprite: true });
    const drone = box('drone', 1, 2.4, 3, camX, { w: 0.75, y0: 2.6, h: 0.8, sprite: true });
    expect(paintRule(vehicle, runner, camX)).toBe(-1);
    expect(paintRule(vehicle, drone, camX)).toBe(-1);
    const order = names(paintOrder([drone, runner, vehicle, pet], camX));
    expect(order.indexOf('runner')).toBeLessThan(order.indexOf('pet'));
    expect(order.indexOf('runner')).toBeLessThan(order.indexOf('drone'));
  });

  it('things on a roof come after the roof, things behind a vehicle before it', () => {
    const camX = 0;
    const vehicle = box('vehicle', 0, 10, 40, camX);
    const coin = box('coin', 0, 20, 20.3, camX, { y0: 3.1, h: 0.6, w: 0.35, sprite: true });
    const barrier = box('barrier', 0, 50, 50.7, camX, { h: 1.2 });
    const order = names(paintOrder([coin, vehicle, barrier], camX));
    expect(order).toEqual(['barrier', 'vehicle', 'coin']);
  });

  it('a lamp or house at the side never covers a vehicle in the lane next to it', () => {
    const camX = 0;
    const vehicle = box('vehicle', -1, 6, 50, camX);
    const lamp = { ...box('lamp', -2, 12, 12.2, camX, { h: 4.2, w: 0.3 }), x0: -4.5, x1: -3.9 };
    expect(paintRule(lamp, vehicle, camX)).toBe(-1);
    expect(names(paintOrder([vehicle, lamp], camX))).toEqual(['lamp', 'vehicle']);
  });

  it('objects on opposite sides of the camera have no rule', () => {
    expect(paintRule(box('l', -1, 5, 9, 0), box('r', 1, 5, 9, 0), 0)).toBe(0);
  });
});
