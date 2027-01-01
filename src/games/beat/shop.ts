import type { AppContext } from '../../core/scene';
import { ShopScene } from '../../scenes/shop';
import { BeatHubScene } from './hub';
import { SKINS, drawJet, drawSkin } from './skins';

/** Design shop: pink coins from Beat Rush only. Each design comes with a matching jet. 41 designs on 7 pages. */
export function beatShop(app: AppContext): ShopScene {
  return new ShopScene(app, {
    title: 'Figuren',
    coinKind: 'pink',
    items: SKINS.map((s) => ({
      id: s.id,
      name: s.name,
      price: s.price,
      rarity: s.price >= 500 ? 'legendary' : s.price >= 270 ? 'epic' : undefined,
      preview: (ctx, cx, cy, t, selected) => {
        const hop = selected ? Math.abs(Math.sin(t * 4)) * 8 : 0;
        drawSkin(ctx, s.id, cx - 26, cy + 4 - hop, 54, selected ? Math.sin(t * 2) * 0.1 : 0, t);
        drawJet(ctx, s.id, cx + 46, cy - 10 + Math.sin(t * 3) * 3, 40, -0.15, t, 0.7);
      },
    })),
    coins: (s) => s.beat.coins,
    spend: (s, n) => {
      s.beat.coins -= n;
    },
    owned: (s) => s.beat.owned,
    selected: (s) => s.beat.selected,
    select: (s, id) => {
      s.beat.selected = id;
    },
    hint: 'Pinke Münzen gibt es in Beat Rush',
    back: (a) => new BeatHubScene(a),
  });
}
