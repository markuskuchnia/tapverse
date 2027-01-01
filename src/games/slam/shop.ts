import type { AppContext } from '../../core/scene';
import { ShopScene } from '../../scenes/shop';
import { BALLS, drawBall } from './balls';
import { SlamHubScene } from './hub';

export function slamShop(app: AppContext): ShopScene {
  return new ShopScene(app, {
    title: 'Bälle',
    coinKind: 'bronze',
    items: BALLS.map((b) => ({
      id: b.id,
      name: b.name,
      price: b.price,
      preview: (ctx, cx, cy, t, selected) => {
        const bounce = selected ? Math.abs(Math.sin(t * 4)) * 12 : 0;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 36, 30 - bounce * 0.8, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        drawBall(ctx, b.id, cx, cy - bounce, 30, t * (selected ? 3 : 1.2), t, 0);
      },
    })),
    coins: (s) => s.slam.coins,
    spend: (s, n) => {
      s.slam.coins -= n;
    },
    owned: (s) => s.slam.owned,
    selected: (s) => s.slam.selected,
    select: (s, id) => {
      s.slam.selected = id;
    },
    hint: 'Bronze-Münzen gibt es für Körbe, Swishes und Feuer',
    back: (a) => new SlamHubScene(a),
  });
}
