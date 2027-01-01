/**
 * Drawing of the Beat Rush world: ground, ceilings, blocks, spikes, saws, pads, rings, portals.
 * Detailed pieces (ground tiles, block faces, spikes, saw blades) are painted once per level
 * into offscreen canvases and copied every frame. Pure decoration: never changes the rules.
 */
import { mix, rgba, shade } from '../../core/color';
import { hash, mod } from '../../core/math';
import { H, W, drawCircle, drawCoin, fillRoundRect, roundRect } from '../../core/ui';
import { drawSprite, glow, hgrad, makeLayer, vgrad, type Layer } from './fx';
import { BEAT } from './config';
import { LEVELS, type Palette, type Scenery } from './levels';
import type { Grav, PortalObj } from './logic';

const S = BEAT.block;

/** How the world is mapped to the screen. */
export interface View {
  camX: number;
  camY: number;
  groundY: number;
}

export function sx(v: View, x: number): number {
  return x - v.camX;
}

export function sy(v: View, y: number): number {
  return v.groundY - y + v.camY;
}

type Ctx = CanvasRenderingContext2D;

// ------------------------------------------------------------------ cached pieces per palette

interface Kit {
  ground: Layer;
  cell: Layer;
  pattern: CanvasPattern | null | undefined;
  spikes: Map<string, Layer>;
  saws: Map<number, Layer>;
}

const kits = new WeakMap<Palette, Kit>();

function kitFor(pal: Palette): Kit {
  let kit = kits.get(pal);
  if (!kit) {
    const scenery: Scenery = LEVELS.find((l) => l.palette === pal)?.scenery ?? 'city';
    kit = { ground: groundTile(pal, scenery), cell: blockCell(pal, scenery), pattern: undefined, spikes: new Map(), saws: new Map() };
    kits.set(pal, kit);
  }
  return kit;
}

const GROUND_W = 128;
/** Visible thickness of a ceiling. */
const ROOF_SLAB = 120;
const GROUND_H = 220;

function groundTile(pal: Palette, scenery: Scenery): Layer {
  return makeLayer(GROUND_W, GROUND_H, (c) => {
    const g = c.createLinearGradient(0, 0, 0, GROUND_H);
    g.addColorStop(0, shade(pal.ground, 0.2));
    g.addColorStop(0.3, pal.ground);
    g.addColorStop(1, shade(pal.ground, -0.4));
    c.fillStyle = g;
    c.fillRect(0, 0, GROUND_W, GROUND_H);
    const top = 10;
    // tiles with bevels
    for (let row = 0; row * S + top < GROUND_H; row++) {
      const y = top + row * S;
      const shift = (scenery === 'jungle' || scenery === 'temple') && row % 2 ? S / 2 : 0;
      for (let x = -S + shift; x < GROUND_W; x += S) {
        const fade = Math.max(0, 1 - row * 0.16);
        if (scenery === 'party') {
          const on = (Math.floor(x / S) + row) % 2 === 0;
          c.fillStyle = on ? rgba(pal.block, 0.6 * fade) : rgba(shade(pal.block, -0.4), 0.5 * fade);
          c.fillRect(x + 1, y + 1, S - 2, S - 2);
          fillRoundRect(c, x + 6, y + 6, S - 12, S - 12, 4, rgba(pal.line, 0.08 * fade));
        }
        c.fillStyle = `rgba(255,255,255,${0.07 * fade})`;
        c.fillRect(x, y, S, 1);
        c.fillRect(x, y, 1, S);
        c.fillStyle = `rgba(0,0,0,${0.35 * fade})`;
        c.fillRect(x, y + S - 1.5, S, 1.5);
        c.fillRect(x + S - 1.5, y, 1.5, S);
        detail(c, scenery, pal, x, y, fade, hash(x * 3.1 + row * 17));
      }
    }
    // top trim
    const trim = c.createLinearGradient(0, 0, 0, top + 8);
    trim.addColorStop(0, rgba(pal.line, 0.45));
    trim.addColorStop(1, rgba(pal.line, 0));
    c.fillStyle = trim;
    c.fillRect(0, 0, GROUND_W, top + 8);
    c.fillStyle = rgba(pal.line, 0.5);
    for (let x = 4; x < GROUND_W; x += 16) c.fillRect(x, 4, 8, 2);
    if (scenery === 'city') {
      // hazard stripes
      c.save();
      c.beginPath();
      c.rect(0, top - 2, GROUND_W, 6);
      c.clip();
      for (let x = -10; x < GROUND_W + 10; x += 12) {
        c.fillStyle = rgba(pal.accent, 0.35);
        c.beginPath();
        c.moveTo(x, top + 4);
        c.lineTo(x + 6, top - 2);
        c.lineTo(x + 12, top - 2);
        c.lineTo(x + 6, top + 4);
        c.fill();
      }
      c.restore();
    }
    // fine pixel grain
    for (let i = 0; i < 260; i++) {
      const x = hash(i * 1.7 + 3) * GROUND_W;
      const y = top + Math.pow(hash(i * 2.9 + 1), 1.6) * (GROUND_H - top);
      c.fillStyle = hash(i * 5.3) < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.18)';
      c.fillRect(Math.floor(x), Math.floor(y), 1, 1);
    }
  });
}

/** Small decoration inside one ground tile, different for every scenery. */
function detail(c: Ctx, scenery: Scenery, pal: Palette, x: number, y: number, fade: number, k: number): void {
  const a = fade;
  switch (scenery) {
    case 'city':
      for (const [dx, dy] of [
        [5, 5],
        [S - 5, 5],
        [5, S - 5],
        [S - 5, S - 5],
      ])
        drawCircle(c, x + dx, y + dy, 1.3, `rgba(255,255,255,${0.12 * a})`);
      if (k < 0.3) {
        c.fillStyle = rgba(pal.line, 0.12 * a);
        c.fillRect(x + 9, y + 14, S - 18, 3);
      }
      break;
    case 'party':
      break;
    case 'ocean':
      c.strokeStyle = rgba(pal.accent, 0.08 * a);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x + 3, y + 10 + k * 8);
      c.quadraticCurveTo(x + S / 2, y + 6 + k * 8, x + S - 3, y + 10 + k * 8);
      c.stroke();
      if (k < 0.25) drawCircle(c, x + 10 + k * 40, y + 22, 2.5, `rgba(255,220,200,${0.15 * a})`);
      break;
    case 'jungle':
      if (k < 0.45 && y < 20) {
        c.fillStyle = rgba('#6fcf3a', 0.35);
        c.beginPath();
        c.ellipse(x + 8 + k * 20, y + 2, 9, 4, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = `rgba(0,0,0,${0.2 * a})`;
      c.lineWidth = 1;
      c.beginPath();
      c.arc(x + S / 2, y + S / 2, 6, 0.4, Math.PI * 1.7);
      c.stroke();
      break;
    case 'synth':
      c.strokeStyle = rgba(pal.line, 0.2 * a);
      c.lineWidth = 1;
      c.strokeRect(x + 3.5, y + 3.5, S - 7, S - 7);
      break;
    case 'volcano':
      c.strokeStyle = rgba('#ff7a1a', (k < 0.4 ? 0.45 : 0.12) * a);
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x + 4 + k * 10, y + 2);
      c.lineTo(x + 12 + k * 6, y + 14);
      c.lineTo(x + 8 + k * 12, y + S - 3);
      c.stroke();
      break;
    case 'ice':
      // frost cracks
      c.strokeStyle = rgba(pal.line, (k < 0.35 ? 0.22 : 0.09) * a);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x + 6 + k * 16, y + 5);
      c.lineTo(x + 14 + k * 8, y + 15);
      c.lineTo(x + 9 + k * 14, y + S - 4);
      c.moveTo(x + 14 + k * 8, y + 15);
      c.lineTo(x + S - 5, y + 12 + k * 8);
      c.stroke();
      if (k < 0.3 && y < 20) drawCircle(c, x + 8 + k * 50, y + 3, 1.4, 'rgba(255,255,255,0.35)');
      break;
    case 'temple':
      // sandstone with a carved sign here and there
      if (k < 0.3) {
        c.strokeStyle = rgba(pal.line, 0.16 * a);
        c.lineWidth = 1.2;
        c.beginPath();
        if (k < 0.15) c.arc(x + S / 2, y + S / 2, 5, 0, Math.PI * 1.6);
        else c.ellipse(x + S / 2, y + S / 2, 6, 3, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.fillStyle = `rgba(255,220,160,${0.05 * a})`;
      c.fillRect(x + 3, y + 4 + k * 20, S - 8, 1);
      break;
    case 'space':
      // moon rock with small craters
      if (k < 0.55) {
        const cx = x + 8 + k * 30;
        const cy = y + 10 + k * 20;
        const rr = 3 + k * 6;
        c.fillStyle = `rgba(0,0,0,${0.22 * a})`;
        c.beginPath();
        c.ellipse(cx, cy, rr, rr * 0.6, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = rgba(pal.far, 0.14 * a);
        c.lineWidth = 1;
        c.beginPath();
        c.ellipse(cx, cy, rr, rr * 0.6, 0, 0.2, Math.PI - 0.2);
        c.stroke();
      }
      break;
    case 'clouds':
      // soft cloud stone: a puffy rim
      c.strokeStyle = `rgba(255,255,255,${0.09 * a})`;
      c.lineWidth = 1.5;
      c.beginPath();
      for (let i = 0; i < 3; i++) c.arc(x + 7 + i * 9, y + 12 + k * 8, 5, Math.PI, 0);
      c.stroke();
      break;
  }
}

/** One 32 x 32 face of a block; repeated as a pattern. */
function blockCell(pal: Palette, scenery: Scenery): Layer {
  return makeLayer(S, S, (c) => {
    const g = c.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, shade(pal.block, 0.12));
    g.addColorStop(1, shade(pal.block, -0.12));
    c.fillStyle = g;
    c.fillRect(0, 0, S, S);
    c.fillStyle = 'rgba(255,255,255,0.08)';
    c.fillRect(0, 0, S, 1);
    c.fillRect(0, 0, 1, S);
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.fillRect(0, S - 1, S, 1);
    c.fillRect(S - 1, 0, 1, S);
    c.strokeStyle = rgba(pal.line, 0.16);
    c.lineWidth = 1;
    c.strokeStyle = rgba(pal.line, 0.2);
    switch (scenery) {
      case 'city':
        // circuit traces
        c.beginPath();
        c.moveTo(4, 10);
        c.lineTo(12, 10);
        c.lineTo(16, 14);
        c.lineTo(16, 26);
        c.moveTo(28, 20);
        c.lineTo(22, 20);
        c.stroke();
        drawCircle(c, 16, 26, 1.8, rgba(pal.line, 0.35));
        drawCircle(c, 22, 20, 1.5, rgba(pal.line, 0.35));
        break;
      case 'party':
        c.fillStyle = rgba(pal.line, 0.18);
        for (const [dx, dy] of [
          [14, 8],
          [10, 12],
          [18, 12],
          [14, 16],
          [10, 16],
          [18, 16],
          [14, 20],
        ])
          c.fillRect(dx, dy, 4, 4);
        break;
      case 'ocean':
        for (let k = 0; k < 3; k++) {
          c.beginPath();
          c.arc(8 + k * 8, 20, 6, Math.PI, 0);
          c.stroke();
        }
        drawCircle(c, 24, 9, 2.5, 'rgba(255,255,255,0.12)');
        break;
      case 'jungle':
        c.beginPath();
        c.moveTo(16, 6);
        c.lineTo(26, 16);
        c.lineTo(16, 26);
        c.lineTo(6, 16);
        c.closePath();
        c.stroke();
        c.beginPath();
        c.arc(16, 16, 4, 0, Math.PI * 1.5);
        c.stroke();
        break;
      case 'synth':
        c.strokeRect(5.5, 5.5, S - 11, S - 11);
        c.beginPath();
        c.moveTo(16, 9);
        c.lineTo(16, 23);
        c.moveTo(9, 16);
        c.lineTo(23, 16);
        c.stroke();
        break;
      case 'volcano':
        c.strokeStyle = 'rgba(255,140,40,0.35)';
        c.beginPath();
        c.moveTo(3, 8);
        c.lineTo(12, 14);
        c.lineTo(10, 24);
        c.moveTo(12, 14);
        c.lineTo(24, 11);
        c.lineTo(29, 22);
        c.stroke();
        break;
      case 'ice':
        // facets of clear ice
        c.beginPath();
        c.moveTo(0, 12);
        c.lineTo(12, 0);
        c.moveTo(6, S);
        c.lineTo(S, 8);
        c.moveTo(18, 20);
        c.lineTo(26, 28);
        c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.1)';
        c.beginPath();
        c.moveTo(0, 12);
        c.lineTo(12, 0);
        c.lineTo(20, 0);
        c.lineTo(0, 20);
        c.closePath();
        c.fill();
        break;
      case 'temple':
        // carved eye sign in a frame
        c.strokeRect(4.5, 4.5, S - 9, S - 9);
        c.beginPath();
        c.ellipse(16, 16, 7, 3.5, 0, 0, Math.PI * 2);
        c.stroke();
        drawCircle(c, 16, 16, 1.8, rgba(pal.line, 0.35));
        break;
      case 'space':
        for (const [cx, cy, rr] of [
          [10, 11, 5],
          [23, 22, 3.5],
        ]) {
          c.fillStyle = 'rgba(0,0,0,0.2)';
          c.beginPath();
          c.arc(cx, cy, rr, 0, Math.PI * 2);
          c.fill();
          c.beginPath();
          c.arc(cx, cy, rr, 0.3, Math.PI - 0.3);
          c.stroke();
        }
        break;
      case 'clouds':
        c.strokeStyle = 'rgba(255,255,255,0.14)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(9, 20, 5, Math.PI, 0);
        c.arc(17, 17, 5, Math.PI, 0);
        c.arc(25, 20, 4, Math.PI, 0);
        c.stroke();
        break;
    }
    for (let i = 0; i < 26; i++) {
      c.fillStyle = hash(i * 3.3 + pal.block.length) < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.14)';
      c.fillRect(Math.floor(hash(i * 1.9) * S), Math.floor(hash(i * 4.7) * S), 1, 1);
    }
  });
}

const WHITE_MID = [
  [0, 'rgba(255,255,255,0)'],
  [0.5, 'rgba(255,255,255,1)'],
  [1, 'rgba(255,255,255,0)'],
] as const;

/** A band of the level's line color: transparent, bright, transparent. */
function lineBand(ctx: Ctx, pal: Palette, x: number, y: number, w: number, h: number, alpha: number, vertical = true): void {
  const stops = [
    [0, rgba(pal.line, 0)],
    [0.5, rgba(pal.line, 1)],
    [1, rgba(pal.line, 0)],
  ] as const;
  if (vertical) vgrad(ctx, x, y, w, h, stops, alpha);
  else hgrad(ctx, x, y, w, h, stops, alpha);
}

/** Ground with detailed scrolling tiles and a glowing edge. */
export function drawGround(ctx: Ctx, pal: Palette, v: View, beat: number, scenery: Scenery = 'city'): void {
  const pulse = Math.exp(-mod(beat, 1) * 5);
  const top = sy(v, 0);
  if (top > H) return;
  const kit = kitFor(pal);
  for (let x = -mod(v.camX, GROUND_W); x < W; x += GROUND_W) drawSprite(ctx, kit.ground, x, top);
  if (top + GROUND_H < H) {
    ctx.fillStyle = shade(pal.ground, -0.4);
    ctx.fillRect(0, top + GROUND_H, W, H - top - GROUND_H);
  }
  if (scenery === 'party') {
    // dance floor: a few tiles light up on every beat
    const b = Math.floor(beat);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const col = Math.floor(hash(b * 13 + i * 7) * 16);
      const row = Math.floor(hash(b * 5 + i * 3) * 3);
      const x = col * S - mod(v.camX, S);
      ctx.fillStyle = rgba([pal.line, '#7df9ff', '#ff8fd8'][i % 3], 0.22 * pulse * (1 - row * 0.25));
      ctx.fillRect(x + 2, top + 10 + row * S + 2, S - 4, S - 4);
    }
    ctx.restore();
  }
  // glowing edge
  lineBand(ctx, pal, 0, top - 30, W, 60, 0.3 + pulse * 0.25);
  ctx.fillStyle = pal.line;
  ctx.fillRect(0, top - 1.5, W, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillRect(0, top - 0.5, W, 1);
  // light running along the edge on every beat
  const run = mod(beat, 1) * (W + 200) - 100;
  hgrad(ctx, run - 90, top - 1.5, 180, 3, WHITE_MID, 0.5 * pulse + 0.15);
}

/** Ceiling band (gravity and jet parts) from screen x0 to x1 at world height roof. */
export function drawRoof(ctx: Ctx, pal: Palette, v: View, x0: number, x1: number, roof: number, beat: number): void {
  const pulse = Math.exp(-mod(beat, 1) * 5);
  const bottom = sy(v, roof);
  const a = Math.max(-10, x0);
  const b = Math.min(W + 10, x1);
  if (b <= a || bottom < 0) return;
  const kit = kitFor(pal);
  // a thick slab, so the scenery stays visible above it
  const slabTop = bottom - ROOF_SLAB;
  vgrad(ctx, a, slabTop - 40, b - a, 40, [
    [0, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,0.45)'],
  ]);
  ctx.save();
  ctx.beginPath();
  ctx.rect(a, slabTop, b - a, ROOF_SLAB);
  ctx.clip();
  ctx.translate(0, bottom);
  ctx.scale(1, -1);
  for (let x = -mod(v.camX, GROUND_W); x < W; x += GROUND_W) drawSprite(ctx, kit.ground, x, 0);
  ctx.restore();
  const dark = shade(pal.ground, -0.5);
  vgrad(ctx, a, slabTop, b - a, 40, [
    [0, dark],
    [1, dark.replace('rgb(', 'rgba(').replace(')', ', 0)')],
  ]);
  ctx.fillStyle = rgba(pal.line, 0.55);
  ctx.fillRect(a, slabTop, b - a, 2);
  lineBand(ctx, pal, a, bottom - 26, b - a, 52, 0.28 + pulse * 0.25);
  ctx.fillStyle = pal.line;
  ctx.fillRect(a, bottom - 1.5, b - a, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(a, bottom - 0.5, b - a, 1);
  // glowing front edge where the ceiling begins
  if (x0 > -10 && x0 < W + 10) {
    lineBand(ctx, pal, x0 - 18, slabTop, 36, ROOF_SLAB, 0.4, false);
    ctx.fillStyle = pal.line;
    ctx.fillRect(x0 - 1.5, slabTop, 3, ROOF_SLAB);
  }
}

// ------------------------------------------------------------------ obstacles

/** The palette's pieces, with the block face pattern made on first use. */
function kitWithPattern(ctx: Ctx, pal: Palette): Kit {
  const kit = kitFor(pal);
  if (kit.pattern === undefined) {
    kit.pattern = null;
    if (kit.cell.img && typeof ctx.createPattern === 'function') {
      const p = ctx.createPattern(kit.cell.img, 'repeat');
      if (p && typeof DOMMatrix !== 'undefined') p.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, 0, 0]));
      kit.pattern = p ?? null;
    }
  }
  return kit;
}

/** A solid block (screen coordinates of its top-left corner): patterned face, bevel, glossy edge. */
export function drawBlock(ctx: Ctx, pal: Palette, x: number, y: number, w: number, h: number, pulse: number): void {
  const kit = kitWithPattern(ctx, pal);
  const r = Math.min(6, w / 2, h / 2);
  // outer glow
  ctx.fillStyle = rgba(pal.line, 0.1 + pulse * 0.08);
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, r + 3);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = kit.pattern ?? pal.block;
  roundRect(ctx, 0, 0, w, h, r);
  ctx.fill();
  ctx.restore();
  // light from above, shadow below
  vgrad(ctx, x + 1, y + 1, w - 2, Math.min(40, h - 2), [
    [0, 'rgba(255,255,255,0.14)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  vgrad(ctx, x + 1, y + 1, w - 2, h - 2, [
    [0, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,0.35)'],
  ]);
  // bevel
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, x + 3, y + 3, w - 6, h - 6, Math.max(0, r - 2));
  ctx.stroke();
  // bright edge
  ctx.strokeStyle = rgba(pal.line, 0.7 + pulse * 0.3);
  ctx.lineWidth = 2;
  roundRect(ctx, x + 1, y + 1, w - 2, h - 2, r);
  ctx.stroke();
  // gloss
  fillRoundRect(ctx, x + 4, y + 3, w - 8, 2.5, 1.2, 'rgba(255,255,255,0.55)');
  fillRoundRect(ctx, x + 3, y + 5, 2, Math.min(h - 10, 18), 1, 'rgba(255,255,255,0.25)');
}

/**
 * A sloped corridor wall (arrow parts): one shape over a row of stepped blocks. pts are screen
 * points along its edge (left to right), base = screen y of the floor or ceiling it grows from.
 * The slope always covers the blocks, so nothing deadly is ever hidden.
 */
export function drawSlopeWall(ctx: Ctx, pal: Palette, pts: [number, number][], base: number, pulse: number): void {
  if (pts.length < 2) return;
  const kit = kitWithPattern(ctx, pal);
  const path = (grow: number) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0] - grow, base);
    for (const [x, y] of pts) ctx.lineTo(x, y + (y < base ? -grow : grow));
    ctx.lineTo(pts[pts.length - 1][0] + grow, base);
    ctx.closePath();
  };
  // outer glow
  ctx.fillStyle = rgba(pal.line, 0.1 + pulse * 0.08);
  path(4);
  ctx.fill();
  // the face pattern moves with the wall
  ctx.save();
  ctx.translate(pts[0][0], base);
  ctx.fillStyle = kit.pattern ?? pal.block;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (const [x, y] of pts) ctx.lineTo(x - pts[0][0], y - base);
  ctx.lineTo(pts[pts.length - 1][0] - pts[0][0], 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // darker towards the floor or ceiling
  const top = Math.min(...pts.map((p) => p[1]), base);
  const bottom = Math.max(...pts.map((p) => p[1]), base);
  ctx.save();
  path(0);
  ctx.clip();
  const up = pts[0][1] <= base;
  vgrad(ctx, pts[0][0], top, pts[pts.length - 1][0] - pts[0][0], bottom - top, up
    ? [
        [0, 'rgba(255,255,255,0.1)'],
        [1, 'rgba(0,0,0,0.4)'],
      ]
    : [
        [0, 'rgba(0,0,0,0.4)'],
        [1, 'rgba(255,255,255,0.1)'],
      ]);
  ctx.restore();
  // bright edge along the slope
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba(pal.line, 0.75 + pulse * 0.25);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function spikeSprite(pal: Palette, size: number, dir: Grav): Layer {
  const kit = kitFor(pal);
  const key = `${size}:${dir}`;
  let L = kit.spikes.get(key);
  if (!L) {
    const M = 6;
    L = makeLayer(S + M * 2, S + M * 2, (c) => {
      c.translate(M, M);
      if (dir === -1) {
        c.translate(0, S);
        c.scale(1, -1);
      }
      paintSpike(c, pal, size);
    });
    kit.spikes.set(key, L);
  }
  return L;
}

/** Spike pointing up, base on y = S. */
function paintSpike(c: Ctx, pal: Palette, size: number): void {
  const h = S * size;
  const base = S;
  const tip = base - h;
  const mx = S / 2;
  // soft shadow glow
  c.fillStyle = rgba(pal.line, 0.15);
  c.beginPath();
  c.moveTo(-2, base);
  c.lineTo(mx, tip - 4);
  c.lineTo(S + 2, base);
  c.fill();
  // left facet (lit)
  const left = c.createLinearGradient(0, tip, 0, base);
  left.addColorStop(0, '#ffffff');
  left.addColorStop(0.35, pal.spike);
  left.addColorStop(1, mix(pal.spike, pal.block, 0.7));
  c.fillStyle = left;
  c.beginPath();
  c.moveTo(1.5, base);
  c.lineTo(mx, tip);
  c.lineTo(mx, base);
  c.closePath();
  c.fill();
  // right facet (shadow)
  const right = c.createLinearGradient(0, tip, 0, base);
  right.addColorStop(0, mix(pal.spike, '#ffffff', 0.3));
  right.addColorStop(0.4, mix(pal.spike, pal.block, 0.45));
  right.addColorStop(1, shade(pal.block, -0.2));
  c.fillStyle = right;
  c.beginPath();
  c.moveTo(mx, tip);
  c.lineTo(S - 1.5, base);
  c.lineTo(mx, base);
  c.closePath();
  c.fill();
  // outline
  c.strokeStyle = pal.line;
  c.lineWidth = 2;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(1.5, base);
  c.lineTo(mx, tip);
  c.lineTo(S - 1.5, base);
  c.stroke();
  // rim light on the left edge and a hot tip
  c.strokeStyle = 'rgba(255,255,255,0.8)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(mx - 1, tip + 3);
  c.lineTo(5, base - 3);
  c.stroke();
  drawCircle(c, mx, tip + 1.5, 1.6, '#ffffff');
  // base strip
  c.fillStyle = rgba(pal.line, 0.6);
  c.fillRect(1, base - 2, S - 2, 2);
}

/** Spike: (x, y) = screen position of the left end of its base. dir 1 points up. */
export function drawSpike(ctx: Ctx, pal: Palette, x: number, y: number, dir: Grav, size: number, pulse: number): void {
  const L = spikeSprite(pal, size, dir);
  const M = 6;
  drawSprite(ctx, L, x - M, (dir === 1 ? y - S : y) - M);
  if (pulse > 0.25) glow(ctx, x + S / 2, y - S * size * dir + 2 * dir, 10, pal.line, (pulse - 0.25) * 0.9);
}

function sawSprite(pal: Palette, r: number): Layer {
  const kit = kitFor(pal);
  const key = Math.round(r * 10);
  let L = kit.saws.get(key);
  if (!L) {
    const size = Math.ceil(r * 2 + 8);
    L = makeLayer(size, size, (c) => {
      c.translate(size / 2, size / 2);
      const teeth = 14;
      const metal = c.createLinearGradient(-r, -r, r, r);
      metal.addColorStop(0, '#ffffff');
      metal.addColorStop(0.4, mix(pal.spike, '#9aa4b4', 0.4));
      metal.addColorStop(1, shade(mix(pal.spike, '#6c7486', 0.6), -0.3));
      c.fillStyle = metal;
      c.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a0 = (i / teeth) * Math.PI * 2;
        const a1 = ((i + 0.55) / teeth) * Math.PI * 2;
        const a2 = ((i + 1) / teeth) * Math.PI * 2;
        c.lineTo(Math.cos(a0) * r * 0.8, Math.sin(a0) * r * 0.8);
        c.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
        c.lineTo(Math.cos(a2) * r * 0.8, Math.sin(a2) * r * 0.8);
      }
      c.closePath();
      c.fill();
      c.strokeStyle = pal.line;
      c.lineWidth = 1.5;
      c.stroke();
      // inner disc with holes
      const disc = c.createRadialGradient(-r * 0.2, -r * 0.2, 2, 0, 0, r * 0.7);
      disc.addColorStop(0, shade(pal.block, 0.2));
      disc.addColorStop(1, shade(pal.block, -0.35));
      drawCircle(c, 0, 0, r * 0.66, disc);
      c.strokeStyle = 'rgba(255,255,255,0.3)';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(0, 0, r * 0.62, Math.PI * 1.1, Math.PI * 1.7);
      c.stroke();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        drawCircle(c, Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4, r * 0.1, 'rgba(0,0,0,0.6)');
        drawCircle(c, Math.cos(a) * r * 0.4 - 0.6, Math.sin(a) * r * 0.4 - 0.6, r * 0.05, rgba(pal.line, 0.5));
      }
      c.strokeStyle = rgba(pal.line, 0.9);
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      c.stroke();
      drawCircle(c, 0, 0, r * 0.12, '#ffffff');
    });
    kit.saws.set(key, L);
  }
  return L;
}

export function drawSaw(ctx: Ctx, pal: Palette, x: number, y: number, r: number, t: number): void {
  const L = sawSprite(pal, r);
  glow(ctx, x, y, r * 1.7, pal.accent, 0.3);
  const rot = t * 9;
  ctx.save();
  ctx.translate(x, y);
  // motion blur: two faint copies trailing the spin
  for (const [da, a] of [
    [-0.22, 0.2],
    [-0.11, 0.35],
    [0, 1],
  ] as const) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.rotate(rot + da);
    drawSprite(ctx, L, -L.w / 2, -L.h / 2);
    ctx.restore();
  }
  // spinning sparkle on the rim
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.9, rot * 0.5, rot * 0.5 + 0.9);
  ctx.stroke();
  ctx.restore();
}

const PAD_COLOR = '#ffe14d';
const RING_COLOR = '#ffe14d';

export function drawPad(ctx: Ctx, x: number, y: number, dir: Grav, t: number, used: boolean): void {
  ctx.save();
  ctx.translate(x + S / 2, y);
  if (dir === -1) ctx.scale(1, -1);
  glow(ctx, 0, -8, 34, PAD_COLOR, used ? 0.2 : 0.55);
  // base plate with bolts
  fillRoundRect(ctx, -S / 2, -4, S, 5, 2, '#5a4a20');
  fillRoundRect(ctx, -S / 2 + 1, -4, S - 2, 2, 1, '#a88a3a');
  drawCircle(ctx, -S / 2 + 4, -1.5, 1.2, '#ffe9a0');
  drawCircle(ctx, S / 2 - 4, -1.5, 1.2, '#ffe9a0');
  // dome
  const g = ctx.createLinearGradient(0, -S * 0.5, 0, -3);
  g.addColorStop(0, '#fffbd0');
  g.addColorStop(0.4, PAD_COLOR);
  g.addColorStop(1, '#e88a14');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-S / 2 + 3, -3);
  ctx.quadraticCurveTo(0, -S * 0.62, S / 2 - 3, -3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.quadraticCurveTo(-3, -13, 3, -13);
  ctx.stroke();
  // rising chevrons
  ctx.strokeStyle = 'rgba(255,240,170,0.9)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const k = mod(t * 1.8 + i / 3, 1);
    const yy = -14 - k * 34;
    ctx.globalAlpha = (1 - k) * (used ? 0.4 : 1);
    ctx.beginPath();
    ctx.moveTo(-7, yy + 5);
    ctx.lineTo(0, yy);
    ctx.lineTo(7, yy + 5);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawRing(ctx: Ctx, x: number, y: number, t: number, used: boolean, pulse: number): void {
  const r = BEAT.ringRadius - 4;
  glow(ctx, x, y, r * 2.6, RING_COLOR, used ? 0.14 : 0.45 + pulse * 0.12);
  ctx.save();
  ctx.globalAlpha = used ? 0.4 : 1;
  ctx.strokeStyle = '#a8701a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  const g = ctx.createLinearGradient(x, y - r, x, y + r);
  g.addColorStop(0, '#fff8c8');
  g.addColorStop(0.5, RING_COLOR);
  g.addColorStop(1, '#ff9d2a');
  ctx.strokeStyle = g;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r - 1, -2.4, -1.1);
  ctx.stroke();
  // orbiting dashes
  ctx.strokeStyle = 'rgba(255,240,170,0.8)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = t * 3 + (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(x, y, r + 6, a, a + 0.5);
    ctx.stroke();
  }
  // outer pulse ring
  const k = mod(t * 1.5, 1);
  ctx.globalAlpha = (1 - k) * (used ? 0.2 : 0.7);
  ctx.strokeStyle = RING_COLOR;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r + k * 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  if (!used) drawCircle(ctx, x, y, 2 + pulse * 2, 'rgba(255,255,255,0.9)');
}

/** Color of a portal by what it changes. */
export function portalColor(p: PortalObj): string {
  if (p.mode === 'jet') return '#ff9a3d';
  if (p.mode === 'cube') return '#3dff9a';
  if (p.mode === 'arrow') return '#ff4fd8';
  if (p.mode === 'ball') return '#ff4d5e';
  if (p.mode === 'flap') return '#b98cff';
  if (p.speed !== undefined) return speedColor(p.speed);
  if (p.grav === -1) return '#ffe14d';
  return '#4dc3ff';
}

/** Speed portals: blue = slow, green = normal, yellow-orange = fast, red = turbo. */
export function speedColor(mul: number): string {
  if (mul < 0.95) return '#5ab8ff';
  if (mul < 1.1) return '#5dff8a';
  if (mul < 1.4) return '#ffc23d';
  return '#ff4a3d';
}

/** How many chevrons a speed portal shows (slow shows one pointing back). */
function speedArrows(mul: number): number {
  return mul < 0.95 ? 1 : mul < 1.1 ? 1 : mul < 1.4 ? 2 : 3;
}

/** Speed portal ("Tempo-Portal"): a glowing gate of chevrons instead of an oval. */
export function drawSpeedPortal(ctx: Ctx, p: PortalObj, x: number, y: number, h: number, t: number): void {
  const mul = p.speed ?? 1;
  const color = speedColor(mul);
  const n = speedArrows(mul);
  const dir = mul < 0.95 ? -1 : 1;
  glow(ctx, x, y, h * 0.7, color, 0.45);
  ctx.save();
  ctx.translate(x, y);
  // frame: two bars with caps
  for (const side of [-1, 1]) {
    fillRoundRect(ctx, side * 18 - 3, -h / 2, 6, h, 3, shade(color, -0.5));
    fillRoundRect(ctx, side * 18 - 1.5, -h / 2 + 4, 3, h - 8, 1.5, color);
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // chevrons stream through the gate
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    const yy = (r - (rows - 1) / 2) * (h / 3.2);
    for (let i = 0; i < n; i++) {
      const k = mod(t * 2.2 * dir + i / n, 1);
      const xx = (-12 + i * 9 + (k - 0.5) * 6) * dir;
      ctx.strokeStyle = rgba(i === n - 1 ? '#ffffff' : color, 0.55 + 0.45 * (1 - Math.abs(k - 0.5) * 2));
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(xx - 5 * dir, yy - 8);
      ctx.lineTo(xx + 3 * dir, yy);
      ctx.lineTo(xx - 5 * dir, yy + 8);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Drum wall ("Trommelwand"): a tall carved frame with three big drums. x = left face (screen),
 * y = screen y of the surface. progress 0..1 cracks it, hit 0..1 flashes the drums on a tap.
 * Broken walls are not drawn (the scene shows the pieces).
 */
export function drawGate(ctx: Ctx, pal: Palette, x: number, y: number, progress: number, t: number, pulse: number, active: boolean, hit = 0): void {
  const w = GATE_W;
  const h = GATE_H;
  const top = y - h;
  const shake = active ? (hash(Math.floor(t * 60)) - 0.5) * 5 * (0.3 + progress) * (0.4 + hit) : 0;
  ctx.save();
  ctx.translate(x + shake, 0);
  glow(ctx, w / 2, y - h / 2, h * 0.75, pal.accent, 0.3 + pulse * 0.2 + (active ? 0.25 + hit * 0.3 : 0));
  // carved frame: dark wood with a golden trim
  const wood = ctx.createLinearGradient(0, 0, w, 0);
  wood.addColorStop(0, '#3a1f0c');
  wood.addColorStop(0.5, '#7a4520');
  wood.addColorStop(1, '#2e1808');
  fillRoundRect(ctx, -4, top - 10, w + 8, 14, 5, '#ffd45e');
  fillRoundRect(ctx, 0, top, w, h, 6, wood);
  fillRoundRect(ctx, -4, y - 6, w + 8, 8, 3, '#c99a2e');
  ctx.strokeStyle = 'rgba(255,212,94,0.7)';
  ctx.lineWidth = 2;
  roundRect(ctx, 3, top + 3, w - 6, h - 6, 5);
  ctx.stroke();
  // three drums, the skins light up on the beat and on every tap
  const drums = 3;
  const dh = (h - 16) / drums;
  for (let i = 0; i < drums; i++) {
    const cy = top + 8 + dh * (i + 0.5);
    const r = Math.min(w / 2 - 5, dh / 2 - 4);
    const lit = Math.max(pulse * 0.6, active ? hit : 0);
    drawCircle(ctx, w / 2, cy, r + 3, '#c99a2e');
    drawCircle(ctx, w / 2, cy, r, mix('#f6e7c8', pal.accent, 0.12 + lit * 0.45));
    drawCircle(ctx, w / 2 - r * 0.25, cy - r * 0.3, r * 0.35, 'rgba(255,255,255,0.35)');
    // painted ring and dot
    ctx.strokeStyle = rgba(pal.line, 0.95);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w / 2, cy, r * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    drawCircle(ctx, w / 2, cy, r * 0.18, rgba(pal.line, 0.95));
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      drawCircle(ctx, w / 2 + Math.cos(a) * (r + 1.5), cy + Math.sin(a) * (r + 1.5), 1.4, '#fff2b0');
    }
  }
  // cracks grow with the taps
  if (progress > 0.04) {
    ctx.strokeStyle = `rgba(30,10,2,${0.55 + progress * 0.45})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const cracks = Math.ceil(progress * 8);
    for (let i = 0; i < cracks; i++) {
      let cx = w * (0.15 + hash(i * 3.1) * 0.7);
      let cy = top + h * (0.05 + hash(i * 7.7) * 0.9);
      ctx.moveTo(cx, cy);
      for (let k = 0; k < 4; k++) {
        cx += (hash(i * 9 + k) - 0.5) * 20;
        cy += (hash(i * 5 + k * 2.3) - 0.4) * 26 * (0.4 + progress);
        ctx.lineTo(Math.max(2, Math.min(w - 2, cx)), cy);
      }
    }
    ctx.stroke();
    // light shines through the cracks near the end
    if (progress > 0.6) {
      ctx.strokeStyle = rgba(pal.accent, (progress - 0.6) * 2);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  // glowing edge
  ctx.strokeStyle = rgba(pal.line, 0.75 + pulse * 0.25);
  ctx.lineWidth = 2;
  roundRect(ctx, 1, top + 1, w - 2, h - 2, 6);
  ctx.stroke();
  // a drumstick sign above the wall, bouncing on the beat
  if (!active) {
    const by = top - 34 - pulse * 6;
    drawCircle(ctx, w / 2, by, 15, rgba(pal.accent, 0.9));
    drawCircle(ctx, w / 2, by, 12, '#1a1020');
    ctx.strokeStyle = '#f6e7c8';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(w / 2 - 6 * d, by + 6);
      ctx.lineTo(w / 2 + 5 * d, by - 6);
      ctx.stroke();
      drawCircle(ctx, w / 2 + 5 * d, by - 6, 2.6, '#f6e7c8');
    }
  }
  ctx.restore();
}

/** Size of a drum wall (drawing only). */
export const GATE_W = 52;
export const GATE_H = S * 5.5;

/** Portal: (x, y) screen center, h = height. A metal frame around a swirling vortex. */
export function drawPortal(ctx: Ctx, p: PortalObj, x: number, y: number, h: number, t: number): void {
  if (p.speed !== undefined && !p.mode && !p.grav) {
    drawSpeedPortal(ctx, p, x, y, h, t);
    return;
  }
  const color = portalColor(p);
  const w = 26;
  const ry = h / 2;
  glow(ctx, x, y, h * 0.75, color, 0.5);
  ctx.save();
  // vortex inside
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / ry, 1);
  const inside = ctx.createRadialGradient(0, 0, 2, 0, 0, ry);
  inside.addColorStop(0, '#ffffff');
  inside.addColorStop(0.25, rgba(color, 0.85));
  inside.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = inside;
  ctx.beginPath();
  ctx.arc(0, 0, ry - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const rr = ry * (0.25 + i * 0.15);
    const a = t * (3 - i * 0.4) * (i % 2 ? -1 : 1) + i;
    ctx.strokeStyle = rgba(i % 2 ? '#ffffff' : color, 0.55 - i * 0.07);
    ctx.lineWidth = 3 + (i % 2) * 2;
    ctx.beginPath();
    ctx.arc(0, 0, rr, a, a + 1.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, rr, a + Math.PI, a + Math.PI + 1.1);
    ctx.stroke();
  }
  // particles spiraling inwards
  for (let i = 0; i < 10; i++) {
    const k = mod(t * 0.7 + i / 10, 1);
    const a = i * 2.4 + k * 5;
    const rr = ry * (1 - k);
    drawCircle(ctx, Math.cos(a) * rr, Math.sin(a) * rr, 2.2 * (1 - k) + 0.8, `rgba(255,255,255,${0.9 * (1 - k * 0.5)})`);
  }
  ctx.restore();
  // frame
  const frame = ctx.createLinearGradient(x - w, y - ry, x + w, y + ry);
  frame.addColorStop(0, '#ffffff');
  frame.addColorStop(0.35, color);
  frame.addColorStop(1, shade(color, -0.5));
  ctx.strokeStyle = shade(color, -0.6);
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(x, y, w, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = frame;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x, y, w - 1, ry - 1, 0, Math.PI * 1.1, Math.PI * 1.55);
  ctx.stroke();
  // caps on top and bottom
  for (const d of [-1, 1]) {
    fillRoundRect(ctx, x - 10, y + d * ry - 5, 20, 10, 4, shade(color, -0.45));
    fillRoundRect(ctx, x - 8, y + d * ry - 3, 16, 3, 1.5, rgba('#ffffff', 0.6));
  }
  // orbiting sparks
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const a = t * 2.5 + (i * Math.PI) / 3;
    drawCircle(ctx, x + Math.cos(a) * (w + 6), y + Math.sin(a) * (ry + 4), 2, '#ffffff');
  }
  ctx.restore();
  // symbol
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (p.mode === 'jet') {
    ctx.beginPath();
    ctx.moveTo(-8, 6);
    ctx.lineTo(10, 0);
    ctx.lineTo(-8, -6);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();
  } else if (p.mode === 'cube') {
    fillRoundRect(ctx, -8, -8, 16, 16, 4, '#ffffff');
  } else if (p.mode === 'arrow') {
    // a little zigzag with an arrow head
    ctx.beginPath();
    ctx.moveTo(-9, 6);
    ctx.lineTo(-3, -4);
    ctx.lineTo(2, 4);
    ctx.lineTo(8, -6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(3, -7);
    ctx.lineTo(9, -7);
    ctx.lineTo(9, -1);
    ctx.stroke();
  } else if (p.mode === 'ball') {
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(0, 12);
    ctx.stroke();
  } else if (p.mode === 'flap') {
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(d * 5, -2, 6, 3, d * -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    fillRoundRect(ctx, -3, -1, 6, 8, 2, '#ffffff');
  } else {
    const d = p.grav === -1 ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(-7, -4 * d);
    ctx.lineTo(0, 6 * d);
    ctx.lineTo(7, -4 * d);
    ctx.stroke();
  }
  ctx.restore();
}

/** Secret coin. ghost = already collected earlier (or practice mode). */
export function drawSecretCoin(ctx: Ctx, x: number, y: number, t: number, ghost: boolean): void {
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.35;
  const yy = y + Math.sin(t * 3) * 3;
  glow(ctx, x, yy, 40, '#ff6bcf', 0.6);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, yy);
  ctx.rotate(t * 0.8);
  ctx.fillStyle = 'rgba(255,170,230,0.25)';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(0, -30);
    ctx.lineTo(3, 0);
    ctx.fill();
  }
  ctx.restore();
  drawCoin(ctx, x, yy, BEAT.coinRadius, t, 'pink');
  ctx.restore();
}

/** Finish line: a tall chequered gate of light. */
export function drawFinish(ctx: Ctx, pal: Palette, x: number, groundY: number, t: number): void {
  if (x < -80 || x > W + 80) return;
  const top = groundY - 420;
  hgrad(ctx, x - 60, top, 120, groundY - top, [
    [0, rgba(pal.accent, 0)],
    [0.5, rgba(pal.accent, 1)],
    [1, rgba(pal.accent, 0)],
  ], 0.4);
  // chequered strip
  const cell = 8;
  for (let y = groundY - cell, i = 0; y > top; y -= cell, i++) {
    const a = 1 - (groundY - y) / (groundY - top);
    ctx.fillStyle = `rgba(255,255,255,${0.9 * a})`;
    ctx.fillRect(x - cell + (i % 2) * cell, y, cell, cell);
    ctx.fillStyle = `rgba(20,20,30,${0.7 * a})`;
    ctx.fillRect(x - (i % 2) * cell, y, cell, cell);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    const yy = groundY - ((t * 140 + i * 26) % 420);
    drawCircle(ctx, x + Math.sin(i * 2.1 + t * 3) * 22, yy, 2.2, rgba(i % 2 ? pal.accent : '#ffffff', 0.9));
  }
  ctx.restore();
}

/** A soft four-pointed flash (impacts, portals, landings). k = 0..1 age. */
export function drawFlash(ctx: Ctx, x: number, y: number, size: number, color: string, k: number): void {
  const a = 1 - k;
  if (a <= 0) return;
  const s = size * (0.4 + k * 0.8);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a;
  glow(ctx, x, y, s * 0.8, color, 0.7);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x - s, y);
  ctx.quadraticCurveTo(x, y, x, y - s);
  ctx.quadraticCurveTo(x, y, x + s, y);
  ctx.quadraticCurveTo(x, y, x, y + s);
  ctx.quadraticCurveTo(x, y, x - s, y);
  ctx.fill();
  ctx.restore();
}
