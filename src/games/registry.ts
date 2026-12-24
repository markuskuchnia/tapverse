import { beatCard } from './beat/card';
import { dashCard } from './dash/card';
import { hopCard } from './hop/card';
import { pilotCard } from './pilot/card';
import { ricoCard } from './rico/card';
import { spinCard } from './spin/card';
import { stackCard } from './stack/card';
import { thumbCard } from './thumb/card';
import type { GameCard } from './types';

/** All games of Tapverse, in the order of the home screen (2 columns). */
export const GAMES: readonly GameCard[] = [
  ricoCard,
  dashCard,
  beatCard,
  thumbCard,
  spinCard,
  hopCard,
  stackCard,
  pilotCard,
];
