/**
 * Beat Rush rules as pure functions: movement, jumping, flying, collisions.
 * Coordinates: x to the right, y UP, 0 = top of the ground. The player is a square of
 * one block; x is its center, y its bottom edge.
 */
import type { GameSave } from '../../core/storage';
import { BEAT, REWARDS, STEP, type BeatConfig } from './config';

/**
 * cube: tap/hold = jump. jet: hold = rise. arrow ("Pfeil"): hold = diagonally up, release =
 * diagonally down. ball ("Kugel"): tap = turn gravity around. flap ("Flügel"): tap = wing beat.
 */
export type Mode = 'cube' | 'jet' | 'arrow' | 'ball' | 'flap';
/** 1 = normal (falls down), -1 = upside down (falls up). */
export type Grav = 1 | -1;

/** Solid block. Landing on top is fine, running into the side is a crash. */
export interface BlockObj {
  kind: 'block';
  x: number;
  y: number;
  w: number;
  h: number;
  /** Only for drawing: part of a sloped corridor wall (1 = standing on the floor, -1 = hanging from the ceiling). */
  wall?: Grav;
}

/** Spike: x = left edge, y = base line. dir 1 points up, -1 hangs down. size 1 or 0.5. */
export interface SpikeObj {
  kind: 'spike';
  x: number;
  y: number;
  dir: Grav;
  size: number;
}

/** Spinning saw blade, x/y = center. */
export interface SawObj {
  kind: 'saw';
  x: number;
  y: number;
  r: number;
}

/** Jump pad lying on a surface: x = left edge, y = surface. dir -1 = on a ceiling. */
export interface PadObj {
  kind: 'pad';
  x: number;
  y: number;
  dir: Grav;
}

/** Jump ring floating in the air, x/y = center. */
export interface RingObj {
  kind: 'ring';
  x: number;
  y: number;
}

/** Portal: crossing its x changes mode, gravity and/or the roof. y = center for drawing. */
export interface PortalObj {
  kind: 'portal';
  x: number;
  y: number;
  mode?: Mode;
  grav?: Grav;
  /** Height of the ceiling from here on; null = open sky. Undefined = unchanged. */
  roof?: number | null;
  /** Speed portal: factor on the level speed from here on (see BEAT.speeds). */
  speed?: number;
}

/**
 * Drum wall ("Trommelwand"): the player stops in front of it (the music keeps going) and
 * must tap `taps` times within `seconds`. Then the wall breaks and the run goes on at the
 * next beat. Too slow = crash. x = left face of the wall, y = surface the player stands on.
 */
export interface GateObj {
  kind: 'gate';
  x: number;
  y: number;
  taps: number;
  seconds: number;
}

/** Secret coin, x/y = center. index 0..2. */
export interface CoinObj {
  kind: 'coin';
  x: number;
  y: number;
  index: number;
}

export type LevelObj = BlockObj | SpikeObj | SawObj | PadObj | RingObj | PortalObj | CoinObj | GateObj;

/** What the simulation needs to know about a level. */
export interface LevelData {
  bpm: number;
  /** Pixels per second. */
  speed: number;
  /** x of the finish line. */
  length: number;
  objects: LevelObj[];
}

export interface RunState {
  /** Seconds since the attempt started (= since the music started). */
  time: number;
  x: number;
  y: number;
  vy: number;
  mode: Mode;
  grav: Grav;
  roof: number | null;
  onGround: boolean;
  /** Time left of the last press (see BEAT.pressBuffer). */
  buffer: number;
  /** Time left to still jump after running off an edge (see BEAT.coyoteTime). */
  coyote: number;
  /** Indices (into level.objects) of used pads and rings. */
  used: number[];
  /** Secret coins collected in this attempt. */
  coins: number[];
  dead: boolean;
  finished: boolean;
  /** Small correction to stay in sync with the music (pixels). */
  shift: number;
  /** Factor on the level speed (speed portals). */
  speedMul: number;
  /** x = anchorX + (time - anchorT) × speed × speedMul + shift. Moves at speed portals and drum walls. */
  anchorX: number;
  anchorT: number;
  /** Standing at a drum wall right now, or null. */
  gate: GateRun | null;
  /** After a drum wall: holding does not count until the button was released once. */
  holdLock: boolean;
}

export interface GateRun {
  /** Index of the wall in level.objects. */
  index: number;
  taps: number;
  /** Time when the player arrived at the wall. */
  start: number;
  /** Time when the wall broke, -1 while still tapping. */
  broke: number;
  /** Time when the run goes on (the next beat after breaking). */
  resume: number;
}

export interface StepInput {
  /** Button is held down. */
  hold: boolean;
  /** Button went down in this step. */
  press: boolean;
}

export type RunEvent =
  | { type: 'jump' }
  | { type: 'land'; speed: number }
  | { type: 'pad'; x: number; y: number }
  | { type: 'ring'; x: number; y: number }
  | { type: 'portal'; portal: PortalObj }
  | { type: 'coin'; index: number; x: number; y: number }
  | { type: 'flip' }
  | { type: 'flap' }
  | { type: 'gate'; gate: GateObj }
  | { type: 'gateTap'; taps: number; need: number }
  | { type: 'gateBreak'; gate: GateObj }
  | { type: 'gateGo' }
  | { type: 'death'; cause?: 'gate' }
  | { type: 'finish' };

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function newRun(): RunState {
  return {
    time: 0,
    x: 0,
    y: 0,
    vy: 0,
    mode: 'cube',
    grav: 1,
    roof: null,
    onGround: true,
    buffer: 0,
    coyote: 0,
    used: [],
    coins: [],
    dead: false,
    finished: false,
    shift: 0,
    speedMul: 1,
    anchorX: 0,
    anchorT: 0,
    gate: null,
    holdLock: false,
  };
}

export function cloneRun(s: RunState): RunState {
  return { ...s, used: [...s.used], coins: [...s.coins], gate: s.gate ? { ...s.gate } : null };
}

/** Where the player would be at a time, with the current speed (ignores portals ahead). */
export function expectedX(s: RunState, level: LevelData, time: number): number {
  return s.anchorX + (time - s.anchorT) * level.speed * s.speedMul;
}

/** Modes that fly freely (no jumping, block edges are slid along). */
export function isFlyer(mode: Mode): boolean {
  return mode === 'jet' || mode === 'flap';
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function playerRect(s: Pick<RunState, 'x' | 'y'>, inset = 0, cfg: BeatConfig = BEAT): Rect {
  const size = cfg.block - inset * 2;
  return { x: s.x - size / 2, y: s.y + inset, w: size, h: size };
}

/** The deadly part of a spike: a narrow box around the middle of the triangle (smaller than the drawing). */
export function spikeRect(o: SpikeObj, cfg: BeatConfig = BEAT, hitW = cfg.spikeHitW, hitH = cfg.spikeHitH): Rect {
  const h = cfg.block * o.size * hitH;
  const w = cfg.block * hitW;
  return { x: o.x + (cfg.block - w) / 2, y: o.dir === 1 ? o.y : o.y - h, w, h };
}

export function padRect(o: PadObj, cfg: BeatConfig = BEAT): Rect {
  const h = cfg.block * 0.3;
  return { x: o.x + 2, y: o.dir === 1 ? o.y : o.y - h, w: cfg.block - 4, h };
}

/** Distance from a point to a rectangle (0 inside). */
export function distToRect(px: number, py: number, r: Rect): number {
  const dx = Math.max(r.x - px, 0, px - (r.x + r.w));
  const dy = Math.max(r.y - py, 0, py - (r.y + r.h));
  return Math.hypot(dx, dy);
}

export function sawHits(o: SawObj, me: Rect, cfg: BeatConfig = BEAT): boolean {
  return distToRect(o.x, o.y, me) < o.r * cfg.sawHit;
}

/** Left and right end of an object, for quick range checks and drawing. */
export function objectSpan(o: LevelObj, cfg: BeatConfig = BEAT): [number, number] {
  switch (o.kind) {
    case 'block':
      return [o.x, o.x + o.w];
    case 'spike':
    case 'pad':
      return [o.x, o.x + cfg.block];
    case 'saw':
      return [o.x - o.r, o.x + o.r];
    case 'ring':
      return [o.x - cfg.ringRadius, o.x + cfg.ringRadius];
    case 'coin':
      return [o.x - cfg.coinRadius, o.x + cfg.coinRadius];
    case 'portal':
      return [o.x - 20, o.x + 20];
    case 'gate':
      return [o.x - 8, o.x + cfg.block * 2];
  }
}

/** Progress in percent (0..100) for a player position. */
export function progressPercent(x: number, length: number): number {
  return Math.max(0, Math.min(100, Math.floor((x / length) * 100)));
}

/** Beat number (from the music start) for a time in seconds. */
export function beatAt(time: number, bpm: number): number {
  return (time * bpm) / 60;
}

// ------------------------------------------------------------------ spatial index

const BUCKET = 256;

interface ObjectIndex {
  count: number;
  buckets: Map<number, number[]>;
  mark: Uint32Array;
  stamp: number;
}

const indexCache = new WeakMap<LevelObj[], ObjectIndex>();

/** Indices of all objects that may touch the x-range [x0, x1]. Rebuilt when objects are added. */
export function objectsNear(level: LevelData, x0: number, x1: number, cfg: BeatConfig = BEAT): number[] {
  const objects = level.objects;
  let idx = indexCache.get(objects);
  if (!idx || idx.count !== objects.length) {
    const buckets = new Map<number, number[]>();
    objects.forEach((o, i) => {
      const [l, r] = objectSpan(o, cfg);
      for (let b = Math.floor(l / BUCKET); b <= Math.floor(r / BUCKET); b++) {
        const list = buckets.get(b);
        if (list) list.push(i);
        else buckets.set(b, [i]);
      }
    });
    idx = { count: objects.length, buckets, mark: new Uint32Array(objects.length), stamp: 0 };
    indexCache.set(objects, idx);
  }
  idx.stamp++;
  const out: number[] = [];
  for (let b = Math.floor(x0 / BUCKET); b <= Math.floor(x1 / BUCKET); b++) {
    const list = idx.buckets.get(b);
    if (!list) continue;
    for (const i of list) {
      if (idx.mark[i] === idx.stamp) continue;
      idx.mark[i] = idx.stamp;
      out.push(i);
    }
  }
  out.sort((a, b) => a - b);
  return out;
}

/** Moves the reference point of the position (speed portals, drum walls). */
function reanchor(s: RunState, x: number, t: number): void {
  s.anchorX = x;
  s.anchorT = t;
  s.shift = 0;
}

/** One step while standing at a drum wall: count taps, break the wall, go on at the next beat. */
function stepGate(level: LevelData, s: RunState, input: StepInput, events: RunEvent[]): void {
  const g = s.gate!;
  const wall = level.objects[g.index] as GateObj;
  if (g.broke < 0) {
    if (input.press) {
      g.taps += 1;
      events.push({ type: 'gateTap', taps: g.taps, need: wall.taps });
    }
    if (g.taps >= wall.taps) {
      g.broke = s.time;
      g.resume = (Math.ceil(beatAt(s.time, level.bpm) - 1e-6) * 60) / level.bpm;
      events.push({ type: 'gateBreak', gate: wall });
    } else if (s.time - g.start >= wall.seconds) {
      s.dead = true;
      events.push({ type: 'death', cause: 'gate' });
      return;
    }
  }
  if (g.broke >= 0 && s.time >= g.resume - 1e-9) {
    s.used.push(g.index);
    s.gate = null;
    reanchor(s, s.x, g.resume);
    s.buffer = 0;
    s.holdLock = input.hold;
    events.push({ type: 'gateGo' });
  }
}

/**
 * One simulation step. Changes s and returns what happened (for sounds and effects).
 * The order matters and is the same in the game and in the tests.
 */
export function stepRun(level: LevelData, s: RunState, input: StepInput, dt = STEP, cfg: BeatConfig = BEAT): RunEvent[] {
  const events: RunEvent[] = [];
  if (s.dead || s.finished) return events;
  const S = cfg.block;
  const prevX = s.x;
  const prevY = s.y;
  const wasOnGround = s.onGround;

  s.time += dt;
  if (input.press) s.buffer = cfg.pressBuffer;
  if (s.holdLock && !input.hold) s.holdLock = false;
  if (s.gate) {
    stepGate(level, s, input, events);
    return events;
  }
  const hold = input.hold && !s.holdLock;
  s.x = s.anchorX + (s.time - s.anchorT) * level.speed * s.speedMul + s.shift;
  const near = objectsNear(level, Math.min(prevX, s.x) - S * 3, Math.max(prevX, s.x) + S * 3, cfg);
  const objects = level.objects;

  // portals: crossing the line is enough
  for (const i of near) {
    const o = objects[i];
    if (o.kind !== 'portal' || !(prevX < o.x && o.x <= s.x)) continue;
    if (o.mode && o.mode !== s.mode) {
      s.mode = o.mode;
      s.vy *= o.mode === 'jet' ? 0.4 : o.mode === 'flap' ? 0.3 : 0.6;
    }
    if (o.grav && o.grav !== s.grav) {
      s.grav = o.grav;
      s.vy *= 0.5;
      s.onGround = false;
      s.coyote = 0;
    }
    if (o.roof !== undefined) s.roof = o.roof;
    if (o.speed !== undefined && o.speed !== s.speedMul) {
      reanchor(s, s.x, s.time);
      s.speedMul = o.speed;
    }
    events.push({ type: 'portal', portal: o });
  }

  // drum walls: stop right in front of one that is still standing
  for (const i of near) {
    const o = objects[i];
    if (o.kind !== 'gate' || s.used.includes(i)) continue;
    const stop = o.x - S / 2;
    if (prevX <= stop + 1e-6 && s.x >= stop - 1e-6) {
      s.x = stop;
      reanchor(s, stop, s.time);
      s.vy = 0;
      s.gate = { index: i, taps: 0, start: s.time, broke: -1, resume: -1 };
      events.push({ type: 'gate', gate: o });
      return events;
    }
  }

  const me = playerRect(s, 0, cfg);

  // jump rings (cube only): a fresh press while touching one
  let ringUsed = false;
  if (s.mode === 'cube' && s.buffer > 0) {
    const g = s.grav;
    near.forEach((i) => {
      const o = objects[i];
      if (ringUsed || o.kind !== 'ring' || s.used.includes(i)) return;
      if (distToRect(o.x, o.y, me) < cfg.ringRadius) {
        s.used.push(i);
        s.vy = cfg.ringVelocity * g;
        s.onGround = false;
        s.buffer = 0;
        s.coyote = 0;
        ringUsed = true;
        events.push({ type: 'ring', x: o.x, y: o.y });
      }
    });
  }

  switch (s.mode) {
    case 'cube': {
      const g = s.grav;
      if (!ringUsed && (s.onGround || s.coyote > 0) && (hold || s.buffer > 0)) {
        s.vy = cfg.jumpVelocity * g;
        s.onGround = false;
        s.buffer = 0;
        s.coyote = 0;
        events.push({ type: 'jump' });
      }
      s.vy -= cfg.gravity * g * dt;
      s.vy = g === 1 ? Math.max(s.vy, -cfg.maxFallSpeed) : Math.min(s.vy, cfg.maxFallSpeed);
      break;
    }
    case 'jet': {
      // turning around uses the stronger brake: the jet floats for a moment instead of overshooting
      const dir = (hold ? 1 : -1) * s.grav;
      const accel = s.vy * dir < 0 ? cfg.jetBrake : cfg.jetAccel;
      s.vy += dir * accel * dt;
      s.vy = Math.max(-cfg.jetMaxSpeed, Math.min(cfg.jetMaxSpeed, s.vy));
      break;
    }
    case 'arrow':
      s.vy = (hold ? 1 : -1) * s.grav * level.speed * s.speedMul * cfg.arrowSlope;
      break;
    case 'ball': {
      if ((s.onGround || s.coyote > 0) && s.buffer > 0) {
        s.grav = s.grav === 1 ? -1 : 1;
        s.vy = -s.grav * cfg.ballPush;
        s.onGround = false;
        s.buffer = 0;
        s.coyote = 0;
        events.push({ type: 'flip' });
      }
      const g = s.grav;
      s.vy -= cfg.ballGravity * g * dt;
      s.vy = g === 1 ? Math.max(s.vy, -cfg.ballMaxFall) : Math.min(s.vy, cfg.ballMaxFall);
      break;
    }
    case 'flap': {
      const g = s.grav;
      if (s.buffer > 0) {
        s.vy = cfg.flapVelocity * g;
        s.onGround = false;
        s.buffer = 0;
        events.push({ type: 'flap' });
      }
      s.vy -= cfg.flapGravity * g * dt;
      s.vy = g === 1 ? Math.max(s.vy, -cfg.flapMaxFall) : Math.min(s.vy, cfg.flapMaxFall);
      break;
    }
  }
  const g = s.grav;
  s.y += s.vy * dt;
  s.buffer = Math.max(0, s.buffer - dt);
  s.onGround = false;

  // blocks, pass 1: land on top (or for flyers: slide along the underside). The arrow never lands.
  const mode = s.mode;
  const jet = isFlyer(mode);
  const arrow = mode === 'arrow';
  const snap = jet ? cfg.jetSnap : cfg.landingSnap;
  const blocks: BlockObj[] = [];
  for (const i of near) {
    const o = objects[i];
    if (o.kind !== 'block' || o.x > s.x + S || o.x + o.w < s.x - S) continue;
    blocks.push(o);
    if (arrow || !overlaps(playerRect(s, 0, cfg), o)) continue;
    const top = o.y + o.h;
    const bottom = o.y;
    // the jet also slides onto a block edge it only grazes (from the side, less than snap deep)
    const fromAbove = (s.vy <= 0 || jet) && prevY >= top - snap && (!jet || s.y >= top - snap);
    const fromBelow = (s.vy >= 0 || jet) && prevY + S <= bottom + snap && (!jet || s.y + S <= bottom + snap);
    if (fromAbove && (g === 1 || jet)) {
      s.y = top;
      s.vy = 0;
      if (g === 1) s.onGround = true;
    } else if (fromBelow && (g === -1 || jet)) {
      s.y = bottom - S;
      s.vy = 0;
      if (g === -1) s.onGround = true;
    }
  }

  // floor and roof are safe for everyone
  if (s.y <= 0) {
    s.y = 0;
    if (g === 1) {
      s.vy = Math.max(0, s.vy);
      s.onGround = true;
    } else {
      s.vy = Math.max(0, s.vy);
    }
  }
  if (s.roof !== null && s.y + S >= s.roof) {
    s.y = s.roof - S;
    if (g === -1) {
      s.vy = Math.min(0, s.vy);
      s.onGround = true;
    } else {
      s.vy = Math.min(0, s.vy);
    }
  }

  if (s.onGround && !wasOnGround) events.push({ type: 'land', speed: Math.abs(prevY - s.y) / dt });
  const grounded = mode === 'cube' || mode === 'ball';
  s.coyote = s.onGround && grounded ? cfg.coyoteTime : Math.max(0, s.coyote - dt);

  // blocks, pass 2: anything still overlapping is a crash
  const body = playerRect(s, arrow ? cfg.arrowInset : jet ? cfg.jetBlockInset : 0.5, cfg);
  let dead = blocks.some((o) => overlaps(body, o));

  // hazards and pick-ups
  const inner = playerRect(s, arrow ? Math.max(cfg.hazardInset, cfg.arrowInset) : cfg.hazardInset, cfg);
  const full = playerRect(s, 0, cfg);
  near.forEach((i) => {
    const o = objects[i];
    if (dead) return;
    switch (o.kind) {
      case 'spike':
        if (o.x > s.x + S || o.x + S < s.x - S) return;
        if (overlaps(inner, spikeRect(o, cfg))) dead = true;
        break;
      case 'saw':
        if (Math.abs(o.x - s.x) > o.r + S) return;
        if (sawHits(o, inner, cfg)) dead = true;
        break;
      case 'pad':
        if (s.mode !== 'cube' || s.used.includes(i) || o.dir !== g) return;
        if (overlaps(full, padRect(o, cfg))) {
          s.used.push(i);
          s.vy = cfg.padVelocity * g;
          s.onGround = false;
          s.coyote = 0;
          events.push({ type: 'pad', x: o.x + S / 2, y: o.y });
        }
        break;
      case 'coin':
        if (s.coins.includes(o.index)) return;
        if (distToRect(o.x, o.y, full) < cfg.coinRadius) {
          s.coins.push(o.index);
          events.push({ type: 'coin', index: o.index, x: o.x, y: o.y });
        }
        break;
      default:
        break;
    }
  });
  if (s.roof === null && s.y > cfg.maxHeight) dead = true;

  if (dead) {
    s.dead = true;
    events.push({ type: 'death' });
  } else if (s.x >= level.length) {
    s.finished = true;
    events.push({ type: 'finish' });
  }
  return events;
}

// ------------------------------------------------------------------ recorded inputs

/** Button held from one beat to another (beats since the music started). */
export interface Span {
  from: number;
  to: number;
}

/** Plays back a list of spans step by step (spans sorted and not overlapping). */
export class SpanPlayer {
  private i = 0;
  constructor(
    private readonly spans: readonly Span[],
    private readonly bpm: number,
  ) {}

  /** Input for the step that starts at time t (seconds). */
  input(t: number, dt = STEP): StepInput {
    const b0 = beatAt(t, this.bpm);
    const b1 = beatAt(t + dt, this.bpm);
    let press = false;
    while (this.i < this.spans.length && this.spans[this.i].to <= b1) {
      if (this.spans[this.i].from > b0) press = true;
      this.i++;
    }
    const cur = this.spans[this.i];
    let hold = false;
    if (cur && cur.from <= b1) {
      hold = true;
      if (cur.from > b0) press = true;
    }
    return { hold, press };
  }
}

/** Simulates a whole attempt with recorded inputs. Used by tests and the level builder. */
export function simulate(
  level: LevelData,
  spans: readonly Span[],
  maxSeconds = 200,
): { state: RunState; events: RunEvent[] } {
  const s = newRun();
  const player = new SpanPlayer(spans, level.bpm);
  const events: RunEvent[] = [];
  const steps = Math.ceil(maxSeconds / STEP);
  for (let k = 0; k < steps && !s.dead && !s.finished; k++) {
    events.push(...stepRun(level, s, player.input(s.time)));
  }
  return { state: s, events };
}

// ------------------------------------------------------------------ progress and rewards

export function levelKey(n: number): string {
  return `level-${n}`;
}

export function coinKey(n: number, index: number): string {
  return `coin-${n}-${index}`;
}

export function milestoneKey(n: number, mark: number): string {
  return `mark-${n}-${mark}`;
}

export function isCompleted(progress: Record<string, number>, n: number): boolean {
  return (progress[levelKey(n)] ?? 0) >= 100;
}

/** Level 1 is always open, level N+1 opens when level N is completed. */
export function isUnlocked(progress: Record<string, number>, n: number): boolean {
  return n <= 1 || isCompleted(progress, n - 1);
}

export function completedCount(progress: Record<string, number>, levels: number): number {
  let n = 0;
  for (let i = 1; i <= levels; i++) if (isCompleted(progress, i)) n++;
  return n;
}

export function secretCoinsFound(progress: Record<string, number>, n: number): number {
  let c = 0;
  for (let i = 0; i < 3; i++) if (progress[coinKey(n, i)]) c++;
  return c;
}

export interface AttemptReward {
  /** Pink coins earned by this attempt. */
  coins: number;
  newBest: boolean;
  /** Milestones (25/50/75) reached for the first time. */
  milestones: number[];
  firstClear: boolean;
  /** Level number that was unlocked by this attempt, or 0. */
  unlocked: number;
}

/** Saves the result of one attempt (not in practice mode) and pays the rewards. */
export function recordAttempt(save: GameSave, n: number, percent: number, levels: number): AttemptReward {
  const p = save.progress;
  const before = p[levelKey(n)] ?? 0;
  const reward: AttemptReward = { coins: 0, newBest: percent > before, milestones: [], firstClear: false, unlocked: 0 };
  if (percent > before) p[levelKey(n)] = percent;
  for (const mark of REWARDS.milestones) {
    if (percent >= mark && !p[milestoneKey(n, mark)]) {
      p[milestoneKey(n, mark)] = 1;
      reward.milestones.push(mark);
      reward.coins += REWARDS.milestone;
    }
  }
  if (percent >= 100) {
    if (before < 100) {
      reward.firstClear = true;
      reward.coins += REWARDS.firstClear[n - 1] ?? REWARDS.firstClear[REWARDS.firstClear.length - 1];
      if (n < levels) reward.unlocked = n + 1;
    } else {
      reward.coins += REWARDS.repeatClear[n - 1] ?? REWARDS.repeatClear[REWARDS.repeatClear.length - 1];
    }
  }
  save.coins += reward.coins;
  save.best = Math.max(save.best, percent);
  let open = 1;
  while (open < levels && isCompleted(p, open)) open++;
  save.level = Math.max(save.level, open);
  return reward;
}

/** A secret coin: pays only the first time ever. Returns true if it was new. */
export function collectSecretCoin(save: GameSave, n: number, index: number): boolean {
  const key = coinKey(n, index);
  if (save.progress[key]) return false;
  save.progress[key] = 1;
  save.coins += REWARDS.secretCoin;
  return true;
}
