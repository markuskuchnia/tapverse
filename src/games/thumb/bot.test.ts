import { describe, expect, it } from 'vitest';
import { Bot } from './bot';
import { BOT_LEVELS, THUMB, type BotLevelId } from './config';
import { Duel, seededRandom } from './logic';

const STEP = 1 / 120;
const level = (id: BotLevelId) => BOT_LEVELS.find((l) => l.id === id)!;

/**
 * A player who always strikes first at a random moment (and never reacts).
 * Returns how often the bot pinned that strike.
 */
function pinRateAgainstFirstStriker(id: BotLevelId, strikes: number, seed: number): number {
  const rand = seededRandom(seed);
  const bot = new Bot(level(id), 1, rand);
  let pins = 0;
  let done = 0;
  const duel = new Duel({ seed });
  let waitUntil = 0;
  for (let i = 0; i < 400_000 && done < strikes; i++) {
    if (duel.phase === 'fight') {
      // keep the twitch out of the test: only the bot's reaction counts
      duel.thumbs[0].tension = 0;
      duel.thumbs[1].tension = Math.min(duel.thumbs[1].tension, 0.2);
      if (duel.canStrike(0) && duel.canStrike(1) && duel.clock > waitUntil && duel.thumbs[1].pressAt === null) {
        duel.press(0);
        done++;
        waitUntil = duel.clock + 1.2 + rand();
      }
    }
    bot.update(duel, STEP);
    duel.update(STEP);
    for (const e of duel.drain()) if (e.type === 'pin' && e.p === 1) pins++;
    if (duel.phase === 'over') duel.restart();
  }
  return pins / done;
}

function botMatch(a: BotLevelId, b: BotLevelId, seed: number): { winner: number; seconds: number } {
  const rand = seededRandom(seed);
  const duel = new Duel({ seed });
  const bots = [new Bot(level(a), 0, rand), new Bot(level(b), 1, rand)];
  let t = 0;
  while (duel.phase !== 'over' && t < 600) {
    for (const bot of bots) bot.update(duel, STEP);
    duel.update(STEP);
    duel.drain();
    t += STEP;
  }
  return { winner: duel.winner ?? -1, seconds: t };
}

describe('Daumen-Duell bot', () => {
  it('reacts like a human: never faster than its minimum, never extremely slow', () => {
    for (const l of BOT_LEVELS) {
      const bot = new Bot(l, 1, seededRandom(5));
      const samples = Array.from({ length: 2000 }, () => bot.sampleReaction());
      expect(Math.min(...samples)).toBeGreaterThanOrEqual(l.reaction.min);
      expect(Math.max(...samples)).toBeLessThanOrEqual(l.reaction.mean + 4 * l.reaction.sd + 1e-9);
      const mean = samples.reduce((s, v) => s + v, 0) / samples.length;
      expect(mean).toBeGreaterThan(l.reaction.mean - 0.03);
      expect(mean).toBeLessThan(l.reaction.mean + 0.03);
      // a human cannot react in under 0.15 s
      expect(l.reaction.min).toBeGreaterThanOrEqual(0.15);
    }
  });

  it('harder bots punish an early strike more often', () => {
    const easy = pinRateAgainstFirstStriker('easy', 120, 1);
    const medium = pinRateAgainstFirstStriker('medium', 120, 2);
    const hard = pinRateAgainstFirstStriker('hard', 120, 3);
    expect(easy).toBeLessThan(medium);
    expect(medium).toBeLessThan(hard);
    expect(easy).toBeGreaterThan(0.15);
    expect(easy).toBeLessThan(0.7);
    // the hard bot is a real challenge, but not perfect
    expect(hard).toBeGreaterThan(0.7);
    expect(hard).toBeLessThan(0.99);
  });

  it('does nothing during the countdown', () => {
    const duel = new Duel({ seed: 9 });
    const bot = new Bot(level('hard'), 1, seededRandom(9));
    while (duel.phase === 'countdown') {
      bot.update(duel, STEP);
      duel.update(STEP);
      expect(duel.thumbs[1].pressAt).toBeNull();
    }
  });

  it('bot matches always end, and the hard bot beats the easy bot most of the time', () => {
    let hardWins = 0;
    for (let i = 0; i < 12; i++) {
      const m = botMatch('easy', 'hard', 100 + i);
      expect(m.winner).toBeGreaterThanOrEqual(0);
      expect(m.seconds).toBeLessThan(180);
      if (m.winner === 1) hardWins++;
    }
    expect(hardWins).toBeGreaterThanOrEqual(9);
  });

  it('strikes on its own when nobody does (no endless waiting)', () => {
    const duel = new Duel({ seed: 4 });
    const bot = new Bot(level('medium'), 1, seededRandom(4));
    let strikes = 0;
    for (let t = 0; t < THUMB.countdownStep * 3 + THUMB.tensionTime + 0.2; t += STEP) {
      bot.update(duel, STEP);
      duel.update(STEP);
      strikes += duel.drain().filter((e) => e.type === 'strike' && e.p === 1).length;
    }
    expect(strikes).toBeGreaterThanOrEqual(1);
  });
});
