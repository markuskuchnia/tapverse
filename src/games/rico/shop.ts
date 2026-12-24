import type { AppContext } from '../../core/scene';
import { ShopScene } from '../../scenes/shop';
import { RicoHubScene } from './hub';
import { OUTFITS, drawRico } from './rico';

export function ricoShop(app: AppContext): ShopScene {
  return new ShopScene(app, {
    title: 'Outfits',
    coinKind: 'red',
    items: OUTFITS.map((o) => ({
      id: o.id,
      name: o.name,
      price: o.price,
      preview: (ctx, cx, cy, t, selected) =>
        drawRico(ctx, o.id, cx - 6, cy + 46, t, { aim: selected ? -18 + Math.sin(t * 2) * 10 : -8, scale: 1.12 }),
    })),
    coins: (s) => s.rico.coins,
    spend: (s, n) => {
      s.rico.coins -= n;
    },
    owned: (s) => s.rico.owned,
    selected: (s) => s.rico.selected,
    select: (s, id) => {
      s.rico.selected = id;
    },
    hint: 'Rote Münzen gibt es für Sterne in Rico Shot',
    back: (a) => new RicoHubScene(a),
  });
}
