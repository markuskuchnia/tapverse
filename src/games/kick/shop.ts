import type { AppContext } from '../../core/scene';
import { ShopScene } from '../../scenes/shop';
import { BALLS, drawBall, rotate, IDENTITY } from './balls';
import { KickHubScene } from './hub';

export function kickShop(app: AppContext): ShopScene {
  return new ShopScene(app, {
    title: 'Bälle',
    coinKind: 'cyan',
    items: BALLS.map((b) => ({
      id: b.id,
      name: b.name,
      price: b.price,
      preview: (ctx, cx, cy, t, selected) => {
        const bounce = selected ? Math.abs(Math.sin(t * 4)) * 10 : 0;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 34, 30 - bounce * 0.8, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        const m = rotate(rotate(IDENTITY, 1, 0, 0, t * 1.6), 0, 1, 0, 0.5);
        drawBall(ctx, b.id, cx, cy - bounce, 32, m, t);
      },
    })),
    coins: (s) => s.kick.coins,
    spend: (s, n) => {
      s.kick.coins -= n;
    },
    owned: (s) => s.kick.owned,
    selected: (s) => s.kick.selected,
    select: (s, id) => {
      s.kick.selected = id;
    },
    hint: 'Türkis-Münzen gibt es für Tore, Sterne und Knöchelbrecher',
    back: (a) => new KickHubScene(a),
  });
}
