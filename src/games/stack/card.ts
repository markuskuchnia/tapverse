import type { GameCard } from '../types';
import { StackHubScene } from './hub';
import { drawTowerPreview } from './materials';

export const stackCard: GameCard = {
  id: 'stack',
  title: 'SKY STACK',
  tagline: 'Staple bis ins All',
  accent: '#ff7a59',
  coinKind: 'blue',
  coins: (save) => save.stackCoins,
  stat: (save) => `🏆 ${save.stackBest}`,
  isNew: () => false,
  preview: (ctx, save, box, t) => {
    const scale = Math.min(1, box.h / 150);
    drawTowerPreview(ctx, save.selectedBlock, box.x + box.w / 2, box.y + box.h * 0.5 + 60 * scale, t, 0.85 * scale, 14 * scale);
  },
  open: (app) => new StackHubScene(app),
};
