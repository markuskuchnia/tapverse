import type { GameCard } from '../types';
import { HopHubScene } from './hub';
import { drawCardScene } from './preview';

export const hopCard: GameCard = {
  id: 'hop',
  title: 'HOP TOWN',
  tagline: 'Hüpf über Straße & Fluss',
  accent: '#3ddc6b',
  coinKind: 'green',
  coins: (save) => save.hop.coins,
  stat: (save) => `🏆 ${save.hop.best}`,
  isNew: (save) => save.hop.best === 0 && save.hop.level === 1 && save.hop.coins === 0,
  preview: (ctx, save, box, t) => drawCardScene(ctx, save.hop.selected, box.x, box.y, box.w, box.h, t),
  open: (app) => new HopHubScene(app),
};
