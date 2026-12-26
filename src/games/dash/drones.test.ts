/** Drone skins of Street Dash: data checks and a crash test of every drawing with a fake canvas. */
import { describe, expect, it } from 'vitest';
import { DRONES, drawDrone, findDrone } from './drones';

function fakeCtx(): CanvasRenderingContext2D {
  const gradient = { addColorStop: () => undefined };
  const target: Record<string | symbol, unknown> = {
    globalAlpha: 1,
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    measureText: (s: string) => ({ width: s.length * 12 }),
  };
  return new Proxy(target, {
    get: (t, p) => (p in t ? t[p] : () => undefined),
    set: (t, p, v) => {
      t[p] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

describe('drone skins', () => {
  it('has 16 drones, the free classic first', () => {
    expect(DRONES).toHaveLength(16);
    expect(DRONES[0]).toMatchObject({ id: 'classic', name: 'Wachi', price: 0 });
    expect(DRONES[0].quest).toBeUndefined();
  });

  it('has unique ids and short names', () => {
    expect(new Set(DRONES.map((d) => d.id)).size).toBe(DRONES.length);
    for (const d of DRONES) expect(d.name.length).toBeLessThanOrEqual(13);
  });

  it('quest drones are free and name their quest', () => {
    const quests = DRONES.filter((d) => d.quest);
    expect(quests.map((d) => d.quest)).toEqual(['rolls-300', 'world-4', 'shield-10', 'score-50000', 'world-10']);
    for (const d of quests) expect(d.price).toBe(0);
  });

  it('bought drones get more expensive', () => {
    const prices = DRONES.slice(1)
      .filter((d) => !d.quest)
      .map((d) => d.price);
    expect(prices).toEqual([1000, 1800, 2600, 3600, 5000, 6500, 8000, 10000, 13000, 16000]);
    for (let i = 1; i < prices.length; i++) expect(prices[i]).toBeGreaterThan(prices[i - 1]);
  });

  it('falls back to the classic drone for unknown ids', () => {
    expect(findDrone('xyz').id).toBe('classic');
    expect(findDrone('ufo').name).toBe('Ufo');
  });

  it('draws every skin in all states without throwing', () => {
    const ctx = fakeCtx();
    for (const d of DRONES) {
      for (const facing of ['back', 'front'] as const) {
        for (const alert of [false, true]) {
          for (const grab of [0, 0.5, 1]) {
            for (const tilt of [-0.3, 0, 0.3]) {
              for (const t of [0, 1.234, 77.7]) {
                expect(() => drawDrone(ctx, d.id, 200, 300, 120, { facing, t, alert, grab, tilt, pitch: grab })).not.toThrow();
              }
            }
          }
        }
      }
    }
    expect(() => drawDrone(ctx, 'nope', 0, 0, 50, { facing: 'back', t: 1, alert: false, grab: 0, tilt: 0, pitch: 0 })).not.toThrow();
    expect(() => drawDrone(ctx, 'classic', 0, 0, 0, { facing: 'back', t: 1, alert: false, grab: 0, tilt: 0, pitch: 0 })).not.toThrow();
  });
});
