import type { AppContext, Scene } from '../core/scene';
import type { GameId, SaveData } from '../core/storage';
import type { CoinKind } from '../core/ui';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How a game shows up on the home screen. Every game exports one from its card.ts. */
export interface GameCard {
  id: GameId;
  /** Name in capitals, e.g. 'SKY STACK'. */
  title: string;
  /** Short German slogan, max. about 26 characters. */
  tagline: string;
  /** Main color as #rrggbb. */
  accent: string;
  coinKind: CoinKind;
  coins(save: SaveData): number;
  /** Short record text, e.g. '🏆 42' or '⭐ 3 / 6'. */
  stat(save: SaveData): string;
  /** True while the game was never played (shows a "NEU" badge). */
  isNew(save: SaveData): boolean;
  /**
   * Animated mini scene inside box. The caller clips to the box and fills a dark
   * background first. The home screen uses about 118 x 92 per game tile (3 x 3 grid) and
   * 206 x 104 for the wide featured tile on top; keep it readable at those sizes and scale
   * with box.w / box.h.
   */
  preview(ctx: CanvasRenderingContext2D, save: SaveData, box: Box, t: number): void;
  /** The game's start screen (hub). */
  open(app: AppContext): Scene;
}
