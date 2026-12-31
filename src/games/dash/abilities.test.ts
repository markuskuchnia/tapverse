import { describe, expect, it } from 'vitest';
import { ABILITY_INFO, abilitiesOf, abilityDue, abilityInfo, livesOf, type AbilityPart } from './abilities';
import { DASH } from './config';
import { HEROES } from './heroes';
import type { Obstacle } from './logic';
import { RUNNERS } from './runners';
import { DashSim } from './sim';

const DT = 1 / 120;
const HERO_IDS = RUNNERS.filter((r) => r.hero).map((r) => r.id);

function block(lane: number, z: number): Obstacle {
  return { kind: 'block', lane, z, len: DASH.blockD, moving: false, style: 0 };
}

/** Steps with an empty track (only what the test puts there). */
function runEmpty(sim: DashSim, seconds: number, keep: Obstacle[] = []): void {
  for (let i = 0; i < seconds * 120 && !sim.over; i++) {
    sim.obstacles.length = 0;
    sim.obstacles.push(...keep);
    sim.coins.length = 0;
    sim.powers.length = 0;
    sim.step(DT);
  }
}

describe('hero abilities', () => {
  it('every hero has a look, texts and an ability; normal runners have none', () => {
    expect(HERO_IDS.length).toBe(12);
    for (const id of HERO_IDS) {
      expect(HEROES[id], id).toBeDefined();
      expect(abilityInfo(id), id).toBeDefined();
      expect(abilitiesOf(id).length, id).toBeGreaterThan(0);
    }
    for (const r of RUNNERS.filter((x) => !x.hero)) expect(abilitiesOf(r.id)).toEqual([]);
    expect(Object.keys(ABILITY_INFO).sort()).toEqual([...HERO_IDS].sort());
  });

  it('the more expensive the hero, the stronger (more parts or charges) the ability', () => {
    const heroes = RUNNERS.filter((r) => r.hero);
    for (let i = 1; i < heroes.length; i++) expect(heroes[i].price).toBeGreaterThan(heroes[i - 1].price);
    const power = (id: string) => abilitiesOf(id).reduce((n, p) => n + Math.min(p.charges, 5) * (p.mult ?? 1.5), 0);
    expect(power('papafrita')).toBeGreaterThan(power('kosmo'));
    expect(power('kosmo')).toBeGreaterThan(power('sami'));
    // Stella (18.000, the cheapest hero) is weaker than Blitz-Bea (20.000): a short x2 boost is worth less
    // than a protective bubble (which saves a whole run)
    const worth = (id: string) =>
      abilitiesOf(id).reduce((n, p) => n + p.charges * (p.kind === 'score' ? ((p.mult ?? 2) - 1) * (p.duration ?? 10) / 10 : p.kind === 'life' ? 3 : 1.5), 0);
    expect(worth('stella')).toBeLessThan(worth('bea'));
    expect(worth('papafrita')).toBeGreaterThan(worth('kosmo'));
  });

  it('Stella: 18.000, one short x2 boost; Papafrita: 1.000.000, the strongest ability (at least the old top one)', () => {
    const heroes = RUNNERS.filter((r) => r.hero);
    expect(heroes[0]).toMatchObject({ id: 'stella', price: 18_000 });
    expect(heroes.at(-1)).toMatchObject({ id: 'papafrita', price: 1_000_000 });
    expect(abilitiesOf('stella')).toEqual([{ kind: 'score', charges: 1, first: 20, every: 0, duration: 8, mult: 2 }]);
    const pf = abilitiesOf('papafrita');
    expect(pf.find((p) => p.kind === 'score')).toMatchObject({ charges: 4, mult: 6, duration: 12 });
    expect(livesOf(pf)).toBe(2);
    expect(pf.find((p) => p.kind === 'shield')).toMatchObject({ charges: 1, first: 0.5 });
    expect(HEROES.papafrita.tier).toBe(4);
    expect(HEROES.stella.tier).toBe(1);
  });

  it('only shields, spring shoes, points and lives: never anything with coins', () => {
    for (const id of HERO_IDS) for (const p of abilitiesOf(id)) expect(['shield', 'jump', 'score', 'life']).toContain(p.kind);
  });

  it('Kosmo-Kaiser gets x5 points three times per run, for 10 seconds each', () => {
    const score = abilitiesOf('kosmo').find((p) => p.kind === 'score');
    expect(score).toMatchObject({ charges: 3, mult: 5, duration: 10 });
  });

  it('a part is due at its first time, then every few seconds, until its charges are used', () => {
    const p: AbilityPart = { kind: 'score', charges: 2, first: 10, every: 30, duration: 5, mult: 2 };
    expect(abilityDue(p, 0, 9.9)).toBe(false);
    expect(abilityDue(p, 0, 10)).toBe(true);
    expect(abilityDue(p, 1, 39)).toBe(false);
    expect(abilityDue(p, 1, 40)).toBe(true);
    expect(abilityDue(p, 2, 1000)).toBe(false);
    expect(abilityDue({ kind: 'life', charges: 1, first: 0, every: 0 }, 0, 50)).toBe(false);
    expect(livesOf(abilitiesOf('stella'))).toBe(0);
    expect(livesOf(abilitiesOf('bea'))).toBe(0);
  });

  it('Kosmo: three times x5 points in a run, each time the same coins', () => {
    const sim = new DashSim(3, 0, abilitiesOf('kosmo'));
    let fired = 0;
    let maxMult = 1;
    for (let i = 0; i < 120 * 120 && !sim.over; i++) {
      sim.obstacles.length = 0;
      sim.powers.length = 0;
      sim.step(DT);
      fired += sim.events.filter((e) => e.type === 'ability' && e.kinds.includes('score')).length;
      sim.events = [];
      maxMult = Math.max(maxMult, sim.multiplier);
    }
    expect(fired).toBe(3);
    expect(maxMult).toBe(5);
    expect(sim.chargesLeft('score')).toBe(0);
    expect(sim.multiplier).toBe(1);
  });

  it('a points boost multiplies points, but one coin is still one coin', () => {
    const coinsWith = (abilities: readonly AbilityPart[]) => {
      const sim = new DashSim(5, 0, abilities);
      sim.time = 14.99;
      runEmpty(sim, 0.1);
      sim.coins.push({ lane: 0, z: sim.runner.z + 6, y: 0.8, taken: false, pull: 0 }, { lane: 0, z: sim.runner.z + 8, y: 0.8, taken: false, pull: 0 });
      const before = sim.score;
      for (let i = 0; i < 120; i++) {
        sim.obstacles.length = 0;
        sim.step(DT);
      }
      return { coins: sim.coinsRun, points: sim.score - before };
    };
    const plain = coinsWith([]);
    const kosmo = coinsWith(abilitiesOf('kosmo'));
    expect(kosmo.coins).toBe(plain.coins);
    expect(plain.coins).toBe(2);
    expect(kosmo.points).toBeGreaterThan(plain.points * 4.5);
  });

  it('the start shield and spring shoes switch on by themselves', () => {
    const bea = new DashSim(6, 0, abilitiesOf('bea'));
    runEmpty(bea, 1);
    expect(bea.active.shield).toBeGreaterThan(0);
    const kai = new DashSim(7, 0, abilitiesOf('kai'));
    kai.time = 19.9;
    runEmpty(kai, 0.5);
    expect(kai.active.jump).toBeGreaterThan(0);
    const plain = new DashSim(6);
    runEmpty(plain, 1);
    expect(plain.active.shield).toBe(0);
  });

  it('an extra life saves from a crash and from the drone, then the run ends normally', () => {
    const sim = new DashSim(8, 0, abilitiesOf('magma'));
    expect(sim.lives).toBe(1);
    runEmpty(sim, 0.2);
    const wall = block(0, sim.runner.z + 6);
    runEmpty(sim, 1.5, [wall]);
    expect(sim.over).toBeNull();
    expect(sim.lives).toBe(0);
    runEmpty(sim, DASH.reviveSafe + 0.5);
    runEmpty(sim, 2, [block(0, sim.runner.z + 6)]);
    expect(sim.over).toBe('crash');

    // three bumps into the side of a train, close together
    const caught = new DashSim(9, 0, abilitiesOf('magma'));
    const train: Obstacle = { kind: 'vehicle', lane: 1, z: 0, len: 100_000, moving: false, style: 0 };
    for (let i = 0; i < 120 * 6 && !caught.over; i++) {
      caught.obstacles.length = 0;
      caught.obstacles.push(train);
      caught.powers.length = 0;
      if ([1, 2.5, 4].some((t) => Math.abs(caught.time - t) < DT / 2)) caught.input('right');
      caught.step(DT);
    }
    // stumble, then the life lets the drone go, then a fresh stumble is only a stumble
    expect(caught.lives).toBe(0);
    expect(caught.over).toBeNull();
  });
});
