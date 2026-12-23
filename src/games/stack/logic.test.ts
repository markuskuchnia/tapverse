import { describe, expect, it } from 'vitest';
import { STACK } from './config';
import { pingPong, placeBlock, speedFor } from './logic';

const below = { x: 100, w: 200 };

describe('placeBlock', () => {
  it('snaps a nearly exact block into place and counts the streak', () => {
    const res = placeBlock(below, { x: 104, w: 200 }, 0);
    expect(res).toEqual({ kind: 'perfect', block: { x: 100, w: 200 }, streak: 1, grew: false });
  });

  it('cuts the overhang on the right', () => {
    const res = placeBlock(below, { x: 150, w: 200 }, 3);
    expect(res).toEqual({ kind: 'cut', block: { x: 150, w: 150 }, cut: { x: 300, w: 50 } });
  });

  it('cuts the overhang on the left', () => {
    const res = placeBlock(below, { x: 40, w: 200 }, 0);
    expect(res).toEqual({ kind: 'cut', block: { x: 100, w: 140 }, cut: { x: 40, w: 60 } });
  });

  it('is a miss without any overlap', () => {
    expect(placeBlock(below, { x: 300, w: 200 }, 0)).toEqual({ kind: 'miss' });
    expect(placeBlock(below, { x: -120, w: 200 }, 0)).toEqual({ kind: 'miss' });
  });

  it('widens the block after every 5th perfect placement in a row', () => {
    const small = { x: 100, w: 120 };
    const res = placeBlock(small, { x: 100, w: 120 }, 4);
    expect(res.kind).toBe('perfect');
    if (res.kind !== 'perfect') return;
    expect(res.grew).toBe(true);
    expect(res.streak).toBe(5);
    expect(res.block.w).toBe(120 + STACK.growAmount);
    // grows evenly to both sides
    expect(res.block.x + res.block.w / 2).toBe(small.x + small.w / 2);
  });

  it('never grows beyond the start width', () => {
    const almostFull = { x: 0, w: STACK.startWidth - 5 };
    const res = placeBlock(almostFull, { ...almostFull }, 9);
    if (res.kind !== 'perfect') throw new Error('expected perfect');
    expect(res.block.w).toBe(STACK.startWidth);
  });

  it('does not grow when already at full width', () => {
    const full = { x: 0, w: STACK.startWidth };
    const res = placeBlock(full, { ...full }, 4);
    if (res.kind !== 'perfect') throw new Error('expected perfect');
    expect(res.grew).toBe(false);
    expect(res.block.w).toBe(STACK.startWidth);
  });
});

describe('pingPong', () => {
  it('moves at constant speed', () => {
    expect(pingPong(50, 1, 100, 0.1, 0, 100)).toEqual({ pos: 60, dir: 1 });
  });

  it('bounces off the edges', () => {
    expect(pingPong(95, 1, 100, 0.1, 0, 100)).toEqual({ pos: 95, dir: -1 });
    expect(pingPong(5, -1, 100, 0.1, 0, 100)).toEqual({ pos: 5, dir: 1 });
  });
});

describe('speedFor', () => {
  it('rises with the score and is capped', () => {
    expect(speedFor(0)).toBe(STACK.speedStart);
    expect(speedFor(10)).toBeGreaterThan(speedFor(0));
    expect(speedFor(10_000)).toBe(STACK.speedMax);
  });
});
