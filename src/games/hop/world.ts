import { lerp } from '../../core/math';
import { HOP, type HopConfig } from './config';
import {
  colX,
  difficulty,
  fieldWidth,
  lerpRange,
  trainPassTime,
  type GrassRow,
  type ItemKind,
  type VehicleKind,
  type Lane,
  type LaneItem,
  type PropKind,
  type Row,
  type Train,
} from './logic';
import { TRAIN_COLORS, paletteFor, zoneIndex } from './palette';

/** Small deterministic random generator (mulberry32): same seed, same world. */
export function makeRng(seed: number): () => number {
  let a = (Math.floor(seed) ^ 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Kind = Row['kind'];

/** Most dangerous rows (road, rail, river) in a row without a meadow in between. */
export function maxDangerRun(d: number): number {
  return Math.round(lerp(3, 8, d));
}

interface Segment {
  kind: Kind;
  size: number;
  done: number;
}

/** Spreads items around a loop with gaps in [gapMin, gapMax]. The loop is at least minLoop long. */
function fillLane(
  rng: () => number,
  dir: 1 | -1,
  speed: number,
  maxLen: number,
  gapMin: number,
  gapMax: number,
  make: () => { len: number; kind: ItemKind; color: number },
  cfg: HopConfig,
): Lane {
  const pad = maxLen + 10;
  const minLoop = fieldWidth(cfg) + 2 * pad;
  const items: LaneItem[] = [];
  let total = 0;
  while (total < minLoop) {
    const it = make();
    items.push({ u: total, ...it });
    total += it.len + gapMin + rng() * (gapMax - gapMin);
  }
  const shift = rng() * total;
  for (const it of items) it.u = (it.u + shift) % total;
  return { dir, speed, loop: total, pad: (total - fieldWidth(cfg)) / 2, items };
}

function closure(entry: boolean[], walkable: boolean[]): boolean[] {
  const reach = [...entry];
  for (let pass = 0; pass < 2; pass++) {
    for (let c = 1; c < reach.length; c++) if (reach[c - 1] && walkable[c]) reach[c] = true;
    for (let c = reach.length - 2; c >= 0; c--) if (reach[c + 1] && walkable[c]) reach[c] = true;
  }
  return reach;
}

type Weights = readonly (readonly [PropKind, number])[];

/** Obstacles inside the field, per zone (meadow, autumn, night, snow). */
const FIELD_PROPS: readonly Weights[] = [
  [['tree', 38], ['tallTree', 18], ['rock', 17], ['bush', 20], ['stump', 7]],
  [['tree', 34], ['tallTree', 20], ['rock', 14], ['bush', 12], ['pumpkin', 11], ['stump', 9]],
  [['tree', 28], ['tallTree', 18], ['pine', 18], ['rock', 20], ['bush', 10], ['stump', 6]],
  [['pine', 46], ['tallTree', 10], ['rock', 20], ['snowman', 12], ['stump', 12]],
];

/** Things at the outer columns: fences, lamps, mailboxes, benches. */
const EDGE_PROPS: readonly Weights[] = [
  [['fence', 4], ['mailbox', 2], ['bench', 2], ['lamp', 2]],
  [['fence', 4], ['lamp', 3], ['pumpkin', 2], ['bench', 2]],
  [['lamp', 5], ['fence', 3], ['bench', 2], ['mailbox', 1]],
  [['lamp', 4], ['fence', 3], ['snowman', 2], ['bench', 1]],
];

/**
 * Generates the rows of one run, one after another. Keeps track of which columns the
 * player can reach, so every row is passable.
 */
export class World {
  readonly seed: number;
  private readonly cfg: HopConfig;
  private readonly rng: () => number;
  private readonly rows = new Map<number, Row>();
  private nextIndex: number;
  /** Columns the player can stand on in the last generated row. */
  private reach: boolean[];
  private segment: Segment | null = null;
  private prevKind: Kind = 'grass';
  private dangerRun = 0;
  private prevRow: Row | null = null;

  constructor(seed: number, cfg: HopConfig = HOP) {
    this.seed = seed;
    this.cfg = cfg;
    this.rng = makeRng(seed);
    this.nextIndex = -cfg.rowsBehind - 4;
    this.reach = new Array<boolean>(cfg.cols).fill(false);
  }

  /** The row with this index (generated on demand). */
  get(index: number): Row {
    this.ensure(index);
    const row = this.rows.get(index);
    if (row) return row;
    // asked for a pruned row: give a harmless meadow row
    return this.decorRow(index, false);
  }

  ensure(upTo: number): void {
    while (this.nextIndex <= upTo) {
      const row = this.generateRow(this.nextIndex);
      this.rows.set(row.index, row);
      this.prevRow = row;
      this.nextIndex++;
    }
  }

  /** Forgets rows far behind the camera. */
  prune(below: number): void {
    for (const k of this.rows.keys()) if (k < below) this.rows.delete(k);
  }

  private int(min: number, max: number): number {
    return min + Math.floor(this.rng() * (max - min + 1));
  }

  private pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.rng() * list.length)];
  }

  // ------------------------------------------------------------ segments

  private generateRow(index: number): Row {
    if (index < 0) return this.decorRow(index, true);
    if (index === 0) {
      // the player starts in the middle column
      this.reach = this.reach.map((_, c) => c === 4);
    }
    if (!this.segment || this.segment.done >= this.segment.size) this.segment = this.chooseSegment(index);
    const seg = this.segment;
    const inGroup = seg.done++;
    const d = difficulty(index, this.cfg);
    let row: Row;
    switch (seg.kind) {
      case 'grass':
        row = this.grassRow(index, d);
        break;
      case 'road':
        row = { kind: 'road', index, pal: paletteFor(index), lane: this.roadLane(d), laneInGroup: inGroup, groupSize: seg.size };
        this.reach.fill(true);
        break;
      case 'rail':
        row = { kind: 'rail', index, pal: paletteFor(index), train: this.train(d) };
        this.reach.fill(true);
        break;
      case 'river':
        row = this.riverRow(index, d);
        break;
    }
    this.dangerRun = row.kind === 'grass' ? 0 : this.dangerRun + 1;
    return row;
  }

  private chooseSegment(index: number): Segment {
    const cfg = this.cfg;
    const d = difficulty(index, cfg);
    const grass = (): Segment => {
      this.prevKind = 'grass';
      return { kind: 'grass', size: this.int(1, d < 0.5 ? 3 : 2), done: 0 };
    };
    if (index < cfg.safeRows) {
      this.prevKind = 'grass';
      return { kind: 'grass', size: cfg.safeRows - index, done: 0 };
    }
    const maxRun = maxDangerRun(d);
    if (this.prevKind !== 'grass') {
      if (this.dangerRun >= maxRun || this.rng() < lerp(0.75, 0.32, d)) return grass();
    }
    const weights: [Kind, number][] = [
      ['road', 1],
      ['rail', index >= cfg.firstRail ? 0.3 + 0.45 * d : 0],
      ['river', index >= cfg.firstRiver ? 0.45 + 0.35 * d : 0],
    ];
    const options = weights.filter(([k, w]) => w > 0 && k !== this.prevKind);
    const sum = options.reduce((s, [, w]) => s + w, 0);
    if (sum <= 0) return grass();
    let r = this.rng() * sum;
    let kind: Kind = options[0][0];
    for (const [k, w] of options) {
      kind = k;
      r -= w;
      if (r < 0) break;
    }
    this.prevKind = kind;
    let size = 1;
    if (kind === 'road') size = Math.min(cfg.maxRoadLanes, 1 + Math.floor(this.rng() * (1.8 + 3.4 * d)));
    if (kind === 'river') size = Math.min(cfg.maxRiverLanes, 1 + Math.floor(this.rng() * (1.4 + 2.5 * d)));
    if (kind === 'rail' && d >= cfg.railDoubleFrom && this.rng() < cfg.railDoubleChance) size = 2;
    size = Math.max(1, Math.min(size, maxRun - this.dangerRun));
    return { kind, size, done: 0 };
  }

  // ------------------------------------------------------------ grass

  /** Look of an obstacle: depends on the zone; the outer columns often get fences, lamps and benches. */
  private prop(index: number, col: number): PropKind {
    const zone = zoneIndex(index);
    const edge = col === 0 || col === this.cfg.cols - 1;
    if (edge && this.rng() < 0.45) return this.weighted(EDGE_PROPS[zone]);
    return this.weighted(FIELD_PROPS[zone]);
  }

  private weighted<T>(list: readonly (readonly [T, number])[]): T {
    const sum = list.reduce((s, [, w]) => s + w, 0);
    let r = this.rng() * sum;
    for (const [v, w] of list) {
      r -= w;
      if (r < 0) return v;
    }
    return list[list.length - 1][0];
  }

  private decorRow(index: number, useRng: boolean): GrassRow {
    const props: (PropKind | null)[] = [];
    for (let c = 0; c < this.cfg.cols; c++) {
      const edge = c <= 1 || c >= this.cfg.cols - 2;
      const r = useRng ? this.rng() : 0.5;
      props.push((edge && r < 0.7) || r < 0.15 ? (useRng ? this.prop(index, c) : 'tree') : null);
    }
    return { kind: 'grass', index, pal: paletteFor(index), props, coins: props.map(() => false) };
  }

  private grassRow(index: number, d: number): GrassRow {
    const cfg = this.cfg;
    const cols = cfg.cols;
    const chance = index < cfg.safeRows ? 0.1 : lerpRange(cfg.blockChance, d);
    const props: (PropKind | null)[] = [];
    for (let c = 0; c < cols; c++) props.push(this.rng() < chance ? this.prop(index, c) : null);
    if (index === 0) for (let c = 1; c < cols - 1; c++) props[c] = null;
    if (index < cfg.safeRows) props[4] = null;

    // not too many obstacles in one row
    let blocked = props.map((p, c) => (p ? c : -1)).filter((c) => c >= 0);
    while (blocked.length > cfg.maxBlocked) {
      const c = this.pick(blocked);
      props[c] = null;
      blocked = blocked.filter((b) => b !== c);
    }

    // always a way in from the row before
    const walkable = props.map((p) => p === null);
    let entry = walkable.map((w, c) => w && this.reach[c]);
    if (!entry.some(Boolean)) {
      const options = this.reach.map((r, c) => (r ? c : -1)).filter((c) => c >= 0);
      const c = options.length > 0 ? this.pick(options) : 4;
      props[c] = null;
      walkable[c] = true;
      entry = walkable.map((w, i) => w && (this.reach[i] || i === c));
    }
    this.reach = closure(entry, walkable);

    const coins = props.map(() => false);
    if (index >= 2 && this.rng() < cfg.coinChance) {
      const spots = this.reach.map((r, c) => (r ? c : -1)).filter((c) => c >= 0);
      coins[this.pick(spots)] = true;
      if (this.rng() < cfg.secondCoinChance) coins[this.pick(spots)] = true;
    }
    return { kind: 'grass', index, pal: paletteFor(index), props, coins };
  }

  // ------------------------------------------------------------ roads and rails

  private roadLane(d: number): Lane {
    const cfg = this.cfg;
    const lo = lerp(cfg.carSpeed[0][0], cfg.carSpeed[1][0], d);
    const hi = lerp(cfg.carSpeed[0][1], cfg.carSpeed[1][1], d);
    // some lanes are fast lanes: sports cars and police, fewer but much quicker
    const fast = this.rng() < lerpRange(cfg.fastLaneChance, d);
    const speed = (lo + this.rng() * (hi - lo)) * (fast ? cfg.fastLaneBoost : 1);
    const window = lerpRange(cfg.carWindow, d);
    const gapMin = speed * window + 2 * cfg.playerHalf - 2 * cfg.vehicleInset + 1;
    const gapMax = gapMin * lerp(2.4, 1.5, d) + 40;
    const busP = 0.06 + 0.12 * d;
    const truckP = 0.16 + 0.18 * d;
    const dir = this.rng() < 0.5 ? 1 : -1;
    return fillLane(
      this.rng,
      dir,
      speed,
      cfg.busLen,
      gapMin,
      gapMax,
      () => {
        const r = this.rng();
        const color = Math.floor(this.rng() * 1000);
        if (fast) return { len: cfg.carLen, kind: r < 0.72 ? 'sport' : 'police', color };
        if (r < busP) return { len: cfg.busLen, kind: 'bus', color };
        if (r < busP + truckP) return { len: cfg.truckLen, kind: 'truck', color };
        if (r < busP + truckP + 0.1) return { len: cfg.vanLen, kind: 'van', color };
        const small: VehicleKind = r < busP + truckP + 0.2 ? 'taxi' : r < busP + truckP + 0.24 ? 'police' : 'car';
        return { len: cfg.carLen, kind: small, color };
      },
      cfg,
    );
  }

  private train(d: number): Train {
    const cfg = this.cfg;
    const cars = this.int(3, d > 0.5 ? 6 : 5);
    const train: Train = {
      dir: this.rng() < 0.5 ? 1 : -1,
      speed: lerpRange(cfg.trainSpeed, d) * (0.92 + this.rng() * 0.16),
      cars,
      len: cars * cfg.trainCarLen,
      period: 0,
      phase: 0,
      color: Math.floor(this.rng() * TRAIN_COLORS.length),
    };
    const idle = cfg.trainIdle + this.rng() * lerp(3.5, 1.6, d);
    train.period = cfg.trainWarn + trainPassTime(train, cfg) + idle;
    train.phase = this.rng() * train.period;
    return train;
  }

  // ------------------------------------------------------------ rivers

  private riverRow(index: number, d: number): Row {
    const cfg = this.cfg;
    const prev = this.prevRow;
    const prevStill = prev?.kind === 'river' && prev.still;
    const prevMoving = prev?.kind === 'river' && !prev.still;
    const still = !prevStill && index >= cfg.firstRiver + 4 && this.rng() < cfg.padChance;
    if (still) {
      const lane = this.padLane(d);
      return { kind: 'river', index, pal: paletteFor(index), lane, still: true };
    }
    const dir: 1 | -1 = prevMoving ? (prev.lane.dir === 1 ? -1 : 1) : this.rng() < 0.5 ? 1 : -1;
    const lo = lerp(cfg.riverSpeed[0][0], cfg.riverSpeed[1][0], d);
    const hi = lerp(cfg.riverSpeed[0][1], cfg.riverSpeed[1][1], d);
    const speed = lo + this.rng() * (hi - lo);
    const gapMax = Math.max(cfg.riverMinGap + 8, Math.min(cfg.riverMaxGap, speed * cfg.riverMaxGapTime));
    const maxTiles = d < 0.4 ? 4 : 3;
    const lane = fillLane(
      this.rng,
      dir,
      speed,
      4 * cfg.tile,
      cfg.riverMinGap,
      gapMax,
      () => {
        const raft = this.rng() < 0.2;
        const tiles = raft ? 2 : this.int(2, maxTiles);
        return { len: tiles * cfg.tile - 6, kind: raft ? 'raft' : 'log', color: Math.floor(this.rng() * 1000) };
      },
      cfg,
    );
    // diving hippo: one short floater of the lane dives now and then
    if (d >= cfg.sinkFrom && lane.items.length >= 3 && this.rng() < lerpRange(cfg.sinkChance, (d - cfg.sinkFrom) / (1 - cfg.sinkFrom))) {
      const short = lane.items.filter((it) => it.len <= 2 * cfg.tile);
      if (short.length > 0) {
        const it = this.pick(short);
        it.kind = 'hippo';
        it.sink = this.rng() * cfg.sinkPeriod;
      }
    }
    this.reach.fill(true);
    return { kind: 'river', index, pal: paletteFor(index), lane, still: false };
  }

  /** Lily pads that do not move; at least one can be reached from the row before. */
  private padLane(d: number): Lane {
    const cfg = this.cfg;
    const cols = new Set<number>();
    const options = this.reach.map((r, c) => (r ? c : -1)).filter((c) => c >= 0);
    cols.add(options.length > 0 ? this.pick(options) : 4);
    const count = d < 0.45 ? this.int(3, 4) : 3;
    while (cols.size < count) cols.add(this.int(0, cfg.cols - 1));
    const pad = 60;
    const items: LaneItem[] = [...cols].map((c) => ({
      u: colX(c, cfg) - 21 + pad,
      len: 42,
      kind: 'pad',
      color: Math.floor(this.rng() * 1000),
    }));
    const isPad = new Array<boolean>(cfg.cols).fill(false);
    for (const c of cols) isPad[c] = true;
    this.reach = closure(
      isPad.map((p, c) => p && this.reach[c]),
      isPad,
    );
    return { dir: 1, speed: 0, loop: fieldWidth(cfg) + 2 * pad, pad, items };
  }
}
