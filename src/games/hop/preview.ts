import { hash, mod } from '../../core/math';
import { drawCoin, drawGlow, fillRoundRect } from '../../core/ui';
import { drawCharacter } from './characters';
import { HOP } from './config';
import { drawFloaters, drawGround, drawObjects } from './draw';
import type { GrassRow, Lane, LaneItem, RiverRow, RoadRow, Row } from './logic';
import { ZONES } from './palette';
import { drawProp } from './props';
import { drawBlock, ellipse, speckle, tone } from './voxel';

const PAL = ZONES[0].pal;

/** The character hops in place every second (for menus). */
export function idleHop(t: number): { lift: number; squash: number } {
  const p = (t % 1.1) / 1.1;
  if (p < 0.28) {
    const k = p / 0.28;
    return { lift: Math.sin(k * Math.PI) * 20, squash: k < 0.15 ? 0.4 : -0.6 * Math.sin(k * Math.PI) };
  }
  const land = (p - 0.28) / 0.12;
  return { lift: 0, squash: land < 1 ? (1 - land) * 0.7 : Math.sin(t * 4) * 0.04 };
}

function grassTop(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, seed: number): void {
  speckle(ctx, x + 8, y + 4, w - 16, d - 8, Math.round(w * d * 0.012), PAL.blade, seed, 2);
  speckle(ctx, x + 8, y + 4, w - 16, d - 8, Math.round(w * d * 0.008), 'rgba(255,255,255,0.22)', seed + 1, 1.5);
}

/** A floating meadow island with the character hopping on it (hub screen). */
export function drawIsland(ctx: CanvasRenderingContext2D, id: string, cx: number, cy: number, t: number): void {
  const w = 250;
  const d = 104;
  const h = 34;
  const x0 = cx - w / 2;
  const y0 = cy - d / 2 + h;
  const float = Math.sin(t * 1.4) * 5;
  ctx.save();
  ctx.translate(0, float);
  drawGlow(ctx, cx, y0 + d + 30, 160, 'rgba(46,230,197,0.18)');
  ellipse(ctx, cx, y0 + d + 52 - float, 110, 14, 'rgba(0,0,0,0.25)');
  // hanging earth below the island, with stones and roots
  const under = [
    [x0 + 20, w - 40, 18],
    [x0 + 50, w - 100, 34],
    [x0 + 90, w - 180, 48],
  ];
  for (const [ux, uw, uh] of under) fillRoundRect(ctx, ux, y0 + d - 10, uw, uh, 12, tone(PAL.dirtDark, -0.1));
  speckle(ctx, x0 + 40, y0 + d, w - 80, 30, 30, tone(PAL.dirt, 0.1), 7, 3);
  ctx.fillStyle = '#6b4a2e';
  for (let i = 0; i < 5; i++) ctx.fillRect(x0 + 60 + i * 30, y0 + d + 4, 2, 10 + hash(i) * 14);
  // the island block: grass on top, layered earth in front
  drawBlock(ctx, x0, y0, w, d, h, PAL.grassA, 18, 0, 0, -0.42);
  const fTop = y0 + d - h;
  ctx.fillStyle = PAL.dirt;
  ctx.fillRect(x0 + 2, fTop + 8, w - 4, h - 12);
  ctx.fillStyle = tone(PAL.dirt, -0.15);
  ctx.fillRect(x0 + 2, fTop + 18, w - 4, 3);
  ctx.fillRect(x0 + 2, fTop + 27, w - 4, 2);
  speckle(ctx, x0 + 6, fTop + 9, w - 12, h - 14, 60, tone(PAL.dirt, 0.18), 11, 2);
  speckle(ctx, x0 + 6, fTop + 9, w - 12, h - 14, 30, tone(PAL.dirt, -0.3), 12, 2);
  fillRoundRect(ctx, x0 + 2, fTop - 2, w - 4, 10, 4, '#6fc24a');
  ctx.fillStyle = '#6fc24a';
  for (let x = x0 + 8; x < x0 + w - 8; x += 7) if (hash(x) > 0.4) ctx.fillRect(x, fTop + 6, 3, 2 + hash(x * 3) * 5);
  // a little pond with a waterfall over the front edge
  const wx = x0 + w - 60;
  ctx.fillStyle = '#3cc4f2';
  ctx.fillRect(wx, fTop + 4, 16, h + 40);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (let i = 0; i < 6; i++) {
    const k = mod(t * 1.8 + i / 6, 1);
    ctx.fillRect(wx + 2 + (i % 3) * 5, fTop + 4 + k * (h + 36), 2, 7);
  }
  ellipse(ctx, wx + 8, fTop + h + 44, 14, 4, 'rgba(255,255,255,0.5)');
  grassTop(ctx, x0, y0 - h, w, d, 3);
  fillRoundRect(ctx, wx - 18, y0 - h + d - 40, 52, 36, 10, '#5d8f3a');
  fillRoundRect(ctx, wx - 16, y0 - h + d - 38, 48, 34, 9, '#1f8fd6');
  fillRoundRect(ctx, wx - 14, y0 - h + d - 33, 44, 29, 8, '#3cc4f2');
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 3; i++) ctx.fillRect(wx - 8 + i * 12 + Math.sin(t * 2 + i) * 3, y0 - h + d - 28 + i * 7, 8, 2);
  fillRoundRect(ctx, wx - 8, y0 - h + d - 26, 14, 9, 4.5, '#4fcf6c');
  ctx.fillStyle = '#ffb3d1';
  ctx.fillRect(wx - 4, y0 - h + d - 25, 3, 3);
  const ground = y0 - h + d / 2;
  // props: tree and pine behind, fence, mailbox, flowers, coin
  drawProp(ctx, 'tallTree', x0 + 8, ground - 54, PAL, 4, 0);
  drawProp(ctx, 'tree', x0 + 50, ground - 52, PAL, 9, 0);
  drawProp(ctx, 'pine', x0 + w - 62, ground - 56, PAL, 6, 0);
  drawProp(ctx, 'rock', x0 + w - 104, ground - 50, PAL, 5, 0);
  drawProp(ctx, 'mailbox', x0 + 8, ground - 8, PAL, 3, 0);
  for (let i = 0; i < 6; i++) {
    const fx = x0 + 80 + hash(i * 7) * 100;
    const fy = ground + 4 + hash(i * 3) * 34;
    const c = PAL.flowers[i % PAL.flowers.length];
    ctx.fillStyle = c;
    ctx.fillRect(fx - 3, fy - 1, 2, 2);
    ctx.fillRect(fx + 1, fy - 1, 2, 2);
    ctx.fillRect(fx - 1, fy - 3, 2, 2);
    ctx.fillRect(fx - 1, fy + 1, 2, 2);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(fx - 1, fy - 1, 2, 2);
  }
  const bob = Math.sin(t * 3) * 3;
  drawGlow(ctx, cx - 50, ground + 2 - bob, 20, 'rgba(110,240,143,0.45)');
  drawCoin(ctx, cx - 50, ground + 2 - bob, 10, t, 'green');
  const hop = idleHop(t);
  drawCharacter(ctx, id, cx + 6, ground + 16, 2.1, { t, facing: 'down', lift: hop.lift / 2.1, squash: hop.squash, blink: t % 3.1 < 0.12 });
  ctx.restore();
}

/** Small grass tile with the character (shop cards). */
export function drawCharacterTile(ctx: CanvasRenderingContext2D, id: string, cx: number, cy: number, t: number, active: boolean): void {
  drawBlock(ctx, cx - 42, cy + 6, 84, 34, 11, PAL.grassA, 10, 0, 0, -0.42);
  grassTop(ctx, cx - 42, cy - 5, 84, 34, Math.round(cx + cy));
  fillRoundRect(ctx, cx - 41, cy + 18, 82, 3, 1.5, '#6fc24a');
  const hop = active ? idleHop(t) : { lift: 0, squash: 0 };
  drawCharacter(ctx, id, cx, cy + 10, 1.55, { t, facing: 'down', lift: hop.lift / 1.55, squash: hop.squash, blink: active && t % 2.9 < 0.12 });
}

// ------------------------------------------------------------ home screen card

function lane(dir: 1 | -1, speed: number, items: { u: number; len: number; kind: LaneItem['kind']; color: number; sink?: number }[]): Lane {
  const loop = 760;
  return { dir, speed, loop, pad: (loop - 450) / 2, items };
}

/** A fixed little world for the card: meadow, road, river, meadow. Built once, so its art is cached. */
const CARD_ROWS: Row[] = (() => {
  const pal = PAL;
  const empty = (): (null)[] => new Array(HOP.cols).fill(null);
  const g0: GrassRow = { kind: 'grass', index: -900, pal, props: empty(), coins: empty().map(() => false) };
  g0.props[0] = 'fence';
  g0.props[7] = 'bush';
  g0.props[8] = 'tree';
  const road1: RoadRow = {
    kind: 'road',
    index: -899,
    pal,
    laneInGroup: 0,
    groupSize: 1,
    lane: lane(1, 85, [
      { u: 30, len: 64, kind: 'car', color: 0 },
      { u: 230, len: 64, kind: 'police', color: 5 },
      { u: 420, len: 112, kind: 'truck', color: 31 },
      { u: 640, len: 64, kind: 'taxi', color: 3 },
    ]),
  };
  const river: RiverRow = {
    kind: 'river',
    index: -898,
    pal,
    still: false,
    lane: lane(1, 40, [
      { u: 60, len: 144, kind: 'log', color: 3 },
      { u: 300, len: 94, kind: 'raft', color: 2 },
      { u: 480, len: 94, kind: 'hippo', color: 7, sink: 0 },
    ]),
  };
  const g1: GrassRow = { kind: 'grass', index: -897, pal, props: empty(), coins: empty().map(() => false) };
  g1.props[1] = 'tallTree';
  g1.props[2] = 'tree';
  g1.props[5] = 'rock';
  g1.props[6] = 'tree';
  g1.coins[4] = true;
  return [g0, road1, river, g1];
})();

/** Mini scene for the home screen card: the character in front of a road and a river. */
export function drawCardScene(ctx: CanvasRenderingContext2D, id: string, bx: number, by: number, bw: number, bh: number, t: number): void {
  const s = Math.min(1, Math.max(0.45, bh / 112));
  const vw = bw / s;
  const vh = bh / s;
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(s, s);
  // center the 450 wide world on the character
  const ox = vw / 2 - 225;
  ctx.translate(ox, 0);
  const T = HOP.tile;
  // the meadow row sits at the bottom; rows go up from there
  const baseY = vh - T * 0.28;
  const y = (i: number): number => baseY - i * T;
  const rows = CARD_ROWS;
  const time = t;
  for (let i = rows.length - 1; i >= 0; i--) drawGround(ctx, rows[i], y(i), time, rows[i + 1], rows[i - 1]);
  for (let i = rows.length - 1; i >= 0; i--) drawFloaters(ctx, rows[i], y(i), time);
  for (let i = rows.length - 1; i >= 0; i--) {
    drawObjects(ctx, rows[i], y(i), time, false);
    if (i === 0) {
      const hop = idleHop(t);
      drawCharacter(ctx, id, 225, y(0) + 6, 1.35, { t, facing: 'up', lift: hop.lift * 0.8, squash: hop.squash, blink: t % 3 < 0.12 });
    }
  }
  ctx.restore();
}
