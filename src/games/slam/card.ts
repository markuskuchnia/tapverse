import type { GameCard } from '../types';
import { SLAM_ACCENT, SlamHubScene } from './hub';
import { drawDemo } from './preview';

export const slamCard: GameCard = {
  id: 'slam',
  title: 'SLAM HOP',
  tagline: 'Tippen, fliegen, dunken!',
  accent: SLAM_ACCENT,
  coinKind: 'bronze',
  coins: (save) => save.slam.coins,
  stat: (save) => `🏆 ${save.slam.best}`,
  isNew: (save) => !save.slam.progress.played,
  preview: (ctx, save, box, t) => drawDemo(ctx, box, t, save.slam.selected, 0, { x: 110, y: 420, w: 340, h: 340 }),
  open: (app) => new SlamHubScene(app),
};
