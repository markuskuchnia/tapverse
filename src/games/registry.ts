import { beatCard } from './beat/card';
import { hopCard } from './hop/card';
import { pilotCard } from './pilot/card';
import { spinCard } from './spin/card';
import { stackCard } from './stack/card';
import type { GameCard } from './types';

/** All games of Tapverse, in the order of the home screen. */
export const GAMES: readonly GameCard[] = [stackCard, pilotCard, beatCard, spinCard, hopCard];
