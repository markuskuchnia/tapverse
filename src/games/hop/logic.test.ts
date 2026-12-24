import { describe, expect, it } from 'vitest';
import { HOP } from './config';
import {
  carry,
  colX,
  difficulty,
  floaterAt,
  hazardAt,
  itemX,
  landsSafely,
  musicFor,
  planMove,
  scrollSpeed,
  sinkPhase,
  snapCol,
  sunkAt,
  trainHit,
  trainState,
  vehicleHit,
  type GrassRow,
  type Lane,
  type RiverRow,
  type RoadRow,
  type Train,
} from './logic';
import { paletteFor } from './palette';

const pal = paletteFor(0);

function grass(index: number, blocked: number[] = []): GrassRow {
  const props = new Array(HOP.cols).fill(null).map((_, c) => (blocked.includes(c) ? ('tree' as const) : null));
  return { kind: 'grass', index, pal, props, coins: props.map(() => false) };
}

function lane(items: { u: number; len: number }[], speed: number, dir: 1 | -1 = 1): Lane {
  return {
    dir,
    speed,
    loop: 1000,
    pad: 275,
    items: items.map((i) => ({ ...i, kind: 'log' as const, color: 0 })),
  };
}

function river(index: number, l: Lane, still = false): RiverRow {
  return { kind: 'river', index, pal, lane: l, still };
}

function road(index: number, l: Lane): RoadRow {
  return { kind: 'road', index, pal, lane: l, laneInGroup: 0, groupSize: 1 };
}

describe('grid', () => {
  it('snaps to the nearest column inside the field', () => {
    expect(snapCol(colX(3))).toBe(3);
    expect(snapCol(colX(3) + 24)).toBe(3);
    expect(snapCol(colX(3) + 26)).toBe(4);
    expect(snapCol(-40)).toBe(0);
    expect(snapCol(900)).toBe(HOP.cols - 1);
  });
});

describe('movement', () => {
  it('hops forward, left and right on grass', () => {
    const a = grass(0);
    const b = grass(1);
    expect(planMove(a, b, colX(4), 'up')).toEqual({ row: 1, x: colX(4) });
    expect(planMove(a, b, colX(4), 'left')).toEqual({ row: 0, x: colX(3) });
    expect(planMove(a, b, colX(4), 'right')).toEqual({ row: 0, x: colX(5) });
  });

  it('trees block, and the edge of the field blocks', () => {
    const a = grass(0, [3]);
    const b = grass(1, [4]);
    expect(planMove(a, b, colX(4), 'up')).toBeNull();
    expect(planMove(a, b, colX(4), 'left')).toBeNull();
    expect(planMove(a, b, colX(0), 'left')).toBeNull();
    expect(planMove(a, b, colX(8), 'right')).toBeNull();
  });

  it('on a log the player keeps the exact position, and snaps when leaving it', () => {
    const logs = river(1, lane([{ u: 275, len: 450 }], 50));
    const logs2 = river(2, lane([{ u: 275, len: 450 }], 50, -1));
    expect(planMove(logs, logs2, 117, 'up')).toEqual({ row: 2, x: 117 });
    expect(planMove(logs, logs2, 117, 'left')).toEqual({ row: 1, x: 67 });
    expect(planMove(logs, grass(2), 117, 'up')).toEqual({ row: 2, x: colX(2) });
    expect(planMove(logs, grass(2, [2]), 117, 'up')).toBeNull();
    expect(planMove(logs, logs2, 30, 'left')).toBeNull();
  });
});

describe('lanes', () => {
  it('items move with the time and wrap around the loop', () => {
    const l = lane([{ u: 300, len: 64 }], 100);
    expect(itemX(l, l.items[0], 0)).toBe(25);
    expect(itemX(l, l.items[0], 1)).toBe(125);
    expect(itemX(l, l.items[0], 10)).toBeCloseTo(itemX(l, l.items[0], 0));
  });

  it('a car hits the player only when they overlap', () => {
    const l = lane([{ u: 275 + 100, len: 64 }], 0);
    expect(vehicleHit(l, 0, 130)).toBe(true);
    expect(vehicleHit(l, 0, 100 - HOP.playerHalf + HOP.vehicleInset - 1)).toBe(false);
    expect(vehicleHit(l, 0, 260)).toBe(false);
    expect(hazardAt(road(1, l), 130, 0)).toBe('car');
    expect(hazardAt(grass(1), 130, 0)).toBeNull();
  });

  it('standing next to a log is water, on it is safe', () => {
    const l = lane([{ u: 275 + 100, len: 100 }], 0);
    expect(floaterAt(l, 0, 150)).toBe(0);
    expect(floaterAt(l, 0, 100 - HOP.floaterTolerance - 1)).toBe(-1);
    expect(landsSafely(river(1, l), 150, 0)).toBe(true);
    expect(landsSafely(river(1, l), 300, 0)).toBe(false);
    expect(landsSafely(grass(1), 300, 0)).toBe(true);
  });

  it('a log carries the player and drops them at the edge', () => {
    const r = river(1, lane([{ u: 0, len: 100 }], 60));
    expect(carry(r, 100, 0.5)).toBe(130);
    expect(carry(r, 440, 0.5)).toBeNull();
    expect(carry(grass(1), 440, 0.5)).toBe(440);
  });
});

describe('trains', () => {
  const train: Train = { dir: 1, speed: 1000, cars: 4, len: 400, period: 8, phase: 0, color: 0 };

  it('warns before the train comes, then rushes through', () => {
    expect(trainState(train, 0.5).light).toBe(true);
    expect(trainState(train, 0.5).span).toBeNull();
    expect(trainHit(train, HOP.trainWarn - 0.01, 25)).toBe(false);
    expect(trainHit(train, HOP.trainWarn + 0.05, 25)).toBe(true);
    expect(trainState(train, 7.5).light).toBe(false);
    expect(trainState(train, 7.5).span).toBeNull();
  });

  it('a train going left comes from the right', () => {
    const left: Train = { ...train, dir: -1 };
    expect(trainHit(left, HOP.trainWarn + 0.05, 425)).toBe(true);
    expect(trainHit(left, HOP.trainWarn + 0.05, 25)).toBe(false);
  });
});

describe('difficulty, storm and music', () => {
  it('difficulty grows and is capped', () => {
    expect(difficulty(0)).toBe(0);
    expect(difficulty(HOP.difficultyRows / 2)).toBeCloseTo(0.5);
    expect(difficulty(10_000)).toBe(1);
  });

  it('the storm gets faster, up to a limit', () => {
    expect(scrollSpeed(0)).toBe(HOP.scrollStart);
    expect(scrollSpeed(60)).toBeGreaterThan(HOP.scrollStart);
    expect(scrollSpeed(100_000)).toBe(HOP.scrollMax);
  });

  it('the music changes with the distance', () => {
    expect(musicFor(0)).toBe('hop-1');
    expect(musicFor(49)).toBe('hop-1');
    expect(musicFor(50)).toBe('hop-2');
    expect(musicFor(120)).toBe('hop-3');
  });
});

describe('diving hippos', () => {
  it('can be stood on until they dive, then they are water', () => {
    const l: Lane = {
      dir: 1,
      speed: 0,
      loop: 1000,
      pad: 275,
      items: [{ u: 275 + 100, len: 94, kind: 'hippo', color: 0, sink: 0 }],
    };
    const upT = 0.5;
    const warnT = HOP.sinkPeriod - HOP.sinkDown - HOP.sinkWarn / 2;
    const downT = HOP.sinkPeriod - HOP.sinkDown / 2;
    expect(sinkPhase(l.items[0], upT)).toBe('up');
    expect(sinkPhase(l.items[0], warnT)).toBe('warn');
    expect(sinkPhase(l.items[0], downT)).toBe('down');
    expect(floaterAt(l, upT, 140)).toBe(0);
    expect(floaterAt(l, warnT, 140)).toBe(0);
    expect(floaterAt(l, downT, 140)).toBe(-1);
    expect(sunkAt(l, downT, 140)).toBe(true);
    expect(sunkAt(l, upT, 140)).toBe(false);
  });
});
