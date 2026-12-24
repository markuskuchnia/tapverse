/**
 * Online mode without a server of our own: two devices talk directly (PeerJS in peer.ts).
 * Everything here works with a small Transport interface, so the tests can use an
 * in-memory transport instead of the real network.
 *
 * The host (player 0) is the referee: it runs the real duel. The guest (player 1) sends
 * its presses; the host moves them back by the travel time, decides pins and clashes and
 * sends strikes, results and the thumb state back. The guest runs a copy for smooth pictures.
 */
import { NET, PEER_PREFIX, THUMB } from './config';
import { Duel, type DuelEvent, type Player } from './logic';

// ------------------------------------------------------------------ transport

export interface Transport {
  send(msg: NetMsg): void;
  /** Set by the session. */
  onMessage: ((msg: NetMsg) => void) | null;
  onClose: (() => void) | null;
  close(): void;
}

/** Something that can be stopped (a waiting host, a connecting guest, an open peer). */
export interface Closable {
  close(): void;
}

export type HostError = 'network' | 'taken' | 'other';
export type JoinError = 'not-found' | 'network' | 'timeout' | 'other';

/** Creates and joins games by code. peer.ts has the real one, tests use a fake. */
export interface NetProvider {
  host(
    code: string,
    handlers: { onReady(): void; onGuest(t: Transport): void; onError(e: HostError): void },
  ): Closable;
  join(code: string, handlers: { onConnected(t: Transport): void; onError(e: JoinError): void }): Closable;
}

export function peerId(code: string): string {
  return PEER_PREFIX + code;
}

/** A 5-digit code (10000..99999). */
export function makeCode(rand: () => number = Math.random): string {
  return String(10000 + Math.floor(rand() * 90000));
}

export function isValidCode(code: string): boolean {
  return /^[1-9][0-9]{4}$/.test(code);
}

// ------------------------------------------------------------------ messages

type ThumbSync = [pressAt: number | null, stunUntil: number, tension: number, auto: 0 | 1];

export type NetMsg =
  | { k: 'hello'; skin: string; v: number }
  | { k: 'ping'; t: number }
  | { k: 'pong'; t: number }
  | { k: 'press' }
  | { k: 'strike'; p: Player; at: number; auto: boolean }
  | { k: 'round'; seed: number; round: number; score: [number, number]; clock: number }
  | { k: 'clash'; clock: number }
  | { k: 'point'; p: Player; x: number; score: [number, number] }
  | { k: 'over'; p: Player; score: [number, number] }
  | { k: 'sync'; clock: number; th: [ThumbSync, ThumbSync] }
  | { k: 'rematch' }
  | { k: 'bye' };

const PROTOCOL = 1;

/** Accepts only well-formed messages (the other side could send anything). */
export function parseMsg(raw: unknown): NetMsg | null {
  let o: unknown = raw;
  if (typeof raw === 'string') {
    try {
      o = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (typeof o !== 'object' || o === null) return null;
  const m = o as Record<string, unknown>;
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  const player = (v: unknown): v is Player => v === 0 || v === 1;
  const score = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && num(v[0]) && num(v[1]);
  switch (m.k) {
    case 'hello':
      return typeof m.skin === 'string' && num(m.v) ? { k: 'hello', skin: m.skin.slice(0, 40), v: m.v } : null;
    case 'ping':
    case 'pong':
      return num(m.t) ? { k: m.k, t: m.t } : null;
    case 'press':
    case 'rematch':
    case 'bye':
      return { k: m.k };
    case 'strike':
      return player(m.p) && num(m.at) ? { k: 'strike', p: m.p, at: m.at, auto: m.auto === true } : null;
    case 'round':
      return num(m.seed) && num(m.round) && score(m.score) && num(m.clock)
        ? { k: 'round', seed: m.seed, round: m.round, score: m.score, clock: m.clock }
        : null;
    case 'clash':
      return num(m.clock) ? { k: 'clash', clock: m.clock } : null;
    case 'point':
      return player(m.p) && num(m.x) && score(m.score) ? { k: 'point', p: m.p, x: m.x, score: m.score } : null;
    case 'over':
      return player(m.p) && score(m.score) ? { k: 'over', p: m.p, score: m.score } : null;
    case 'sync': {
      const th = m.th;
      const okThumb = (t: unknown): t is ThumbSync =>
        Array.isArray(t) && t.length === 4 && (t[0] === null || num(t[0])) && num(t[1]) && num(t[2]) && (t[3] === 0 || t[3] === 1);
      return num(m.clock) && Array.isArray(th) && th.length === 2 && okThumb(th[0]) && okThumb(th[1])
        ? { k: 'sync', clock: m.clock, th: [th[0], th[1]] }
        : null;
    }
    default:
      return null;
  }
}

// ------------------------------------------------------------------ sessions

export type SessionStatus = 'hello' | 'playing' | 'left' | 'lost';

/** What both sides have in common: hello, ping, timeouts, rematch, leaving. */
abstract class Session {
  readonly duel: Duel;
  readonly me: Player;
  status: SessionStatus = 'hello';
  /** Design of the friend (from its hello). */
  friendSkin = 'classic';
  /** Seconds a message needs to travel one way (estimate). */
  oneWay = 0.05;
  wantRematch = false;
  friendWantsRematch = false;
  protected time = 0;
  private lastHeard = 0;
  private pingTimer = 0;
  protected readonly transport: Transport;

  constructor(transport: Transport, duel: Duel, me: Player, mySkin: string) {
    this.transport = transport;
    this.duel = duel;
    this.me = me;
    transport.onMessage = (raw) => {
      const msg = parseMsg(raw);
      if (!msg) return;
      this.lastHeard = this.time;
      this.handle(msg);
    };
    transport.onClose = () => {
      if (this.status === 'hello' || this.status === 'playing') this.status = 'left';
    };
    this.send({ k: 'hello', skin: mySkin, v: PROTOCOL });
  }

  get active(): boolean {
    return this.status === 'hello' || this.status === 'playing';
  }

  protected send(msg: NetMsg): void {
    if (!this.active) return;
    try {
      this.transport.send(msg);
    } catch {
      this.status = 'lost';
    }
  }

  private handle(msg: NetMsg): void {
    switch (msg.k) {
      case 'hello':
        this.friendSkin = msg.skin;
        if (this.status === 'hello') {
          this.status = 'playing';
          this.onFriendArrived();
        }
        return;
      case 'ping':
        this.send({ k: 'pong', t: msg.t });
        return;
      case 'pong': {
        const rtt = Math.max(0, this.time - msg.t);
        this.oneWay = this.oneWay * 0.7 + (rtt / 2) * 0.3;
        return;
      }
      case 'bye':
        this.status = 'left';
        this.transport.close();
        return;
      case 'rematch':
        this.friendWantsRematch = true;
        this.checkRematch();
        return;
      default:
        this.onGameMessage(msg);
    }
  }

  /** Runs the connection and (while playing) the duel. */
  update(dt: number): void {
    this.time += dt;
    if (!this.active) return;
    if (this.status === 'playing') this.duel.update(dt);
    this.pingTimer -= dt;
    if (this.pingTimer <= 0) {
      this.pingTimer = NET.pingEvery;
      this.send({ k: 'ping', t: this.time });
    }
    if (this.time - this.lastHeard > NET.silenceTimeout) {
      this.status = 'lost';
      this.transport.close();
    }
  }

  /** "Nochmal?": the match restarts once both want it. */
  requestRematch(): void {
    if (this.wantRematch || this.duel.phase !== 'over') return;
    this.wantRematch = true;
    this.send({ k: 'rematch' });
    this.checkRematch();
  }

  /** Leaving: tell the friend and close the connection. */
  leave(): void {
    this.send({ k: 'bye' });
    if (this.active) this.status = 'left';
    this.transport.close();
  }

  abstract press(): void;
  protected abstract onFriendArrived(): void;
  protected abstract onGameMessage(msg: NetMsg): void;
  protected abstract checkRematch(): void;
}

/** The referee side (player 0). Its duel decides everything. */
export class HostSession extends Session {
  private syncTimer = 0;

  constructor(transport: Transport, mySkin: string, seed?: number) {
    // the duel waits (no authority start) until the friend said hello
    super(transport, new Duel({ seed }), 0, mySkin);
    this.duel.listen((e) => this.forward(e));
  }

  protected onFriendArrived(): void {
    this.duel.restart();
  }

  private forward(e: DuelEvent): void {
    const d = this.duel;
    switch (e.type) {
      case 'round':
        this.send({ k: 'round', seed: e.seed, round: e.round, score: [d.score[0], d.score[1]], clock: d.clock });
        break;
      case 'strike':
        this.send({ k: 'strike', p: e.p, at: e.at, auto: e.auto });
        break;
      case 'clash':
        this.send({ k: 'clash', clock: d.clock });
        break;
      case 'pin':
        this.send({ k: 'point', p: e.p, x: e.x, score: [d.score[0], d.score[1]] });
        break;
      case 'win':
        this.send({ k: 'over', p: e.p, score: [d.score[0], d.score[1]] });
        break;
      default:
        break;
    }
  }

  press(): void {
    if (this.status === 'playing') this.duel.press(0);
  }

  protected onGameMessage(msg: NetMsg): void {
    if (msg.k === 'press' && this.status === 'playing') {
      this.duel.press(1, Math.min(THUMB.maxLagComp, this.oneWay));
    }
  }

  protected checkRematch(): void {
    if (this.wantRematch && this.friendWantsRematch && this.duel.phase === 'over') {
      this.wantRematch = false;
      this.friendWantsRematch = false;
      this.duel.restart();
    }
  }

  /** The host's duel only runs once the friend is there. */
  get ready(): boolean {
    return this.status === 'playing';
  }

  update(dt: number): void {
    super.update(dt);
    if (this.status !== 'playing') return;
    this.syncTimer -= dt;
    if (this.syncTimer <= 0) {
      this.syncTimer = NET.syncEvery;
      const th = this.duel.thumbs.map(
        (t): ThumbSync => [t.pressAt, t.stunUntil, Math.round(t.tension * 1000) / 1000, t.auto ? 1 : 0],
      ) as [ThumbSync, ThumbSync];
      this.send({ k: 'sync', clock: this.duel.clock, th });
    }
  }
}

/** The friend's side (player 1): shows a copy of the duel, the host decides. */
export class GuestSession extends Session {
  /** Time of the last own press that the host has not confirmed yet. */
  private pendingPress: number | null = null;

  constructor(transport: Transport, mySkin: string) {
    super(transport, new Duel({ authority: false }), 1, mySkin);
  }

  protected onFriendArrived(): void {
    // the host starts the round
  }

  /** Own press: shown at once, the host decides whether it counts. */
  press(): void {
    if (this.status !== 'playing') return;
    if (this.duel.canStrike(1)) {
      this.duel.press(1);
      this.pendingPress = this.duel.clock;
    }
    this.send({ k: 'press' });
  }

  protected checkRematch(): void {
    // the host restarts the match and sends round 1, which resets the flags
  }

  private hostClock(clock: number): number {
    return clock + this.oneWay;
  }

  protected onGameMessage(msg: NetMsg): void {
    const d = this.duel;
    switch (msg.k) {
      case 'round':
        d.clock = this.hostClock(msg.clock);
        d.startRound(msg.seed, msg.round, msg.score);
        this.pendingPress = null;
        if (msg.round === 1) {
          this.wantRematch = false;
          this.friendWantsRematch = false;
        }
        break;
      case 'strike':
        if (msg.p === 1) this.pendingPress = null;
        d.applyStrike(msg.p, msg.at, msg.auto);
        break;
      case 'clash':
        d.forceClash();
        break;
      case 'point':
        d.forcePoint(msg.p, msg.score, msg.x);
        break;
      case 'over':
        d.forceOver(msg.p, msg.score);
        break;
      case 'sync':
        this.applySync(msg);
        break;
      default:
        break;
    }
  }

  private applySync(msg: Extract<NetMsg, { k: 'sync' }>): void {
    const d = this.duel;
    const target = this.hostClock(msg.clock);
    const diff = target - d.clock;
    d.clock += Math.abs(diff) > 0.25 ? diff : diff * 0.2;
    msg.th.forEach(([pressAt, stunUntil, tension, auto], i) => {
      const p = i as Player;
      const th = d.thumbs[p];
      th.tension = tension;
      th.stunUntil = stunUntil;
      if (pressAt === null) {
        // an own press the host has not seen yet stays for a moment
        const waiting = p === 1 && this.pendingPress !== null && d.clock - this.pendingPress < this.oneWay * 2 + 0.25;
        if (!waiting && th.pressAt !== null) {
          th.pressAt = null;
          th.landed = false;
        }
      } else if (th.pressAt === null || Math.abs(th.pressAt - pressAt) > 0.02) {
        d.applyStrike(p, pressAt, auto === 1);
      }
    });
  }
}

// ------------------------------------------------------------------ fake network for tests

/**
 * A transport that keeps incoming messages until the session listens (the first hello
 * can arrive before the session exists).
 */
export class InboxTransport implements Transport {
  onClose: (() => void) | null = null;
  private inbox: NetMsg[] = [];
  private handler: ((msg: NetMsg) => void) | null = null;
  private readonly sendFn: (msg: NetMsg) => void;
  private readonly closeFn: () => void;

  constructor(sendFn: (msg: NetMsg) => void, closeFn: () => void) {
    this.sendFn = sendFn;
    this.closeFn = closeFn;
  }

  get onMessage(): ((msg: NetMsg) => void) | null {
    return this.handler;
  }

  set onMessage(fn: ((msg: NetMsg) => void) | null) {
    this.handler = fn;
    if (!fn) return;
    const list = this.inbox;
    this.inbox = [];
    for (const m of list) fn(m);
  }

  /** Called by the network layer for every incoming message. */
  receive(msg: NetMsg): void {
    if (this.handler) this.handler(msg);
    else this.inbox.push(msg);
  }

  send(msg: NetMsg): void {
    this.sendFn(msg);
  }

  close(): void {
    this.closeFn();
  }
}

/** Two connected in-memory transports. Messages are delivered when flush() is called (or at once). */
export function fakeTransportPair(opts: { instant?: boolean } = {}): {
  a: InboxTransport;
  b: InboxTransport;
  flush(): void;
  /** Simulates a broken line: nothing arrives any more, nobody is told. */
  cut(): void;
} {
  const queue: { to: () => InboxTransport; msg: string }[] = [];
  let open = true;
  const flush = (): void => {
    while (queue.length) {
      const q = queue.shift()!;
      // through JSON like the real network
      q.to().receive(JSON.parse(q.msg) as NetMsg);
    }
  };
  const close = (): void => {
    if (!open) return;
    open = false;
    queue.length = 0;
    a.onClose?.();
    b.onClose?.();
  };
  const sender = (to: () => InboxTransport) => (msg: NetMsg) => {
    if (!open) return;
    queue.push({ to, msg: JSON.stringify(msg) });
    if (opts.instant) flush();
  };
  const a: InboxTransport = new InboxTransport(sender(() => b), close);
  const b: InboxTransport = new InboxTransport(sender(() => a), close);
  return {
    a,
    b,
    flush,
    cut() {
      open = false;
      queue.length = 0;
    },
  };
}

/** An in-memory NetProvider: codes are registered in a map. */
export function fakeProvider(): NetProvider & { hosts: Map<string, (t: Transport) => void> } {
  const hosts = new Map<string, (t: Transport) => void>();
  return {
    hosts,
    host(code, h) {
      if (hosts.has(code)) {
        h.onError('taken');
        return { close: () => undefined };
      }
      hosts.set(code, h.onGuest);
      h.onReady();
      return { close: () => hosts.delete(code) };
    },
    join(code, h) {
      const onGuest = hosts.get(code);
      if (!onGuest) {
        h.onError('not-found');
        return { close: () => undefined };
      }
      const pair = fakeTransportPair({ instant: true });
      onGuest(pair.a);
      h.onConnected(pair.b);
      return { close: () => pair.b.close() };
    },
  };
}
