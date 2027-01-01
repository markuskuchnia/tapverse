import type { AppContext } from '../../core/scene';
import { ShopScene } from '../../scenes/shop';
import { SKINS, drawHero } from './hero';
import { NoseHubScene } from './hub';

export function noseShop(app: AppContext): ShopScene {
  return new ShopScene(app, {
    title: 'Figuren',
    coinKind: 'violet',
    items: SKINS.map((s) => ({
      id: s.id,
      name: s.name,
      price: s.price,
      preview: (ctx, cx, cy, t, selected) => {
        const k = selected ? (t * 1.6) % 1 : 0;
        const hop = selected ? Math.sin(k * Math.PI) * 18 : 0;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 40, 26 - hop * 0.5, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        const sneeze = t % 3 < 0.3;
        drawHero(
          ctx,
          s.id,
          cx - 6,
          cy + 38 - hop,
          {
            facing: 1,
            squash: selected && k < 0.1 ? 0.6 : 0,
            aim: sneeze ? 0.3 : null,
            aimK: sneeze ? 1 : 0,
            sneeze: sneeze ? 0.8 : 0,
            vy: selected ? Math.cos(k * Math.PI) * 600 : 0,
            t,
          },
          1.15,
        );
      },
    })),
    coins: (save) => save.nose.coins,
    spend: (save, n) => {
      save.nose.coins -= n;
    },
    owned: (save) => save.nose.owned,
    selected: (save) => save.nose.selected,
    select: (save, id) => {
      save.nose.selected = id;
    },
    hint: 'Lila Münzen sammelst du beim Hochhüpfen',
    back: (a) => new NoseHubScene(a),
  });
}
