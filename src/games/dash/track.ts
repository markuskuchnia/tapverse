/**
 * Builds the track ahead of the runner from small patterns. Deterministic: the same seed
 * always gives the same track. Every pattern has at least one way through, and the gap
 * between two patterns is long enough to react, land and change up to two lanes.
 */
import { clamp01 } from '../../core/math';
import { DASH } from './config';
import { makeRng, obstacleDepth, speedAt, type Coin, type Obstacle, type ObstacleKind, type PowerItem, type PowerKind } from './logic';

export interface TrackOut {
  obstacles: Obstacle[];
  coins: Coin[];
  powers: PowerItem[];
}

type RowKind = 'none' | 'hurdle' | 'barrier' | 'bar' | 'block';
type Role = 'free' | 'smalls' | 'stand' | 'ramp' | 'moving';
type Pattern = 'row' | 'vehicles' | 'combo' | 'zigzag' | 'breather';

const LANES = [-1, 0, 1] as const;
/** Height of a coin above the surface the runner stands on. */
const COIN_Y = 0.8;
/** Difficulty reaches 1 at this distance. */
const FULL_DIFFICULTY = 3500;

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

  constructor(seed: number, startZ = 0) {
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

  private add(kind: ObstacleKind, lane: number, z: number, len = obstacleDepth(kind), moving = false): Obstacle {
    const o: Obstacle = { kind, lane, z, len, moving, style: this.int(0, 7) };
    this.out.obstacles.push(o);
    return o;
  }

  private coin(lane: number, z: number, y: number): void {
    if (this.isReserved(lane, z)) return;
    this.out.coins.push({ lane, z, y, taken: false, pull: 0 });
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

  private power(lane: number, z: number, y: number): void {
    if (this.isReserved(lane, z)) return;
    const kinds: PowerKind[] = ['magnet', 'jump', 'shield', 'double'];
    // the jetpack only after the first stretch, then about as often as the others
    if (z > 500) kinds.push('jetpack', 'jetpack');
    if (y > DASH.vehicleH && kinds.length > 4) kinds.pop(); // on roofs less often (the flight starts high anyway)
    this.out.powers.push({ kind: this.pick(kinds), lane, z, y, taken: false });
    this.nextPower = z + this.r(260, 430);
  }

  private wantsPower(z: number): boolean {
    return z >= this.nextPower;
  }

  // ------------------------------------------------------------ patterns

  private next(): void {
    const z0 = this.cursor;
    const v = speedAt(z0 + 40);
    const d = clamp01(z0 / FULL_DIFFICULTY);
    const early = this.patterns < 3;
    const kind = this.weighted<Pattern>(
      early
        ? [
            ['row', 3],
            ['vehicles', 2],
            ['breather', 1],
          ]
        : [
            ['row', 3],
            ['vehicles', 3.2 + 2 * d],
            ['combo', 0.5 + 2.2 * d],
            ['zigzag', 0.4 + 1.6 * d],
            ['breather', 1 - 0.5 * d],
          ],
    );
    let res: PatternResult;
    switch (kind) {
      case 'row':
        res = this.row(z0, v, d);
        break;
      case 'vehicles':
        res = this.vehicles(z0, v, d, early);
        break;
      case 'combo':
        res = this.combo(z0, v, d) ?? this.row(z0, v, d);
        break;
      case 'zigzag':
        res = this.zigzag(z0, v, d);
        break;
      case 'breather':
        res = this.breather(z0, v);
        break;
    }
    this.patterns++;
    const gap = v * (0.95 + (res.roofExit ? 0.4 : 0)) + this.rng() * v * 0.45 * (1 - d) + 1.5;
    this.cursor = Math.max(res.end, z0 + 1) + gap;
  }

  /** One row of small obstacles across the lanes. */
  private row(z0: number, v: number, d: number): PatternResult {
    let kinds: RowKind[] = [];
    for (let tries = 0; tries < 50; tries++) {
      kinds = LANES.map((lane) =>
        this.isReserved(lane, z0)
          ? 'none'
          : this.weighted<RowKind>([
              ['none', 0.24],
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
      if (k === 'none') this.coinLine(lane, z0 - 8, z0 + 6);
      else if (k === 'bar' || (k === 'hurdle' && this.rng() < 0.5)) this.coinLine(lane, z0 - 4, z0 + 4, 0.45);
      else this.coinArc(lane, z0 + 0.2, v);
    }
    return { end, roofExit: false };
  }

  /** Long vehicles in some lanes; free lanes, small obstacles or a ramp onto the roofs. */
  private vehicles(z0: number, v: number, d: number, early: boolean): PatternResult {
    const L = this.int(12, Math.round(18 + 22 * d));
    let roles: Role[] = [];
    for (let tries = 0; tries < 60; tries++) {
      roles = LANES.map((lane) =>
        this.isReserved(lane, z0)
          ? 'free'
          : this.weighted<Role>([
              ['free', 0.22],
              ['smalls', 0.18],
              ['stand', 0.36],
              ['ramp', 0.22],
              ['moving', early ? 0 : 0.06 + 0.18 * d],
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
      const len = Math.max(10, L + this.r(-4, 4));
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
        // coins up the ramp and along the roof
        for (let k = 1; k <= 4; k++) {
          const z = rz + k * 1.25;
          this.coin(lane, z, (DASH.vehicleH * (z - rz)) / DASH.rampLen + COIN_Y);
        }
        this.coinLine(lane, o.z + 1.5, o.z + o.len - 1.5, DASH.vehicleH + COIN_Y, 2.2);
      } else if (role === 'moving') {
        const meet = z0 + this.r(2, 8);
        const lenM = this.int(10, 16);
        const o = this.add('vehicle', lane, meet, lenM, true);
        const span = o.len / (1 + DASH.movingRatio);
        end = Math.max(end, meet + span);
        // the lane must stay empty while the vehicle drives through it
        const approach = (DASH.far * DASH.movingRatio) / (1 + DASH.movingRatio);
        this.reserved[lane + 1] = Math.max(this.reserved[lane + 1], meet + approach + lenM + 6);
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
          if (this.rng() < 0.6) {
            if (kind === 'bar' || (kind === 'hurdle' && this.rng() < 0.4)) this.coinLine(lane, z - 3, z + 3, 0.45);
            else this.coinArc(lane, z + 0.2, v);
          }
          z += v * this.r(1.0, 1.3);
        }
      } else if (role === 'free' && !this.isReserved(lane, z0) && this.rng() < 0.5) {
        this.coinLine(lane, z0 + 2, Math.min(end, z0 + 24));
      }
    });
    return { end, roofExit };
  }

  /** A row of jump and roll obstacles in one lane, framed by vehicles. */
  private combo(z0: number, v: number, d: number): PatternResult | null {
    const open = LANES.filter((l) => !this.isReserved(l, z0));
    if (open.length === 0) return null;
    const lane = this.pick(open);
    const count = 3 + Math.floor(d * 2.5 + this.rng());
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
    for (const [kind, oz] of placed) {
      this.add(kind, lane, oz);
      if (kind === 'bar') this.coinLine(lane, oz - 2, oz + 2, 0.45);
      else this.coinArc(lane, oz + 0.2, v);
    }
    let roofExit = false;
    for (const other of LANES) {
      if (other === lane || this.isReserved(other, z0)) continue;
      if (this.rng() < 0.35) {
        this.add('ramp', other, z0, DASH.rampLen);
        this.add('vehicle', other, z0 + DASH.rampLen, end - z0 - DASH.rampLen);
        roofExit = true;
      } else {
        this.add('vehicle', other, z0 + this.r(0, 3), end - z0 - 3);
      }
    }
    return { end, roofExit };
  }

  /** Tall blocks that leave one lane open, and the open lane moves from row to row. */
  private zigzag(z0: number, v: number, d: number): PatternResult {
    const rows = 3 + Math.floor(d * 2 + this.rng() * 0.8);
    let open = this.pick(LANES);
    let z = z0;
    let end = z0;
    for (let i = 0; i < rows; i++) {
      const hurdle = d > 0.45 && this.rng() < 0.35;
      for (const lane of LANES) {
        if (lane === open) {
          if (hurdle && !this.isReserved(lane, z)) {
            this.add('hurdle', lane, z + 0.5);
            this.coinArc(lane, z + 0.7, v);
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
