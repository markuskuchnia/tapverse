/**
 * One run of Street Dash without any drawing: runner, track, pickups, power-ups,
 * stumbles and the chasing drone. The scene reads the events to play sounds and effects.
 */
import { abilityDue, livesOf, type AbilityKind, type AbilityPart } from './abilities';
import { DASH } from './config';
import {
  GIFT_KINDS,
  POWER_KINDS,
  frontAt,
  hasSurface,
  newRunner,
  pogoHeight,
  pushAction,
  runnerLane,
  speedAt,
  stepRunner,
  touches,
  worldAt,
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
  /** A double jump above an obstacle. */
  | { type: 'doubleJump' }
  | { type: 'land'; speed: number; y: number }
  | { type: 'roll' }
  | { type: 'switch' }
  | { type: 'bump' }
  | { type: 'stumble' }
  | { type: 'caught' }
  | { type: 'crash'; kind: ObstacleKind }
  | { type: 'shield'; obstacle: Obstacle }
  /** Landing after a jetpack flight smashed something (no harm done). */
  | { type: 'smash'; obstacle: Obstacle }
  | { type: 'coin'; coin: Coin }
  | { type: 'power'; kind: PowerKind; item: PowerItem }
  | { type: 'jetpackEnd' }
  | { type: 'pogoEnd' }
  /** A power-up appeared as a gift after a pogo stick landing. */
  | { type: 'gift'; item: PowerItem }
  | { type: 'hover' }
  /** The hoverboard took a crash and broke. */
  | { type: 'hoverBreak'; obstacle: Obstacle }
  | { type: 'zone'; zone: number }
  /** A special ability of the runner started by itself (one event for everything that started together). */
  | { type: 'ability'; kinds: AbilityKind[] }
  /** An extra life was used: the runner keeps running (obstacle = what was hit, null = the drone). */
  | { type: 'revive'; obstacle: Obstacle | null };

export type EndReason = 'crash' | 'caught';

/** Counters of one run (for the quests). */
export interface RunStats {
  jumps: number;
  doubleJumps: number;
  /** Hoverboards used in this run. */
  hovers: number;
  rolls: number;
  powers: number;
  jetpacks: number;
  roofs: number;
  shields: number;
  pogos: number;
  /** Longest distance without a stumble. */
  clean: number;
}

const COIN_FLY_Y = DASH.flyY + 0.9;
/** Coins along the pogo stick bounces: a little above the feet. */
const COIN_POGO_Y = 0.75;

export class DashSim {
  readonly runner: Runner;
  readonly obstacles: Obstacle[] = [];
  readonly coins: Coin[] = [];
  readonly powers: PowerItem[] = [];
  /** Obstacles smashed while protected (shield, hoverboard, extra life, jetpack landing), with the time it happened. */
  readonly broken = new Map<Obstacle, number>();
  readonly active: Record<PowerKind, number> = { magnet: 0, jump: 0, shield: 0, double: 0, jetpack: 0, pogo: 0, hover: 0 };
  readonly stats: RunStats = { jumps: 0, doubleJumps: 0, hovers: 0, rolls: 0, powers: 0, jetpacks: 0, roofs: 0, shields: 0, pogos: 0, clean: 0 };
  events: SimEvent[] = [];
  score = 0;
  coinsRun = 0;
  time = 0;
  /** Time since the last stumble. */
  sinceStumble = Infinity;
  over: EndReason | null = null;
  /** No crashes for a moment after the shield popped or after a jetpack landing. */
  safe = 0;
  private readonly gen: TrackGen;
  private zone: number;
  private readonly solid: Obstacle[] = [];
  private pruneTimer = 0;
  private cleanFrom: number;
  /** Lane chosen for a safe landing after a jetpack flight (null = no landing going on). */
  private landLane: number | null = null;
  /** Pogo stick: time since the start and the height it started from. */
  private pogoT = 0;
  private pogoY0 = 0;
  /** After a pogo landing a power-up appears right ahead. */
  private giftDue = false;
  /** After a hoverboard broke, the next one can start only when this is 0 again. */
  hoverLock = 0;
  /** The last ride in the air (the glide down afterwards belongs to it; for the looks). */
  lastRide: 'jetpack' | 'pogo' | null = null;
  /** Special abilities of the runner and how often each part was used in this run. */
  readonly abilities: readonly AbilityPart[];
  readonly abilityUsed: number[];
  /** Extra lives left. */
  lives: number;
  /** Points multiplier of an ability: time left, its total time and the factor. */
  boostT = 0;
  boostTotal = 0;
  boostMult = 1;

  constructor(seed: number, startZ = 0, abilities: readonly AbilityPart[] = []) {
    this.abilities = abilities;
    this.abilityUsed = abilities.map(() => 0);
    this.lives = livesOf(abilities);
    this.runner = newRunner(startZ, 0);
    this.gen = new TrackGen(seed, startZ);
    this.zone = zoneCount(startZ);
    this.cleanFrom = startZ;
    this.gen.fill(this.genTarget(), this);
  }

  /** The track is always generated far beyond the view distance, so nothing pops up in view. */
  private genTarget(): number {
    return this.runner.z + DASH.far + DASH.genAhead;
  }

  get speed(): number {
    return speedAt(this.runner.z);
  }

  /** Points multiplier: the x2 power-up times an ability boost. Coins stay one each. */
  get multiplier(): number {
    return (this.active.double > 0 ? 2 : 1) * (this.boostT > 0 ? this.boostMult : 1);
  }

  get world(): number {
    return worldAt(this.runner.z);
  }

  get flying(): boolean {
    return this.active.jetpack > 0;
  }

  /** On the pogo stick (in the air, high above everything). */
  get pogo(): boolean {
    return this.active.pogo > 0;
  }

  /** Jetpack or pogo stick: up in the air, nothing can be hit. */
  get airRide(): boolean {
    return this.flying || this.pogo;
  }

  /**
   * Can a hoverboard start now? Not while one is still running, not right after one broke and not
   * high up with the jetpack or the pogo stick. (Whether there is one in stock is the scene's business.)
   */
  get canHover(): boolean {
    return !this.over && this.active.hover <= 0 && this.hoverLock <= 0 && !this.airRide;
  }

  /** Starts a hoverboard (one from the stock; several per run). Returns false if that is not possible now. */
  activateHover(): boolean {
    if (!this.canHover) return false;
    this.stats.hovers++;
    this.active.hover = DASH.powerTime.hover;
    this.events.push({ type: 'hover' });
    return true;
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
    this.hoverLock = Math.max(0, this.hoverLock - dt);
    const wasFlying = this.active.jetpack > 0;
    const wasPogo = this.active.pogo > 0;
    for (const k of POWER_KINDS) this.active[k] = Math.max(0, this.active[k] - dt);
    if (wasFlying && this.active.jetpack === 0) this.startLanding('jetpackEnd');
    if (wasPogo && this.active.pogo === 0) {
      this.startLanding('pogoEnd');
      this.giftDue = true;
    }
    if (this.pogo) this.pogoT += dt;
    this.boostT = Math.max(0, this.boostT - dt);
    this.runAbilities();

    this.gen.fill(this.genTarget(), this);

    // obstacles that matter right now
    this.solid.length = 0;
    for (const o of this.obstacles) {
      if (this.broken.has(o)) continue;
      const f = frontAt(o, r.z);
      if (f > r.z + 8 || f + o.len < r.z - 2) continue;
      this.solid.push(o);
    }

    if (this.landLane !== null) this.steerToLanding();

    const prevZ = r.z;
    const wasGliding = r.glide;
    const res = stepRunner(
      r,
      this.solid,
      {
        speed: this.speed,
        superJump: this.active.jump > 0,
        fly: this.flying,
        rideY: this.pogo ? pogoHeight(this.pogoT, this.pogoY0) : undefined,
      },
      dt,
    );
    this.score += (r.z - prevZ) * this.multiplier;

    if (res.jumped) {
      this.stats.jumps++;
      if (res.doubled) this.stats.doubleJumps++;
      this.events.push({ type: res.doubled ? 'doubleJump' : 'jump' });
    }
    if (res.rolled) {
      this.stats.rolls++;
      this.events.push({ type: 'roll' });
    }
    if (res.switched) this.events.push({ type: 'switch' });
    if (res.landed) {
      if (res.landY >= DASH.vehicleH - 0.01 && res.landSpeed > 1) this.stats.roofs++;
      if (wasGliding || this.landLane !== null) {
        // landing after a flight: a moment of safety
        this.safe = Math.max(this.safe, DASH.landSafe);
        this.landLane = null;
      }
      this.events.push({ type: 'land', speed: res.landSpeed, y: res.landY });
      if (this.giftDue) this.spawnGift(res.landY);
    }
    const protectedNow = this.safe > 0 || this.airRide || wasGliding;
    if (res.bumped) {
      this.events.push({ type: 'bump' });
      if (!protectedNow) this.stumble();
    }
    if (res.crashed) {
      if (this.active.shield > 0 || this.active.hover > 0 || protectedNow || this.lives > 0) {
        if (protectedNow) {
          this.events.push({ type: 'smash', obstacle: res.crashed });
        } else if (this.active.shield > 0) {
          this.events.push({ type: 'shield', obstacle: res.crashed });
          this.stats.shields++;
          this.active.shield = 0;
          this.safe = 0.8;
        } else if (this.active.hover > 0) {
          // the hoverboard takes the crash and breaks, the runner keeps running
          this.events.push({ type: 'hoverBreak', obstacle: res.crashed });
          this.active.hover = 0;
          this.safe = DASH.hoverSafe;
          this.hoverLock = DASH.hoverLock;
        } else {
          // an extra life of the runner's ability
          this.revive(res.crashed);
        }
        this.broken.set(res.crashed, this.time);
        this.dropCoins(res.crashed);
      } else {
        this.over = 'crash';
        this.events.push({ type: 'crash', kind: res.crashed.kind });
      }
    }
    if (this.over) return;
    this.stats.clean = Math.max(this.stats.clean, r.z - this.cleanFrom);

    this.collect(dt);

    const zone = zoneCount(r.z);
    if (zone !== this.zone) {
      this.zone = zone;
      this.events.push({ type: 'zone', zone });
    }
    this.prune();
  }

  /** Coins that lay on a smashed vehicle fall down to running height. */
  private dropCoins(o: Obstacle): void {
    for (const c of this.coins) {
      if (c.taken || c.lane !== o.lane || c.y < 1.5) continue;
      if (c.z >= o.z - 0.5 && c.z <= o.z + o.len + 0.5) c.y = 1;
    }
  }

  private stumble(): void {
    this.cleanFrom = this.runner.z;
    if (this.sinceStumble < DASH.stumbleWindow && this.lives > 0) {
      // an extra life: the drone has to let go
      this.revive(null);
      this.sinceStumble = Infinity;
      return;
    }
    if (this.sinceStumble < DASH.stumbleWindow) {
      this.over = 'caught';
      this.events.push({ type: 'caught' });
      return;
    }
    this.sinceStumble = 0;
    this.events.push({ type: 'stumble' });
  }

  // ------------------------------------------------------------ abilities

  /** Starts the timed ability parts that are due now. */
  private runAbilities(): void {
    let fired: AbilityKind[] | null = null;
    this.abilities.forEach((part, i) => {
      if (!abilityDue(part, this.abilityUsed[i], this.time)) return;
      this.abilityUsed[i]++;
      switch (part.kind) {
        case 'shield':
          this.active.shield = Math.max(this.active.shield, DASH.powerTime.shield);
          break;
        case 'jump':
          this.active.jump = Math.max(this.active.jump, part.duration ?? DASH.powerTime.jump);
          break;
        case 'score':
          this.boostT = part.duration ?? 10;
          this.boostTotal = this.boostT;
          this.boostMult = part.mult ?? 2;
          break;
        case 'life':
          break;
      }
      (fired ??= []).push(part.kind);
    });
    if (fired) this.events.push({ type: 'ability', kinds: fired });
  }

  /** Uses an extra life: the obstacle is smashed (or the drone lets go) and a moment of safety follows. */
  private revive(o: Obstacle | null): void {
    this.lives--;
    this.safe = Math.max(this.safe, DASH.reviveSafe);
    this.events.push({ type: 'revive', obstacle: o });
  }

  /** How often a timed ability part can still start in this run (for the display). */
  chargesLeft(kind: AbilityKind): number {
    let n = 0;
    this.abilities.forEach((p, i) => {
      if (p.kind === kind) n += Math.max(0, p.charges - this.abilityUsed[i]);
    });
    return n;
  }

  // ------------------------------------------------------------ jetpack

  private startFlight(): void {
    const r = this.runner;
    this.stats.jetpacks++;
    this.lastRide = 'jetpack';
    this.landLane = null;
    r.roll = 0;
    r.rollHold = false;
    // a coin trail in the air, snaking between the lanes
    const v = this.speed;
    const from = r.z + 16;
    const to = r.z + v * (DASH.powerTime.jetpack - 0.8);
    let lane = runnerLane(r);
    let z = from;
    let hold = 0;
    while (z < to) {
      this.coins.push({ lane, z, y: COIN_FLY_Y, taken: false, pull: 0, born: 0 });
      z += 2.2;
      if (++hold > 7 && Math.random() < 0.18) {
        const next = lane + (lane === 0 ? (Math.random() < 0.5 ? -1 : 1) : -Math.sign(lane));
        lane = Math.max(-1, Math.min(1, next));
        hold = 0;
      }
    }
  }

  // ------------------------------------------------------------ pogo stick

  private startPogo(): void {
    const r = this.runner;
    this.stats.pogos++;
    this.lastRide = 'pogo';
    this.landLane = null;
    this.giftDue = false;
    this.pogoT = 0;
    this.pogoY0 = r.y;
    r.roll = 0;
    r.rollHold = false;
    r.buffered = null;
    // a coin trail along the bounces, snaking between the lanes
    const v = this.speed;
    let lane = runnerLane(r);
    let hold = 0;
    for (let t = DASH.pogoRise * 0.7; t < DASH.powerTime.pogo - 0.4; t += 2.2 / v) {
      const z = r.z + v * t;
      this.coins.push({ lane, z, y: pogoHeight(t, r.y) + COIN_POGO_Y, taken: false, pull: 0, born: 0 });
      if (++hold > 8 && Math.random() < 0.16) {
        const next = lane + (lane === 0 ? (Math.random() < 0.5 ? -1 : 1) : -Math.sign(lane));
        lane = Math.max(-1, Math.min(1, next));
        hold = 0;
      }
    }
  }

  /** After a pogo landing: a random power-up appears right ahead in the runner's lane. */
  private spawnGift(groundY: number): void {
    this.giftDue = false;
    const r = this.runner;
    const item: PowerItem = {
      kind: GIFT_KINDS[Math.floor(Math.random() * GIFT_KINDS.length)],
      lane: runnerLane(r),
      z: r.z + Math.max(7, this.speed * 0.5),
      y: groundY + 1,
      taken: false,
      born: 0,
    };
    this.powers.push(item);
    this.events.push({ type: 'gift', item });
  }

  /** Is a lane free for landing around z? Small things or bars there, or an oncoming vehicle, make it unsafe. */
  laneSafeAt(lane: number, z: number): boolean {
    for (const o of this.obstacles) {
      if (o.lane !== lane || this.broken.has(o)) continue;
      const f = frontAt(o, z);
      if (o.moving) {
        if (f + o.len > z - 2) return false;
        continue;
      }
      if (f > z + 16 || f + o.len < z - 3) continue;
      if (!hasSurface(o) || o.kind === 'ramp') return false;
    }
    return true;
  }

  private startLanding(event: 'jetpackEnd' | 'pogoEnd'): void {
    const r = this.runner;
    const landZ = r.z + this.speed * DASH.flyDescend;
    const here = r.lane;
    const order = [here, here - 1, here + 1, here - 2, here + 2].filter((l) => l >= -1 && l <= 1);
    this.landLane = order.find((l) => this.laneSafeAt(l, landZ)) ?? here;
    this.events.push({ type: event });
  }

  private steerToLanding(): void {
    const r = this.runner;
    if (this.landLane === null) return;
    if (r.grounded) {
      this.landLane = null;
      return;
    }
    if (r.switchT >= 1 && r.lane !== this.landLane && !r.buffered) pushAction(r, this.landLane < r.lane ? 'left' : 'right');
  }

  // ------------------------------------------------------------ pickups

  private collect(dt: number): void {
    const r = this.runner;
    const magnet = this.active.magnet > 0;
    for (const c of this.coins) {
      if (c.taken) continue;
      if (c.born !== undefined) c.born += dt;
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
      if (p.born !== undefined) p.born += dt;
      if (p.taken || !touches(r, p.lane, p.z, p.y)) continue;
      if ((p.kind === 'jetpack' || p.kind === 'pogo') && (this.airRide || this.landLane !== null)) continue;
      p.taken = true;
      this.stats.powers++;
      this.active[p.kind] = DASH.powerTime[p.kind];
      if (p.kind === 'jetpack') this.startFlight();
      if (p.kind === 'pogo') this.startPogo();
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
      for (let i = this.coins.length - 1; i >= 0; i--) {
        const c = this.coins[i];
        if ((c.z < behind && c.pull === 0) || c.taken) this.coins.splice(i, 1);
      }
      for (let i = this.powers.length - 1; i >= 0; i--) if (this.powers[i].z < behind || this.powers[i].taken) this.powers.splice(i, 1);
    }
  }
}
