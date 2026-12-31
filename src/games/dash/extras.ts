/**
 * Extras of Street Dash: hoverboards. One hoverboard costs 800 coins and is used up when it is used
 * (like in the well-known runner games): buy as many as you like, keep a stock and use several per run.
 * The stock is a number in the dash save (progress.hoverboards). Board skins are bought separately (boards.ts).
 */
import type { GameSave } from '../../core/storage';
import { DASH } from './config';

export interface ExtraDef {
  id: string;
  name: string;
  price: number;
  /** How to use it (German, short). */
  how: string;
}

export const HOVERBOARD: ExtraDef = {
  id: 'hoverboard',
  name: 'Hoverboard',
  price: DASH.hoverPrice,
  how: 'Doppeltippen (Taste H): 30 s fahren, fängt einen Zusammenstoß ab. Mehrere pro Lauf.',
};

/** Where the stock of hoverboards is kept (save.progress). */
export const HOVER_STOCK = 'hoverboards';
/** Set once the players of the old permanent hoverboard got their boards. */
export const HOVER_COMP_FLAG = 'hoverboards-comp';
/** Id in save.owned of the old hoverboard (bought once, then once per run). Only read for the compensation. */
export const OLD_HOVERBOARD = 'extra:hoverboard';

/** How many hoverboards the player has. */
export function hoverStock(save: GameSave): number {
  return save.progress[HOVER_STOCK] ?? 0;
}

/**
 * Old saves: whoever bought the old permanent hoverboard gets 3 boards, once.
 * Returns true if something changed (then the save should be stored).
 */
export function migrateHoverboards(save: GameSave): boolean {
  if ((save.progress[HOVER_COMP_FLAG] ?? 0) >= 1) return false;
  save.progress[HOVER_COMP_FLAG] = 1;
  if (save.owned.includes(OLD_HOVERBOARD)) {
    save.progress[HOVER_STOCK] = hoverStock(save) + DASH.hoverCompensation;
  }
  return true;
}

/** Buys one hoverboard for the stock. */
export function buyHoverboard(save: GameSave): 'bought' | 'poor' {
  if (save.coins < HOVERBOARD.price) return 'poor';
  save.coins -= HOVERBOARD.price;
  save.progress[HOVER_STOCK] = hoverStock(save) + 1;
  return 'bought';
}

/** Takes one hoverboard from the stock (when it starts in a run). False if there is none. */
export function takeHoverboard(save: GameSave): boolean {
  const n = hoverStock(save);
  if (n <= 0) return false;
  save.progress[HOVER_STOCK] = n - 1;
  return true;
}
