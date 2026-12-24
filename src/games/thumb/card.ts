import { drawGlow } from '../../core/ui';
import type { GameCard } from '../types';
import { drawDuelPreview } from './hud';
import { ThumbHubScene } from './hub';

export const thumbCard: GameCard = {
  id: 'thumb',
  title: 'DAUMEN-DUELL',
  tagline: 'Zu zweit oder gegen Bot',
  accent: '#ff8a3d',
  coinKind: 'bronze',
  coins: (save) => save.thumb.coins,
  stat: (save) => `🏆 ${save.thumb.best} ${save.thumb.best === 1 ? 'Sieg' : 'Siege'}`,
  isNew: (save) => save.thumb.best === 0 && save.thumb.level === 1 && save.thumb.coins === 0,
  preview: (ctx, save, box, t) => {
    const bg = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h);
    bg.addColorStop(0, '#24163f');
    bg.addColorStop(1, '#0f0b24');
    ctx.fillStyle = bg;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    drawGlow(ctx, cx, cy, Math.max(box.w, box.h) * 0.6, 'rgba(255,138,61,0.35)');
    // the hands lie sideways: thumbs fight in the middle of the tile
    const s = Math.min(box.w / 330, box.h / 175);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-Math.PI / 2);
    ctx.scale(s, s);
    ctx.translate(-225, -400);
    drawDuelPreview(ctx, t, save.thumb.selected, save.thumb.selected === 'classic' ? 'tattoo' : 'classic');
    ctx.restore();
  },
  open: (app) => new ThumbHubScene(app),
};
