import { describe, expect, it } from 'vitest';
import { defaultSave, loadSave, writeSave } from '../../core/storage';
import { DASH } from './config';
import { HOVERBOARD, HOVER_COMP_FLAG, OLD_HOVERBOARD, buyHoverboard, hoverStock, migrateHoverboards, takeHoverboard } from './extras';

describe('hoverboards are used up and bought one by one', () => {
  it('one hoverboard costs 800; buying more makes a stock', () => {
    const save = defaultSave().dash;
    expect(HOVERBOARD.price).toBe(800);
    save.coins = 700;
    expect(buyHoverboard(save)).toBe('poor');
    expect(hoverStock(save)).toBe(0);
    expect(save.coins).toBe(700);
    save.coins = 2500;
    expect(buyHoverboard(save)).toBe('bought');
    expect(buyHoverboard(save)).toBe('bought');
    expect(buyHoverboard(save)).toBe('bought');
    expect(buyHoverboard(save)).toBe('poor');
    expect(hoverStock(save)).toBe(3);
    expect(save.coins).toBe(100);
  });

  it('using one takes it from the stock; none left: nothing happens', () => {
    const save = defaultSave().dash;
    save.progress.hoverboards = 2;
    expect(takeHoverboard(save)).toBe(true);
    expect(takeHoverboard(save)).toBe(true);
    expect(hoverStock(save)).toBe(0);
    expect(takeHoverboard(save)).toBe(false);
    expect(hoverStock(save)).toBe(0);
  });

  it('players of the old hoverboard get 3 boards, once', () => {
    const save = defaultSave().dash;
    save.owned.push(OLD_HOVERBOARD);
    save.progress.hoverboards = 1;
    expect(migrateHoverboards(save)).toBe(true);
    expect(hoverStock(save)).toBe(1 + DASH.hoverCompensation);
    expect(DASH.hoverCompensation).toBe(3);
    expect(save.progress[HOVER_COMP_FLAG]).toBe(1);
    // never again, also after using them up
    save.progress.hoverboards = 0;
    expect(migrateHoverboards(save)).toBe(false);
    expect(hoverStock(save)).toBe(0);
    // without the old hoverboard: nothing, only the flag
    const fresh = defaultSave().dash;
    expect(migrateHoverboards(fresh)).toBe(true);
    expect(hoverStock(fresh)).toBe(0);
    expect(migrateHoverboards(fresh)).toBe(false);
  });

  it('the stock and the flag survive saving and loading', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    const save = defaultSave();
    save.dash.owned.push(OLD_HOVERBOARD);
    migrateHoverboards(save.dash);
    writeSave(storage, save);
    const back = loadSave(storage);
    expect(hoverStock(back.dash)).toBe(3);
    expect(migrateHoverboards(back.dash)).toBe(false);
  });
});
