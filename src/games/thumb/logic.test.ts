import { describe, expect, it } from 'vitest';
import { THUMB } from './config';
import { Duel, swayAt, type DuelEvent, type Player } from './logic';

const STEP = 1 / 120;

/** A duel in the fight phase, with both thumbs lined up (no sway) and empty tension bars. */
function fightingDuel(opts: { lined?: boolean } = {}): Duel {
  const d = new Duel({ seed: 7 });
  while (d.phase !== 'fight') d.update(STEP);
  d.drain();
  for (const th of d.thumbs) {
    th.tension = 0;
    th.swaySpeed = 0;
    th.swayPhase = 0;
  }
  if (opts.lined === false) {
    // put the thumbs far apart
    d.thumbs[0].swayPhase = Math.PI / 2;
    d.thumbs[1].swayPhase = -Math.PI / 2;
  }
  return d;
}

function run(d: Duel, seconds: number): DuelEvent[] {
  const events: DuelEvent[] = [];
  for (let t = 0; t < seconds; t += STEP) {
    d.update(STEP);
    events.push(...d.drain());
  }
  return events;
}

function pressAfter(d: Duel, p: Player, seconds: number): DuelEvent[] {
  const ev = run(d, seconds);
  expect(d.press(p)).toBe(true);
  return [...ev, ...d.drain()];
}

describe('Daumen-Duell rules', () => {
  it('starts with a countdown 3, 2, 1, LOS', () => {
    const d = new Duel({ seed: 1 });
    expect(d.phase).toBe('countdown');
    const ev = run(d, THUMB.countdownStep * 3 + 0.05);
    expect(ev.filter((e) => e.type === 'count').map((e) => (e as { n: number }).n)).toEqual([3, 2, 1]);
    expect(ev.some((e) => e.type === 'go')).toBe(true);
    expect(d.phase).toBe('fight');
    // no pressing during the countdown
    const d2 = new Duel({ seed: 1 });
    expect(d2.press(0)).toBe(false);
  });

  it('a thumb landing on a thumb that is down pins it', () => {
    const d = fightingDuel();
    d.press(0);
    const ev = pressAfter(d, 1, 0.25);
    const after = run(d, 0.2);
    const pin = [...ev, ...after].find((e) => e.type === 'pin');
    expect(pin).toMatchObject({ type: 'pin', p: 1 });
    expect(d.score).toEqual([0, 1]);
    expect(d.phase).toBe('point');
  });

  it('pressing at nearly the same moment is a clash: nobody scores, both bounce back', () => {
    const d = fightingDuel();
    d.press(0);
    run(d, 0.03);
    d.press(1);
    const ev = run(d, 0.3);
    expect(ev.some((e) => e.type === 'clash')).toBe(true);
    expect(ev.some((e) => e.type === 'pin')).toBe(false);
    expect(d.score).toEqual([0, 0]);
    expect(d.pose(0).pose).toBe('stun');
    expect(d.canStrike(0)).toBe(false);
    run(d, THUMB.clashStun);
    expect(d.canStrike(0)).toBe(true);
  });

  it('a strike into the empty middle scores nothing and leaves the thumb open', () => {
    const d = fightingDuel();
    d.press(0);
    const ev = run(d, THUMB.windup + 0.05);
    expect(ev.some((e) => e.type === 'land' && e.p === 0)).toBe(true);
    expect(d.score).toEqual([0, 0]);
    // during the window and the cooldown no new strike is possible
    expect(d.press(0)).toBe(false);
    run(d, THUMB.down + THUMB.back);
    expect(d.press(0)).toBe(false);
    run(d, THUMB.cooldown + 0.02);
    expect(d.canStrike(0)).toBe(true);
  });

  it('a strike after the window has closed lands empty', () => {
    const d = fightingDuel();
    d.press(0);
    pressAfter(d, 1, THUMB.windup + THUMB.down + 0.05);
    const ev = run(d, 0.3);
    expect(ev.some((e) => e.type === 'pin')).toBe(false);
  });

  it('the first striker can punish a late strike after its cooldown', () => {
    const d = fightingDuel();
    d.press(0);
    // player 1 lands just after player 0's window
    run(d, THUMB.down + 0.02);
    d.press(1);
    // player 0 is ready again 0.32 s after its window and still lands inside player 1's window
    run(d, THUMB.back + THUMB.cooldown + 0.1);
    expect(d.press(0)).toBe(true);
    const ev = run(d, 0.2);
    expect(ev.find((e) => e.type === 'pin')).toMatchObject({ p: 0 });
  });

  it('thumbs that are not lined up cannot pin', () => {
    const d = fightingDuel({ lined: false });
    expect(Math.abs(d.thumbX(0) - d.thumbX(1))).toBeGreaterThan(THUMB.pinRange);
    d.press(0);
    pressAfter(d, 1, 0.25);
    const ev = run(d, 0.3);
    expect(ev.some((e) => e.type === 'pin' || e.type === 'clash')).toBe(false);
  });

  it('waiting fills the tension bar until the thumb twitches and strikes on its own', () => {
    const d = fightingDuel();
    d.thumbs[1].tension = 0.5;
    const ev = run(d, THUMB.tensionTime * 0.5 + 0.05);
    const auto = ev.find((e) => e.type === 'strike');
    expect(auto).toMatchObject({ type: 'strike', p: 1, auto: true });
    expect(d.thumbs[1].tension).toBe(0);
    // the other bar kept filling
    expect(d.thumbs[0].tension).toBeGreaterThan(0.45);
  });

  it('a strike that survives its window puts pressure on the other player', () => {
    const d = fightingDuel({ lined: false });
    d.thumbs[1].tension = 0.1;
    d.press(0);
    const ev = run(d, THUMB.windup + THUMB.down + 0.02);
    expect(ev.some((e) => e.type === 'safe' && e.p === 0)).toBe(true);
    expect(d.thumbs[1].tension).toBeGreaterThanOrEqual(0.1 + THUMB.pressureBonus);
    // never straight into a twitch
    const d2 = fightingDuel({ lined: false });
    d2.thumbs[1].tension = 0.5;
    d2.press(0);
    run(d2, THUMB.windup + THUMB.down + 0.02);
    expect(d2.thumbs[1].tension).toBeLessThanOrEqual(THUMB.pressureCap + 0.01);
    expect(d2.thumbs[1].pressAt).toBeNull();
  });

  it('a press resets the own tension bar', () => {
    const d = fightingDuel({ lined: false });
    d.thumbs[0].tension = 0.9;
    d.press(0);
    expect(d.thumbs[0].tension).toBe(0);
  });

  it('a lag-compensated press counts from when it really happened', () => {
    const d = fightingDuel();
    d.press(0);
    run(d, 0.3);
    // arrives late, but happened 0.1 s ago: still inside the window
    expect(d.press(1, 0.1)).toBe(true);
    expect(d.thumbs[1].pressAt).toBeCloseTo(d.clock - 0.1, 5);
    const ev = run(d, 0.2);
    expect(ev.find((e) => e.type === 'pin')).toMatchObject({ p: 1 });
  });

  it('a late-arriving press that really came first is pinned by the other', () => {
    const d = fightingDuel();
    run(d, 0.3);
    d.press(0);
    run(d, THUMB.windup + 0.02); // player 0 has landed
    // player 1 pressed 0.2 s ago (before player 0), the message was slow
    d.press(1, 0.2);
    const ev = [...d.drain(), ...run(d, 0.05)];
    expect(ev.find((e) => e.type === 'pin')).toMatchObject({ p: 0 });
  });

  it('the first to 5 points wins, then rounds stop', () => {
    const d = new Duel({ seed: 3 });
    let wins: DuelEvent[] = [];
    let rounds = 0;
    for (let i = 0; i < 20_000 && d.phase !== 'over'; i++) {
      if (d.phase === 'fight') {
        // player 0 always reacts perfectly to player 1's strikes (lined up)
        const t1 = d.thumbs[1];
        if (t1.pressAt !== null && d.clock - t1.pressAt > 0.2 && d.canStrike(0)) {
          d.thumbs[0].swaySpeed = 0;
          d.thumbs[0].swayPhase = 0;
          t1.pressX = d.thumbX(0);
          d.press(0);
        }
      }
      d.update(STEP);
      const ev = d.drain();
      rounds += ev.filter((e) => e.type === 'round').length;
      wins = wins.concat(ev.filter((e) => e.type === 'win'));
    }
    expect(d.phase).toBe('over');
    expect(wins).toHaveLength(1);
    expect(Math.max(...d.score)).toBe(THUMB.winScore);
    expect(d.winner).toBe(d.score[0] === 5 ? 0 : 1);
    expect(rounds).toBeGreaterThanOrEqual(5);
    const before = d.clock;
    run(d, 3);
    expect(d.phase).toBe('over');
    expect(d.clock).toBeGreaterThan(before);
    d.restart();
    expect(d.score).toEqual([0, 0]);
    expect(d.phase).toBe('countdown');
  });

  it('every round starts with different, limited tension and sway', () => {
    const d = new Duel({ seed: 11 });
    for (const th of d.thumbs) {
      expect(th.tension).toBeGreaterThanOrEqual(0);
      expect(th.tension).toBeLessThanOrEqual(THUMB.tensionStartMax);
      for (let t = 0; t < 5; t += 0.1) {
        expect(Math.abs(swayAt(th, t) - THUMB.centerX)).toBeLessThanOrEqual(THUMB.swayAmp + 0.01);
      }
    }
  });

  it('a guest copy never decides points by itself', () => {
    const d = new Duel({ authority: false });
    expect(d.phase).toBe('countdown');
    d.startRound(42, 1, [0, 0]);
    run(d, THUMB.countdownStep * 3 + 0.05);
    expect(d.phase).toBe('fight');
    d.thumbs[0].swaySpeed = d.thumbs[1].swaySpeed = 0;
    d.thumbs[0].swayPhase = d.thumbs[1].swayPhase = 0;
    d.press(0);
    run(d, 0.25);
    d.press(1);
    const ev = run(d, THUMB.tensionTime + 0.5);
    expect(ev.some((e) => e.type === 'pin' || e.type === 'clash')).toBe(false);
    expect(ev.some((e) => e.type === 'strike' && e.auto)).toBe(false);
    d.forcePoint(1, [0, 1], 225);
    expect(d.phase).toBe('point');
    expect(d.score).toEqual([0, 1]);
  });
});
