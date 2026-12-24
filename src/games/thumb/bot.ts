/**
 * The computer opponent. It only sees what a person sees (the thumbs and the tension bars)
 * and reacts with a human-like, slightly random delay.
 */
import { THUMB, type BotLevel } from './config';
import { Duel, downEnd, other, swayAt, type Player } from './logic';

/** Normal-distributed random number (Box-Muller). */
function gauss(rand: () => number): number {
  const u = Math.max(1e-9, rand());
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export class Bot {
  readonly level: BotLevel;
  readonly me: Player;
  private readonly rand: () => number;
  /** Duel time of the planned press, or null. */
  plannedAt: number | null = null;
  /** Strike start of the opponent that was already looked at. */
  private seenStrike: number | null = null;
  private patience = 0.8;
  private round = -1;
  /** Reaction times used so far (for tests). */
  readonly reactions: number[] = [];

  constructor(level: BotLevel, me: Player = 1, rand: () => number = Math.random) {
    this.level = level;
    this.me = me;
    this.rand = rand;
  }

  sampleReaction(): number {
    const r = this.level.reaction;
    return Math.max(r.min, Math.min(r.mean + 4 * r.sd, r.mean + gauss(this.rand) * r.sd));
  }

  update(duel: Duel, dt: number): void {
    if (duel.round !== this.round) {
      this.round = duel.round;
      const [lo, hi] = this.level.patience;
      this.patience = lo + this.rand() * (hi - lo);
      this.plannedAt = null;
      this.seenStrike = null;
    }
    if (duel.phase !== 'fight') {
      this.plannedAt = null;
      return;
    }
    const mine = duel.thumbs[this.me];
    const opp = duel.thumbs[other(this.me)];

    // 1. React to a new strike of the opponent.
    if (opp.pressAt !== null && opp.pressAt !== this.seenStrike) {
      this.seenStrike = opp.pressAt;
      if (this.rand() >= this.level.missChance) {
        const reaction = this.sampleReaction();
        this.reactions.push(reaction);
        let at = opp.pressAt + reaction;
        if (this.rand() < this.level.aim) at = this.alignedTime(duel, at, opp.pressX, downEnd(opp)) ?? at;
        this.plannedAt = at;
      }
    }

    // 2. Strike first: when the tension gets high, or by accident.
    if (this.plannedAt === null && opp.pressAt === null && duel.canStrike(this.me)) {
      const gap = Math.abs(duel.thumbX(this.me) - duel.thumbX(other(this.me)));
      if (mine.tension >= this.patience) {
        // smart: only when the thumbs are far apart (the opponent needs time to line up), or just before the twitch
        if (!this.level.smartFirstStrike || gap > THUMB.pinRange * 0.9 || mine.tension > 0.96) this.plannedAt = duel.clock;
      } else if (this.rand() < this.level.carelessPerSecond * dt) {
        this.plannedAt = duel.clock;
      }
    }

    // 3. Press when the time has come.
    if (this.plannedAt !== null && duel.clock >= this.plannedAt) {
      // the window may be over already: a smart bot then waits instead
      if (opp.pressAt !== null && this.level.aim > 0.5 && duel.clock + THUMB.windup > downEnd(opp) + 0.02) {
        this.plannedAt = null;
        return;
      }
      if (!duel.canStrike(this.me)) {
        // still cooling down: keep waiting while the window is open
        if (opp.pressAt === null || duel.clock + THUMB.windup > downEnd(opp)) this.plannedAt = null;
        return;
      }
      duel.press(this.me);
      this.plannedAt = null;
    }
  }

  /**
   * Earliest press time from `from` on, when the own thumb (swaying) is lined up with
   * target x and still lands inside the window. Null if that does not happen.
   */
  private alignedTime(duel: Duel, from: number, targetX: number, windowEnd: number): number | null {
    const th = duel.thumbs[this.me];
    const margin = 6;
    for (let t = from; t + THUMB.windup <= windowEnd; t += 1 / 120) {
      if (Math.abs(swayAt(th, t) - targetX) <= THUMB.pinRange - margin) return t;
    }
    return null;
  }
}
