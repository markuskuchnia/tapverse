/** Extras of Street Dash: things bought once in the shop that help during a run (looks and rules). */
import type { GameSave } from '../../core/storage';
import { DASH } from './config';

export interface ExtraDef {
  id: string;
  /** Id in save.owned. */
  owned: string;
  name: string;
  price: number;
  /** How to use it (German, short). */
  how: string;
}

export const HOVERBOARD: ExtraDef = {
  id: 'hoverboard',
  owned: 'extra:hoverboard',
  name: 'Hoverboard',
  price: DASH.hoverPrice,
  how: 'Doppeltippen (Taste H): 30 s fahren, fängt einen Zusammenstoß ab. Einmal pro Lauf.',
};

export const EXTRAS: ExtraDef[] = [HOVERBOARD];

export function ownsHoverboard(save: GameSave): boolean {
  return save.owned.includes(HOVERBOARD.owned);
}
