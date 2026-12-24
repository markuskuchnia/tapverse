/**
 * One run of Street Dash without any drawing: runner, track, pickups, power-ups,
 * stumbles and the chasing drone. The scene reads the events to play sounds and effects.
 */
import { DASH } from './config';
import {
  POWER_KINDS,
  frontAt,
  newRunner,
  pushAction,
  speedAt,
  stepRunner,
  touches,
  zoneCount,
  type Action,
  type Coin,
  type Obstacle,
  type ObstacleKind,
  type PowerItem,
  type PowerKind,
  type Runner,
} from './logic';
import { TrackGen } from './track';

export type SimEvent =
  | { type: 'jump' }
  | { type: 'land'; speed: number }
  | { type: 'roll' }
  | { type: 'switch' }
  | { type: 'bump' }
  | { type: 'stumble' }
  | { type: 'caught' }
  | { type: 'crash'; kind: ObstacleKind }
  | { type: 'shield'; obstacle: Obstacle }
  | { type: 'coin'; coin: Coin }
  | { type: 'power'; kind: PowerKind; item: PowerItem }
  | { type: 'zone'; zone: number };

export type EndReason = 'crash' | 'caught';

export class DashSim {
  readonly runner: Runner;
  readonly obstacles: Obstacle[] = [];
  readonly coins: Coin[] = [];
  readonly powers: PowerItem[] = [];
  /** Knocked-over hurdles and smashed obstacles, with the time it happened. */
  readonly broken = new Map<Obstacle, number>();
  readonly active: Record<PowerKind, number> = { magnet: 0, jump: 0, shield: 0, double: 0 };
  events: SimEvent[] = [];
  score = 0;
  coinsRun = 0;
  time = 0;
  /** Time since the last stumble. */
  sinceStumble = Infinity;
  over: EndReason | null = null;
  /** No crashes for a moment after the shield popped. */
  private safe = 0;
  private readonly gen: TrackGen;
  private zone: number;
  private readonly solid: Obstacle[] = [];
  private pruneTimer = 0;

  constructor(seed: number, startZ = 0) {
    this.runner = newRunner(startZ, 0);
    this.gen = new TrackGen(seed, startZ);
    this.zone = zoneCount(startZ);
    this.gen.fill(startZ + DASH.far + 30, this);
  }

  get speed(): number {
    return speedAt(this.runner.z);
  }

  get multiplier(): number {
    return this.active.double > 0 ? 2 : 1;
  }

  /** The drone is close behind: at the start and after a stumble. */
  get chaserClose(): boolean {
    return this.time < DASH.introChase || this.sinceStumble < DASH.stumbleWindow;
  }

  input(a: Action): void {
    if (!this.over) pushAction(this.runner, a);
  }

  step(dt: number): void {
    if (this.over) return;
    const r = this.runner;
    this.time += dt;
    this.sinceStumble += dt;
    this.safe = Math.max(0, this.safe - dt);
    for (const k of POWER_KINDS) this.active[k] = Math.max(0, this.active[k] - dt);

    this.gen.fill(r.z + DASH.far + 30, this);

    // obstacles that matter right now
    this.solid.length = 0;
    for (const o of this.obstacles) {
      if (this.broken.has(o)) continue;
      const f = frontAt(o, r.z);
      if (f > r.z + 8 || f + o.len < r.z - 2) continue;
      this.solid.push(o);
    }

    const prevZ = r.z;
    const res = stepRunner(r, this.solid, { speed: this.speed, superJump: this.active.jump > 0 }, dt);
    this.score += (r.z - prevZ) * this.multiplier;

    if (res.jumped) this.events.push({ type: 'jump' });
    if (res.rolled) this.events.push({ type: 'roll' });
    if (res.switched) this.events.push({ type: 'switch' });
    if (res.landed) this.events.push({ type: 'land', speed: res.landSpeed });
    if (res.tripped) {
      this.broken.set(res.tripped, this.time);
      this.stumble();
    }
    if (res.bumped) {
      this.events.push({ type: 'bump' });
      this.stumble();
    }
    if (res.crashed) {
      if (this.active.shield > 0 || this.safe > 0) {
        if (this.active.shield > 0) this.events.push({ type: 'shield', obstacle: res.crashed });
        this.active.shield = 0;
        this.safe = 0.8;
        this.broken.set(res.crashed, this.time);
      } else {
        this.over = 'crash';
        this.events.push({ type: 'crash', kind: res.crashed.kind });
      }
    }
    if (this.over) return;

    this.collect(dt);

    const zone = zoneCount(r.z);
    if (zone !== this.zone) {
      this.zone = zone;
      this.events.push({ type: 'zone', zone });
    }
    this.prune();
  }

  private stumble(): void {
    if (this.sinceStumble < DASH.stumbleWindow) {
      this.over = 'caught';
      this.events.push({ type: 'caught' });
      return;
    }
    this.sinceStumble = 0;
    this.events.push({ type: 'stumble' });
  }

  private collect(dt: number): void {
    const r = this.runner;
    const magnet = this.active.magnet > 0;
    for (const c of this.coins) {
      if (c.taken) continue;
      if (c.pull > 0) {
        c.pull = Math.min(1, c.pull + dt * 5);
        if (c.pull >= 1) this.takeCoin(c);
      } else if (touches(r, c.lane, c.z, c.y)) {
        this.takeCoin(c);
      } else if (magnet && c.z > r.z - 0.5 && c.z < r.z + DASH.magnetRange) {
        c.pull = 0.001;
      }
    }
    for (const p of this.powers) {
      if (p.taken || !touches(r, p.lane, p.z, p.y)) continue;
      p.taken = true;
      this.active[p.kind] = DASH.powerTime[p.kind];
      this.events.push({ type: 'power', kind: p.kind, item: p });
    }
  }

  private takeCoin(c: Coin): void {
    c.taken = true;
    this.coinsRun += 1;
    this.score += DASH.coinScore * this.multiplier;
    this.events.push({ type: 'coin', coin: c });
  }

  private prune(): void {
    const z = this.runner.z;
    const behind = z - 12;
    this.pruneTimer -= 1;
    if (this.pruneTimer <= 0) {
      this.pruneTimer = 30;
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const o = this.obstacles[i];
        if (frontAt(o, z) + o.len < behind) {
          this.obstacles.splice(i, 1);
          this.broken.delete(o);
        }
      }
      for (let i = this.coins.length - 1; i >= 0; i--) if (this.coins[i].z < behind && this.coins[i].pull === 0) this.coins.splice(i, 1);
      for (let i = this.powers.length - 1; i >= 0; i--) if (this.powers[i].z < behind) this.powers.splice(i, 1);
    }
  }
}
