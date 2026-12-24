import type { AppContext } from '../../core/scene';
import { ShopScene } from '../../scenes/shop';
import { drawHandIcon, thumbPose } from './hands';
import { ThumbHubScene } from './hub';
import { SKINS } from './skins';

/** Shop for hand designs, paid with bronze coins. */
export function thumbShop(app: AppContext): ShopScene {
  return new ShopScene(app, {
    title: 'Hände',
    coinKind: 'bronze',
    items: SKINS.map((s) => ({
      id: s.id,
      name: s.name,
      price: s.price,
      preview: (ctx, cx, cy, t, selected) => {
        // the chosen design taps its thumb now and then
        const u = t % 1.6;
        const x = 226 + Math.sin(t * 2) * 12;
        const pose = !selected
          ? thumbPose('idle', 0, x, t, 0, 0)
          : u < 0.1
            ? thumbPose('windup', u / 0.1, x, t, 0, 0)
            : u < 0.55
              ? thumbPose('down', (u - 0.1) / 0.45, x, t, 0, 0)
              : u < 0.7
                ? thumbPose('back', (u - 0.55) / 0.15, x, t, 0, 0)
                : thumbPose('idle', 0, x, t, 0, 0);
        drawHandIcon(ctx, s.id, cx, cy + 6, 0.48, t, pose);
      },
    })),
    coins: (save) => save.thumb.coins,
    spend: (save, n) => {
      save.thumb.coins -= n;
    },
    owned: (save) => save.thumb.owned,
    selected: (save) => save.thumb.selected,
    select: (save, id) => {
      save.thumb.selected = id;
    },
    hint: 'Bronzemünzen gibt es für Siege im Daumen-Duell',
    back: (a) => new ThumbHubScene(a),
  });
}
