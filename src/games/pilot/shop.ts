import type { AppContext } from '../../core/scene';
import { ShopScene } from '../../scenes/shop';
import { PilotHubScene } from './hub';
import { SKINS, drawSkin } from './skins';

export function pilotShop(app: AppContext): ShopScene {
  return new ShopScene(app, {
    title: 'Figuren',
    coinKind: 'gold',
    items: SKINS.map((s) => ({
      id: s.id,
      name: s.name,
      price: s.price,
      preview: (ctx, cx, cy, t, selected) =>
        drawSkin(ctx, s.id, cx, cy + (selected ? Math.sin(t * 4) * 5 : 0), 62, selected ? Math.sin(t * 2) * 0.08 : 0, t),
    })),
    coins: (s) => s.pilotCoins,
    spend: (s, n) => {
      s.pilotCoins -= n;
    },
    owned: (s) => s.ownedSkins,
    selected: (s) => s.selectedSkin,
    select: (s, id) => {
      s.selectedSkin = id;
    },
    hint: 'Goldmünzen sammelst du in Pixel Pilot',
    back: (a) => new PilotHubScene(a),
  });
}
