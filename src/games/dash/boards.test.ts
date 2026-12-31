import { describe, expect, it } from 'vitest';
import { defaultSave } from '../../core/storage';
import { BOARD_SKINS, drawBoardSkin, findBoardSkin, ownsBoardSkin, pickedBoardSkin, sideProjector } from './boards';
import { HOVERBOARD } from './extras';
import { chooseBoardSkin } from './shop';

function fakeCtx(): CanvasRenderingContext2D {
  const gradient = { addColorStop: () => undefined };
  const target: Record<string | symbol, unknown> = { globalAlpha: 1, createLinearGradient: () => gradient, createRadialGradient: () => gradient };
  return new Proxy(target, {
    get: (t, p) => (p in t ? t[p] : () => undefined),
    set: (t, p, v) => {
      t[p] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

describe('hoverboard skins', () => {
  it('about ten skins, rising prices up to 400.000, the basic one is free', () => {
    expect(BOARD_SKINS.length).toBeGreaterThanOrEqual(9);
    expect(BOARD_SKINS[0]).toMatchObject({ id: 'basic', price: 0 });
    for (let i = 1; i < BOARD_SKINS.length; i++) {
      expect(BOARD_SKINS[i].price).toBeGreaterThan(BOARD_SKINS[i - 1].price);
      expect(BOARD_SKINS[i].owned).toBe(`board:${BOARD_SKINS[i].id}`);
    }
    expect(BOARD_SKINS.at(-1)?.price).toBe(400_000);
    expect(BOARD_SKINS.map((b) => b.id)).toContain('cloud');
  });

  it('can only be bought with a hoverboard, costs coins once, and is remembered as the pick', () => {
    const save = defaultSave().dash;
    const cloud = findBoardSkin('cloud');
    save.coins = 100_000;
    expect(chooseBoardSkin(save, cloud)).toBe('needBoard');
    expect(save.coins).toBe(100_000);
    save.owned.push(HOVERBOARD.owned);
    expect(chooseBoardSkin(save, findBoardSkin('galaxy'))).toBe('poor');
    expect(chooseBoardSkin(save, cloud)).toBe('bought');
    expect(save.coins).toBe(100_000 - cloud.price);
    expect(pickedBoardSkin(save).id).toBe('cloud');
    expect(chooseBoardSkin(save, BOARD_SKINS[0])).toBe('selected');
    expect(pickedBoardSkin(save).id).toBe('basic');
    expect(chooseBoardSkin(save, cloud)).toBe('selected');
    expect(save.coins).toBe(100_000 - cloud.price);
  });

  it('a pick that is not owned (or unknown) falls back to the basic board', () => {
    const save = defaultSave().dash;
    save.picks.board = 'galaxy';
    expect(ownsBoardSkin(save, findBoardSkin('galaxy'))).toBe(false);
    expect(pickedBoardSkin(save).id).toBe('basic');
    save.picks.board = 'nope';
    expect(pickedBoardSkin(save).id).toBe('basic');
  });

  it('every skin draws, also while fading', () => {
    const ctx = fakeCtx();
    for (const b of BOARD_SKINS) {
      drawBoardSkin(ctx, b.id, sideProjector(100, 100, 50), { t: 1.3, fading: false });
      drawBoardSkin(ctx, b.id, sideProjector(100, 100, 50), { t: 2.1, fading: true });
    }
  });
});
