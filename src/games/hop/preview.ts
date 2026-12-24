import { shade } from '../../core/color';
import { drawCoin, drawGlow, fillRoundRect } from '../../core/ui';
import { drawCharacter } from './characters';
import { drawBox, drawShadow } from './draw';
import { CAR_COLORS, ZONES } from './palette';

const PAL = ZONES[0].pal;

/** The character hops in place every second (for menus). */
export function idleHop(t: number): { lift: number; squash: number } {
  const p = (t % 1.1) / 1.1;
  if (p < 0.28) {
    const k = p / 0.28;
    return { lift: Math.sin(k * Math.PI) * 20, squash: -0.6 * Math.sin(k * Math.PI) };
  }
  const land = (p - 0.28) / 0.12;
  return { lift: 0, squash: land < 1 ? (1 - land) * 0.7 : 0 };
}

function tree(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  drawShadow(ctx, x - 19 * s, y - 15 * s, 38 * s, 30 * s, 10 * s, 8 * s);
  drawBox(ctx, x - 5 * s, y + 2 * s, 10 * s, 8 * s, 14 * s, shade(PAL.trunk, 0.15), PAL.trunk, 3 * s);
  drawBox(ctx, x - 19 * s, y - 16 * s, 38 * s, 30 * s, 28 * s, shade(PAL.canopy, 0.14), shade(PAL.canopy, -0.2), 9 * s, 12 * s);
}

/** A floating meadow island with the character hopping on it (hub screen). */
export function drawIsland(ctx: CanvasRenderingContext2D, id: string, cx: number, cy: number, t: number): void {
  const w = 230;
  const d = 96;
  const h = 30;
  const x0 = cx - w / 2;
  const y0 = cy - d / 2 + h;
  const float = Math.sin(t * 1.4) * 5;
  ctx.save();
  ctx.translate(0, float);
  // glow and shadow below
  drawGlow(ctx, cx, y0 + d + 30, 150, 'rgba(46,230,197,0.18)');
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, y0 + d + 40 - float, 110, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  // the island block: grass on top, earth in front
  const front = ctx.createLinearGradient(0, y0 + d - h, 0, y0 + d + 14);
  front.addColorStop(0, '#8a6442');
  front.addColorStop(1, '#5a3d28');
  fillRoundRect(ctx, x0 + 10, y0 + d - 8, w - 20, 30, 14, '#4a3220');
  drawBox(ctx, x0, y0, w, d, h, PAL.grassA, front, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 4; i++) ctx.fillRect(x0 + 20 + i * 50, y0 - h + 6, 25, d - 12);
  fillRoundRect(ctx, x0 + 6, y0 - h + d - 6, w - 12, 8, 4, '#77c84a');
  const ground = y0 - h + d / 2;
  tree(ctx, x0 + 40, ground - 6, 1);
  // a rock and a coin
  drawBox(ctx, x0 + w - 62, ground + 4, 30, 22, 12, shade(PAL.rock, 0.16), shade(PAL.rock, -0.22), 8);
  const bob = Math.sin(t * 3) * 3;
  drawGlow(ctx, cx + 58, ground - 22 - bob, 20, 'rgba(110,240,143,0.45)');
  drawCoin(ctx, cx + 58, ground - 22 - bob, 10, t, 'green');
  for (let i = 0; i < 3; i++) {
    const fx = x0 + 70 + i * 55;
    const fy = ground + 22 - (i % 2) * 34;
    ctx.fillStyle = PAL.flowers[i % 3];
    ctx.beginPath();
    ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const hop = idleHop(t);
  drawCharacter(ctx, id, cx, ground + 8, 2.1, { t, facing: 'down', lift: hop.lift / 2.1, squash: hop.squash });
  ctx.restore();
}

/** Small grass tile with the character (shop cards). */
export function drawCharacterTile(ctx: CanvasRenderingContext2D, id: string, cx: number, cy: number, t: number, active: boolean): void {
  drawBox(ctx, cx - 40, cy + 6, 80, 34, 10, PAL.grassA, '#7a5a3c', 10);
  const hop = active ? idleHop(t) : { lift: 0, squash: 0 };
  drawCharacter(ctx, id, cx, cy + 10, 1.55, { t, facing: 'down', lift: hop.lift / 1.55, squash: hop.squash });
}

/** Mini scene for the home screen card: a road with a car and a meadow with the character. */
export function drawCardScene(ctx: CanvasRenderingContext2D, id: string, bx: number, by: number, bw: number, bh: number, t: number): void {
  const s = bh < 120 ? bh / 120 : bh / 176;
  const vw = bw / s;
  const vh = bh / s;
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(s, s);
  // rows from the bottom: meadow, road, meadow, water...
  const rows = Math.ceil(vh / 50) + 1;
  for (let i = 0; i < rows; i++) {
    const top = vh - 50 * (i + 1) + 10;
    const kind = i % 4 === 1 ? 'road' : i % 4 === 3 ? 'water' : 'grass';
    if (kind === 'grass') ctx.fillStyle = i % 2 ? PAL.grassA : PAL.grassB;
    else if (kind === 'road') ctx.fillStyle = PAL.road;
    else ctx.fillStyle = PAL.water;
    ctx.fillRect(0, top, vw, 50);
    if (kind === 'road') {
      const len = 64;
      const x = ((t * 70) % (vw + 140)) - 90;
      const color = CAR_COLORS[0];
      drawShadow(ctx, x, top + 10, len, 30, 8, 6);
      drawBox(ctx, x, top + 10, len, 30, 14, shade(color, 0.12), shade(color, -0.28), 8);
      drawBox(ctx, x + len * 0.3, top + 13, len * 0.5, 23, 11, shade(color, 0.32), '#bfe6ff', 6, 14);
    }
    if (kind === 'water') {
      const x = ((t * -40) % (vw + 160)) + vw + 20;
      drawBox(ctx, x - 120, top + 11, 110, 28, 9, '#b0703f', '#7a4824', 13);
    }
    if (kind === 'grass' && i > 0) tree(ctx, vw - 40, top + 26, 1);
  }
  const hop = idleHop(t);
  drawCharacter(ctx, id, vw / 2 - 10, vh - 26, 1.25, { t, facing: 'up', lift: hop.lift, squash: hop.squash });
  ctx.restore();
}
