import type { GameCard } from '../types';
import { NOSE_ACCENT, NoseHubScene } from './hub';
import { drawPreview } from './preview';

export const noseCard: GameCard = {
  id: 'nose',
  title: 'NOSE UP',
  tagline: 'Hüpf hoch, nies Monster weg!',
  accent: NOSE_ACCENT,
  coinKind: 'violet',
  coins: (save) => save.nose.coins,
  stat: (save) => `🏆 ${save.nose.best}`,
  isNew: (save) => !save.nose.progress.played,
  preview: (ctx, save, box, t) => drawPreview(ctx, box, t, save.nose.selected),
  open: (app) => new NoseHubScene(app),
};
