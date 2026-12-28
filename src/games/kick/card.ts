import type { GameCard } from '../types';
import { KickHubScene } from './hub';
import { totalStars } from './logic';
import { drawKickPreview } from './preview';

export const kickCard: GameCard = {
  id: 'kick',
  title: 'KICK FLICK',
  tagline: 'Dribbeln, tricksen, Tor!',
  accent: '#4ff0e0',
  coinKind: 'cyan',
  coins: (save) => save.kick.coins,
  stat: (save) => `⭐ ${totalStars(save.kick.progress)}`,
  isNew: (save) => save.kick.best === 0 && save.kick.level === 1 && save.kick.coins === 0,
  preview: (ctx, save, box, t) => drawKickPreview(ctx, box, t, save.kick.selected),
  open: (app) => new KickHubScene(app),
};
