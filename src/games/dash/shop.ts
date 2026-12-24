import type { AppContext } from '../../core/scene';
import { ShopScene } from '../../scenes/shop';
import { DashHubScene } from './hub';
import { RUNNERS, drawRunner } from './runners';

export function dashShop(app: AppContext): ShopScene {
  return new ShopScene(app, {
    title: 'Läufer',
    coinKind: 'silver',
    items: RUNNERS.map((r) => ({
      id: r.id,
      name: r.name,
      price: r.price,
      preview: (ctx, cx, cy, t, selected) =>
        drawRunner(ctx, r.id, cx, cy + 46, 92, {
          phase: selected ? t * 11 : 0,
          pose: selected ? 'run' : 'idle',
          facing: 'front',
          t,
        }),
    })),
    coins: (s) => s.dash.coins,
    spend: (s, n) => {
      s.dash.coins -= n;
    },
    owned: (s) => s.dash.owned,
    selected: (s) => s.dash.selected,
    select: (s, id) => {
      s.dash.selected = id;
    },
    hint: 'Silbermünzen sammelst du in Street Dash',
    back: (a) => new DashHubScene(a),
  });
}
