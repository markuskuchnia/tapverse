import type { AppContext } from '../../core/scene';
import { ShopScene } from '../../scenes/shop';
import { CHARACTERS } from './characters';
import { HopHubScene } from './hub';
import { drawCharacterTile } from './preview';

export function hopShop(app: AppContext): ShopScene {
  return new ShopScene(app, {
    title: 'Figuren',
    coinKind: 'green',
    items: CHARACTERS.map((c) => ({
      id: c.id,
      name: c.name,
      price: c.price,
      preview: (ctx, cx, cy, t, selected) => drawCharacterTile(ctx, c.id, cx, cy, t, selected),
    })),
    coins: (s) => s.hop.coins,
    spend: (s, n) => {
      s.hop.coins -= n;
    },
    owned: (s) => s.hop.owned,
    selected: (s) => s.hop.selected,
    select: (s, id) => {
      s.hop.selected = id;
    },
    hint: 'Grüne Münzen findest du auf den Wiesen',
    back: (a) => new HopHubScene(a),
  });
}
