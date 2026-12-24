import type { GameCard } from '../types';
import { DashHubScene } from './hub';
import { drawStreetPreview } from './preview';

export const dashCard: GameCard = {
  id: 'dash',
  title: 'STREET DASH',
  tagline: 'Renn, spring, rutsch!',
  accent: '#ffc21a',
  coinKind: 'silver',
  coins: (save) => save.dash.coins,
  stat: (save) => `🏆 ${save.dash.best}`,
  isNew: (save) => save.dash.best === 0 && save.dash.level === 1 && save.dash.coins === 0,
  preview: (ctx, save, box, t) => {
    drawStreetPreview(ctx, box, t, { runner: save.dash.selected, facing: 'back', runnerScale: 0.55 });
  },
  open: (app) => new DashHubScene(app),
};
