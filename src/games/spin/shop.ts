import type { AppContext } from '../../core/scene';
import { drawGlow } from '../../core/ui';
import { ShopScene } from '../../scenes/shop';
import { BALLS, drawBall, trailColor } from './balls';
import { SpinHubScene } from './hub';

export function spinShop(app: AppContext): ShopScene {
  return new ShopScene(app, {
    title: 'Kugeln',
    coinKind: 'orange',
    items: BALLS.map((b) => ({
      id: b.id,
      name: b.name,
      price: b.price,
      preview: (ctx, cx, cy, t, selected) => {
        const bounce = selected ? Math.abs(Math.sin(t * 4)) * 10 : 0;
        drawGlow(ctx, cx, cy + 4, 46, trailColor(b, t), 0.35);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 34, 22 - bounce * 0.6, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        drawBall(ctx, b.id, cx, cy - bounce, 28, t, t * (selected ? 2 : 0.6));
      },
    })),
    coins: (s) => s.spin.coins,
    spend: (s, n) => {
      s.spin.coins -= n;
    },
    owned: (s) => s.spin.owned,
    selected: (s) => s.spin.selected,
    select: (s, id) => {
      s.spin.selected = id;
    },
    hint: 'Orange Münzen gibt es in Spin Drop',
    back: (a) => new SpinHubScene(a),
  });
}
