/** Small helpers to write levels compactly (used by levels.ts). */
import { KICK } from './config';
import type { BarSpec, BlockKind, BlockSpec, DefSpec, LaserSpec, LevelSpec, Move, PropKind, PropSpec, ZoneSpec } from './types';

/** Default round and box obstacle of each world. */
const WORLD_PROP: PropKind[] = ['cone', 'rock', 'snowman', 'cactus', 'pillar', 'bumper'];
const WORLD_BLOCK: BlockKind[] = ['hedge', 'rockwall', 'iceblock', 'sandstone', 'ruin', 'neon'];

export const L = KICK.fieldL;
export const R = KICK.fieldR;
export const MID = (KICK.fieldL + KICK.fieldR) / 2;

export class LevelBuilder {
  readonly props: PropSpec[] = [];
  readonly blocks: BlockSpec[] = [];
  readonly lasers: LaserSpec[] = [];
  readonly bars: BarSpec[] = [];
  readonly zones: ZoneSpec[] = [];
  readonly defs: DefSpec[] = [];
  readonly world: number;

  constructor(world: number) {
    this.world = world;
  }

  // ---------------------------------------------------------------- obstacles
  prop(kind: PropKind, x: number, y: number, r: number, move?: Move): this {
    this.props.push({ kind, x, y, r, move });
    return this;
  }
  /** The world's typical round obstacle. */
  thing(x: number, y: number, r?: number, move?: Move): this {
    const kind = WORLD_PROP[this.world];
    const size = r ?? { cone: 10, rock: 18, snowman: 16, cactus: 13, pillar: 17, bumper: 17 }[kind as string] ?? 14;
    return this.prop(kind, x, y, size, move);
  }
  cone(x: number, y: number): this {
    return this.prop('cone', x, y, 10);
  }
  /** A row of the world's round obstacles. */
  row(y: number, xs: number[], r?: number): this {
    for (const x of xs) this.thing(x, y, r);
    return this;
  }
  bumper(x: number, y: number, r = 17, move?: Move): this {
    return this.prop('bumper', x, y, r, move);
  }
  /** A tumbleweed rolling across the field from left to right, again and again. */
  tumble(y: number, period: number, phase = 0, r = 15): this {
    return this.prop('tumbleweed', L - 40, y, r, { dx: R - L + 80, dy: 0, period, phase, loop: true });
  }
  block(kind: BlockKind, x: number, y: number, w: number, h: number, move?: Move): this {
    this.blocks.push({ kind, x, y, w, h, move });
    return this;
  }
  /** The world's typical wall. */
  wall(x: number, y: number, w: number, h: number, move?: Move): this {
    return this.block(WORLD_BLOCK[this.world], x, y, w, h, move);
  }
  /** A wall across the field with a gap from gx to gx + gw. */
  gapWall(y: number, gx: number, gw: number, h = 22): this {
    return this.gapsWall(y, [[gx, gw]], h);
  }
  /** A wall across the field with several gaps [gx, gw]. */
  gapsWall(y: number, gaps: Array<[number, number]>, h = 22): this {
    let x: number = L;
    for (const [gx, gw] of [...gaps].sort((a, b) => a[0] - b[0])) {
      if (gx > x) this.wall(x, y, gx - x, h);
      x = Math.max(x, gx + gw);
    }
    if (x < R) this.wall(x, y, R - x, h);
    return this;
  }
  /** A wall sliding back and forth. */
  mover(x: number, y: number, w: number, h: number, dx: number, dy: number, period: number, phase = 0): this {
    return this.wall(x, y, w, h, { dx, dy, period, phase });
  }
  laser(x: number, y: number, w: number, h: number, period: number, duty: number, phase = 0): this {
    this.lasers.push({ x, y, w, h, period, duty, phase });
    return this;
  }
  /** A laser gate across the field. */
  laserRow(y: number, x0: number, x1: number, period: number, duty: number, phase = 0): this {
    return this.laser(x0, y - 4, x1 - x0, 8, period, duty, phase);
  }
  /** A turning bar (both sides), spin in radians per second. */
  spinner(kind: 'log' | 'laser', cx: number, cy: number, len: number, spin: number, angle0 = 0): this {
    this.bars.push({ kind, cx, cy, len, w: kind === 'log' ? 16 : 8, spin, angle0 });
    return this;
  }
  /** A swinging bar: swings by amp radians around angle0 with the period. */
  swing(kind: 'log' | 'laser', cx: number, cy: number, len: number, amp: number, period: number, angle0 = 0): this {
    this.bars.push({ kind, cx, cy, len, w: kind === 'log' ? 16 : 8, swing: amp, period, angle0 });
    return this;
  }

  // ---------------------------------------------------------------- ground
  zone(kind: ZoneSpec['kind'], x: number, y: number, w: number, h: number, round = false): this {
    this.zones.push({ kind, x, y, w, h, round });
    return this;
  }
  ice(x: number, y: number, w: number, h: number, round = false): this {
    return this.zone('ice', x, y, w, h, round);
  }
  sand(x: number, y: number, w: number, h: number, round = false): this {
    return this.zone('sand', x, y, w, h, round);
  }
  mud(x: number, y: number, w: number, h: number, round = false): this {
    return this.zone('mud', x, y, w, h, round);
  }
  water(x: number, y: number, w: number, h: number, round = false): this {
    return this.zone('water', x, y, w, h, round);
  }
  hole(x: number, y: number, w: number, h: number, round = false): this {
    return this.zone('void', x, y, w, h, round);
  }
  wind(x: number, y: number, w: number, h: number, ax: number, ay = 0): this {
    this.zones.push({ kind: 'wind', x, y, w, h, ax, ay });
    return this;
  }
  /** A river or gap across the field with bridges (x, width). */
  river(kind: 'water' | 'void', y: number, h: number, bridges: Array<[number, number]>): this {
    let x = L - 30;
    const sorted = [...bridges].sort((a, b) => a[0] - b[0]);
    for (const [bx, bw] of sorted) {
      if (bx > x) this.zone(kind, x, y, bx - x, h);
      x = bx + bw;
    }
    if (x < R + 30) this.zone(kind, x, y, R + 30 - x, h);
    return this;
  }

  // ---------------------------------------------------------------- defenders
  stand(x: number, y: number): this {
    this.defs.push({ kind: 'stand', x, y });
    return this;
  }
  patrol(x: number, y: number, x2: number, y2: number, speed?: number, phase = 0): this {
    this.defs.push({ kind: 'patrol', x, y, x2, y2, speed, phase });
    return this;
  }
  watch(x: number, y: number, face = Math.PI / 2, sweep = 0.9, period = 3, phase = 0): this {
    this.defs.push({ kind: 'watch', x, y, face, sweep, period, phase });
    return this;
  }
  chase(x: number, y: number, range?: number, speed?: number): this {
    this.defs.push({ kind: 'chase', x, y, range, speed });
    return this;
  }
  slide(x: number, y: number, range?: number): this {
    this.defs.push({ kind: 'slide', x, y, range });
    return this;
  }
  boss(x: number, y: number, hp: number, speed?: number): this {
    this.defs.push({ kind: 'boss', x, y, hp, speed });
    return this;
  }
}

export interface LevelOptions {
  length: number;
  keeper: number;
  goalW?: number;
  goalX?: number;
  startX?: number;
  sides?: 'boards' | 'void';
  hint?: string;
  boss?: string;
}

export function makeLevel(
  n: number,
  world: number,
  name: string,
  o: LevelOptions,
  build: (b: LevelBuilder) => void,
  solution: string,
): LevelSpec {
  const b = new LevelBuilder(world);
  build(b);
  return {
    n,
    world,
    name,
    length: o.length,
    goalX: o.goalX ?? MID,
    goalW: o.goalW ?? 140,
    keeper: o.keeper,
    startX: o.startX ?? MID,
    sides: o.sides ?? 'boards',
    props: b.props,
    blocks: b.blocks,
    lasers: b.lasers,
    bars: b.bars,
    zones: b.zones,
    defs: b.defs,
    boss: o.boss,
    hint: o.hint,
    solution,
  };
}
