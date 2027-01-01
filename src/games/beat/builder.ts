/**
 * Builds levels "trajectory first": the builder plays the level while it is being built,
 * with the same rules as the game. Obstacles are placed around the path the player really
 * takes, so every level is beatable by construction. The inputs used are stored as the
 * level's solution, and levels.test.ts replays them from scratch.
 *
 * Two routes run side by side: "basic" (no secret coins) and "full" (collects all three).
 * Obstacles must leave room for both.
 */
import { BEAT, STEP } from './config';
import {
  SpanPlayer,
  beatAt,
  cloneRun,
  newRun,
  overlaps,
  playerRect,
  spikeRect,
  stepRun,
  type BlockObj,
  type Grav,
  type LevelData,
  type LevelObj,
  type Mode,
  type Rect,
  type RunState,
  type Span,
} from './logic';

const S = BEAT.block;
const HALF = S / 2;
/** Length of a quick tap in seconds. */
const TAP = 0.04;
/**
 * Obstacles are placed with the old, stricter hitboxes, so the levels look as they did,
 * while the game itself uses the smaller, more forgiving ones from config.ts.
 */
const DESIGN_INSET = 6;
const DESIGN_SPIKE_W = 0.4;
const DESIGN_SPIKE_H = 0.6;
const DESIGN_SAW = 0.8;
const designSpike = (o: { kind: 'spike'; x: number; y: number; dir: Grav; size: number }): Rect =>
  spikeRect(o, BEAT, DESIGN_SPIKE_W, DESIGN_SPIKE_H);

export type Route = 'both' | 'basic' | 'full';

interface TrailPoint {
  x: number;
  y: number;
}

class RouteSim {
  state = newRun();
  readonly spans: Span[] = [];
  readonly trail: TrailPoint[] = [];
  private player: SpanPlayer;

  constructor(
    readonly name: string,
    bpm: number,
  ) {
    this.player = new SpanPlayer(this.spans, bpm);
  }

  add(span: Span): void {
    const last = this.spans[this.spans.length - 1];
    if (last && span.from < last.to) throw new Error(`${this.name}: input at beat ${span.from} overlaps the previous one`);
    this.spans.push(span);
  }

  /** Holds during the step from beat b0 to b1: extends the last span or starts a new one. */
  holdStep(b0: number, b1: number): void {
    const last = this.spans[this.spans.length - 1];
    if (last && last.to >= b0 - 1e-9) last.to = b1 + 1e-7;
    else this.add({ from: b1 - 1e-7, to: b1 + 1e-7 });
  }

  step(level: LevelData): void {
    const s = this.state;
    stepRun(level, s, this.player.input(s.time));
    this.trail.push({ x: s.x, y: s.y });
    if (s.dead) throw new Error(`route ${this.name} crashes at beat ${beatAt(s.time, level.bpm).toFixed(2)} (y=${s.y.toFixed(1)})`);
  }
}

export interface JetOptions {
  /** Ceiling height in blocks. */
  roof: number;
  /** Space between the player and the tunnel walls, in pixels. */
  clearance: number;
  /** Target heights in blocks: [beat, height]. The autopilot follows them. */
  path: [number, number][];
  /** Different targets for the coin route (full) between two beats. */
  coinPath?: [number, number][];
  /** Spikes on the tunnel walls. */
  spikes?: boolean;
  /** Saw blades instead of some spikes. */
  saws?: boolean;
}

/** From this beat on the player moves at speed factor mul starting at x (mul 0 = standing at a drum wall). */
interface Anchor {
  t: number;
  beat: number;
  x: number;
  mul: number;
}

/** A stretch where the coin route (full) presses differently: its own beats instead of the basic ones. */
export interface CoinWindow {
  from: number;
  to: number;
  beats: number[];
}

export interface ArrowOptions {
  /** Ceiling height in blocks. */
  roof: number;
  /** Space between the arrow's hitbox and the corridor walls, in pixels. */
  clearance: number;
  /** Beats where the arrow turns around. The first turn goes up (hold), the next down (release), ... */
  turns: number[];
  /** Different turns for the coin route (full): replaces the turns from beat `from` to beat `to`. */
  coin?: CoinWindow;
  /** Spikes on the corridor walls. */
  spikes?: boolean;
}

export interface BallOptions {
  /** Ceiling height in blocks. */
  roof: number;
  /** Beats where the ball taps (turns gravity around). */
  flips: number[];
  /** Different taps for the coin route (full): replaces the taps from beat `from` to beat `to`. */
  coin?: CoinWindow;
  /** Space kept between the ball and the spikes on floor and ceiling (pixels). */
  margin: number;
}

export interface FlapOptions {
  roof: number;
  clearance: number;
  /** Target heights in blocks: [beat, height]. The autopilot flaps to follow them. */
  path: [number, number][];
  coinPath?: [number, number][];
  spikes?: boolean;
  saws?: boolean;
}

/** Taps per second of the drum wall autopilot (a fast, but normal person). */
export const GATE_TAP_RATE = 7;

export class Builder {
  readonly objects: LevelObj[] = [];
  readonly data: LevelData;
  private readonly a: RouteSim;
  private readonly b: RouteSim;
  private coinIndex = 0;
  private readonly anchors: Anchor[] = [{ t: 0, beat: 0, x: 0, mul: 1 }];

  constructor(
    readonly name: string,
    readonly bpm: number,
    readonly pxPerBeat: number,
    readonly lengthBeats: number,
  ) {
    // the finish line is set in finish(), when speed portals and drum walls are known
    this.data = { bpm, speed: (pxPerBeat * bpm) / 60, length: Infinity, objects: this.objects };
    this.a = new RouteSim(`${name}/basic`, bpm);
    this.b = new RouteSim(`${name}/full`, bpm);
  }

  // ---------------------------------------------------------------- basics

  private anchorAt(beat: number): Anchor {
    let k = this.anchors.length - 1;
    while (k > 0 && this.anchors[k].beat > beat + 1e-9) k--;
    return this.anchors[k];
  }

  /** World x where the player's center is at a beat (speed portals and drum walls included). */
  x(beat: number): number {
    const a = this.anchorAt(beat);
    return a.x + (beat - a.beat) * this.pxPerBeat * a.mul;
  }

  /** World x of the player's center at a time in seconds. */
  xAtTime(t: number): number {
    const a = this.anchorAt(beatAt(t, this.bpm));
    return a.x + (t - a.t) * this.data.speed * a.mul;
  }

  /** Records where the position got a new reference point (speed portal, drum wall). */
  private trackAnchor(): void {
    const s = this.a.state;
    const last = this.anchors[this.anchors.length - 1];
    const mul = s.gate ? 0 : s.speedMul;
    if (s.anchorT !== last.t || s.anchorX !== last.x || mul !== last.mul) {
      this.anchors.push({ t: s.anchorT, beat: beatAt(s.anchorT, this.bpm), x: s.anchorX, mul });
    }
  }

  get state(): RunState {
    return this.a.state;
  }

  get beat(): number {
    return beatAt(this.a.state.time, this.bpm);
  }

  private routes(route: Route): RouteSim[] {
    return route === 'both' ? [this.a, this.b] : route === 'basic' ? [this.a] : [this.b];
  }

  private fail(msg: string): never {
    throw new Error(`${this.name}: ${msg}`);
  }

  /** Simulates both routes until the step that contains this beat comes next. */
  to(beat: number): this {
    while (beatAt(this.a.state.time + STEP, this.bpm) < beat) this.stepBoth();
    return this;
  }

  private stepBoth(): void {
    this.a.step(this.data);
    this.b.step(this.data);
    this.trackAnchor();
  }

  tap(beat: number, route: Route = 'both'): this {
    if (beat < this.beat) this.fail(`tap at beat ${beat} is in the past (now ${this.beat.toFixed(2)})`);
    for (const r of this.routes(route)) r.add({ from: beat, to: beat + beatAt(TAP, this.bpm) });
    return this;
  }

  hold(from: number, to: number, route: Route = 'both'): this {
    if (from < this.beat) this.fail(`hold at beat ${from} is in the past`);
    for (const r of this.routes(route)) r.add({ from, to });
    return this;
  }

  /** Steps until both routes stand on something again (after a jump). */
  untilLanded(maxBeats = 6): this {
    const end = this.beat + maxBeats;
    // first leave the ground
    let guard = 0;
    while ((this.a.state.onGround || this.b.state.onGround) && guard++ < 20) this.stepBoth();
    while (!(this.a.state.onGround && this.b.state.onGround)) {
      if (this.beat > end) this.fail(`no landing before beat ${end.toFixed(1)}`);
      this.stepBoth();
    }
    return this;
  }

  /** Both routes must be in the same situation again. */
  sync(): this {
    const a = this.a.state;
    const b = this.b.state;
    if (Math.abs(a.y - b.y) > 0.01 || Math.abs(a.vy - b.vy) > 0.01 || a.mode !== b.mode || a.grav !== b.grav || a.onGround !== b.onGround)
      this.fail(`routes differ at beat ${this.beat.toFixed(2)} (y ${a.y.toFixed(1)} / ${b.y.toFixed(1)})`);
    return this;
  }

  /** Where a route will be at a beat (with the objects placed so far). */
  peek(beat: number, route: 'basic' | 'full' = 'basic'): RunState {
    const src = route === 'basic' ? this.a : this.b;
    const s = cloneRun(src.state);
    const player = new SpanPlayer(src.spans, this.bpm);
    // fast-forward the span cursor
    const probe = newRun();
    while (probe.time < s.time - 1e-9) {
      player.input(probe.time);
      probe.time += STEP;
    }
    while (beatAt(s.time, this.bpm) < beat) stepRun(this.data, s, player.input(s.time));
    return s;
  }

  // ---------------------------------------------------------------- safety checks

  /** Every recorded position overlapping the x-range [x0, x1]. */
  private pointsIn(x0: number, x1: number): TrailPoint[] {
    const out: TrailPoint[] = [];
    for (const r of [this.a, this.b]) {
      const t = r.trail;
      // x never decreases along the trail: binary search for the first point
      let lo = 0;
      let hi = t.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (t[mid].x + HALF <= x0) lo = mid + 1;
        else hi = mid;
      }
      for (let k = lo; k < t.length && t[k].x - HALF < x1; k++) if (t[k].x + HALF > x0) out.push(t[k]);
    }
    return out;
  }

  /** Throws if a hazard rect comes closer than margin to the (smaller) hazard hitbox of the player. */
  private assertClear(r: Rect, margin: number, what: string): void {
    const grown = { x: r.x - margin, y: r.y - margin, w: r.w + margin * 2, h: r.h + margin * 2 };
    for (const p of this.pointsIn(grown.x, grown.x + grown.w)) {
      if (overlaps(playerRect(p, DESIGN_INSET), grown)) this.fail(`${what} at x=${r.x.toFixed(0)} is in the way`);
    }
  }

  // ---------------------------------------------------------------- objects

  block(x: number, y: number, w: number, h: number): BlockObj {
    const o: BlockObj = { kind: 'block', x, y, w, h };
    this.objects.push(o);
    return o;
  }

  spike(x: number, y: number, dir: Grav = 1, size = 1, margin = 1): this {
    const o = { kind: 'spike' as const, x, y, dir, size };
    this.assertClear(designSpike(o), margin, 'spike');
    this.objects.push(o);
    return this;
  }

  saw(x: number, y: number, r: number, margin = 1): this {
    // checked as a square around the deadly circle
    const k = r * DESIGN_SAW;
    this.assertClear({ x: x - k, y: y - k, w: k * 2, h: k * 2 }, margin, 'saw');
    this.objects.push({ kind: 'saw', x, y, r });
    return this;
  }

  coin(x: number, y: number): this {
    this.objects.push({ kind: 'coin', x, y, index: this.coinIndex++ });
    return this;
  }

  portal(beat: number, change: { mode?: Mode; grav?: Grav; roof?: number | null; speed?: number }): this {
    // drawn around the player, 3 blocks tall, never inside the ground or a ceiling
    const roof = this.a.state.roof ?? change.roof ?? null;
    let y = Math.max(this.a.state.y + HALF, S * 1.5);
    if (roof !== null) y = Math.min(y, roof - S * 1.5);
    this.objects.push({ kind: 'portal', x: this.x(beat), y, ...change });
    return this;
  }

  // ---------------------------------------------------------------- patterns

  /** Surface the player stands on right now. */
  private surface(): { y: number; g: Grav } {
    const s = this.a.state;
    if (!s.onGround) this.fail(`not standing at beat ${this.beat.toFixed(2)}`);
    return { y: s.grav === 1 ? s.y : s.y + S, g: s.grav };
  }

  /** Index range of the trail of route a between two beats. */
  private apexX(fromK: number, g: Grav, route: RouteSim = this.a): number {
    let best = fromK;
    for (let k = fromK; k < route.trail.length; k++) {
      if (g === 1 ? route.trail[k].y > route.trail[best].y : route.trail[k].y < route.trail[best].y) best = k;
    }
    return route.trail[best].x;
  }

  /** Jump on a beat over n spikes (placed under the highest point of the jump). */
  jump(beat: number, n = 1, opts: { size?: number; saw?: boolean } = {}): this {
    this.to(beat).sync();
    const { y, g } = this.surface();
    const k0 = this.a.trail.length;
    this.tap(beat).untilLanded();
    const cx = this.apexX(k0, g);
    if (opts.saw) {
      const r = S * 0.9;
      return this.saw(cx, y, r);
    }
    const left = cx - (n * S) / 2;
    for (let i = 0; i < n; i++) this.spike(left + i * S, y, g, opts.size ?? 1);
    return this;
  }

  /** Jump on a beat onto a block dh blocks higher; the block reaches until beat endBeat. */
  climb(beat: number, dh: number, endBeat: number, opts: { floating?: boolean; under?: 'spikes' } = {}): this {
    this.to(beat).sync();
    const { y, g } = this.surface();
    if (g !== 1) this.fail('climb only works with normal gravity');
    const tTake = Math.ceil((beat * 60) / this.bpm / STEP - 1e-6) * STEP;
    const air = (2 * BEAT.jumpVelocity) / BEAT.gravity;
    const left = this.xAtTime(tTake + air * 0.45) + HALF;
    const top = y + dh * S;
    const right = this.x(endBeat) + HALF;
    const bottom = opts.floating ? top - S : 0;
    this.block(left, bottom, right - left, top - bottom);
    this.tap(beat).untilLanded();
    if (Math.abs(this.a.state.y - top) > 0.01) this.fail(`climb at beat ${beat} did not land on the block`);
    if (opts.floating && opts.under === 'spikes') {
      for (let x = left; x + S <= right; x += S) this.objects.push({ kind: 'spike', x, y: 0, dir: 1, size: 1 });
    }
    return this;
  }

  /** A row of spikes on the ground from x0 to x1 (e.g. under floating platforms). Checked. */
  spikeRow(x0: number, x1: number, y = 0, g: Grav = 1, size = 1): this {
    for (let x = x0; x + S <= x1 + 0.01; x += S) this.spike(x, y, g, size);
    return this;
  }

  /** Jump pad on the beat: the player's front touches it on that beat. */
  pad(beat: number): this {
    this.placePad(beat);
    this.to(beat + 0.3).untilLanded();
    return this;
  }

  private placePad(beat: number): { y: number; g: Grav } {
    this.to(beat - 0.6).sync();
    const surf = this.surface();
    // the pad triggers as soon as the player's box touches it
    this.objects.push({ kind: 'pad', x: this.x(beat) + HALF - 3, y: surf.y, dir: surf.g });
    return surf;
  }

  /** Jump ring on a beat, used by the given route (tap first, then press at the ring). */
  ring(beat: number, route: 'both' | 'full' = 'both'): this {
    const p = this.peek(beat, route === 'both' ? 'basic' : 'full');
    this.objects.push({ kind: 'ring', x: p.x, y: p.y + HALF });
    this.tap(beat, route);
    return this;
  }

  /** Secret coin where the full route is at a beat. */
  coinAtBeat(beat: number, dy = 0): this {
    const p = this.peek(beat, 'full');
    return this.coin(p.x, p.y + HALF + dy);
  }

  /**
   * Fills the space under the recorded paths with stepped blocks (and spikes on top
   * where there is room), between two beats.
   */
  fillUnder(
    fromBeat: number,
    toBeat: number,
    o: { clearance: number; maxH?: number; spikes?: boolean; base?: number; col?: number; spikeMargin?: number; slope?: boolean },
  ): this {
    const base = o.base ?? 0;
    const cols = this.columns(fromBeat, toBeat, o.col);
    const heights = cols.map(([x0, x1]) => {
      const pts = this.pointsIn(x0, x1);
      const low = pts.length ? Math.min(...pts.map((p) => p.y)) : Infinity;
      let h = Math.floor((low - o.clearance - base) / HALF) * HALF;
      if (o.maxH !== undefined) h = Math.min(h, o.maxH);
      return h >= HALF ? h : 0;
    });
    this.mergeColumns(cols, heights, (x, w, h) => {
      const blk = this.block(x, base, w, h);
      if (o.slope) blk.wall = 1;
    });
    if (o.spikes) {
      const step = Math.round(S / (cols[0] ? cols[0][1] - cols[0][0] : S));
      cols.forEach(([x0], i) => {
        if (i % (2 * step) !== 0) return;
        // a spike needs a flat top one block wide
        for (let j = 1; j < step; j++) if (heights[i + j] !== heights[i]) return;
        const top = base + heights[i];
        this.trySpike(x0, top, 1, o.spikeMargin ?? o.clearance * 0.5);
      });
    }
    return this;
  }

  /** Same as fillUnder, hanging from a ceiling at height roof (pixels). */
  fillOver(
    fromBeat: number,
    toBeat: number,
    roof: number,
    o: { clearance: number; maxH?: number; spikes?: boolean; col?: number; spikeMargin?: number; slope?: boolean },
  ): this {
    const cols = this.columns(fromBeat, toBeat, o.col);
    const heights = cols.map(([x0, x1]) => {
      const pts = this.pointsIn(x0, x1);
      const high = pts.length ? Math.max(...pts.map((p) => p.y + S)) : -Infinity;
      let h = Math.floor((roof - high - o.clearance) / HALF) * HALF;
      if (o.maxH !== undefined) h = Math.min(h, o.maxH);
      return h >= HALF ? h : 0;
    });
    this.mergeColumns(cols, heights, (x, w, h) => {
      const blk = this.block(x, roof - h, w, h);
      if (o.slope) blk.wall = -1;
    });
    if (o.spikes) {
      const step = Math.round(S / (cols[0] ? cols[0][1] - cols[0][0] : S));
      cols.forEach(([x0], i) => {
        if (i % (2 * step) !== step) return;
        for (let j = 1; j < step; j++) if (heights[i + j] !== heights[i]) return;
        this.trySpike(x0, roof - heights[i], -1, o.spikeMargin ?? o.clearance * 0.5);
      });
    }
    return this;
  }

  /** Places the biggest spike that keeps the margin; nothing if none fits. */
  private trySpike(x: number, y: number, dir: Grav, margin: number): void {
    for (const size of [1, 0.5]) {
      const o = { kind: 'spike' as const, x, y, dir, size };
      try {
        this.assertClear(designSpike(o), margin, 'spike');
      } catch {
        continue;
      }
      this.objects.push(o);
      return;
    }
  }

  private columns(fromBeat: number, toBeat: number, w = S): [number, number][] {
    const cols: [number, number][] = [];
    const x0 = Math.round(this.x(fromBeat) / S) * S;
    // only where the path is already known
    const x1 = Math.min(this.x(toBeat), Math.min(this.a.state.x, this.b.state.x) - HALF - 1);
    for (let x = x0; x + w <= x1 + 0.01; x += w) cols.push([x, x + w]);
    return cols;
  }

  private mergeColumns(cols: [number, number][], heights: number[], make: (x: number, w: number, h: number) => void): void {
    let i = 0;
    while (i < cols.length) {
      let j = i;
      while (j + 1 < cols.length && heights[j + 1] === heights[i]) j++;
      if (heights[i] > 0) make(cols[i][0], cols[j][1] - cols[i][0], heights[i]);
      i = j + 1;
    }
  }

  /**
   * Flying part: portal into the jet, an autopilot follows the target heights (that is
   * the stored solution), then a tunnel is built around the flown path.
   */
  jet(fromBeat: number, toBeat: number, o: JetOptions): this {
    this.to(fromBeat).sync();
    const roof = o.roof * S;
    this.portal(fromBeat, { mode: 'jet', roof });
    const pilots: [RouteSim, [number, number][]][] = [
      [this.a, o.path],
      [this.b, mergePath(o.path, o.coinPath)],
    ];
    const holding = [false, false];
    const since = [0, 0];
    while (beatAt(this.a.state.time + STEP, this.bpm) < toBeat) {
      const b0 = beatAt(this.a.state.time, this.bpm);
      const b1 = beatAt(this.a.state.time + STEP, this.bpm);
      pilots.forEach(([sim, path], i) => {
        const s = sim.state;
        if (s.mode !== 'jet') return;
        const target = targetAt(path, b1) * S;
        const ahead = s.y + s.vy * 0.16 + ((s.vy * Math.abs(s.vy)) / (2 * BEAT.jetBrake)) * 0.6;
        // like a human: keep a decision for at least 0.08 s
        since[i] += STEP;
        const want = ahead < target - 3 ? true : ahead > target + 3 ? false : holding[i];
        if (want !== holding[i] && since[i] >= 0.08) {
          holding[i] = want;
          since[i] = 0;
        }
        if (holding[i]) sim.holdStep(b0, b1);
      });
      this.stepBoth();
    }
    const inner0 = fromBeat + 0.6;
    const inner1 = toBeat - 0.4;
    this.fillUnder(inner0, inner1, { clearance: o.clearance, spikes: o.spikes });
    this.fillOver(inner0, inner1, roof, { clearance: o.clearance, spikes: o.spikes });
    if (o.saws) this.tunnelSaws(inner0, inner1, roof, o.clearance);
    if (o.coinPath) this.coinAtDetour(o.coinPath[0][0], o.coinPath[o.coinPath.length - 1][0]);
    this.portal(toBeat, { mode: 'cube', roof: null });
    return this;
  }

  /** A few saw blades sitting on the tunnel floor or hanging from its roof where there is room. */
  private tunnelSaws(fromBeat: number, toBeat: number, roof: number, clearance: number): void {
    const r = S * 0.75;
    for (let beat = Math.ceil(fromBeat) + 1; beat < toBeat - 1; beat += 3) {
      const x = this.x(beat);
      const pts = this.pointsIn(x - r, x + r);
      if (!pts.length) continue;
      const low = Math.min(...pts.map((p) => p.y));
      const high = Math.max(...pts.map((p) => p.y + S));
      const floorTop = this.solidTopAt(x);
      const roofBottom = this.solidBottomAt(x, roof);
      const up = beat % 2 === 0;
      const y = up ? floorTop : roofBottom;
      const room = up ? low - floorTop : roofBottom - high;
      if (room < r * DESIGN_SAW + clearance * 0.5 + DESIGN_INSET) continue;
      try {
        this.saw(x, y, r, clearance * 0.4);
      } catch {
        // no room after all
      }
    }
  }

  private solidTopAt(x: number): number {
    let top = 0;
    for (const o of this.objects) if (o.kind === 'block' && o.y === 0 && o.x <= x && x <= o.x + o.w) top = Math.max(top, o.h);
    return top;
  }

  private solidBottomAt(x: number, roof: number): number {
    let bottom = roof;
    for (const o of this.objects)
      if (o.kind === 'block' && Math.abs(o.y + o.h - roof) < 0.01 && o.x <= x && x <= o.x + o.w) bottom = Math.min(bottom, o.y);
    return bottom;
  }

  // ---------------------------------------------------------------- new modes

  /** Speed portal on a beat (factor from BEAT.speeds). */
  speed(beat: number, mul: number): this {
    this.to(beat).sync();
    this.portal(beat, { speed: mul });
    return this;
  }

  /**
   * Drum wall: the player stops at `beat`, must tap `taps` times within `seconds`, and the run
   * goes on at the whole beat `resume`. The stored solution drums at GATE_TAP_RATE and its last
   * tap comes half a beat before `resume`; faster players go on whole beats earlier.
   */
  gate(beat: number, taps: number, seconds: number, resume: number): this {
    this.to(beat - 0.3).sync();
    const s = this.a.state;
    if (s.mode !== 'cube' || s.grav !== 1 || !s.onGround) this.fail(`drum wall at beat ${beat} needs the cube standing on the ground`);
    if (!Number.isInteger(resume)) this.fail('a drum wall must end on a whole beat');
    const stop = this.x(beat);
    this.objects.push({ kind: 'gate', x: stop + HALF, y: s.y, taps, seconds });
    const spb = 60 / this.bpm;
    const t0 = beat * spb + STEP;
    const times: number[] = [];
    for (let i = 0; i < taps - 1; i++) times.push(t0 + 0.2 + i / GATE_TAP_RATE);
    const last = Math.max(t0 + 0.2 + (taps - 1) / GATE_TAP_RATE, (resume - 0.5) * spb);
    times.push(last);
    if (last > t0 + seconds - 0.4) this.fail(`drum wall at beat ${beat}: resume at ${resume} is too late for ${seconds} s`);
    if (Math.ceil(beatAt(last, this.bpm) - 1e-6) !== resume) this.fail(`drum wall at beat ${beat}: ${taps} taps need more time than until beat ${resume}`);
    for (const t of times) {
      const from = beatAt(t, this.bpm);
      for (const r of [this.a, this.b]) r.add({ from, to: from + beatAt(TAP, this.bpm) });
    }
    this.to(resume + 0.02);
    if (this.a.state.gate || Math.abs(this.a.state.x - this.x(this.beat)) > 4) this.fail(`drum wall at beat ${beat} did not work`);
    return this;
  }

  /** Arrow part ("Pfeil"): the arrow zigzags on the given turns, a corridor is built around its path. */
  arrow(fromBeat: number, toBeat: number, o: ArrowOptions): this {
    this.to(fromBeat).sync();
    const roof = o.roof * S;
    this.portal(fromBeat, { mode: 'arrow', roof });
    const holds = (turns: number[]): Span[] => {
      const out: Span[] = [];
      for (let i = 0; i < turns.length; i += 2) out.push({ from: turns[i], to: turns[i + 1] ?? toBeat + 0.5 });
      return out;
    };
    const full = mergeBeats(o.turns, o.coin);
    if (full.length % 2 !== o.turns.length % 2) this.fail('the coin route must end up flying in the same direction');
    for (const span of holds(o.turns)) this.a.add(span);
    for (const span of holds(full)) this.b.add(span);
    this.to(toBeat);
    const inner0 = fromBeat + 0.6;
    const inner1 = toBeat - 0.4;
    // clearance is measured from the arrow's small hitbox, the walls from its full box
    const c = Math.max(4, o.clearance - BEAT.arrowInset);
    // spikes are checked against a bigger box than the arrow's: keep them about as far away as the walls
    const spikeMargin = Math.max(2, o.clearance - (BEAT.arrowInset - DESIGN_INSET) - 6);
    this.fillUnder(inner0, inner1, { clearance: c, spikes: o.spikes, col: HALF, spikeMargin, slope: true });
    this.fillOver(inner0, inner1, roof, { clearance: c, spikes: o.spikes, col: HALF, spikeMargin, slope: true });
    if (o.coin) this.coinAtDetour(o.coin.from, o.coin.to);
    this.portal(toBeat, { mode: 'cube', roof: null });
    return this;
  }

  /** Ball part ("Kugel"): every tap turns gravity around; spikes line floor and ceiling wherever the ball is not. */
  ball(fromBeat: number, toBeat: number, o: BallOptions): this {
    this.to(fromBeat).sync();
    const roof = o.roof * S;
    this.portal(fromBeat, { mode: 'ball', roof });
    const full = mergeBeats(o.flips, o.coin);
    for (const f of o.flips) this.a.add({ from: f, to: f + beatAt(TAP, this.bpm) });
    for (const f of full) this.b.add({ from: f, to: f + beatAt(TAP, this.bpm) });
    this.to(toBeat);
    if (this.a.state.grav !== 1 || this.b.state.grav !== 1) this.fail(`ball part ending at beat ${toBeat} must end on the floor`);
    for (const [x0] of this.columns(fromBeat + 0.7, toBeat - 0.3)) {
      for (const [y, dir] of [
        [0, 1],
        [roof, -1],
      ] as const) {
        const spike = { kind: 'spike' as const, x: x0, y, dir, size: 1 };
        try {
          this.assertClear(designSpike(spike), o.margin, 'spike');
          this.objects.push(spike);
        } catch {
          // the ball rolls here
        }
      }
    }
    if (o.coin) this.coinAtDetour(o.coin.from, o.coin.to);
    this.portal(toBeat, { mode: 'cube', roof: null });
    return this;
  }

  /** Wings part ("Flügel"): the autopilot flaps to follow the target heights, a tunnel is built around the path. */
  flap(fromBeat: number, toBeat: number, o: FlapOptions): this {
    this.to(fromBeat).sync();
    const roof = o.roof * S;
    this.portal(fromBeat, { mode: 'flap', roof });
    const pilots: [RouteSim, [number, number][]][] = [
      [this.a, o.path],
      [this.b, mergePath(o.path, o.coinPath)],
    ];
    const since = [1, 1];
    while (beatAt(this.a.state.time + STEP, this.bpm) < toBeat) {
      const b1 = beatAt(this.a.state.time + STEP, this.bpm);
      pilots.forEach(([sim, path], i) => {
        since[i] += STEP;
        const s = sim.state;
        if (s.mode !== 'flap') return;
        const target = targetAt(path, b1) * S;
        // where the wings will be in a moment without a new beat: flap when that is below the path
        const look = 0.1;
        const ahead = s.y + s.vy * look - 0.5 * BEAT.flapGravity * look * look;
        if (ahead < target - 16 && since[i] >= 0.16) {
          since[i] = 0;
          const from = b1 - 1e-7;
          sim.add({ from, to: from + beatAt(TAP, this.bpm) });
        }
      });
      this.stepBoth();
    }
    const inner0 = fromBeat + 0.6;
    const inner1 = toBeat - 0.4;
    this.fillUnder(inner0, inner1, { clearance: o.clearance, spikes: o.spikes });
    this.fillOver(inner0, inner1, roof, { clearance: o.clearance, spikes: o.spikes });
    if (o.saws) this.tunnelSaws(inner0, inner1, roof, o.clearance);
    if (o.coinPath) this.coinAtDetour(o.coinPath[0][0], o.coinPath[o.coinPath.length - 1][0]);
    this.portal(toBeat, { mode: 'cube', roof: null });
    return this;
  }

  /** Runs to the end, then replays both routes from scratch with the final level. */
  finish(): { data: LevelData; solution: Span[]; basic: Span[] } {
    this.data.length = this.x(this.lengthBeats);
    while (!(this.a.state.finished && this.b.state.finished)) {
      if (this.a.state.time > 300) this.fail('never reaches the finish');
      if (!this.a.state.finished) this.a.step(this.data);
      if (!this.b.state.finished) this.b.step(this.data);
    }
    if (this.coinIndex !== 3) this.fail(`has ${this.coinIndex} secret coins instead of 3`);
    // levels.test.ts replays both routes from scratch; the game skips that to start faster
    return { data: this.data, solution: this.b.spans, basic: this.a.spans };
  }

  /** Puts the secret coin where the coin route deviates most from the basic route (between two beats). */
  coinAtDetour(fromBeat: number, toBeat: number): this {
    let best = -1;
    let dist = 0;
    for (let k = 0; k < this.b.trail.length; k++) {
      const beat = beatAt((k + 1) * STEP, this.bpm);
      if (beat < fromBeat || beat > toBeat) continue;
      const d = Math.abs(this.b.trail[k].y - this.a.trail[k].y);
      if (d > dist) {
        dist = d;
        best = k;
      }
    }
    if (best < 0) this.fail(`no detour between beat ${fromBeat} and ${toBeat}`);
    const p = this.b.trail[best];
    return this.coin(p.x, p.y + HALF);
  }

  /** A jump with an optional ring that only the coin route uses, with the coin at its highest point. */
  ringCoin(beat: number, ringBeat: number, n = 1, launch: 'jump' | 'pad' = 'jump'): this {
    let surf: { y: number; g: Grav };
    if (launch === 'pad') {
      surf = this.placePad(beat);
    } else {
      this.to(beat).sync();
      surf = this.surface();
      this.tap(beat);
    }
    const { y, g } = surf;
    const k0 = this.a.trail.length;
    this.to(ringBeat).ring(ringBeat, 'full');
    this.untilLanded();
    const top = this.apexX(k0, g, this.b);
    const k = this.b.trail.findIndex((p) => p.x === top);
    this.coin(top, this.b.trail[k].y + HALF);
    if (n > 0) {
      const cx = this.apexX(k0, g);
      const left = cx - (n * S) / 2;
      for (let i = 0; i < n; i++) this.spike(left + i * S, y, g);
    }
    return this;
  }

  /** Jump on a beat and use a ring (both routes) to fly over a long row of n spikes. */
  ringJump(beat: number, ringBeat: number, n: number): this {
    this.to(beat).sync();
    const { y, g } = this.surface();
    const k0 = this.a.trail.length;
    this.tap(beat).to(ringBeat).ring(ringBeat, 'both').untilLanded();
    const x0 = this.a.trail[k0].x;
    const x1 = this.a.trail[this.a.trail.length - 1].x;
    const left = (x0 + x1) / 2 - (n * S) / 2;
    for (let i = 0; i < n; i++) this.spike(left + i * S, y, g);
    return this;
  }

  /** Gravity portal. With grav -1 a ceiling at roof blocks height appears. */
  gravity(beat: number, grav: Grav, roof?: number): this {
    this.to(beat).sync();
    this.portal(beat, { grav, roof: grav === -1 ? (roof ?? 7) * S : null });
    return this;
  }
}

/** Linear interpolation between [beat, height] keys. */
function targetAt(path: [number, number][], beat: number): number {
  if (beat <= path[0][0]) return path[0][1];
  for (let i = 1; i < path.length; i++) {
    const [b1, h1] = path[i];
    if (beat <= b1) {
      const [b0, h0] = path[i - 1];
      return h0 + ((h1 - h0) * (beat - b0)) / (b1 - b0);
    }
  }
  return path[path.length - 1][1];
}

/** The beats of the coin route: the window's own beats instead of the basic ones inside it. */
function mergeBeats(beats: number[], coin?: CoinWindow): number[] {
  if (!coin) return beats;
  return [...beats.filter((b) => b < coin.from), ...coin.beats, ...beats.filter((b) => b > coin.to)];
}

/** Replaces the part of path between the first and last key of coinPath. */
function mergePath(path: [number, number][], coinPath?: [number, number][]): [number, number][] {
  if (!coinPath || coinPath.length === 0) return path;
  const c0 = coinPath[0][0];
  const c1 = coinPath[coinPath.length - 1][0];
  return [...path.filter(([b]) => b < c0), ...coinPath, ...path.filter(([b]) => b > c1)];
}
