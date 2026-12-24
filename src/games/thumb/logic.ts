/**
 * Rules of Daumen-Duell. No drawing, no audio: the scene, the bot and the online mode
 * all drive this class, and the tests check it directly.
 *
 * A strike: wind-up, then the thumb lands and stays down for a short window, then it
 * returns and cools down. A thumb that lands while the other thumb is down (and both are
 * lined up) pins it: point. Landing at almost the same moment is a clash. Waiting too long
 * fills the tension bar until the thumb twitches and strikes on its own.
 */
import { THUMB } from './config';

export type Player = 0 | 1;
export type Phase = 'countdown' | 'fight' | 'point' | 'over';
export type ThumbPose = 'idle' | 'windup' | 'down' | 'back' | 'cool' | 'stun' | 'pinned' | 'pinning';

export interface ThumbData {
  /** Duel clock time of the current strike, or null when not striking. */
  pressAt: number | null;
  /** Thumb x when the strike started; the strike goes straight down there. */
  pressX: number;
  /** True once the landing of the current strike was handled. */
  landed: boolean;
  /** The strike came from a full tension bar. */
  auto: boolean;
  /** The strike survived its window (pressure was handed out). */
  safe: boolean;
  /** 0..1; 1 = twitch. */
  tension: number;
  /** Bounced back after a clash until this time. */
  stunUntil: number;
  /** Sway of this round. */
  swaySpeed: number;
  swayPhase: number;
}

export type DuelEvent =
  | { type: 'round'; round: number; seed: number }
  | { type: 'count'; n: number }
  | { type: 'go' }
  | { type: 'strike'; p: Player; at: number; auto: boolean }
  | { type: 'land'; p: Player; x: number }
  | { type: 'safe'; p: Player }
  | { type: 'clash'; x: number }
  | { type: 'pin'; p: Player; x: number }
  | { type: 'win'; p: Player };

export interface DuelOptions {
  /**
   * True (default): this duel decides pins, clashes, twitches and rounds itself.
   * False: an online guest copy that only animates; results arrive from the host.
   */
  authority?: boolean;
  /** Seed for the round seeds. */
  seed?: number;
}

/** Small deterministic random generator (same seed = same numbers). */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function other(p: Player): Player {
  return p === 0 ? 1 : 0;
}

function newThumb(): ThumbData {
  return { pressAt: null, pressX: THUMB.centerX, landed: false, auto: false, safe: false, tension: 0, stunUntil: 0, swaySpeed: 3, swayPhase: 0 };
}

/** Sway position of a thumb at time t (logical x, in the view of player 0). */
export function swayAt(th: Pick<ThumbData, 'swaySpeed' | 'swayPhase'>, t: number): number {
  const a = t * th.swaySpeed + th.swayPhase;
  return THUMB.centerX + THUMB.swayAmp * (0.85 * Math.sin(a) + 0.15 * Math.sin(a * 2.3 + 1));
}

export function landTime(th: ThumbData): number {
  return (th.pressAt ?? 0) + THUMB.windup;
}

export function downEnd(th: ThumbData): number {
  return landTime(th) + THUMB.down;
}

/** Time when the thumb can strike again. */
export function readyTime(th: ThumbData): number {
  return th.pressAt === null ? th.stunUntil : downEnd(th) + THUMB.back + THUMB.cooldown;
}

export class Duel {
  readonly authority: boolean;
  clock = 0;
  phase: Phase = 'countdown';
  /** Seconds in the current phase. */
  phaseTime = 0;
  round = 0;
  score: [number, number] = [0, 0];
  thumbs: [ThumbData, ThumbData] = [newThumb(), newThumb()];
  winner: Player | null = null;
  /** Last pin or clash: who, where and when (for the effects). */
  lastPin: { p: Player; x: number; at: number } | null = null;
  lastClash: { x: number; at: number } | null = null;
  /** Events since the last drain() (for sounds and effects). */
  private events: DuelEvent[] = [];
  private listeners: ((e: DuelEvent) => void)[] = [];
  private readonly seeds: () => number;
  private rand: () => number = Math.random;
  private countShown = 0;
  private lastFightStart = 0;

  constructor(opts: DuelOptions = {}) {
    this.authority = opts.authority ?? true;
    this.seeds = seededRandom(opts.seed ?? Math.floor(Math.random() * 1e9));
    if (this.authority) this.startRound(this.nextSeed());
  }

  private nextSeed(): number {
    return Math.floor(this.seeds() * 2 ** 31);
  }

  /** Listeners see every event right away (the online host sends them on). */
  listen(fn: (e: DuelEvent) => void): void {
    this.listeners.push(fn);
  }

  drain(): DuelEvent[] {
    const list = this.events;
    this.events = [];
    return list;
  }

  private emit(e: DuelEvent): void {
    this.events.push(e);
    for (const fn of this.listeners) fn(e);
  }

  /** Starts a round with its countdown. Sway and start tension come from the seed. */
  startRound(seed: number, round = this.round + 1, score?: [number, number]): void {
    this.rand = seededRandom(seed);
    this.round = round;
    if (score) this.score = [score[0], score[1]];
    this.phase = 'countdown';
    this.phaseTime = 0;
    this.countShown = 0;
    this.winner = null;
    this.lastPin = null;
    for (const th of this.thumbs) {
      th.pressAt = null;
      th.landed = false;
      th.auto = false;
      th.stunUntil = 0;
      th.tension = this.rand() * THUMB.tensionStartMax;
      th.swaySpeed = THUMB.swaySpeedMin + this.rand() * (THUMB.swaySpeedMax - THUMB.swaySpeedMin);
      th.swayPhase = this.rand() * Math.PI * 2;
    }
    this.emit({ type: 'round', round, seed });
  }

  /** Starts a new match from 0 : 0 (rematch). */
  restart(seed?: number): void {
    this.score = [0, 0];
    this.round = 0;
    this.winner = null;
    if (this.authority || seed !== undefined) this.startRound(seed ?? this.nextSeed());
  }

  /** Current thumb x (logical, view of player 0). Striking thumbs stay where they started. */
  thumbX(p: Player, t = this.clock): number {
    const th = this.thumbs[p];
    return th.pressAt !== null ? th.pressX : swayAt(th, t);
  }

  canStrike(p: Player): boolean {
    return this.phase === 'fight' && this.clock >= readyTime(this.thumbs[p]);
  }

  /**
   * Strike with player p. ago > 0: the press happened that many seconds ago
   * (online lag compensation). Returns false if the thumb is not ready.
   */
  press(p: Player, ago = 0, auto = false): boolean {
    if (!this.canStrike(p)) return false;
    const th = this.thumbs[p];
    const earliest = Math.max(this.lastFightStart, readyTime(th));
    const at = Math.max(earliest, this.clock - Math.max(0, ago));
    th.pressX = swayAt(th, at);
    th.pressAt = at;
    th.landed = false;
    th.safe = false;
    th.auto = auto;
    th.tension = 0;
    this.emit({ type: 'strike', p, at, auto });
    if (this.authority) this.resolve();
    return true;
  }

  /** Online guest: the host says this strike started at `at`; fixes our copy. */
  applyStrike(p: Player, at: number, auto: boolean): void {
    const th = this.thumbs[p];
    if (th.pressAt !== null && Math.abs(th.pressAt - at) < 0.35) {
      th.pressAt = at;
      th.pressX = swayAt(th, at);
      return;
    }
    th.pressAt = at;
    th.pressX = swayAt(th, at);
    th.landed = landTime(th) <= this.clock;
    th.safe = downEnd(th) <= this.clock;
    th.auto = auto;
    th.tension = 0;
    this.emit({ type: 'strike', p, at, auto });
  }

  /** Are both striking thumbs lined up for a pin? */
  lined(): boolean {
    return Math.abs(this.thumbX(0) - this.thumbX(1)) <= THUMB.pinRange;
  }

  pose(p: Player): { pose: ThumbPose; k: number } {
    const th = this.thumbs[p];
    const t = this.clock;
    if ((this.phase === 'point' || this.phase === 'over') && this.lastPin) {
      return { pose: this.lastPin.p === p ? 'pinning' : 'pinned', k: Math.min(1, (t - this.lastPin.at) / 0.5) };
    }
    if (th.pressAt === null) {
      if (t < th.stunUntil) return { pose: 'stun', k: 1 - (th.stunUntil - t) / THUMB.clashStun };
      return { pose: 'idle', k: 0 };
    }
    const land = landTime(th);
    if (t < land) return { pose: 'windup', k: (t - th.pressAt) / THUMB.windup };
    const end = downEnd(th);
    if (t < end) return { pose: 'down', k: (t - land) / THUMB.down };
    if (t < end + THUMB.back) return { pose: 'back', k: (t - end) / THUMB.back };
    return { pose: 'cool', k: (t - end - THUMB.back) / THUMB.cooldown };
  }

  update(dt: number): void {
    this.clock += dt;
    this.phaseTime += dt;
    switch (this.phase) {
      case 'countdown':
        this.updateCountdown();
        break;
      case 'fight':
        this.updateFight(dt);
        break;
      case 'point':
        if (this.authority && this.phaseTime >= THUMB.pointTime) {
          if (Math.max(this.score[0], this.score[1]) >= THUMB.winScore) this.finish(this.score[0] > this.score[1] ? 0 : 1);
          else this.startRound(this.nextSeed());
        }
        break;
      case 'over':
        break;
    }
  }

  private updateCountdown(): void {
    const n = Math.floor(this.phaseTime / THUMB.countdownStep);
    while (this.countShown <= n && this.countShown < 3) {
      this.emit({ type: 'count', n: 3 - this.countShown });
      this.countShown++;
    }
    if (this.phaseTime >= THUMB.countdownStep * 3) {
      this.phase = 'fight';
      this.phaseTime = 0;
      this.lastFightStart = this.clock;
      this.emit({ type: 'go' });
    }
  }

  private updateFight(dt: number): void {
    for (const p of [0, 1] as const) {
      const th = this.thumbs[p];
      if (th.pressAt !== null && th.landed && !th.safe && this.clock >= downEnd(th)) {
        // survived the window: pressure for the other one
        th.safe = true;
        const ot = this.thumbs[other(p)];
        ot.tension = Math.max(ot.tension, Math.min(THUMB.pressureCap, ot.tension + THUMB.pressureBonus));
        this.emit({ type: 'safe', p });
      }
      if (th.pressAt !== null && this.clock >= readyTime(th)) {
        th.pressAt = null;
        th.landed = false;
      }
      if (th.pressAt === null && this.clock >= th.stunUntil) {
        th.tension = Math.min(1, th.tension + dt / THUMB.tensionTime);
        if (th.tension >= 1 && this.authority) this.press(p, 0, true);
      }
    }
    if (this.authority) this.resolve();
    else this.markLandings();
  }

  /** Guest copy: landings only make dust, results come from the host. */
  private markLandings(): void {
    for (const p of [0, 1] as const) {
      const th = this.thumbs[p];
      if (th.pressAt !== null && !th.landed && landTime(th) <= this.clock) {
        th.landed = true;
        this.emit({ type: 'land', p, x: th.pressX });
      }
    }
  }

  /** Handles every landing up to now, in the order the thumbs landed. */
  private resolve(): void {
    if (this.phase !== 'fight') return;
    const due = ([0, 1] as const)
      .filter((p) => {
        const th = this.thumbs[p];
        return th.pressAt !== null && !th.landed && landTime(th) <= this.clock;
      })
      .sort((a, b) => landTime(this.thumbs[a]) - landTime(this.thumbs[b]));
    for (const p of due) {
      if (this.phase !== 'fight') return;
      const th = this.thumbs[p];
      th.landed = true;
      const o = other(p);
      const ot = this.thumbs[o];
      this.emit({ type: 'land', p, x: th.pressX });
      if (ot.pressAt === null || !ot.landed) continue;
      const diff = landTime(th) - landTime(ot);
      const lined = Math.abs(th.pressX - ot.pressX) <= THUMB.pinRange;
      if (!lined) continue;
      if (Math.abs(diff) <= THUMB.clashWindow) {
        this.clash();
      } else if (diff > 0 && landTime(th) <= downEnd(ot)) {
        this.pin(p);
      } else if (diff < 0 && landTime(ot) <= downEnd(th)) {
        // a late-arriving online press that really happened first
        this.pin(o);
      }
    }
  }

  private clash(): void {
    const x = (this.thumbs[0].pressX + this.thumbs[1].pressX) / 2;
    for (const th of this.thumbs) {
      th.pressAt = null;
      th.landed = false;
      th.stunUntil = this.clock + THUMB.clashStun;
      th.tension = this.rand() * THUMB.tensionAfterClash;
    }
    this.lastClash = { x, at: this.clock };
    this.emit({ type: 'clash', x });
  }

  private pin(p: Player): void {
    const x = this.thumbs[other(p)].pressX;
    this.score[p]++;
    this.phase = 'point';
    this.phaseTime = 0;
    this.lastPin = { p, x, at: this.clock };
    this.emit({ type: 'pin', p, x });
  }

  private finish(p: Player): void {
    this.phase = 'over';
    this.phaseTime = 0;
    this.winner = p;
    this.emit({ type: 'win', p });
  }

  // ------------------------------------------------ online guest: results from the host

  forceClash(): void {
    if (this.phase === 'fight') this.clash();
  }

  forcePoint(p: Player, score: [number, number], x: number): void {
    this.score = [score[0], score[1]];
    this.phase = 'point';
    this.phaseTime = 0;
    this.lastPin = { p, x, at: this.clock };
    this.emit({ type: 'pin', p, x });
  }

  forceOver(p: Player, score: [number, number]): void {
    this.score = [score[0], score[1]];
    this.finish(p);
  }
}
