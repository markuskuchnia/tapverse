/** Nose Up generator: the way up is always reachable, it gets harder with height, and a bot can climb it. */
import { describe, expect, it } from 'vitest';
import { W } from '../../core/ui';
import { botInput } from './bot';
import { JUMP_HEIGHT, MAX_GAP, NOSE } from './config';
import { score, stepRun, steerVx, type Platform, type Run } from './logic';
import { airTime, canReach, difficulty, generateUpTo, hazardInWay, newRun, onTheWay, reach, worstGap } from './world';

const DT = 1 / 120;
const SEEDS = Array.from({ length: 40 }, (_, i) => i * 7919 + 3);

/** The guaranteed way up of a run built to yTop, lowest first. */
function pathOf(run: Run): Platform[] {
  return run.platforms.filter((p) => p.path).sort((a, b) => a.baseY - b.baseY);
}

function built(seed: number, yTop: number, monsters = true): Run {
  const run = newRun(seed, { monsters });
  generateUpTo(run, yTop);
  return run;
}

describe('Nose Up jump physics', () => {
  it('a normal jump is about 213 px high and the largest gap stays well below it', () => {
    expect(JUMP_HEIGHT).toBeCloseTo(213.3, 0);
    expect(MAX_GAP).toBeLessThan(JUMP_HEIGHT * 0.85);
    // at the largest gap the hero can still get about half the screen sideways
    expect(reach(MAX_GAP)).toBeGreaterThan(W / 2 - 20);
    expect(airTime(JUMP_HEIGHT + 1)).toBe(-1);
  });

  it('the reach estimate is on the safe side of the real physics', () => {
    for (const dy of [0, 60, 120, MAX_GAP]) {
      // simulate: jump, steer fully one way, stop when falling back through dy
      let y = 0;
      let vy = NOSE.jumpV;
      let x = 0;
      let vx = 0;
      let t = 0;
      while (t < 5) {
        vx = steerVx(vx, 1, DT);
        vy -= NOSE.gravity * DT;
        y += vy * DT;
        x += vx * DT;
        t += DT;
        if (vy < 0 && y <= dy) break;
      }
      expect(x).toBeGreaterThanOrEqual(reach(dy));
    }
  });
});

describe('Nose Up generator', () => {
  it('is deterministic for a seed', () => {
    const a = built(42, 20_000);
    const b = built(42, 20_000);
    const sig = (r: Run) => r.platforms.map((p) => `${p.kind}${p.baseX.toFixed(1)}/${p.baseY.toFixed(1)}/${p.item?.kind ?? ''}`).join(',');
    expect(sig(a)).toBe(sig(b));
    expect(a.monsters.map((m) => m.kind + m.baseY.toFixed(1)).join()).toBe(b.monsters.map((m) => m.kind + m.baseY.toFixed(1)).join());
    expect(sig(built(43, 20_000))).not.toBe(sig(a));
  });

  it('every next step of the way is reachable, for many seeds and heights', () => {
    let pairs = 0;
    for (const seed of SEEDS) {
      const path = pathOf(built(seed, 160_000));
      expect(path[path.length - 1].baseY).toBeGreaterThan(160_000 - MAX_GAP * 2);
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1];
        const b = path[i];
        expect(worstGap(a, b)).toBeLessThanOrEqual(MAX_GAP);
        if (!canReach(a, b)) throw new Error(`seed ${seed}: ${a.kind}@${a.baseY.toFixed(0)} -> ${b.kind}@${b.baseY.toFixed(0)} not reachable`);
        // the way never uses platforms that break or blow up
        expect(b.kind === 'break' || b.kind === 'bomb').toBe(false);
        // one-time platforms: never two in a row, and the next one is reachable from before it
        if (a.kind === 'vanish') {
          expect(b.kind).not.toBe('vanish');
          expect(canReach(path[i - 2], b)).toBe(true);
        }
        pairs++;
      }
    }
    expect(pairs).toBeGreaterThan(40 * 600);
  });

  it('gets harder with height: bigger gaps, smaller platforms, more tricky kinds', () => {
    expect(difficulty(0)).toBe(0);
    expect(difficulty(NOSE.gen.fullAt * 2)).toBe(1);
    const low = { gap: 0, w: 0, n: 0, tricky: 0 };
    const high = { gap: 0, w: 0, n: 0, tricky: 0 };
    for (const seed of SEEDS.slice(0, 10)) {
      const path = pathOf(built(seed, 100_000));
      for (let i = 1; i < path.length; i++) {
        const s = path[i].baseY < 2000 ? low : path[i].baseY > 80_000 ? high : null;
        if (!s) continue;
        s.gap += path[i].baseY - path[i - 1].baseY;
        s.w += path[i].w;
        s.tricky += path[i].kind === 'normal' ? 0 : 1;
        s.n++;
      }
    }
    expect(high.gap / high.n).toBeGreaterThan((low.gap / low.n) * 1.8);
    expect(high.w / high.n).toBeLessThan(low.w / low.n);
    expect(high.tricky / high.n).toBeGreaterThan(0.4);
    expect(low.tricky / low.n).toBeLessThan(0.1);
  });

  it('has every platform kind, power-up and monster somewhere up high', () => {
    const kinds = new Set<string>();
    const items = new Set<string>();
    const monsters = new Set<string>();
    for (const seed of SEEDS.slice(0, 6)) {
      const run = built(seed, 60_000);
      for (const p of run.platforms) {
        kinds.add(p.kind);
        if (p.item) items.add(p.item.kind);
      }
      for (const m of run.monsters) monsters.add(m.kind);
    }
    expect([...kinds].sort()).toEqual(['bomb', 'break', 'ghost', 'moveX', 'moveY', 'normal', 'vanish']);
    expect([...items].sort()).toEqual(['cap', 'pepper', 'rocket', 'shield', 'spring', 'trampoline']);
    expect([...monsters].sort()).toEqual(['blob', 'brummi', 'flutter', 'spiky', 'ufo', 'vortex']);
  });

  it('no monsters at the start, and vortices and Ufos never sit on the way', () => {
    let hazards = 0;
    for (const seed of SEEDS.slice(0, 20)) {
      const run = built(seed, 60_000);
      const path = pathOf(run);
      expect(run.monsters.length).toBeGreaterThan(10);
      for (const m of run.monsters) {
        expect(m.baseY).toBeGreaterThanOrEqual(NOSE.gen.monstersFrom);
        if (m.kind === 'vortex' || m.kind === 'ufo') {
          expect(onTheWay(path, m.baseX, m.baseY, 0, 0, 0)).toBe(false);
          for (let i = 1; i < path.length; i++) expect(hazardInWay(m, path[i - 1], path[i])).toBe(false);
          hazards++;
        }
      }
      expect(built(seed, 20_000, false).monsters).toHaveLength(0);
    }
    expect(hazards).toBeGreaterThan(20 * 4);
  });

  it('places coins all the way up', () => {
    const run = built(5, 20_000);
    expect(run.coins.length).toBeGreaterThan(20_000 / NOSE.gen.coinGap / 1.5);
  });
});

describe('Nose Up bot', () => {
  function play(seed: number, seconds: number, monsters: boolean, pathOnly: boolean): Run {
    const run = newRun(seed, { monsters });
    for (let i = 0; i < seconds * 120 && !run.over; i++) stepRun(run, DT, botInput(run, { pathOnly }));
    return run;
  }

  it('climbs the guaranteed way without ever falling off (no monsters)', () => {
    for (const seed of SEEDS.slice(0, 8)) {
      const run = play(seed, 240, false, true);
      expect(run.deathBy, `seed ${seed}`).toBe(null);
      expect(score(run)).toBeGreaterThan(12_000);
    }
  });

  it('gets far with monsters around too', () => {
    const scores = SEEDS.slice(0, 8).map((seed) => score(play(seed, 90, true, false)));
    expect(scores.filter((s) => s > 5000).length).toBeGreaterThanOrEqual(6);
  });
});
