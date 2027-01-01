import { beatCard } from './beat/card';
import { dashCard } from './dash/card';
import { hopCard } from './hop/card';
import { kickCard } from './kick/card';
import { pilotCard } from './pilot/card';
import { ricoCard } from './rico/card';
import { slamCard } from './slam/card';
import { spinCard } from './spin/card';
import { stackCard } from './stack/card';
import type { GameCard } from './types';

/** All games of Tapverse, in the order of the home screen (3 x 3 grid). */
export const GAMES: readonly GameCard[] = [
  kickCard,
  ricoCard,
  dashCard,
  beatCard,
  slamCard,
  spinCard,
  hopCard,
  stackCard,
  pilotCard,
];
