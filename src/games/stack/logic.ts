import { STACK, type StackConfig } from './config';

/** A block on one row of the tower: x is the left edge. */
export interface Block {
  x: number;
  w: number;
}

export type PlaceResult =
  | { kind: 'miss' }
  | { kind: 'perfect'; block: Block; streak: number; grew: boolean }
  | { kind: 'cut'; block: Block; cut: Block };

/**
 * Drops the moving block onto the block below.
 * - Nearly exact: snaps into place (perfect). Every n-th perfect in a row widens the block.
 * - Otherwise the overhang is cut off.
 * - No overlap at all: miss, game over.
 */
export function placeBlock(
  below: Block,
  moving: Block,
  streak: number,
  cfg: StackConfig = STACK,
): PlaceResult {
  const dx = moving.x - below.x;

  if (Math.abs(dx) <= cfg.perfectTolerance) {
    const newStreak = streak + 1;
    if (newStreak % cfg.perfectStreakForGrow === 0 && below.w < cfg.startWidth) {
      const w = Math.min(cfg.startWidth, below.w + cfg.growAmount);
      return {
        kind: 'perfect',
        block: { x: below.x - (w - below.w) / 2, w },
        streak: newStreak,
        grew: true,
      };
    }
    return { kind: 'perfect', block: { x: below.x, w: below.w }, streak: newStreak, grew: false };
  }

  const left = Math.max(below.x, moving.x);
  const right = Math.min(below.x + below.w, moving.x + moving.w);
  const overlap = right - left;
  if (overlap <= 0) return { kind: 'miss' };

  const cut =
    dx < 0
      ? { x: moving.x, w: left - moving.x }
      : { x: right, w: moving.x + moving.w - right };
  return { kind: 'cut', block: { x: left, w: overlap }, cut };
}

/** Moves a value back and forth between min and max at constant speed. */
export function pingPong(
  pos: number,
  dir: 1 | -1,
  speed: number,
  dt: number,
  min: number,
  max: number,
): { pos: number; dir: 1 | -1 } {
  let p = pos + dir * speed * dt;
  let d = dir;
  if (p > max) {
    p = max - (p - max);
    d = -1;
  } else if (p < min) {
    p = min + (min - p);
    d = 1;
  }
  return { pos: p, dir: d };
}

export function speedFor(score: number, cfg: StackConfig = STACK): number {
  return Math.min(cfg.speedMax, cfg.speedStart + cfg.speedPerBlock * score);
}
