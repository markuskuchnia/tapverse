/**
 * Builds the track ahead of the runner from small patterns. Deterministic: the same seed
 * always gives the same track. Every pattern has at least one way through, and the gap
 * between two patterns is long enough to react, land and change up to two lanes.
 * Roofs only ever carry coins (and now and then a power-up), never an obstacle: the obstacles
 * stand on the ground.
 * The track gets denser with the distance: full difficulty at 3500 m, and from there even
 * denser until 12000 m. All distances inside the patterns are planned in seconds (times the
 * speed), so they stay possible however fast the runner gets.
 */
import { clamp, clamp01 } from '../../core/math';
import { DASH } from './config';
import { makeRng, obstacleDepth, speedAt, type Coin, type Obstacle, type ObstacleKind, type PowerItem, type PowerKind } from './logic';

export interface TrackOut {
  obstacles: Obstacle[];
  coins: Coin[];
  powers: PowerItem[];
}

type RowKind = 'none' | 'hurdle' | 'barrier' | 'bar' | 'block';
type Role = 'free' | 'smalls' | 'stand' | 'ramp' | 'moving';
export type Pattern = 'row' | 'gauntlet' | 'vehicles' | 'hop' | 'climb' | 'combo' | 'zigzag' | 'breather';

const LANES = [-1, 0, 1] as const;
/** Height of a coin above the surface the runner stands on. */
const COIN_Y = 0.8;
/** Difficulty reaches 1 at this distance. */
const FULL_DIFFICULTY = 3500;
/** After that the track keeps getting denser until here. */
const LATE_DIFFICULTY = 12000;
/** Moving mini trains (roof hopping) start after the first stretch. */
const HOP_FROM = 350;
/** Pogo sticks start after this distance. */
const POGO_FROM = 700;
/** Air time of a normal jump (seconds). */
const AIR_TIME = (2 * DASH.jumpV) / DASH.gravity;
/** Roof hopping: one roof plus the gap before the next one take this long to run (a little more than a jump). */
const HOP_CYCLE = AIR_TIME * 1.03;
/** Gap between two mini trains, in seconds of running (times 1.5 in the world: 0.45 to 0.7 s). */
const HOP_GAP_MIN = 0.3;
const HOP_GAP_MAX = 0.47;
/** Length of a mini train in the world, in seconds of running. */
const MINI_LEN = 0.55;
/** The forced climb onto the trains starts after this distance ... */
const CLIMB_FROM = 400;
/** ... and comes back at the latest after this many other patterns. */
const CLIMB_EVERY = 9;

interface PatternResult {
  end: number;
  /** The way through ends on a roof: allow time to drop down. */
  roofExit: boolean;
}

export class TrackGen {
  /** Everything up to here is generated. */
  cursor: number;
  private readonly rng: () => number;
  /** Lane is kept empty until this z (an oncoming vehicle drives through it). */
  private readonly reserved = [-Infinity, -Infinity, -Infinity];
  private nextPower: number;
  private out: TrackOut = { obstacles: [], coins: [], powers: [] };
  private patterns = 0;
  /** Patterns since the last forced climb. */
  private sinceClimb = 0;
  /** For tests: build only this kind of pattern. */
  private readonly only: Pattern | null;

  constructor(seed: number, startZ = 0, only: Pattern | null = null) {
    this.only = only;
    this.rng = makeRng(seed);
    this.cursor = startZ + DASH.introLength;
    this.nextPower = startZ + 140 + this.rng() * 120;
  }

  /** Generates patterns until the cursor reaches z. New things are appended to out. */
  fill(z: number, out: TrackOut): void {
    this.out = out;
    while (this.cursor < z) this.next();
  }

  // ------------------------------------------------------------ helpers

  private r(min: number, max: number): number {
    return min + this.rng() * (max - min);
  }

  private int(min: number, max: number): number {
    return Math.floor(this.r(min, max + 1));
  }

  private pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.rng() * list.length) % list.length];
  }

  private weighted<T extends string>(options: Array<[T, number]>): T {
    const total = options.reduce((s, [, w]) => s + Math.max(0, w), 0);
    let k = this.rng() * total;
    for (const [v, w] of options) {
      k -= Math.max(0, w);
      if (k <= 0) return v;
    }
    return options[options.length - 1][0];
  }

  private isReserved(lane: number, z: number): boolean {
    return this.reserved[lane + 1] > z;
  }

  /** An oncoming vehicle drives through its lane: nothing standing may be put there until it is gone. */
  private reserve(lane: number, meet: number, len: number): void {
    const approach = (DASH.far * DASH.movingRatio) / (1 + DASH.movingRatio);
    this.reserved[lane + 1] = Math.max(this.reserved[lane + 1], meet + approach + len + 6);
  }

  private add(kind: ObstacleKind, lane: number, z: number, len = obstacleDepth(kind), moving = false): Obstacle {
    const o: Obstacle = { kind, lane, z, len, moving, style: this.int(0, 7) };
    this.out.obstacles.push(o);
    return o;
  }

  private coin(lane: number, z: number, y: number): void {
    if (this.isReserved(lane, z)) return;
    this.out.coins.push({ lane, z, y, taken: false, pull: 0 });
  }

  /** A coin on an oncoming train: it moves with the train (z = where the runner meets it). */
  private movingCoin(lane: number, z: number, y: number): void {
    this.out.coins.push({ lane, z, y, taken: false, pull: 0, moving: true });
  }

  /** Three coins in an arc over the gap before a mini train (moving with the trains): they show the jump. */
  private gapCoins(lane: number, meet: number, gap: number, v: number): void {
    for (const k of [-0.32, 0, 0.32]) {
      const dt = (k * gap) / v;
      this.movingCoin(lane, meet - gap * 0.5 + k * gap, DASH.vehicleH + COIN_Y + 1.3 - (DASH.gravity * dt * dt) / 2);
    }
  }

  private coinLine(lane: number, z0: number, z1: number, y = COIN_Y, step = 2): void {
    for (let z = z0; z <= z1 + 0.01; z += step) this.coin(lane, z, y);
  }

  /** Coins along the path of a jump whose highest point is over z. */
  private coinArc(lane: number, z: number, v: number, base = 0): void {
    const apex = DASH.jumpV / DASH.gravity;
    for (let i = 0; i <= 6; i++) {
      const t = (i / 6) * apex * 2;
      const y = base + COIN_Y + DASH.jumpV * t - (DASH.gravity * t * t) / 2;
      this.coin(lane, z - v * apex + v * t, y);
    }
  }

  /** Coins for one small obstacle: an arc to jump, a low line to roll. */
  private coinsFor(kind: ObstacleKind, lane: number, z: number, v: number, base = 0): void {
    if (kind === 'bar' || (kind === 'hurdle' && this.rng() < 0.4)) this.coinLine(lane, z - 3, z + 3, base + 0.45);
    else this.coinArc(lane, z + 0.2, v, base);
  }

  private power(lane: number, z: number, y: number): void {
    if (this.isReserved(lane, z)) return;
    const kinds: PowerKind[] = ['magnet', 'jump', 'shield', 'double'];
    // the jetpack only after the first stretch, then about as often as the others
    if (z > 500) kinds.push('jetpack', 'jetpack');
    if (y > DASH.vehicleH && kinds.length > 4) kinds.pop(); // on roofs less often (the flight starts high anyway)
    // the pogo stick now and then
    if (z > POGO_FROM) kinds.push('pogo');
    this.out.powers.push({ kind: this.pick(kinds), lane, z, y, taken: false });
    this.nextPower = z + this.r(330, 540);
  }

  private wantsPower(z: number): boolean {
    return z >= this.nextPower;
  }

  // ------------------------------------------------------------ patterns

  private next(): void {
    const z0 = this.cursor;
    const v = speedAt(z0 + 40);
    const d = clamp01(z0 / FULL_DIFFICULTY);
    const e = clamp01((z0 - FULL_DIFFICULTY) / (LATE_DIFFICULTY - FULL_DIFFICULTY));
    const early = this.patterns < 3;
    const kind = this.only ?? this.weighted<Pattern>(
      early
        ? [
            ['row', 3],
            ['vehicles', 2],
            ['breather', 1],
          ]
        : z0 > CLIMB_FROM && this.sinceClimb >= CLIMB_EVERY
          ? [['climb', 1]]
          : [
              ['row', 2 - 0.6 * e],
              ['gauntlet', 0.8 + 1.6 * d + 1 * e],
              ['vehicles', 2.1 + 0.8 * d],
              ['hop', z0 > HOP_FROM ? 0.5 + 0.7 * d : 0],
              ['climb', z0 > CLIMB_FROM ? 0.8 + 0.8 * d : 0],
              ['combo', 0.5 + 1.6 * d],
              ['zigzag', 0.4 + 1.4 * d + 0.4 * e],
              ['breather', Math.max(0.1, 0.8 - 0.5 * d - 0.3 * e)],
            ],
    );
    let res: PatternResult;
    switch (kind) {
      case 'row':
        res = this.row(z0, v, d);
        break;
      case 'gauntlet':
        res = this.gauntlet(z0, v, d, e);
        break;
      case 'vehicles':
        res = this.vehicles(z0, v, d, early);
        break;
      case 'hop':
        res = this.hop(z0, v, d) ?? this.row(z0, v, d);
        break;
      case 'climb':
        res = this.climb(z0, v, d, e) ?? this.row(z0, v, d);
        break;
      case 'combo':
        res = this.combo(z0, v, d, e) ?? this.row(z0, v, d);
        break;
      case 'zigzag':
        res = this.zigzag(z0, v, d, e);
        break;
      case 'breather':
        res = this.breather(z0, v);
        break;
    }
    this.patterns++;
    this.sinceClimb = kind === 'climb' ? 0 : this.sinceClimb + 1;
    // less and less empty space between the patterns
    const calm = 0.95 - 0.22 * d - 0.2 * e;
    const gap = v * (calm + (res.roofExit ? 0.4 : 0)) + this.rng() * v * 0.45 * (1 - d) + 1.5;
    const end = Math.max(res.end, z0 + 1);
    // a few coins in the gap: keeps the coins per meter as before (at the start and at high speed)
    const gapCoins = z0 < 1000 ? 0.08 : clamp01((v - 33) / 10) * 0.4;
    if (this.rng() < gapCoins) {
      const lane = this.pick(LANES.filter((l) => !this.isReserved(l, end)).concat([0]));
      this.coinLine(lane, end + 4, end + gap - 3);
    }
    this.cursor = end + gap;
  }

  /** One row of small obstacles across the lanes. */
  private row(z0: number, v: number, d: number): PatternResult {
    let kinds: RowKind[] = [];
    for (let tries = 0; tries < 50; tries++) {
      kinds = LANES.map((lane) =>
        this.isReserved(lane, z0)
          ? 'none'
          : this.weighted<RowKind>([
              ['none', 0.18 - 0.1 * d],
              ['hurdle', 0.16],
              ['barrier', 0.2],
              ['bar', 0.2],
              ['block', 0.12 + 0.12 * d],
            ]),
      );
      const passable = kinds.some((k) => k !== 'block');
      const something = kinds.some((k) => k !== 'none');
      if (passable && something) break;
    }
    let end = z0;
    LANES.forEach((lane, i) => {
      const k = kinds[i];
      if (k === 'none') return;
      const o = this.add(k, lane, z0);
      end = Math.max(end, o.z + o.len);
    });
    // coins on one way through
    const ways = LANES.filter((_, i) => kinds[i] !== 'block');
    const lane = this.pick(ways);
    const k = kinds[lane + 1];
    if (this.wantsPower(z0) && k === 'none') {
      this.power(lane, z0, COIN_Y + 0.2);
    } else if (this.rng() < 0.75) {
      if (k === 'none') this.coinLine(lane, z0 - 8, z0 + 6 + 0.3 * (v - DASH.speedStart));
      else this.coinsFor(k, lane, z0, v);
    }
    return { end, roofExit: false };
  }

  /**
   * Several rows close behind each other. In every row one lane (sometimes two) can be passed by
   * jumping or rolling, the others are walls; the way moves at most one lane from row to row,
   * so it needs jump + switch and roll + switch.
   */
  private gauntlet(z0: number, v: number, d: number, e: number): PatternResult {
    const rows = 2 + Math.floor(d * 1.4 + e * 1.4 + this.rng() * 1.3);
    const g = this.groundRows(z0, v, d, rows);
    if (this.wantsPower(z0) && !this.isReserved(g.way, g.end + 4)) this.power(g.way, g.end + v * 0.35, COIN_Y + 0.2);
    return { end: Math.max(g.end, g.z + 1), roofExit: false };
  }

  /**
   * Rows of ground obstacles close behind each other (used by the gauntlet and the climb).
   * Returns the end, the z of the last row and the lane of the way through the last row.
   */
  private groundRows(z0: number, v: number, d: number, rows: number): { end: number; z: number; way: number } {
    let way: number = this.pick(LANES);
    let z = z0;
    let end = z0;
    let last: RowKind = 'none';
    for (let i = 0; i < rows; i++) {
      if (i > 0) {
        const step = this.pick([-1, 0, 1, way === 0 ? 1 : -Math.sign(way)]);
        way = clamp(way + step, -1, 1);
      }
      const main = this.weighted<RowKind>([
        ['hurdle', 0.25],
        ['barrier', 0.3],
        ['bar', 0.3],
        ['none', 0.15 - 0.1 * d],
      ]);
      // time to get ready for this row after the last one
      if (i > 0) {
        const jumpAfterJump = (main === 'barrier' || main === 'hurdle') && (last === 'barrier' || last === 'hurdle');
        const rollAfterRoll = main === 'bar' && last === 'bar';
        z += v * (0.74 + (jumpAfterJump ? 0.12 : 0) + (rollAfterRoll ? 0.12 : 0)) + 1;
      }
      for (const lane of LANES) {
        if (this.isReserved(lane, z)) continue;
        let k: RowKind;
        if (lane === way) k = main;
        else k = this.weighted<RowKind>([
          ['block', 0.62],
          ['barrier', 0.14],
          ['bar', 0.14],
          ['hurdle', 0.1],
        ]);
        if (k === 'none') continue;
        const o = this.add(k, lane, z);
        end = Math.max(end, o.z + o.len);
      }
      // coins on some rows only (the same number of coins per meter as before the denser track)
      if (this.rng() < 0.7 - 0.3 * d) {
        if (main === 'none') this.coinLine(way, z - 4, z + 3);
        else this.coinsFor(main, way, z, v);
      }
      last = main;
    }
    return { end, z, way };
  }

  /** Standing vehicles in some lanes; free lanes, small obstacles or a ramp onto the roofs. */
  private vehicles(z0: number, v: number, d: number, early: boolean): PatternResult {
    // short trains: long empty roofs were boring
    const L = this.int(8, Math.round(12 + 6 * d));
    let roles: Role[] = [];
    for (let tries = 0; tries < 60; tries++) {
      roles = LANES.map((lane) =>
        this.isReserved(lane, z0)
          ? 'free'
          : this.weighted<Role>([
              ['free', 0.15 - 0.06 * d],
              ['smalls', 0.26 + 0.1 * d],
              ['stand', 0.32],
              ['ramp', 0.22],
              ['moving', early ? 0 : 0.08 + 0.2 * d],
            ]),
      );
      const way = roles.some((r) => r === 'free' || r === 'smalls' || r === 'ramp');
      const vehicles = roles.filter((r) => r === 'stand' || r === 'ramp' || r === 'moving').length;
      const moving = roles.filter((r) => r === 'moving').length;
      if (way && vehicles >= 1 && moving <= 1) break;
    }
    if (!roles.some((r) => r === 'stand' || r === 'ramp' || r === 'moving')) return this.row(z0, v, d);

    let end = z0 + 4;
    let roofExit = false;
    const roofs: Array<{ lane: number; from: number; to: number }> = [];
    LANES.forEach((lane, i) => {
      const role = roles[i];
      const len = Math.max(8, L + this.r(-3, 3));
      if (role === 'stand') {
        const o = this.add('vehicle', lane, z0 + this.r(0, 6), len);
        end = Math.max(end, o.z + o.len);
        roofs.push({ lane, from: o.z, to: o.z + o.len });
      } else if (role === 'ramp') {
        const rz = z0 + this.r(0, 3);
        this.add('ramp', lane, rz, DASH.rampLen);
        const o = this.add('vehicle', lane, rz + DASH.rampLen, len);
        end = Math.max(end, o.z + o.len);
        roofExit = true;
        roofs.push({ lane, from: o.z, to: o.z + o.len });
        // coins up the ramp
        for (let k = 1; k <= 4; k++) {
          const z = rz + k * 1.25;
          this.coin(lane, z, (DASH.vehicleH * (z - rz)) / DASH.rampLen + COIN_Y);
        }
        // coins on the roof (never an obstacle up there)
        this.coinLine(lane, o.z + 1.5, o.z + o.len - 1.5, DASH.vehicleH + COIN_Y, 2.2);
      } else if (role === 'moving') {
        const meet = z0 + this.r(2, 8);
        const lenM = this.int(6, 12);
        const o = this.add('vehicle', lane, meet, lenM, true);
        const span = o.len / (1 + DASH.movingRatio);
        end = Math.max(end, meet + span);
        // the lane must stay empty while the vehicle drives through it
        this.reserve(lane, meet, lenM);
      }
    });
    // power-up on top of a roof, if one is due
    if (this.wantsPower(z0) && roofs.length > 0 && roles.includes('ramp')) {
      const roof = roofs.find((r) => roles[r.lane + 1] === 'ramp');
      if (roof) this.power(roof.lane, (roof.from + roof.to) / 2 + 0.6, DASH.vehicleH + COIN_Y + 0.2);
    }
    // small obstacles and coins in the remaining lanes
    LANES.forEach((lane, i) => {
      const role = roles[i];
      if (role === 'smalls') {
        let z = z0 + this.r(3, 6);
        while (z < end - 2) {
          const kind = this.pick<ObstacleKind>(['hurdle', 'barrier', 'bar', 'hurdle']);
          this.add(kind, lane, z);
          if (this.rng() < 0.6) this.coinsFor(kind, lane, z, v);
          z += v * this.r(0.9, 1.25 - 0.15 * d);
        }
      } else if (role === 'free' && !this.isReserved(lane, z0)) {
        // a free lane is not empty for long any more: one small obstacle at higher difficulty
        if (d > 0.3 && this.rng() < 0.3 + 0.4 * d) {
          const kind = this.pick<ObstacleKind>(['hurdle', 'barrier', 'bar']);
          const hz = z0 + this.r(6, Math.max(7, Math.min(end - 3, 6 + v * 0.6)));
          this.add(kind, lane, hz);
          this.coinsFor(kind, lane, hz, v);
        } else if (this.rng() < 0.5) {
          this.coinLine(lane, z0 + 2, Math.min(end, z0 + 16 + 0.6 * v));
        }
      }
    });
    return { end, roofExit };
  }

  /**
   * One oncoming mini train for roof hopping: its length in the world, the stretch of runner positions on
   * its roof (s) and the gap before it (in runner positions). Roof plus gap take about one jump's time in
   * the air, so one jump from the roof reaches the next one. The gap in the world is 1.5 times the gap in
   * runner positions (both trains drive towards the runner): about 0.6 s of running, clearly visible.
   */
  private miniTrain(v: number): { worldLen: number; s: number; gap: number } {
    const worldLen = clamp(v * MINI_LEN, 7, 24) * this.r(0.85, 1.05);
    const s = worldLen / (1 + DASH.movingRatio);
    const gap = clamp(HOP_CYCLE * v - s, HOP_GAP_MIN * v, HOP_GAP_MAX * v);
    return { worldLen, s, gap };
  }

  /**
   * Roof hopping: a ramp onto a short train, then many short oncoming trains, one behind the other.
   * Jump from roof to roof (sometimes into the next lane); coins lie on the roofs. The gap between two
   * trains is planned so that one jump from anywhere on a roof lands on the next one. Missing a jump
   * drops you to the ground, where the next train comes at you: switch lanes quickly! One lane stays a
   * way on the ground (only small obstacles there).
   */
  private hop(z0: number, v: number, d: number): PatternResult | null {
    const open = LANES.filter((l) => !this.isReserved(l, z0));
    if (open.length === 0) return null;
    const a = this.pick(open);
    const b = this.pick(LANES.filter((l) => Math.abs(l - a) === 1));
    const c = LANES.find((l) => l !== a && l !== b) ?? 0;
    // ramp and a short standing train
    const rz = z0 + this.r(0, 2);
    this.add('ramp', a, rz, DASH.rampLen);
    const st = this.add('vehicle', a, rz + DASH.rampLen, Math.round(clamp(v * 0.5, 8, 14)));
    for (let k = 1; k <= 4; k++) {
      const z = rz + k * 1.25;
      this.coin(a, z, (DASH.vehicleH * (z - rz)) / DASH.rampLen + COIN_Y);
    }
    if (this.wantsPower(z0)) this.power(a, st.z + st.len * 0.5, DASH.vehicleH + COIN_Y + 0.2);
    else this.coinLine(a, st.z + 1.5, st.z + st.len - 1, DASH.vehicleH + COIN_Y, 2.2);
    // the moving mini trains (one or two wagons)
    let lane = a;
    let z = st.z + st.len;
    let usedB = false;
    const count = 3 + Math.floor(d * 2.5 + this.rng() * 2);
    for (let i = 0; i < count; i++) {
      const { worldLen, s, gap } = this.miniTrain(v);
      if (i > 0 && this.rng() < 0.3 + 0.25 * d) lane = lane === a ? b : a; // jump and switch
      if (lane === b) usedB = true;
      const meet = z + gap;
      this.add('vehicle', lane, meet, worldLen, true);
      this.reserve(lane, meet, worldLen);
      // coins high over the gap show the jump, coins along the roof
      this.gapCoins(lane, meet, gap, v);
      for (let cz = meet + 0.8; cz < meet + s - 0.4; cz += 2) this.movingCoin(lane, cz, DASH.vehicleH + COIN_Y);
      z = meet + s;
    }
    const end = z;
    // the way on the ground: small obstacles at higher difficulty
    const ground = usedB ? [c] : [b, c];
    for (const g of ground) {
      if (this.isReserved(g, z0)) continue;
      if (this.rng() < 0.55 + 0.45 * d) {
        let hz = z0 + this.r(6, 10);
        while (hz < end - 2) {
          const kind = this.pick<ObstacleKind>(['hurdle', 'barrier', 'bar']);
          this.add(kind, g, hz);
          if (this.rng() < 0.4) this.coinsFor(kind, g, hz, v);
          hz += v * this.r(0.85, 1.15);
        }
      }
    }
    return { end, roofExit: true };
  }

  /**
   * The forced climb: first a dense stretch of ground obstacles, then a wall of trains. Two lanes are
   * blocked by trains without a ramp (standing, or driving towards the runner); only one lane has a
   * ramp up onto a short train. From its roof, short oncoming mini trains (one or two wagons) come one
   * behind the other, sometimes in the next lane: jump from roof to roof, also sideways. Coins lie on
   * the roofs, never an obstacle. Falling down drops you to the ground, where small obstacles can be.
   */
  private climb(z0: number, v: number, d: number, e: number): PatternResult | null {
    if (LANES.some((l) => this.isReserved(l, z0))) return null;
    // 1) the dense ground stretch
    const rows = 2 + Math.floor(d * 1.5 + e + this.rng() * 1.2);
    const g = this.groundRows(z0, v, d, rows);
    // 2) the wall: time enough after the last row to change two lanes
    const a: number = this.pick(LANES);
    const wallZ = Math.max(g.end, g.z + 1) + v * 0.9 + 2;
    this.add('ramp', a, wallZ, DASH.rampLen);
    const roofFrom = wallZ + DASH.rampLen;
    const st = this.add('vehicle', a, roofFrom, Math.round(clamp(v * 0.55, 8, 15)));
    const roofEnd = st.z + st.len;
    // coins show the way: in the ramp lane before the ramp, up the ramp and over the roof
    this.coinLine(a, wallZ - Math.min(10, v * 0.4), wallZ - 1.5);
    for (let k = 1; k <= 4; k++) {
      const z = wallZ + k * 1.25;
      this.coin(a, z, (DASH.vehicleH * (z - wallZ)) / DASH.rampLen + COIN_Y);
    }
    if (this.wantsPower(z0)) this.power(a, st.z + st.len * 0.5, DASH.vehicleH + COIN_Y + 0.2);
    else this.coinLine(a, st.z + 1.5, roofEnd - 1, DASH.vehicleH + COIN_Y, 2.2);
    // the other two lanes: trains that cannot be climbed, from before the ramp until the end of the roof
    for (const b of LANES) {
      if (b === a) continue;
      const from = wallZ - this.r(1, 2.5);
      if (this.rng() < 0.25 + 0.4 * d) {
        // driving towards the runner: long enough to cover the whole stretch
        const len = (roofEnd - from) * (1 + DASH.movingRatio);
        this.add('vehicle', b, from, len, true);
        this.reserve(b, from, len);
      } else {
        this.add('vehicle', b, from, roofEnd - from);
      }
    }
    // 3) the mini trains coming from ahead
    let lane = a;
    let z = roofEnd;
    const used = new Set<number>();
    const count = 3 + Math.floor(d * 2.5 + this.rng() * 2);
    for (let i = 0; i < count; i++) {
      const { worldLen, s, gap } = this.miniTrain(v);
      if (i > 0 && this.rng() < 0.35 + 0.25 * d) {
        // jump and switch: into a neighbouring lane
        lane = lane === 0 ? this.pick([-1, 1]) : 0;
      }
      used.add(lane);
      const meet = z + gap;
      this.add('vehicle', lane, meet, worldLen, true);
      this.reserve(lane, meet, worldLen);
      this.gapCoins(lane, meet, gap, v);
      for (let cz = meet + 0.8; cz < meet + s - 0.4; cz += 2) this.movingCoin(lane, cz, DASH.vehicleH + COIN_Y);
      z = meet + s;
    }
    // down on the ground: small obstacles in the lanes without mini trains
    for (const l of LANES) {
      if (used.has(l) || this.isReserved(l, roofEnd)) continue;
      let hz = roofEnd + this.r(3, 6);
      while (hz < z - 2) {
        const kind = this.pick<ObstacleKind>(['hurdle', 'barrier', 'bar']);
        this.add(kind, l, hz);
        hz += v * this.r(0.8, 1.1);
      }
    }
    return { end: z, roofExit: true };
  }

  /** A row of jump and roll obstacles in one lane, framed by short trains (with ramps: coins on the roofs). */
  private combo(z0: number, v: number, d: number, e: number): PatternResult | null {
    const open = LANES.filter((l) => !this.isReserved(l, z0));
    if (open.length === 0) return null;
    const lane = this.pick(open);
    const count = 3 + Math.floor(d * 2.5 + e * 1.5 + this.rng());
    let z = z0 + 5;
    let lastJump = false;
    const placed: Array<[ObstacleKind, number]> = [];
    for (let i = 0; i < count; i++) {
      const kind = this.pick<ObstacleKind>(['hurdle', 'barrier', 'bar']);
      const jump = kind !== 'bar';
      if (i > 0) z += v * (jump && lastJump ? 0.88 : 0.68);
      placed.push([kind, z]);
      lastJump = jump;
    }
    const end = z + 6;
    if (this.wantsPower(z0)) this.power(lane, z0 + 1, COIN_Y + 0.2);
    for (const [kind, oz] of placed) {
      this.add(kind, lane, oz);
      if (kind === 'bar') this.coinLine(lane, oz - 2, oz + 2, 0.45);
      else this.coinArc(lane, oz + 0.2, v);
    }
    let roofExit = false;
    for (const other of LANES) {
      if (other === lane || this.isReserved(other, z0)) continue;
      const ramp = this.rng() < 0.35;
      let from = z0 + this.r(0, 3);
      if (ramp) {
        from = z0;
        this.add('ramp', other, z0, DASH.rampLen);
        from += DASH.rampLen;
        roofExit = true;
      }
      // short trains one behind the other; the small gaps can be run over on the roofs
      while (from < end - 3) {
        const len = Math.min(end - from, this.r(9, 16));
        if (len < 4) break;
        const o = this.add('vehicle', other, from, len);
        if (ramp && this.rng() < 0.7) this.coinLine(other, o.z + 1.5, o.z + o.len - 1.5, DASH.vehicleH + COIN_Y, 2.2);
        from = o.z + o.len + Math.max(1, v * 0.07);
      }
    }
    return { end, roofExit };
  }

  /** Tall blocks that leave one lane open, and the open lane moves from row to row. */
  private zigzag(z0: number, v: number, d: number, e: number): PatternResult {
    const rows = 3 + Math.floor(d * 2 + e * 1.5 + this.rng() * 0.8);
    let open = this.pick(LANES);
    let z = z0;
    let end = z0;
    for (let i = 0; i < rows; i++) {
      const hurdle = d > 0.3 && this.rng() < 0.3 + 0.35 * d + 0.2 * e;
      const thing = this.pick<ObstacleKind>(['hurdle', 'barrier', 'bar']);
      for (const lane of LANES) {
        if (lane === open) {
          if (hurdle && !this.isReserved(lane, z)) {
            this.add(thing, lane, z + 0.5);
            this.coinsFor(thing, lane, z + 0.5, v);
          } else if (i > 0 && this.wantsPower(z) && !this.isReserved(lane, z)) {
            this.power(lane, z + 0.5, COIN_Y + 0.2);
          } else {
            this.coinLine(lane, z - 1, z + 2);
          }
        } else if (!this.isReserved(lane, z)) {
          const o = this.add(this.rng() < 0.8 ? 'block' : 'barrier', lane, z);
          end = Math.max(end, o.z + o.len);
        }
      }
      const step = open === 0 ? (this.rng() < 0.5 ? -1 : 1) : open === -1 ? 1 : -1;
      open += step;
      z += v * (0.62 + (hurdle ? 0.3 : 0)) + DASH.blockD + 1.5;
    }
    return { end, roofExit: false };
  }

  /** A calm stretch with a coin snake and maybe a power-up. */
  private breather(z0: number, v: number): PatternResult {
    const len = v * 1.3 + 8;
    let lane: number = this.pick(LANES.filter((l) => !this.isReserved(l, z0)).concat([0]));
    let z = z0;
    while (z < z0 + len) {
      if (!this.isReserved(lane, z)) this.coin(lane, z, COIN_Y);
      z += 2;
      if (this.rng() < 0.1) {
        const next = lane + (this.rng() < 0.5 ? -1 : 1);
        if (next >= -1 && next <= 1) lane = next;
      }
    }
    if (this.wantsPower(z0) && !this.isReserved(lane, z0 + len)) this.power(lane, z0 + len * 0.6 + 1, COIN_Y + 0.2);
    return { end: z0 + len, roofExit: false };
  }
}
