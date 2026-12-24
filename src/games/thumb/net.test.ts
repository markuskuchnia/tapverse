/** The online protocol with an in-memory network (never the real one). */
import { describe, expect, it } from 'vitest';
import { NET, THUMB } from './config';
import {
  GuestSession,
  HostSession,
  fakeProvider,
  fakeTransportPair,
  isValidCode,
  makeCode,
  parseMsg,
  peerId,
  type Transport,
} from './net';

const STEP = 1 / 120;

function connect(seed = 5) {
  const pair = fakeTransportPair();
  const host = new HostSession(pair.a, 'gold', seed);
  const guest = new GuestSession(pair.b, 'alien');
  return { pair, host, guest };
}

/** Runs both sides; messages arrive every `latencySteps` steps. */
function pump(c: ReturnType<typeof connect>, seconds: number, latencySteps = 4, each?: () => void): void {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    each?.();
    c.host.update(STEP);
    c.guest.update(STEP);
    if (i % latencySteps === 0) c.pair.flush();
  }
}

function untilFight(c: ReturnType<typeof connect>): void {
  for (let i = 0; i < 2000 && (c.host.duel.phase !== 'fight' || c.guest.duel.phase !== 'fight'); i++) pump(c, STEP, 1);
  // line the thumbs up so that a pin is possible
  for (const d of [c.host.duel, c.guest.duel]) {
    for (const th of d.thumbs) {
      th.swaySpeed = 0;
      th.swayPhase = 0;
      th.tension = 0;
    }
  }
}

describe('Daumen-Duell online protocol', () => {
  it('codes have 5 digits and become PeerJS ids', () => {
    for (let i = 0; i < 200; i++) expect(isValidCode(makeCode())).toBe(true);
    expect(makeCode(() => 0)).toBe('10000');
    expect(makeCode(() => 0.99999)).toBe('99999');
    expect(isValidCode('01234')).toBe(false);
    expect(isValidCode('1234')).toBe(false);
    expect(peerId('12345')).toBe('tapverse-thumb-12345');
  });

  it('accepts only well-formed messages', () => {
    expect(parseMsg('nonsense')).toBeNull();
    expect(parseMsg({ k: 'press' })).toEqual({ k: 'press' });
    expect(parseMsg(JSON.stringify({ k: 'press' }))).toEqual({ k: 'press' });
    expect(parseMsg({ k: 'strike', p: 2, at: 1 })).toBeNull();
    expect(parseMsg({ k: 'point', p: 1, x: 3, score: [1] })).toBeNull();
    expect(parseMsg({ k: 'sync', clock: 1, th: [[null, 0, 0.5, 0], [2, 0, 0.1, 1]] })).not.toBeNull();
    expect(parseMsg({ k: 'sync', clock: 1, th: [[null, 0, 0.5, 0]] })).toBeNull();
    expect(parseMsg({ k: 'hello', skin: 'x'.repeat(100), v: 1 })).toMatchObject({ skin: 'x'.repeat(40) });
    expect(parseMsg(null)).toBeNull();
    expect(parseMsg({ k: 'evil' })).toBeNull();
  });

  it('both say hello, see each other\'s design, and the host starts the first round', () => {
    const c = connect();
    expect(c.host.status).toBe('hello');
    pump(c, 0.1);
    expect(c.host.status).toBe('playing');
    expect(c.guest.status).toBe('playing');
    expect(c.host.friendSkin).toBe('alien');
    expect(c.guest.friendSkin).toBe('gold');
    expect(c.guest.duel.round).toBe(1);
    untilFight(c);
    expect(c.guest.duel.phase).toBe('fight');
    // both copies sway the same way (same round seed)
    expect(Math.abs(c.guest.duel.clock - c.host.duel.clock)).toBeLessThan(0.15);
  });

  it('the guest pins the host: the host decides, the guest gets the point', () => {
    const c = connect();
    untilFight(c);
    c.host.press();
    let pressed = false;
    const start = c.host.duel.clock;
    pump(c, 0.8, 4, () => {
      // the guest sees the strike and reacts after 0.25 s of its own time
      if (!pressed && c.guest.duel.thumbs[0].pressAt !== null && c.guest.duel.clock - start > 0.25) {
        pressed = true;
        c.guest.press();
      }
    });
    expect(pressed).toBe(true);
    expect(c.host.duel.score).toEqual([0, 1]);
    expect(c.guest.duel.score).toEqual([0, 1]);
    expect(c.guest.duel.phase).toBe('point');
    expect(c.guest.duel.lastPin?.p).toBe(1);
  });

  it('the host pins the guest', () => {
    const c = connect();
    untilFight(c);
    c.guest.press();
    pump(c, 0.12);
    expect(c.host.duel.thumbs[1].pressAt).not.toBeNull();
    pump(c, 0.15);
    c.host.press();
    pump(c, 0.5);
    expect(c.host.duel.score).toEqual([1, 0]);
    expect(c.guest.duel.score).toEqual([1, 0]);
  });

  it('a clash on the host is shown on the guest', () => {
    const c = connect();
    untilFight(c);
    c.host.press();
    c.guest.press();
    let clashes = 0;
    pump(c, 0.4, 4, () => {
      clashes += c.guest.duel.drain().filter((e) => e.type === 'clash').length;
    });
    expect(c.host.duel.score).toEqual([0, 0]);
    expect(clashes).toBe(1);
  });

  it('a whole match over the network ends with the same result on both sides', () => {
    const c = connect(77);
    pump(c, 0.1);
    let t = 0;
    let nextGuestPress = 0;
    while (c.host.duel.phase !== 'over' && t < 240) {
      pump(c, 0.1, 3, () => {
        // the guest reacts to every host strike, the host never reacts: the guest wins
        const d = c.guest.duel;
        const opp = d.thumbs[0];
        if (d.phase === 'fight' && opp.pressAt !== null && d.clock - opp.pressAt > 0.22 && d.clock > nextGuestPress) {
          d.thumbs[1].swaySpeed = 0;
          d.thumbs[1].swayPhase = 0;
          c.host.duel.thumbs[1].swaySpeed = 0;
          c.host.duel.thumbs[1].swayPhase = 0;
          c.host.duel.thumbs[0].pressX = c.host.duel.thumbX(1);
          c.guest.press();
          nextGuestPress = d.clock + 1;
        }
      });
      t += 0.1;
    }
    pump(c, 0.3);
    expect(c.host.duel.phase).toBe('over');
    expect(c.guest.duel.phase).toBe('over');
    expect(c.guest.duel.winner).toBe(c.host.duel.winner);
    expect(c.guest.duel.score).toEqual(c.host.duel.score);
    expect(Math.max(...c.host.duel.score)).toBe(THUMB.winScore);
  });

  it('rematch only when both want it', () => {
    const c = connect();
    pump(c, 0.1);
    c.host.duel.forceOver(0, [5, 2]);
    c.guest.duel.forceOver(0, [5, 2]);
    c.guest.requestRematch();
    pump(c, 0.1);
    expect(c.host.friendWantsRematch).toBe(true);
    expect(c.host.duel.phase).toBe('over');
    c.host.requestRematch();
    pump(c, 0.1);
    expect(c.host.duel.phase).toBe('countdown');
    expect(c.host.duel.score).toEqual([0, 0]);
    expect(c.guest.duel.phase).toBe('countdown');
    expect(c.guest.duel.score).toEqual([0, 0]);
    expect(c.guest.wantRematch).toBe(false);
    expect(c.host.wantRematch).toBe(false);
  });

  it('notices when the friend leaves or the connection breaks', () => {
    const c = connect();
    pump(c, 0.2);
    c.guest.leave();
    pump(c, 0.1);
    expect(c.host.status).toBe('left');
    expect(c.guest.status).toBe('left');

    const d = connect();
    pump(d, 0.2);
    d.pair.a.close();
    expect(d.guest.status).toBe('left');

    const e = connect();
    pump(e, 0.2);
    e.pair.cut();
    pump(e, NET.silenceTimeout + 0.5);
    expect(e.host.status).toBe('lost');
    expect(e.guest.status).toBe('lost');

    // nobody answers at all
    const lonely = fakeTransportPair();
    const host = new HostSession(lonely.a, 'classic');
    for (let i = 0; i < (NET.silenceTimeout + 1) / STEP; i++) host.update(STEP);
    expect(host.status).toBe('lost');
  });

  it('a press after leaving is ignored and sends nothing', () => {
    const c = connect();
    pump(c, 0.2);
    c.guest.leave();
    const sent: unknown[] = [];
    const t = c.pair.b as Transport;
    const orig = t.send.bind(t);
    t.send = (m) => {
      sent.push(m);
      orig(m);
    };
    c.guest.press();
    expect(sent).toEqual([]);
  });

  it('the fake provider: codes, wrong codes, taken codes', () => {
    const net = fakeProvider();
    const log: string[] = [];
    net.host('12345', { onReady: () => log.push('ready'), onGuest: () => log.push('guest'), onError: (e) => log.push(e) });
    net.host('12345', { onReady: () => log.push('ready2'), onGuest: () => undefined, onError: (e) => log.push(`2:${e}`) });
    net.join('99999', { onConnected: () => log.push('connected?'), onError: (e) => log.push(e) });
    net.join('12345', { onConnected: () => log.push('connected'), onError: (e) => log.push(e) });
    expect(log).toEqual(['ready', '2:taken', 'not-found', 'guest', 'connected']);
  });
});
