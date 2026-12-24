import { hash } from '../../core/math';
import { drawCircle, fillRoundRect } from '../../core/ui';
import type { PropKind } from './logic';
import { mixHex, type Palette } from './palette';
import { drawBlock, drawShadow, ellipse, poly, speckle, stroke, tone } from './voxel';

const SNOW = '#f7fbff';

/** White cap on a top face, with little drips over the front edge. */
function snowCap(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, r: number, seed: number): void {
  fillRoundRect(ctx, x + 1, y, w - 2, d * 0.72, r, SNOW);
  ctx.fillStyle = SNOW;
  for (let i = 0; i < 4; i++) {
    const dx = x + 4 + hash(seed + i) * (w - 10);
    ctx.fillRect(Math.round(dx), Math.round(y + d * 0.6), 4, 3 + hash(seed * 3 + i) * 5);
  }
  fillRoundRect(ctx, x + 3, y + 1, w * 0.4, 2, 1, '#ffffff');
}

/** One layer of leaves: a block with pixel speckles of lighter and darker leaves. */
function leafLayer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  color: string,
  e: number,
  seed: number,
  snowy: boolean,
  r = 9,
): void {
  drawBlock(ctx, x, y, w, d, h, color, r, e, 0.14, -0.26);
  const topY = y - e - h;
  speckle(ctx, x + 3, topY + 3, w - 6, d - 6, Math.round(w * 0.3), tone(color, 0.3), seed, 2);
  speckle(ctx, x + 3, topY + 4, w - 6, d - 6, Math.round(w * 0.2), tone(color, -0.18), seed + 50, 2);
  speckle(ctx, x + 3, y - e + d - h + 2, w - 6, h - 2, Math.round(w * 0.18), tone(color, -0.4), seed + 90, 2);
  if (snowy) snowCap(ctx, x, topY, w, d, r, seed);
}

function trunk(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, pal: Palette, e = 0): void {
  drawBlock(ctx, x, y, w, 8, h, pal.trunk, 3, e, 0.14, -0.22);
  ctx.fillStyle = tone(pal.trunk, -0.35);
  ctx.fillRect(x + 2, y + 8 - h * 0.7 - e, 1.5, h * 0.4);
  ctx.fillRect(x + w - 4, y + 8 - h * 0.45 - e, 1.5, h * 0.3);
}

function tree(ctx: CanvasRenderingContext2D, x: number, top: number, pal: Palette, seed: number, zone: number, tall: boolean): void {
  const v = hash(seed);
  const snowy = zone === 3;
  const base = mixHex(pal.canopy, pal.canopy2, v * 0.5);
  const dark = tone(base, -0.12);
  const light = mixHex(base, pal.canopy2, 0.55);
  if (!tall) {
    drawShadow(ctx, x + 5, top + 16, 40, 28, 12, 9);
    trunk(ctx, x + 20, top + 30, 10, 16, pal);
    // a round crown: narrow at the bottom, widest in the middle, small on top
    leafLayer(ctx, x + 8, top + 15, 34, 26, 11, dark, 10, seed, snowy, 9);
    leafLayer(ctx, x + 3, top + 12, 44, 31, 14, base, 20, seed + 7, snowy, 11);
    leafLayer(ctx, x + 11, top + 15, 28, 21, 9, light, 34, seed + 13, snowy, 8);
    if (zone === 0 && v > 0.62) {
      for (let i = 0; i < 4; i++) drawCircle(ctx, x + 8 + hash(seed + i * 5) * 34, top + 2 + hash(seed + i * 9) * 8, 2.4, '#ff4d5e');
    }
    if (zone === 1) {
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#e0523a' : '#ffd23f';
        ctx.fillRect(x + 8 + hash(seed + i * 4) * 32, top - 20 + hash(seed + i * 8) * 26, 3, 3);
      }
    }
  } else {
    drawShadow(ctx, x + 6, top + 17, 38, 26, 12, 12);
    trunk(ctx, x + 21, top + 31, 8, 28, pal);
    leafLayer(ctx, x + 6, top + 14, 38, 28, 14, dark, 22, seed, snowy);
    leafLayer(ctx, x + 9, top + 16, 32, 24, 12, base, 36, seed + 7, snowy, 8);
    leafLayer(ctx, x + 13, top + 18, 24, 18, 10, light, 48, seed + 13, snowy, 7);
    leafLayer(ctx, x + 18, top + 20, 14, 12, 6, mixHex(light, '#ffffff', 0.12), 58, seed + 17, snowy, 5);
  }
}

function pine(ctx: CanvasRenderingContext2D, x: number, top: number, pal: Palette, seed: number, zone: number): void {
  const snowy = zone === 3;
  const green = mixHex(pal.canopy, '#1f5c46', 0.45);
  drawShadow(ctx, x + 6, top + 18, 38, 24, 12, 12);
  trunk(ctx, x + 21, top + 32, 8, 12, pal);
  const tiers = [
    [40, 26, 10, 8],
    [32, 22, 10, 20],
    [24, 17, 9, 32],
    [14, 11, 9, 43],
  ];
  tiers.forEach(([w, d, h, e], i) => {
    const col = tone(green, i * 0.06);
    leafLayer(ctx, x + 25 - w / 2, top + 34 - d + (i * 2), w, d, h, col, e, seed + i * 11, snowy, 5);
  });
  if (zone === 2 && hash(seed + 3) > 0.6) {
    for (let i = 0; i < 6; i++) drawCircle(ctx, x + 10 + hash(seed + i) * 30, top - 25 + hash(seed + i * 2) * 40, 1.6, i % 2 ? '#ffd76b' : '#9be8ff');
  }
}

function rock(ctx: CanvasRenderingContext2D, x: number, top: number, pal: Palette, seed: number, zone: number): void {
  const v = hash(seed);
  const c = tone(pal.rock, (v - 0.5) * 0.15);
  drawShadow(ctx, x + 7, top + 19, 36, 24, 9, 6);
  drawBlock(ctx, x + 7, top + 19, 36, 24, 13, c, 7, 0, 0.18, -0.25);
  // facets: a smaller chunk on top and a bright slanted face
  drawBlock(ctx, x + 12 + v * 6, top + 21, 20, 14, 8, tone(c, 0.06), 5, 13, 0.24, -0.12);
  poly(ctx, [x + 9, top + 6, x + 18, top + 6, x + 14, top + 14, x + 9, top + 14], 'rgba(255,255,255,0.2)');
  stroke(ctx, [x + 30, top + 20, x + 33, top + 25, x + 31, top + 30], 'rgba(0,0,0,0.25)', 1);
  speckle(ctx, x + 10, top + 21, 30, 12, 10, tone(c, -0.3), seed, 1.5);
  if (zone === 0 || zone === 2) speckle(ctx, x + 9, top + 7, 30, 8, 8, zone === 2 ? '#4fae8a' : '#6cc24a', seed + 4, 2);
  if (zone === 3) snowCap(ctx, x + 12 + v * 6, top + 21 - 13 - 8, 20, 14, 5, seed);
}

function bush(ctx: CanvasRenderingContext2D, x: number, top: number, pal: Palette, seed: number, zone: number): void {
  drawShadow(ctx, x + 5, top + 19, 40, 24, 12, 6);
  leafLayer(ctx, x + 5, top + 19, 40, 24, 14, pal.bush, 0, seed, zone === 3, 11);
  leafLayer(ctx, x + 11, top + 20, 28, 17, 8, tone(pal.bush, 0.1), 14, seed + 5, zone === 3, 8);
  if (zone !== 3) {
    const berry = zone === 1 ? '#ffd23f' : zone === 2 ? '#9be8ff' : '#ff5a6e';
    for (let i = 0; i < 5; i++) {
      const bx = x + 10 + hash(seed + i * 3) * 30;
      const by = top + 2 + hash(seed + i * 7) * 16;
      drawCircle(ctx, bx, by, 2.2, i === 2 ? '#ffffff' : berry);
      drawCircle(ctx, bx - 0.7, by - 0.7, 0.8, 'rgba(255,255,255,0.8)');
    }
  }
}

function stump(ctx: CanvasRenderingContext2D, x: number, top: number, pal: Palette, seed: number, zone: number): void {
  drawShadow(ctx, x + 11, top + 22, 28, 18, 8, 5);
  drawBlock(ctx, x + 11, top + 22, 28, 18, 12, pal.trunk, 7, 0, 0.1, -0.24);
  ellipse(ctx, x + 25, top + 19, 11, 6.5, '#d9b07a');
  ctx.strokeStyle = 'rgba(120,70,35,0.55)';
  ctx.lineWidth = 1;
  for (const r of [7.5, 4.5, 1.8]) {
    ctx.beginPath();
    ctx.ellipse(x + 25, top + 19, r, r * 0.58, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = tone(pal.trunk, -0.35);
  for (let i = 0; i < 4; i++) ctx.fillRect(x + 14 + i * 6, top + 29, 1.5, 9);
  if (zone === 3) {
    fillRoundRect(ctx, x + 14, top + 12, 22, 9, 5, SNOW);
  } else {
    // a tiny mushroom
    const mx = x + 36;
    const my = top + 38;
    fillRoundRect(ctx, mx - 1.5, my - 6, 3, 6, 1, '#f4ecdc');
    ellipse(ctx, mx, my - 6, 5, 3.4, zone === 2 ? '#7fe0ff' : '#ff4d5e');
    drawCircle(ctx, mx - 2, my - 7, 0.9, '#ffffff');
    drawCircle(ctx, mx + 1.6, my - 6.2, 0.8, '#ffffff');
  }
  void seed;
}

const FENCE_WOOD = ['#f4efe6', '#a8714a', '#8a7a6c', '#f4efe6'];

function fence(ctx: CanvasRenderingContext2D, x: number, top: number, zone: number): void {
  const wood = FENCE_WOOD[zone];
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  ctx.fillRect(x, top + 34, 50, 6);
  for (const rail of [16, 26]) drawBlock(ctx, x - 1, top + 30, 52, 4, 4, tone(wood, -0.05), 2, rail, 0.12, -0.3);
  for (const px of [3, 22, 41]) {
    drawBlock(ctx, x + px, top + 28, 7, 7, 28, wood, 2, 0, 0.14, -0.22);
    poly(ctx, [x + px, top + 7 - 6, x + px + 3.5, top + 7 - 10, x + px + 7, top + 7 - 6], tone(wood, 0.2));
    if (zone === 3) fillRoundRect(ctx, x + px - 1, top - 4, 9, 4, 2, SNOW);
  }
  if (zone === 0) {
    drawCircle(ctx, x + 14, top + 36, 2, '#ff8fb8');
    drawCircle(ctx, x + 33, top + 37, 2, '#ffe066');
  }
}

function lamp(ctx: CanvasRenderingContext2D, x: number, top: number, pal: Palette, seed: number, zone: number): void {
  drawShadow(ctx, x + 8, top + 22, 34, 20, 8, 6);
  leafLayer(ctx, x + 8, top + 22, 34, 20, 11, pal.bush, 0, seed, zone === 3, 7);
  // pole and head
  drawBlock(ctx, x + 22, top + 30, 6, 4, 52, '#3a4150', 2, 0, 0.25, -0.2);
  drawBlock(ctx, x + 15, top + 29, 20, 10, 6, '#2e3442', 3, 50, 0.2, -0.2);
  fillRoundRect(ctx, x + 17, top + 23 - 50 + 6, 16, 7, 2, '#ffe9a8');
  fillRoundRect(ctx, x + 19, top + 23 - 50 + 7, 6, 2, 1, '#ffffff');
  drawBlock(ctx, x + 20, top + 29, 10, 6, 3, '#2e3442', 2, 60, 0.2, -0.2);
  if (zone === 3) fillRoundRect(ctx, x + 15, top - 31, 20, 4, 2, SNOW);
}

/** Where a lamp's light sits (for the glow at night). */
export function lampLight(x: number, top: number): { x: number; y: number } {
  return { x: x + 25, y: top - 18 };
}

function mailbox(ctx: CanvasRenderingContext2D, x: number, top: number, pal: Palette, seed: number, zone: number): void {
  const colors = ['#e8474c', '#2f7de0', '#ffc93d', '#2fbf8f'];
  const box = colors[Math.floor(hash(seed) * colors.length)];
  drawShadow(ctx, x + 4, top + 24, 40, 16, 8, 6);
  leafLayer(ctx, x + 3, top + 26, 18, 14, 9, pal.bush, 0, seed, zone === 3, 6);
  drawCircle(ctx, x + 8, top + 22, 2, pal.flowers[1]);
  drawCircle(ctx, x + 14, top + 24, 2, pal.flowers[2]);
  drawBlock(ctx, x + 28, top + 33, 6, 5, 20, '#6b4a32', 2);
  drawBlock(ctx, x + 20, top + 27, 22, 14, 12, box, 6, 18, 0.18, -0.25);
  fillRoundRect(ctx, x + 22, top + 27 - 18 + 14 - 10, 6, 7, 2, tone(box, -0.4));
  drawBlock(ctx, x + 40, top + 24, 3, 3, 10, '#ff3b3b', 1, 22, 0.1, -0.2);
  fillRoundRect(ctx, x + 40, top - 9, 7, 5, 1, '#ff3b3b');
  if (zone === 3) fillRoundRect(ctx, x + 20, top - 5, 22, 5, 3, SNOW);
}

function bench(ctx: CanvasRenderingContext2D, x: number, top: number, zone: number): void {
  const wood = zone === 2 ? '#8a6a52' : '#c07a45';
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(x + 5, top + 34, 46, 7);
  for (const lx of [6, 39]) drawBlock(ctx, x + lx, top + 34, 5, 12, 12, '#3a4150', 1, 0, 0.2, -0.2);
  drawBlock(ctx, x + 2, top + 22, 46, 14, 4, wood, 2, 12, 0.14, -0.3);
  ctx.fillStyle = tone(wood, -0.25);
  ctx.fillRect(x + 4, top + 22 - 16 + 4.5, 42, 1);
  ctx.fillRect(x + 4, top + 22 - 16 + 9, 42, 1);
  drawBlock(ctx, x + 2, top + 21, 46, 4, 14, wood, 2, 14, 0.14, -0.2);
  ctx.fillStyle = tone(wood, -0.3);
  ctx.fillRect(x + 4, top + 25 - 14 - 14 + 4, 42, 1);
  ctx.fillRect(x + 4, top + 25 - 14 - 14 + 9, 42, 1);
  if (zone === 3) fillRoundRect(ctx, x + 4, top + 7, 42, 6, 3, SNOW);
  if (zone === 0) {
    // a little bird on the backrest
    fillRoundRect(ctx, x + 34, top - 14, 7, 6, 3, '#4d8dff');
    fillRoundRect(ctx, x + 40, top - 13, 3, 2, 1, '#ffb02e');
    drawCircle(ctx, x + 38.5, top - 12.5, 0.8, '#111');
  }
}

function pumpkin(ctx: CanvasRenderingContext2D, x: number, top: number, seed: number): void {
  const big = hash(seed) > 0.4;
  const w = big ? 32 : 24;
  const h = big ? 18 : 14;
  const px = x + 25 - w / 2;
  const py = top + 22;
  drawShadow(ctx, px, py, w, 20, 10, 5);
  drawBlock(ctx, px, py, w, 20, h, '#ff8a1f', 9, 0, 0.16, -0.22);
  ctx.fillStyle = 'rgba(150,60,0,0.4)';
  for (let i = 1; i < 4; i++) ctx.fillRect(px + (i * w) / 4 - 0.75, py + 20 - h + 1, 1.5, h - 3);
  for (let i = 1; i < 4; i++) ctx.fillRect(px + (i * w) / 4 - 0.75, py - h + 3, 1.5, 14);
  drawBlock(ctx, x + 23, py + 8, 4, 4, 6, '#5a7a2a', 1, h + 2);
  poly(ctx, [x + 27, py - h - 4, x + 36, py - h - 8, x + 33, py - h - 2], '#6fae3a');
  if (big) {
    const fy = py + 20 - h + 4;
    const c = '#3a1a05';
    poly(ctx, [px + 7, fy + 4, px + 12, fy + 4, px + 9.5, fy], c);
    poly(ctx, [w + px - 12, fy + 4, w + px - 7, fy + 4, w + px - 9.5, fy], c);
    poly(ctx, [px + 8, fy + 7, px + w - 8, fy + 7, px + w - 11, fy + 11, px + 11, fy + 11], c);
  }
}

function snowman(ctx: CanvasRenderingContext2D, x: number, top: number, seed: number): void {
  drawShadow(ctx, x + 9, top + 22, 32, 22, 10, 7);
  drawBlock(ctx, x + 9, top + 21, 32, 22, 15, '#f4f8ff', 9, 0, 0.1, -0.12);
  drawBlock(ctx, x + 13, top + 22, 24, 17, 12, '#f4f8ff', 8, 15, 0.1, -0.12);
  // scarf
  const scarf = hash(seed) > 0.5 ? '#e8474c' : '#2f7de0';
  drawBlock(ctx, x + 13, top + 24, 24, 15, 3, scarf, 3, 27, 0.15, -0.2);
  fillRoundRect(ctx, x + 30, top + 14 - 27 + 12, 5, 10, 2, scarf);
  drawBlock(ctx, x + 16, top + 23, 18, 14, 11, '#f4f8ff', 7, 30, 0.1, -0.12);
  // face on the front of the head
  const fy = top + 23 + 14 - 30 - 6;
  drawCircle(ctx, x + 21, fy, 1.4, '#1b1d2e');
  drawCircle(ctx, x + 29, fy, 1.4, '#1b1d2e');
  poly(ctx, [x + 25, fy + 1.5, x + 25, fy + 4.5, x + 33, fy + 3], '#ff8a1f');
  // hat
  drawBlock(ctx, x + 15, top + 25, 20, 12, 3, '#2a2e38', 3, 41, 0.15, -0.2);
  drawBlock(ctx, x + 19, top + 26, 12, 9, 9, '#2a2e38', 2, 44, 0.15, -0.2);
  // buttons and arms
  drawCircle(ctx, x + 25, top + 33, 1.3, '#1b1d2e');
  drawCircle(ctx, x + 25, top + 38, 1.3, '#1b1d2e');
  stroke(ctx, [x + 13, top + 18, x + 4, top + 10, x + 1, top + 11], '#6a4a36', 1.6);
  stroke(ctx, [x + 37, top + 18, x + 46, top + 11], '#6a4a36', 1.6);
}

/** Draws one obstacle on the tile whose left edge is x and whose row starts at top. */
export function drawProp(ctx: CanvasRenderingContext2D, kind: PropKind, x: number, top: number, pal: Palette, seed: number, zone: number): void {
  switch (kind) {
    case 'tree':
      return tree(ctx, x, top, pal, seed, zone, false);
    case 'tallTree':
      return tree(ctx, x, top, pal, seed, zone, true);
    case 'pine':
      return pine(ctx, x, top, pal, seed, zone);
    case 'rock':
      return rock(ctx, x, top, pal, seed, zone);
    case 'bush':
      return bush(ctx, x, top, pal, seed, zone);
    case 'stump':
      return stump(ctx, x, top, pal, seed, zone);
    case 'fence':
      return fence(ctx, x, top, zone);
    case 'lamp':
      return lamp(ctx, x, top, pal, seed, zone);
    case 'mailbox':
      return mailbox(ctx, x, top, pal, seed, zone);
    case 'bench':
      return bench(ctx, x, top, zone);
    case 'pumpkin':
      return pumpkin(ctx, x, top, seed);
    case 'snowman':
      return snowman(ctx, x, top, seed);
  }
}
