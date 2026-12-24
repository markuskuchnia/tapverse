import { describe, expect, it } from 'vitest';
import { HOP } from './config';
import {
  colX,
  difficulty,
  floaterAt,
  lerpRange,
  maxGap,
  minGap,
  roadWindow,
  sinkPhase,
  trainPassTime,
  trainState,
  type Row,
} from './logic';
import { World, makeRng, maxDangerRun } from './world';

const SEEDS = Array.from({ length: 150 }, (_, i) => i * 7919 + 13);
const ROWS = 400;

function closure(entry: boolean[], walkable: boolean[]): boolean[] {
  const reach = [...entry];
  let changed = true;
  while (changed) {
    changed = false;
    for (let c = 0; c < reach.length; c++) {
      if (reach[c] || !walkable[c]) continue;
      if ((c > 0 && reach[c - 1]) || (c < reach.length - 1 && reach[c + 1])) {
        reach[c] = true;
        changed = true;
      }
    }
  }
  return reach;
}

function rows(seed: number, count = ROWS): Row[] {
  const w = new World(seed);
  return Array.from({ length: count }, (_, i) => w.get(i));
}

describe('random generator', () => {
  it('is deterministic and stays in [0, 1)', () => {
    const a = makeRng(42);
    const b = makeRng(42);
    for (let i = 0; i < 1000; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('the same seed builds the same world', () => {
    expect(JSON.stringify(rows(7, 120))).toBe(JSON.stringify(rows(7, 120)));
    expect(JSON.stringify(rows(7, 120))).not.toBe(JSON.stringify(rows(8, 120)));
  });
});

describe('every world is passable', () => {
  it('there is always a way from one row to the next', () => {
    for (const seed of SEEDS) {
      let reach = new Array<boolean>(HOP.cols).fill(false).map((_, c) => c === 4);
      for (const row of rows(seed)) {
        const where = `seed ${seed}, row ${row.index}`;
        if (row.kind === 'grass') {
          const walkable = row.props.map((p) => p === null);
          const entry = walkable.map((w, c) => w && reach[c]);
          expect(entry.some(Boolean), where).toBe(true);
          expect(walkable.filter((w) => !w).length, where).toBeLessThanOrEqual(HOP.maxBlocked);
          reach = closure(entry, walkable);
          row.coins.forEach((coin, c) => {
            if (coin) expect(reach[c], `coin reachable, ${where}`).toBe(true);
          });
        } else if (row.kind === 'river' && row.still) {
          const pads = reach.map((_, c) => floaterAt(row.lane, 0, colX(c)) >= 0);
          const entry = pads.map((p, c) => p && reach[c]);
          expect(entry.some(Boolean), where).toBe(true);
          reach = closure(entry, pads);
        } else {
          reach = reach.map(() => true);
        }
      }
    }
  });

  it('the start is a calm meadow with a free middle', () => {
    for (const seed of SEEDS) {
      const list = rows(seed, 30);
      for (let i = 0; i < HOP.safeRows; i++) {
        const row = list[i];
        expect(row.kind).toBe('grass');
        if (row.kind === 'grass') expect(row.props[4]).toBeNull();
      }
      for (const row of list) {
        if (row.index < HOP.firstRail) expect(row.kind).not.toBe('rail');
        if (row.index < HOP.firstRiver) expect(row.kind).not.toBe('river');
      }
    }
  });

  it('roads always leave enough time between two vehicles', () => {
    for (const seed of SEEDS) {
      for (const row of rows(seed)) {
        if (row.kind !== 'road') continue;
        const d = difficulty(row.index);
        expect(roadWindow(row.lane), `seed ${seed}, row ${row.index}`).toBeGreaterThanOrEqual(lerpRange(HOP.carWindow, d) - 1e-9);
        // vehicles never pop up on screen
        for (const it of row.lane.items) expect(row.lane.pad).toBeGreaterThan(it.len);
        expect(row.groupSize).toBeLessThanOrEqual(HOP.maxRoadLanes);
      }
    }
  });

  it('trains always warn 1.5 seconds before and leave quiet time', () => {
    for (const seed of SEEDS.slice(0, 40)) {
      for (const row of rows(seed)) {
        if (row.kind !== 'rail') continue;
        const train = row.train;
        expect(train.period).toBeGreaterThanOrEqual(HOP.trainWarn + trainPassTime(train) + HOP.trainIdle - 1e-9);
        for (let t = 0; t < train.period * 2; t += 0.05) {
          const s = trainState(train, t);
          if (s.span && s.span[1] > 0 && s.span[0] < 450) {
            const before = trainState(train, t - HOP.trainWarn + 0.01);
            expect(before.cycle).toBe(s.cycle);
            expect(before.light).toBe(true);
          }
        }
      }
    }
  });

  it('rivers can be crossed: logs come often, neighbors drift the other way', () => {
    for (const seed of SEEDS) {
      let prev: Row | null = null;
      for (const row of rows(seed)) {
        if (row.kind === 'river' && !row.still) {
          const lane = row.lane;
          expect(lane.speed).toBeGreaterThan(0);
          expect(maxGap(lane) / lane.speed).toBeLessThanOrEqual(HOP.riverMaxGapTime + 0.25);
          expect(maxGap(lane)).toBeLessThanOrEqual(HOP.riverMaxGap + 1e-9);
          expect(minGap(lane)).toBeGreaterThanOrEqual(HOP.riverMinGap - 1e-9);
          for (const it of lane.items) expect(it.len).toBeGreaterThanOrEqual(2 * HOP.tile - 6);
          if (prev?.kind === 'river' && !prev.still) expect(lane.dir).toBe(-prev.lane.dir);
        }
        if (row.kind === 'river' && row.still) {
          expect(prev?.kind === 'river' && prev.still).toBe(false);
          expect(row.lane.items.length).toBeGreaterThanOrEqual(3);
        }
        prev = row;
      }
    }
  });

  it('never too many dangerous rows without a meadow', () => {
    for (const seed of SEEDS) {
      let run = 0;
      for (const row of rows(seed)) {
        run = row.kind === 'grass' ? 0 : run + 1;
        expect(run, `seed ${seed}, row ${row.index}`).toBeLessThanOrEqual(maxDangerRun(difficulty(row.index)));
      }
    }
  });

  it('gets harder: more danger later than at the start', () => {
    let early = 0;
    let late = 0;
    for (const seed of SEEDS.slice(0, 40)) {
      const list = rows(seed, 400);
      early += list.slice(0, 60).filter((r) => r.kind !== 'grass').length;
      late += list.slice(300, 360).filter((r) => r.kind !== 'grass').length;
    }
    expect(late).toBeGreaterThan(early);
  });

  it('diving hippos are fair: only later, one per lane, short dives with a warning', () => {
    expect(HOP.sinkDown).toBeLessThanOrEqual(1.1);
    expect(HOP.sinkWarn).toBeGreaterThanOrEqual(0.9);
    let found = 0;
    for (const seed of SEEDS.slice(0, 60)) {
      for (const row of rows(seed)) {
        if (row.kind !== 'river') continue;
        const hippos = row.lane.items.filter((it) => it.sink !== undefined);
        if (hippos.length === 0) continue;
        found++;
        expect(difficulty(row.index)).toBeGreaterThanOrEqual(HOP.sinkFrom);
        expect(row.still).toBe(false);
        expect(hippos.length).toBe(1);
        expect(hippos[0].kind).toBe('hippo');
        expect(hippos[0].len).toBeLessThanOrEqual(2 * HOP.tile);
        expect(row.lane.items.length - hippos.length).toBeGreaterThanOrEqual(2);
        // the warning always comes right before the dive
        const it = hippos[0];
        for (let t = 0; t < HOP.sinkPeriod * 2; t += 0.02) {
          if (sinkPhase(it, t) === 'down' && sinkPhase(it, t - 0.02) === 'up') throw new Error('dive without warning');
        }
      }
    }
    expect(found).toBeGreaterThan(20);
  });

  it('the run passes through all four zones', () => {
    const list = rows(SEEDS[0], 240);
    expect(list[220].pal.grassA).not.toBe(list[10].pal.grassA);
  });
});
