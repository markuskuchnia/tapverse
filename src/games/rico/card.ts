import { drawCircle, drawGlow, fillRoundRect } from '../../core/ui';
import type { GameCard } from '../types';
import { BAND_COLORS, drawNinja } from './draw';
import { totalStars } from './logic';
import { drawRico, findOutfit } from './rico';
import { RicoHubScene } from './hub';
import type { Body } from './world';

const dummy: Body = {
  id: 2,
  kind: 'ninja',
  x: 0,
  y: 0,
  w: 26,
  h: 46,
  vx: 0,
  vy: 0,
  out: false,
  outT: 0,
  gone: false,
  rot: 0,
  spin: 0,
  flip: true,
  hang: null,
  ground: true,
  carrier: null,
  fuse: -1,
};

export const ricoCard: GameCard = {
  id: 'rico',
  title: 'RICO SHOT',
  tagline: 'Ein Schuss. Viele Ninjas.',
  accent: '#ff3b4e',
  coinKind: 'red',
  coins: (save) => save.rico.coins,
  stat: (save) => `⭐ ${totalStars(save.rico.progress)}`,
  isNew: (save) => save.rico.best === 0 && save.rico.level === 1 && save.rico.coins === 0,
  preview: (ctx, save, box, t) => {
    const s = box.h / 110;
    const ground = box.y + box.h - 8 * s;
    // dusk glow, floor and a stone pillar
    drawGlow(ctx, box.x + box.w * 0.7, ground - 10, box.h * 0.9, 'rgba(255,120,80,0.35)');
    fillRoundRect(ctx, box.x - 4, ground, box.w + 8, 12 * s, 2, '#7a3f22');
    fillRoundRect(ctx, box.x - 4, ground, box.w + 8, 2, 1, '#c98a55');
    const pillarX = box.x + box.w * 0.48;
    fillRoundRect(ctx, pillarX - 7 * s, ground - 50 * s, 14 * s, 50 * s, 2, '#6e5b72');
    fillRoundRect(ctx, pillarX - 7 * s, ground - 50 * s, 14 * s, 2, 1, '#a28da0');
    fillRoundRect(ctx, box.x - 4, box.y, box.w + 8, 5 * s, 1, '#6e5b72');

    const outfit = findOutfit(save.rico.selected);
    const rx = box.x + 22 * s + 8;
    const shoulder = { x: rx, y: ground - 44 * s };
    const target = { x: box.x + box.w - 24 * s, y: ground - 22 * s };
    const top = box.y + 5 * s;
    const mirrorY = 2 * top - target.y;
    const aim = (Math.atan2(mirrorY - shoulder.y, target.x - shoulder.x) * 180) / Math.PI;
    const a = (aim * Math.PI) / 180;
    const bounceX = shoulder.x + ((top - shoulder.y) / Math.sin(a)) * Math.cos(a);
    const cycle = 2.6;
    const c = t % cycle;
    if (c < 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,42,58,0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(shoulder.x + Math.cos(a) * 30 * s, shoulder.y + Math.sin(a) * 30 * s);
      ctx.lineTo(bounceX, top);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.restore();
    }
    const fly = (c - 1) / 0.3;
    if (fly >= 0 && fly <= 1) {
      const l1 = Math.hypot(bounceX - shoulder.x, top - shoulder.y);
      const l2 = Math.hypot(target.x - bounceX, target.y - top);
      const d = fly * (l1 + l2);
      const p = d < l1 ? { x: shoulder.x + ((bounceX - shoulder.x) * d) / l1, y: shoulder.y + ((top - shoulder.y) * d) / l1 } : { x: bounceX + ((target.x - bounceX) * (d - l1)) / l2, y: top + ((target.y - top) * (d - l1)) / l2 };
      drawGlow(ctx, p.x, p.y, 9, 'rgba(255,210,120,0.9)');
      drawCircle(ctx, p.x, p.y, 2, '#fff6d8');
    }
    const hit = c - 1.3;
    dummy.out = hit > 0;
    dummy.outT = Math.max(0, hit);
    dummy.x = target.x + (hit > 0 ? hit * 60 * s : 0);
    dummy.y = ground - 23 - (hit > 0 ? Math.sin(Math.min(1, hit * 1.5) * Math.PI) * 26 * s : 0);
    dummy.rot = hit > 0 ? hit * 10 : 0;
    if (hit < 1.1) {
      ctx.save();
      ctx.translate(dummy.x, ground);
      ctx.scale(s, s);
      ctx.translate(-dummy.x, -ground);
      drawNinja(ctx, dummy, t, BAND_COLORS[0]);
      ctx.restore();
    }
    drawRico(ctx, outfit.id, rx, ground, t, { aim, recoil: c > 1 && c < 1.15 ? 1 : 0, scale: s });
  },
  open: (app) => new RicoHubScene(app),
};
