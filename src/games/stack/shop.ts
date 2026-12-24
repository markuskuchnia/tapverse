import type { AppContext } from '../../core/scene';
import { ShopScene } from '../../scenes/shop';
import { StackHubScene } from './hub';
import { MATERIALS, drawTowerPreview } from './materials';

export function stackShop(app: AppContext): ShopScene {
  return new ShopScene(app, {
    title: 'Blöcke',
    coinKind: 'blue',
    items: MATERIALS.map((m) => ({
      id: m.id,
      name: m.name,
      price: m.price,
      preview: (ctx, cx, cy, t, selected) => drawTowerPreview(ctx, m.id, cx, cy + 48, t, 0.85, selected ? 10 : 0),
    })),
    coins: (s) => s.stackCoins,
    spend: (s, n) => {
      s.stackCoins -= n;
    },
    owned: (s) => s.ownedBlocks,
    selected: (s) => s.selectedBlock,
    select: (s, id) => {
      s.selectedBlock = id;
    },
    hint: 'Blaue Münzen gibt es für perfekte Blöcke',
    back: (a) => new StackHubScene(a),
  });
}
