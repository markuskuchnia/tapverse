/**
 * Spin Drop rules as pure functions: angles, what lies under the ball, level generation
 * and the ball's fall. No drawing, no randomness outside the level seed.
 */
import { mod } from '../../core/math';
import { SPIN, SPIN_TRACKS } from './config';
import { PALETTES } from './palettes';

export const TAU = Math.PI * 2;

/** A piece of a ring, in the ring's own angle (radians). */
export interface Arc {
  start: number;
  size: number;
}

/** A danger field that slides back and forth around base. */
export interface Mover {
  base: number;
  size: number;
  amp: number;
  speed: number;
  phase: number;
}

export interface Ring {
  /** World y of the ring's top. */
  y: number;
  gaps: Arc[];
  dangers: Arc[];
  movers: Mover[];
  /** Own rotation in radians per second (0 = turns only with the tower). */
  spin: number;
  /** Ring angle of a floating coin above a gap, or null. */
  coin: number | null;
}

export interface Level {
  number: number;
  rings: Ring[];
  /** World y of the finish platform below the last ring. */
  finishY: number;
  /** Tower rotation at the start: the ball begins on a safe spot of the first ring. */
  startRot: number;
  palette: number;
  music: string;
}

export type Cell = 'gap' | 'solid' | 'danger';

// ------------------------------------------------------------ angles

export function normAngle(a: number): number {
  return mod(a, TAU);
}

/** True if angle a lies inside the arc. */
export function arcContains(arc: Arc, a: number): boolean {
  if (arc.size >= TAU) return true;
  return mod(a - arc.start, TAU) < arc.size;
}

/** True if two arcs share any angle. */
export function arcsOverlap(a: Arc, b: Arc): boolean {
  return arcContains(a, b.start) || arcContains(b, a.start);
}

/** The arc made wider by margin on both sides. */
export function expandArc(arc: Arc, margin: number): Arc {
  return { start: arc.start - margin, size: Math.min(TAU, arc.size + margin * 2) };
}

export function arcCenter(arc: Arc): number {
  return normAngle(arc.start + arc.size / 2);
}

/** Signed shortest difference b - a, in (-π, π]. */
export function angleDiff(a: number, b: number): number {
  const d = mod(b - a, TAU);
  return d > Math.PI ? d - TAU : d;
}

/** Where a mover currently is. */
export function moverArc(m: Mover, t: number): Arc {
  return { start: m.base + m.amp * Math.sin(m.speed * t + m.phase) - m.size / 2, size: m.size };
}

/** Every angle a mover can ever cover. */
export function moverSweep(m: Mover): Arc {
  return { start: m.base - m.amp - m.size / 2, size: m.amp * 2 + m.size };
}

/** How far a ring has turned by itself at time t. */
export function ringOffset(ring: Ring, t: number): number {
  return ring.spin * t;
}

/** The ring angle that is currently right under the ball. */
export function localUnderBall(ring: Ring, rot: number, t: number): number {
  return normAngle(SPIN.ballAngle - rot - ringOffset(ring, t));
}

/** What the ring has at angle a (ring angle) at time t. */
export function cellAt(ring: Ring, a: number, t: number): Cell {
  for (const g of ring.gaps) if (arcContains(g, a)) return 'gap';
  for (const d of ring.dangers) if (arcContains(d, a)) return 'danger';
  for (const m of ring.movers) if (arcContains(moverArc(m, t), a)) return 'danger';
  return 'solid';
}

// ------------------------------------------------------------ levels

/** Deterministic random numbers (mulberry32). */
export function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function levelSeed(level: number): number {
  return (level * 7919 + 1013) ^ 0x5bd1e995;
}

export interface LevelParams {
  rings: number;
  gap: number;
  twoGapChance: number;
  dangerCount: number;
  dangerSizeMax: number;
  dangerShare: number;
  moverChance: number;
  /** How fast moving danger swings (base, a random part is added). */
  moverSpeed: number;
  spinChance: number;
  /** Chance for a ring with two small gaps. */
  twinChance: number;
}

/** How hard level n is. */
export function levelParams(level: number): LevelParams {
  const k = Math.max(0, level - 1);
  const c = SPIN;
  return {
    rings: Math.min(c.ringsMax, c.ringsStart + c.ringsPerLevel * k),
    gap: Math.max(c.gapMin, c.gapStart - c.gapShrinkPerLevel * k),
    twoGapChance: Math.max(0, c.twoGapStart - c.twoGapDrop * k),
    dangerCount: Math.min(c.dangerMax, c.dangerStart + c.dangerPerLevel * k),
    dangerSizeMax: Math.min(c.dangerSizeMax, c.dangerSizeStart + c.dangerSizeGrow * k),
    dangerShare: Math.min(c.dangerShareMax, c.dangerShareStart + c.dangerShareGrow * k),
    moverChance: level >= c.moverFromLevel ? Math.min(c.moverChanceMax, c.moverChanceGrow * (level - c.moverFromLevel + 1)) : 0,
    moverSpeed: Math.min(c.moverSpeedMax - c.moverSpeedRange, c.moverSpeedMin + c.moverSpeedGrow * Math.max(0, level - c.moverFromLevel)),
    spinChance: level >= c.spinFromLevel ? Math.min(c.spinChanceMax, c.spinChanceGrow * (level - c.spinFromLevel + 1)) : 0,
    twinChance:
      level >= c.twinFromLevel ? Math.min(c.twinChanceMax, c.twinChanceStart + c.twinChanceGrow * (level - c.twinFromLevel)) : 0,
  };
}

export function paletteFor(level: number): number {
  return (Math.max(1, level) - 1) % PALETTES.length;
}

export function trackFor(level: number): string {
  return SPIN_TRACKS[Math.floor((Math.max(1, level) - 1) / SPIN.levelsPerTrack) % SPIN_TRACKS.length];
}

function makeGaps(rng: () => number, p: LevelParams, first: boolean): Arc[] {
  const size = (): number => Math.max(SPIN.gapMin, p.gap * (0.9 + rng() * 0.2));
  const start = rng() * TAU;
  if (!first && rng() < p.twinChance) {
    // two small gaps on opposite sides: you have to aim more exactly
    const small = (): number => Math.max(SPIN.twinGapMin, p.gap * SPIN.twinGapFactor * (0.95 + rng() * 0.1));
    return [
      { start, size: small() },
      { start: start + Math.PI * (0.85 + rng() * 0.3), size: small() },
    ];
  }
  const a: Arc = { start, size: size() };
  if (first || rng() >= p.twoGapChance) return [a];
  return [a, { start: a.start + Math.PI * (0.7 + rng() * 0.6), size: size() }];
}

function fits(arc: Arc, blocked: Arc[]): boolean {
  return blocked.every((b) => !arcsOverlap(arc, b));
}

/** Builds level n. The same n always gives the same level. */
export function generateLevel(level: number): Level {
  const p = levelParams(level);
  const rng = makeRng(levelSeed(level));
  const rings: Ring[] = [];
  for (let i = 0; i < p.rings; i++) {
    const prev = rings[i - 1];
    let spin = 0;
    const canSpin = prev !== undefined && prev.spin === 0 && i < p.rings - 1;
    if (canSpin && rng() < p.spinChance) {
      spin = (rng() < 0.5 ? -1 : 1) * (SPIN.spinSpeedMin + rng() * (SPIN.spinSpeedMax - SPIN.spinSpeedMin));
    }
    const gaps = makeGaps(rng, p, i === 0);
    const dangers: Arc[] = [];
    const movers: Mover[] = [];
    // The first ring, spinning rings and the ring below a spinning ring stay free of danger.
    const calm = prev === undefined || spin !== 0 || prev.spin !== 0;
    if (!calm) {
      const blocked: Arc[] = [
        ...gaps.map((g) => expandArc(g, SPIN.gapDangerMargin)),
        ...prev.gaps.map((g) => expandArc(g, SPIN.safeMargin)),
      ];
      // the moving danger is placed first, so it still finds room on crowded rings
      if (rng() < p.moverChance) {
        const amp = 0.25 + rng() * 0.35;
        const size = 0.3 + rng() * 0.25;
        const speed = p.moverSpeed + rng() * SPIN.moverSpeedRange;
        const phase = rng() * TAU;
        for (let tries = 0; tries < 24; tries++) {
          const m: Mover = { base: rng() * TAU, size, amp, speed, phase };
          const sweep = moverSweep(m);
          if (fits(sweep, blocked)) {
            movers.push(m);
            blocked.push(expandArc(sweep, SPIN.dangerSpacing));
            break;
          }
        }
      }
      const whole = Math.floor(p.dangerCount);
      const count = whole + (rng() < p.dangerCount - whole ? 1 : 0) - movers.length;
      let budget = p.dangerShare * TAU;
      for (let k = 0; k < count; k++) {
        for (let tries = 0; tries < 24; tries++) {
          const size = SPIN.dangerSizeMin + rng() * (p.dangerSizeMax - SPIN.dangerSizeMin);
          const arc = { start: rng() * TAU, size };
          if (size <= budget && fits(arc, blocked)) {
            dangers.push(arc);
            blocked.push(expandArc(arc, SPIN.dangerSpacing));
            budget -= size;
            break;
          }
        }
      }
    }
    const coin = i > 0 && rng() < SPIN.coinChance ? arcCenter(gaps[0]) : null;
    rings.push({ y: i * SPIN.ringSpacing, gaps, dangers, movers, spin, coin });
  }
  // the ball starts about a third of a turn away from the first gap, so the gap is visible at the side
  const startLocal = arcCenter(rings[0].gaps[0]) + 2.1;
  return {
    number: level,
    rings,
    finishY: p.rings * SPIN.ringSpacing,
    startRot: normAngle(SPIN.ballAngle - startLocal),
    palette: paletteFor(level),
    music: trackFor(level),
  };
}

// ------------------------------------------------------------ ball

export interface Ball {
  /** World y of the ball's lowest point. */
  y: number;
  vy: number;
  /** Index of the next ring below the ball (rings.length = finish platform). */
  ring: number;
  /** Rings passed since the last bounce. */
  streak: number;
  burning: boolean;
  /** After a smash the next landing is safe, even on a danger field. */
  shield: boolean;
}

export type BallEvent =
  | { type: 'bounce'; ring: number; angle: number; streak: number; shielded: boolean }
  | { type: 'pass'; ring: number; angle: number; streak: number }
  | { type: 'fire' }
  | { type: 'smash'; ring: number; angle: number; streak: number }
  | { type: 'die'; ring: number; angle: number }
  | { type: 'finish' };

export function startBall(): Ball {
  const apex = SPIN.bounceVelocity ** 2 / (2 * SPIN.gravity);
  return { y: -apex * 0.6, vy: 0, ring: 0, streak: 0, burning: false, shield: false };
}

export function ringY(level: Level, index: number): number {
  return index >= level.rings.length ? level.finishY : level.rings[index].y;
}

/**
 * Moves the ball by dt. rot = tower rotation, t = level time (for spinning rings and movers).
 * Returns what happened. After 'die' or 'finish' the ball should not be stepped any more.
 */
export function stepBall(level: Level, ball: Ball, rot: number, t: number, dt: number): BallEvent[] {
  const events: BallEvent[] = [];
  ball.vy = Math.min(ball.vy + SPIN.gravity * dt, SPIN.maxFallSpeed);
  let y = ball.y + ball.vy * dt;
  if (ball.vy > 0) {
    while (y >= ringY(level, ball.ring)) {
      const ry = ringY(level, ball.ring);
      if (ball.ring >= level.rings.length) {
        ball.y = ry;
        ball.vy = 0;
        events.push({ type: 'finish' });
        return events;
      }
      const ring = level.rings[ball.ring];
      const angle = localUnderBall(ring, rot, t);
      const cell = cellAt(ring, angle, t);
      if (cell === 'gap') {
        ball.streak += 1;
        events.push({ type: 'pass', ring: ball.ring, angle, streak: ball.streak });
        ball.ring += 1;
        if (ball.streak >= SPIN.fireAfter && !ball.burning) {
          ball.burning = true;
          events.push({ type: 'fire' });
        }
        continue;
      }
      if (ball.burning) {
        ball.streak += 1;
        events.push({ type: 'smash', ring: ball.ring, angle, streak: ball.streak });
        ball.ring += 1;
        ball.burning = false;
        ball.streak = 0;
        ball.shield = true;
        ball.vy *= SPIN.smashSlowdown;
        continue;
      }
      if (cell === 'danger' && !ball.shield) {
        ball.y = ry;
        ball.vy = 0;
        events.push({ type: 'die', ring: ball.ring, angle });
        return events;
      }
      events.push({ type: 'bounce', ring: ball.ring, angle, streak: ball.streak, shielded: cell === 'danger' });
      y = ry;
      ball.vy = -SPIN.bounceVelocity;
      ball.streak = 0;
      ball.shield = false;
      break;
    }
  }
  ball.y = y;
  return events;
}

/** Seconds until the ball (falling freely) reaches world y target. Infinity if never. */
export function timeToReach(ball: Ball, target: number): number {
  const d = target - ball.y;
  if (d <= 0 && ball.vy >= 0) return 0;
  const g = SPIN.gravity;
  const disc = ball.vy * ball.vy + 2 * g * d;
  if (disc < 0) return Infinity;
  return (-ball.vy + Math.sqrt(disc)) / g;
}

// ------------------------------------------------------------ rewards

export function ringPoints(streak: number, level: number): number {
  return Math.max(1, streak) * level;
}

export function levelPoints(level: number): number {
  return SPIN.levelPoints * level;
}

/** Coins for passing rings: one per SPIN.ringsPerCoin rings within a level. */
export function ringCoins(passedBefore: number, passedAfter: number): number {
  return Math.floor(passedAfter / SPIN.ringsPerCoin) - Math.floor(passedBefore / SPIN.ringsPerCoin);
}

export function levelBonusCoins(level: number): number {
  return SPIN.levelBonusBase + Math.floor(level / 2);
}
