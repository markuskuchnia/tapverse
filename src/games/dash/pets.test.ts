/** Pets of Street Dash: data rules and drawing every pose without a browser. */
import { describe, expect, it } from 'vitest';
import { PETS, drawPet, findPet, type PetPoseName } from './pets';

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

describe('Street Dash pets', () => {
  it('has "none" plus 15 pets with unique ids', () => {
    expect(PETS.length).toBe(16);
    expect(PETS[0]).toMatchObject({
      id: 'none',
      price: 0,
      fly: false,
      height: 0,
    });
    expect(new Set(PETS.map((p) => p.id)).size).toBe(PETS.length);
  });

  it('quest pets are free, bought pets get more expensive', () => {
    const bought: number[] = [];
    for (const pet of PETS.slice(1)) {
      if (pet.quest) {
        expect(pet.price).toBe(0);
        expect(pet.quest.length).toBeGreaterThan(0);
      } else {
        expect(pet.price).toBeGreaterThan(0);
        bought.push(pet.price);
      }
      expect(pet.name.length).toBeLessThanOrEqual(12);
      expect(pet.height).toBeGreaterThan(0.3);
    }
    expect(bought).toEqual([...bought].sort((a, b) => a - b));
    expect(new Set(bought).size).toBe(bought.length);
  });

  it('finds pets, unknown ids give "none"', () => {
    expect(findPet('fox').id).toBe('fox');
    expect(findPet('xyz').id).toBe('none');
  });

  it('draws every pet in every pose and facing without throwing', () => {
    const ctx = fakeCtx();
    const poses: PetPoseName[] = ['run', 'jump', 'roll', 'idle'];
    for (const pet of PETS) {
      for (const pose of poses) {
        for (const facing of ['back', 'front'] as const) {
          for (let t = 0; t < 4; t += 0.37) {
            expect(() =>
              drawPet(ctx, pet.id, 100, 200, 70, {
                facing,
                pose,
                phase: t * 9,
                t,
              }),
            ).not.toThrow();
          }
        }
      }
    }
    expect(() =>
      drawPet(ctx, 'xyz', 0, 0, 50, {
        facing: 'back',
        pose: 'run',
        phase: 0,
        t: 0,
      }),
    ).not.toThrow();
  });
});
