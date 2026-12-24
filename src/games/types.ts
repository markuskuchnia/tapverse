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
   * background first. Sizes used: about 186 x 176 (big card) and 177 x 92 (small card).
   */
  preview(ctx: CanvasRenderingContext2D, save: SaveData, box: Box, t: number): void;
  /** The game's start screen (hub). */
  open(app: AppContext): Scene;
}
