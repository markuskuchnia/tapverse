import type { GameCard } from '../types';
import { SpinHubScene } from './hub';
import { paletteFor } from './logic';
import { PALETTES } from './palettes';
import { drawBackground, drawDemoTower } from './tower';

export const spinCard: GameCard = {
  id: 'spin',
  title: 'SPIN DROP',
  tagline: 'Dreh den Turm, fall tief',
  accent: '#ff8a1f',
  coinKind: 'orange',
  coins: (save) => save.spin.coins,
  stat: (save) => `🏁 Level ${save.spin.level}`,
  isNew: (save) => save.spin.best === 0 && save.spin.level === 1 && save.spin.coins === 0,
  preview: (ctx, save, box, t) => {
    const palette = paletteFor(save.spin.level);
    drawBackground(ctx, PALETTES[palette], t * 40, t, box.w, box.h, box.x, box.y);
    const s = Math.min(box.w / 330, box.h / 250);
    drawDemoTower(ctx, box.x + box.w / 2, box.y + box.h * 0.36, s, t, save.spin.selected, palette, 4, box.y + box.h);
  },
  open: (app) => new SpinHubScene(app),
};
