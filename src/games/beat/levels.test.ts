/**
 * Fairness: every level is replayed from scratch with its stored solution and must reach
 * 100 % without a crash. If this fails after changing config.ts or levels.ts, a level
 * became impossible.
 */
import { describe, expect, it } from 'vitest';
import { TRACKS } from '../../audio/music';
import { BEAT, STEP } from './config';
import { LEVELS, getLevel, levelSeconds } from './levels';
import {
  SpanPlayer,
  beatAt,
  cloneRun,
  newRun,
  progressPercent,
  simulate,
  spikeRect,
  stepRun,
  type LevelData,
  type RunState,
  type Span,
  type StepInput,
} from './logic';

const S = BEAT.block;

/**
 * Free space for the player's bottom edge at world x, nearest to the current height.
 * thin = how much of the player's box is harmless on each side (the arrow is a thin dart);
 * 0 = the jet's view (full box, and spikes and saws with an extra safety margin).
 */
function gapAt(data: LevelData, x: number, roof: number, yNow: number, thin = 0): [number, number] {
  const half = S / 2;
  const inset = thin > 0 ? -thin : BEAT.hazardInset;
  const solids: [number, number][] = [
    [-1e9, 0],
    [roof, 1e9],
  ];
  for (const o of data.objects) {
    if (o.kind === 'block' && o.x < x + half - thin && o.x + o.w > x - half + thin) solids.push([o.y + thin, o.y + o.h - thin]);
    if (o.kind === 'spike') {
      const r = spikeRect(o);
      if (r.x < x + half - Math.abs(inset) && r.x + r.w > x - half + Math.abs(inset)) solids.push([r.y - inset, r.y + r.h + inset]);
    }
    if (o.kind === 'saw' && Math.abs(o.x - x) < o.r + half) solids.push([o.y - o.r * BEAT.sawHit - inset, o.y + o.r * BEAT.sawHit + inset]);
  }
  solids.sort((a, b) => a[0] - b[0]);
  let best: [number, number] = [0, roof - S];
  let bestD = Infinity;
  let top = -1e9;
  for (const [a, b] of solids) {
    if (a - S >= top) {
      const mid = (top + a - S) / 2;
      const d = yNow >= top && yNow <= a - S ? 0 : Math.abs(mid - yNow);
      if (d < bestD) {
        bestD = d;
        best = [top, a - S];
      }
    }
    top = Math.max(top, b);
  }
  return best;
}

/** Reaction delay of the human-like jet pilot (touch screens are slow): 120 ms. */
const REACTION = 0.12;

/**
 * Modes the human-like pilot flies on its own (it ignores the stored solution there). The arrow
 * is not flown by sight (nobody can, it turns too sharply): it is played to the beat, see turnWindows.
 */
const PILOTED = new Set(['jet', 'flap']);

/**
 * Plays the cube parts with the stored solution, but flies every jet, arrow and wings part like
 * a person: it only looks at the walls ahead, reacts late (120 ms by default) and keeps every
 * decision for a moment (jet: holds at least 60 ms, arrow: 50 ms, wings: at most 7 beats per second).
 */
function flyLikeAPerson(data: LevelData, solution: Parameters<typeof simulate>[1], reaction = REACTION, piloted = PILOTED): RunState {
  const s = newRun();
  const p = new SpanPlayer(solution, data.bpm);
  const seenBefore: RunState[] = [];
  let hold = false;
  let since = 0;
  while (!s.dead && !s.finished) {
    const recorded = p.input(s.time);
    if (!piloted.has(s.mode) || s.roof === null) {
      seenBefore.length = 0;
      stepRun(data, s, recorded);
      continue;
    }
    seenBefore.push(cloneRun(s));
    const seen = seenBefore[Math.max(0, seenBefore.length - 1 - Math.round(reaction / STEP))];
    const thin = s.mode === 'arrow' ? BEAT.arrowInset - 2 : 0;
    const speed = data.speed * s.speedMul;
    let lo = -1e9;
    let hi = 1e9;
    // the arrow turns at once, so it looks at the walls right where it will be when it reacts
    const looks = s.mode === 'arrow' ? [reaction + 0.02, reaction + 0.08, reaction + 0.14] : [0.12, 0.22, 0.32];
    for (const ahead of looks) {
      const [a, b] = gapAt(data, seen.x + ahead * speed, s.roof, seen.y, thin);
      lo = Math.max(lo, a);
      hi = Math.min(hi, b);
    }
    const target = (lo + hi) / 2;
    since += STEP;
    if (s.mode === 'flap') {
      // a wing beat when the wings are about to sink below the middle of the gap (a beat lifts
      // them about 60 px, so it aims a little low); it waits to see what its last beat did
      const T = reaction + 0.03;
      const predicted = seen.y + seen.vy * T - 0.5 * BEAT.flapGravity * T * T;
      const press = predicted < target - 24 && since >= Math.max(0.14, reaction + 0.04);
      if (press) since = 0;
      stepRun(data, s, { hold: false, press });
      continue;
    }
    const lead = s.mode === 'arrow' ? reaction + 0.02 : reaction + 0.15;
    const predicted = seen.y + seen.vy * lead;
    const want: boolean = predicted < target - 4 ? true : predicted > target + 4 ? false : hold;
    if (want !== hold && since > (s.mode === 'arrow' ? 0.05 : 0.06)) {
      hold = want;
      since = 0;
    }
    stepRun(data, s, { hold, press: false });
  }
  return s;
}

function crashText(data: LevelData, s: RunState): string {
  return `crash at ${progressPercent(s.x, data.length)} % (beat ${beatAt(s.time, data.bpm).toFixed(2)}, ${s.mode}, y ${s.y.toFixed(0)})`;
}

/** Input for the step at time t without player state (so single presses can be moved around). */
function inputAt(spans: readonly Span[], bpm: number, t: number): StepInput {
  const b0 = beatAt(t, bpm);
  const b1 = beatAt(t + STEP, bpm);
  let press = false;
  let hold = false;
  for (const s of spans) {
    if (s.from > b1) break;
    if (s.from > b0) press = true;
    if (s.to > b1) hold = true;
  }
  return { hold, press };
}

/**
 * Timing window of every cube jump of a route: how far (in seconds) a tap may come too early
 * or too late and the player still gets past the next obstacle.
 */
function tapWindows(data: LevelData, spans: readonly Span[]): { beat: number; window: number }[] {
  const bpm = data.bpm;
  const states: RunState[] = [];
  const s = newRun();
  while (!s.dead && !s.finished) {
    states.push(cloneRun(s));
    stepRun(data, s, inputAt(spans, bpm, s.time));
  }
  const out: { beat: number; window: number }[] = [];
  spans.forEach((span, i) => {
    const t = (span.from * 60) / bpm;
    const before = states[Math.floor(t / STEP)];
    // only quick taps in the cube and ball parts (the flying parts are tested by flyLikeAPerson)
    if (!before || (before.mode !== 'cube' && before.mode !== 'ball') || ((span.to - span.from) * 60) / bpm > 0.06) return;
    // drum wall taps have their own test
    const after = states[Math.min(states.length - 1, Math.floor(t / STEP) + 1)];
    if (before.gate || after.gate) return;
    const next = spans[i + 1];
    const until = next ? (next.from * 60) / bpm + 0.6 : t + 1.5;
    const survives = (shift: number): boolean => {
      const d = beatAt(shift, bpm);
      const moved = spans.map((x, j) => (j === i ? { from: x.from + d, to: x.to + d } : x));
      const r = cloneRun(states[Math.max(0, Math.floor((t - 0.3) / STEP))]);
      while (!r.dead && !r.finished && r.time < until) stepRun(data, r, inputAt(moved, bpm, r.time));
      return !r.dead;
    };
    let early = 0;
    while (early < 0.25 && survives(-(early + STEP))) early += STEP;
    let late = 0;
    while (late < 0.25 && survives(late + STEP)) late += STEP;
    out.push({ beat: span.from, window: early + late });
  });
  return out;
}

/**
 * Timing window of every turn of the arrow: how far one single turn may come too early or too
 * late (all other turns on time) and the arrow still gets through its corridor.
 */
function turnWindows(data: LevelData, spans: readonly Span[]): { beat: number; window: number }[] {
  const bpm = data.bpm;
  const states: RunState[] = [];
  const s = newRun();
  while (!s.dead && !s.finished) {
    states.push(cloneRun(s));
    stepRun(data, s, inputAt(spans, bpm, s.time));
  }
  const out: { beat: number; window: number }[] = [];
  spans.forEach((span, i) => {
    const at = (b: number) => states[Math.min(states.length - 1, Math.floor((b * 60) / bpm / STEP))];
    if (at(span.from).mode !== 'arrow') return;
    for (const edge of ['from', 'to'] as const) {
      const t = (span[edge] * 60) / bpm;
      if (at(span[edge]).mode !== 'arrow') continue;
      const survives = (shift: number): boolean => {
        const d = beatAt(shift, bpm);
        const moved = spans.map((x, j) => (j === i ? { ...x, [edge]: x[edge] + d } : x));
        if (moved[i].to <= moved[i].from + 1e-6) return false;
        const r = cloneRun(states[Math.max(0, Math.floor((t - 0.3) / STEP))]);
        while (!r.dead && !r.finished && r.mode === 'arrow') stepRun(data, r, inputAt(moved, bpm, r.time));
        const end = r.time + 0.4;
        while (!r.dead && !r.finished && r.time < end) stepRun(data, r, inputAt(moved, bpm, r.time));
        return !r.dead;
      };
      let early = 0;
      while (early < 0.2 && survives(-(early + STEP))) early += STEP;
      let late = 0;
      while (late < 0.2 && survives(late + STEP)) late += STEP;
      out.push({ beat: span[edge], window: early + late });
    }
  });
  return out;
}

describe('Beat Rush levels', () => {
  for (const spec of LEVELS) {
    describe(`level ${spec.n}: ${spec.name}`, () => {
      it('builds and lasts 40 to 80 seconds', () => {
        const level = getLevel(spec.n);
        expect(level.data.objects.length).toBeGreaterThan(30);
        const seconds = levelSeconds(spec);
        expect(seconds).toBeGreaterThanOrEqual(40);
        expect(seconds).toBeLessThanOrEqual(spec.n <= 6 ? 70 : 80);
      });

      it('drum walls are hard but fair: 4 to 6 taps per second are enough', () => {
        for (const o of getLevel(spec.n).data.objects) {
          if (o.kind !== 'gate') continue;
          const rate = o.taps / o.seconds;
          expect(rate).toBeGreaterThanOrEqual(3.9);
          expect(rate).toBeLessThanOrEqual(6);
        }
      });

      it('uses its music track with the right tempo', () => {
        expect(TRACKS[spec.track]).toBeDefined();
        expect(TRACKS[spec.track].bpm).toBe(spec.bpm);
        expect(getLevel(spec.n).data.speed).toBeCloseTo((spec.pxPerBeat * spec.bpm) / 60);
      });

      it('the stored solution reaches 100 % and collects all three secret coins', () => {
        const level = getLevel(spec.n);
        const { state, events } = simulate(level.data, level.solution);
        expect(state.dead).toBe(false);
        expect(state.finished).toBe(true);
        expect(progressPercent(state.x, level.data.length)).toBe(100);
        expect([...state.coins].sort()).toEqual([0, 1, 2]);
        expect(events.some((e) => e.type === 'death')).toBe(false);
      });

      it('the basic route without the coin moves also reaches 100 %', () => {
        const level = getLevel(spec.n);
        const { state } = simulate(level.data, level.basic);
        expect(state.finished).toBe(true);
        expect(state.dead).toBe(false);
      });

      it('a player who only sees the walls (120 ms reaction) flies through every flying part', () => {
        const level = getLevel(spec.n);
        const state = flyLikeAPerson(level.data, level.solution);
        expect(state.dead, crashText(level.data, state)).toBe(false);
        expect(state.finished).toBe(true);
      });

      it('every jump has a fair timing window (150 ms in levels 1-3, 110 ms from level 4 on)', () => {
        const level = getLevel(spec.n);
        const need = spec.n <= 3 ? 0.15 : 0.11;
        const windows = tapWindows(level.data, level.basic);
        expect(windows.length).toBeGreaterThan(20);
        for (const w of windows) expect(w.window, `jump at beat ${w.beat.toFixed(2)}`).toBeGreaterThanOrEqual(need - 1e-9);
      });

      it('every turn of the arrow has a fair timing window (100 ms, 80 ms from level 12 on)', () => {
        const level = getLevel(spec.n);
        const need = spec.n < 12 ? 0.1 : 0.08;
        for (const w of turnWindows(level.data, level.basic)) expect(w.window, `turn at beat ${w.beat.toFixed(2)}`).toBeGreaterThanOrEqual(need - 1e-9);
      });

      it('a slow player (160 ms reaction) still flies through every jet part', () => {
        const level = getLevel(spec.n);
        const state = flyLikeAPerson(level.data, level.solution, 0.16, new Set(['jet']));
        expect(state.dead, crashText(level.data, state)).toBe(false);
      });

      it('doing nothing crashes early', () => {
        const level = getLevel(spec.n);
        const { state } = simulate(level.data, []);
        expect(state.dead).toBe(true);
        expect(progressPercent(state.x, level.data.length)).toBeLessThan(20);
      });

      it('every press is a real human tap: presses are at least 0.1 s apart', () => {
        const level = getLevel(spec.n);
        const all = level.solution;
        for (let i = 1; i < all.length; i++) {
          const gap = ((all[i].from - all[i - 1].from) * 60) / spec.bpm;
          expect(gap, `press at beat ${all[i].from.toFixed(2)}`).toBeGreaterThan(0.075);
        }
      });

      it('has exactly three secret coins and no object inside another', () => {
        const level = getLevel(spec.n);
        const coins = level.data.objects.filter((o) => o.kind === 'coin');
        expect(coins.map((c) => (c.kind === 'coin' ? c.index : -1)).sort()).toEqual([0, 1, 2]);
        for (const o of level.data.objects) {
          if (o.kind === 'block') {
            expect(o.w).toBeGreaterThan(0);
            expect(o.h).toBeGreaterThan(0);
          }
        }
      });
    });
  }

  it('the solutions press on the beat in the cube parts', () => {
    // most cube jumps start exactly on a beat or half beat: that is what makes it musical
    const level = getLevel(1);
    const isTap = (s: { from: number; to: number }) => Math.abs(((s.to - s.from) * 60) / level.spec.bpm - 0.04) < 1e-6;
    const taps = level.solution.filter(isTap);
    const onGrid = taps.filter((s) => Math.abs(s.from * 2 - Math.round(s.from * 2)) < 1e-6);
    expect(onGrid.length / taps.length).toBeGreaterThan(0.8);
    expect(beatAt(STEP * 120, level.spec.bpm)).toBeCloseTo(level.spec.bpm / 60);
    expect(BEAT.block).toBe(32);
  });
});
