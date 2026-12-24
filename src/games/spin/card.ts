import type { GameCard } from '../types';
import { SpinHubScene } from './hub';
import { paletteFor } from './logic';
import { PALETTES } from './palettes';
import { drawBackdrop } from './backdrop';
import { drawDemoTower } from './tower';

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
    drawBackdrop(ctx, PALETTES[palette], t * 40, t, box.w, box.h, box.x, box.y);
    // a wide box shows the tower a bit to the right, so the badges on the left stay free
    const wide = box.w / box.h > 1.6;
    const s = wide ? box.h / 220 : Math.min(box.w / 330, box.h / 250);
    const cx = box.x + box.w * (wide ? 0.6 : 0.5);
    drawDemoTower(ctx, cx, box.y + box.h * (wide ? 0.5 : 0.36), s, t, save.spin.selected, palette, 4, box.y + box.h);
  },
  open: (app) => new SpinHubScene(app),
};
