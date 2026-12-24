import { fillRoundRect } from '../../core/ui';
import type { GameCard } from '../types';
import { PilotHubScene } from './hub';
import { drawSkin } from './skins';
import { findWorld } from './worlds';

export const pilotCard: GameCard = {
  id: 'pilot',
  title: 'PIXEL PILOT',
  tagline: 'Flieg durch die Lücken',
  accent: '#3fb6ff',
  coinKind: 'gold',
  coins: (save) => save.pilotCoins,
  stat: (save) => `🏆 ${save.pilotBest}`,
  isNew: () => false,
  preview: (ctx, save, box, t) => {
    const world = findWorld(save.selectedWorld);
    const s = Math.min(1, box.h / 170);
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const px = cx + 34 * s;
    const gap = 64 * s;
    fillRoundRect(ctx, px - 18 * s, box.y - 10, 36 * s, cy - gap / 2 - box.y + 10, 10 * s, world.pillar);
    fillRoundRect(ctx, px - 18 * s, cy + gap / 2, 36 * s, box.y + box.h - cy, 10 * s, world.pillar);
    fillRoundRect(ctx, px - 21 * s, cy - gap / 2 - 8 * s, 42 * s, 8 * s, 3, world.pillarLight);
    fillRoundRect(ctx, px - 21 * s, cy + gap / 2, 42 * s, 8 * s, 3, world.pillarLight);
    const bob = Math.sin(t * 3) * 14 * s;
    drawSkin(ctx, save.selectedSkin, cx - 36 * s, cy + bob, 46 * s, Math.sin(t * 3) * 0.2, t);
  },
  open: (app) => new PilotHubScene(app),
};
