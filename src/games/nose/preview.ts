/**
 * A small animated scene for the home tile and the hub: Niesel bounces up from platform to
 * platform, sneezes a bubble at a monster, a coin sparkles. Pure looks.
 */
import { drawCircle, drawCoin } from '../../core/ui';
import type { Box } from '../types';
import { drawItem, drawMonster, drawPlatform, drawShot } from './draw';
import { drawHero, findSkin } from './hero';
import type { PlatformKind } from './logic';

const FX = { squish: 0, alpha: 1, fuse: -1, broken: 0 };
const KINDS: PlatformKind[] = ['normal', 'moveX', 'normal', 'break', 'normal', 'vanish'];

/**
 * Draws the demo into box, on a virtual stage of at least 150 x 104 that is scaled to fit
 * (wider or taller boxes show more sky).
 */
export function drawPreview(ctx: CanvasRenderingContext2D, box: Box, t: number, skinId: string): void {
  const s = Math.min(box.w / 150, box.h / 104);
  const vw = box.w / s;
  const vh = box.h / s;
  const cx = vw / 2;
  ctx.save();
  ctx.translate(box.x, box.y);
  ctx.scale(s, s);
  const g = ctx.createLinearGradient(0, 0, 0, vh);
  g.addColorStop(0, '#48b6ff');
  g.addColorStop(1, '#d9f6ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, vw, vh);
  drawCircle(ctx, vw - 20, 18, 10, '#fff3b0');
  for (let i = 0; i < 3; i++) {
    const x = ((i * 80 + t * 8) % (vw + 60)) - 30;
    const y = 24 + i * (vh / 3.2);
    for (const [dx, dy, r] of [
      [0, 0, 9],
      [10, 2, 7],
      [-9, 3, 6],
    ]) drawCircle(ctx, x + dx, y + dy, r, 'rgba(255,255,255,0.8)');
  }
  // platforms slide down (the camera follows the hero up)
  const gap = 38;
  const span = Math.ceil((vh + 40) / gap) + 1;
  const scroll = (t * 40) % gap;
  const shift = Math.floor((t * 40) / gap);
  for (let k = 0; k < span; k++) {
    const n = k - shift;
    const y = vh + 14 - k * gap + scroll - gap;
    const kind = KINDS[((n % KINDS.length) + KINDS.length) % KINDS.length];
    const side = ((n % 3) + 3) % 3;
    const x = cx + (side - 1) * Math.min(48, vw * 0.3) + (kind === 'moveX' ? Math.sin(t * 1.5) * 10 : 0);
    drawPlatform(ctx, kind, x, y, 40, { ...FX, t });
    if (n % 5 === 0) drawItem(ctx, 'spring', x + 8, y, t);
  }
  // bouncing hero
  const loop = 0.8;
  const k = (t % loop) / loop;
  const hop = Math.sin(k * Math.PI);
  const hx = cx - 4 + Math.sin(t * 0.9) * 8;
  const hy = vh * 0.86 - hop * 44;
  const phase = t % 2.6;
  const shooting = phase < 0.35;
  drawHero(
    ctx,
    skinId,
    hx,
    hy,
    {
      facing: Math.cos(t * 0.9) > 0 ? 1 : -1,
      squash: k < 0.12 ? (0.12 - k) * 4 : 0,
      aim: shooting ? 0.5 : null,
      aimK: shooting ? 1 : 0,
      sneeze: shooting ? 0.6 : 0,
      vy: Math.cos(k * Math.PI) * 700,
      t,
    },
    0.62,
  );
  // a monster and a sneeze bubble flying at it
  const mx = cx + Math.min(46, vw * 0.32);
  const my = vh * 0.2 + Math.sin(t * 2) * 3;
  const alive = phase < 1.2 || phase > 1.7;
  if (alive) drawMonster(ctx, 'blob', mx, my, 10, { t, hit: 0, hp: 1, maxHp: 1, dead: false, beam: 0 });
  if (phase > 0.3 && phase < 1.2) {
    const p = (phase - 0.3) / 0.9;
    const sx = hx + 10;
    const sy = hy - 40;
    drawShot(ctx, sx + (mx - sx) * p, sy + (my - sy) * p, findSkin(skinId).shot, t);
  }
  if (phase >= 1.2 && phase < 1.7) {
    const p = (phase - 1.2) / 0.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      drawCircle(ctx, mx + Math.cos(a) * p * 18, my + Math.sin(a) * p * 18, 2.2 * (1 - p), i % 2 ? '#c86bff' : '#ffffff');
    }
  }
  drawCoin(ctx, cx - Math.min(50, vw * 0.34), vh * 0.35 + Math.sin(t * 3) * 3, 6, t, 'violet');
  ctx.restore();
}
