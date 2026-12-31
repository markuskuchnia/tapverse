/**
 * Hoverboard skins: bought in the shop after the hoverboard, picked in the Extras tab.
 * Looks only: every skin works exactly like the basic board.
 * A skin is drawn through a projector, so the same code draws it in the world (in perspective under
 * the runner) and in the shop (from the side).
 */
import { rgba } from '../../core/color';
import { hash } from '../../core/math';
import { drawCircle, drawGlow } from '../../core/ui';
import type { GameSave } from '../../core/storage';

export interface BoardSkin {
  id: string;
  /** Id in save.owned ('board:cloud'); the basic board needs no entry. */
  owned: string;
  name: string;
  price: number;
  /** Short description for the shop card (German). */
  text: string;
  /** Colors of the trail particles. */
  trail: readonly string[];
  trailShape: 'spark' | 'circle' | 'square';
  /** Colors of the pieces when it breaks. */
  shards: readonly string[];
  /** Main color (rings, labels). */
  color: string;
}

export const BOARD_SKINS: readonly BoardSkin[] = [
  { id: 'basic', owned: '', name: 'Standard', price: 0, text: 'Das Original', trail: ['#3df5ff', '#ff4fd8'], trailShape: 'spark', shards: ['#2c3a6a', '#3df5ff'], color: '#3df5ff' },
  { id: 'neon', owned: 'board:neon', name: 'Neon-Flitzer', price: 2000, text: 'Leuchtet giftgrün', trail: ['#c6ff00', '#76ff03'], trailShape: 'spark', shards: ['#33691e', '#c6ff00'], color: '#c6ff00' },
  { id: 'cloud', owned: 'board:cloud', name: 'Wolke', price: 5000, text: 'Weich wie Watte', trail: ['rgba(255,255,255,0.8)', 'rgba(220,235,255,0.7)'], trailShape: 'circle', shards: ['#ffffff', '#dfe9ff'], color: '#e3f2ff' },
  { id: 'carpet', owned: 'board:carpet', name: 'Fliegender Teppich', price: 10000, text: 'Mit goldenen Quasten', trail: ['#ffd54f', '#ff8a65'], trailShape: 'square', shards: ['#c62828', '#ffd54f'], color: '#ff5a4e' },
  { id: 'lava', owned: 'board:lava', name: 'Lava-Surfer', price: 20000, text: 'Glühende Risse, Funken', trail: ['#ff9100', '#ffd54f', '#ff3d00'], trailShape: 'spark', shards: ['#212121', '#ff6d00'], color: '#ff7a1a' },
  { id: 'rocket', owned: 'board:rocket', name: 'Raketen-Brett', price: 40000, text: 'Zwei Düsen voller Feuer', trail: ['#ffd54f', '#ff6a3a', 'rgba(200,200,210,0.5)'], trailShape: 'circle', shards: ['#cfd8dc', '#e53935'], color: '#ff6a3a' },
  { id: 'rainbow', owned: 'board:rainbow', name: 'Regenbogen', price: 75000, text: 'Zieht einen Regenbogen', trail: ['#ff5252', '#ffd740', '#69f0ae', '#40c4ff', '#e040fb'], trailShape: 'spark', shards: ['#ff5252', '#40c4ff'], color: '#ff80ff' },
  { id: 'ufo', owned: 'board:ufo', name: 'UFO-Scheibe', price: 125000, text: 'Blinklichter, Strahl', trail: ['#69f0ae', '#b2ff59', '#ffffff'], trailShape: 'spark', shards: ['#90a4ae', '#69f0ae'], color: '#69f0ae' },
  { id: 'dragon', owned: 'board:dragon', name: 'Drachen-Ritt', price: 200000, text: 'Ein Drache mit Flügeln', trail: ['#ff9100', '#ffd54f', '#69f0ae'], trailShape: 'spark', shards: ['#2e7d32', '#ffd54f'], color: '#4caf50' },
  { id: 'galaxy', owned: 'board:galaxy', name: 'Galaxie-Wirbel', price: 400000, text: 'Eine ganze Galaxie', trail: ['#b388ff', '#7df9ff', '#ff4fd8', '#ffffff'], trailShape: 'spark', shards: ['#311b92', '#b388ff'], color: '#b388ff' },
];

export function findBoardSkin(id: string): BoardSkin {
  return BOARD_SKINS.find((b) => b.id === id) ?? BOARD_SKINS[0];
}

export function ownsBoardSkin(save: GameSave, skin: BoardSkin): boolean {
  return skin.price === 0 || save.owned.includes(skin.owned);
}

/** The picked skin (the basic board if the pick is missing or not owned). */
export function pickedBoardSkin(save: GameSave): BoardSkin {
  const skin = findBoardSkin(save.picks.board ?? 'basic');
  return ownsBoardSkin(save, skin) ? skin : BOARD_SKINS[0];
}

// ---------------------------------------------------------------- drawing

/** Maps a point relative to the board (x sideways, z forward, y up; world units) to the screen. */
export interface BoardProjector {
  P(dx: number, dz: number, dy?: number): [number, number];
  /** Pixels per world unit at the board. */
  k: number;
  /** Height of the ground below the board (<= 0, relative to the deck). */
  ground: number;
}

export interface BoardState {
  t: number;
  /** Runs out soon: blinks. */
  fading: boolean;
}

const TAU = Math.PI * 2;
const HW = 0.34;
const Z0 = -0.6;
const Z1 = 0.8;

function shapePath(ctx: CanvasRenderingContext2D, pr: BoardProjector, w: number, z0: number, z1: number, dy: number, nose = 0.5): void {
  const P = (x: number, z: number): [number, number] => pr.P(x, z, dy);
  const a = P(-w, z0);
  const b = P(w, z0);
  const c = P(w * 0.8, z1 - nose * 0.5);
  const tip = P(0, z1);
  const d = P(-w * 0.8, z1 - nose * 0.5);
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  const q1 = P(w, z1 - nose);
  ctx.quadraticCurveTo(q1[0], q1[1], c[0], c[1]);
  const q2 = P(w * 0.4, z1);
  ctx.quadraticCurveTo(q2[0], q2[1], tip[0], tip[1]);
  const q3 = P(-w * 0.4, z1);
  ctx.quadraticCurveTo(q3[0], q3[1], d[0], d[1]);
  const q4 = P(-w, z1 - nose);
  ctx.quadraticCurveTo(q4[0], q4[1], a[0], a[1]);
  ctx.closePath();
}

function groundGlow(ctx: CanvasRenderingContext2D, pr: BoardProjector, color: string, size = 0.9): void {
  const [gx, gy] = pr.P(0, 0.1, pr.ground);
  drawGlow(ctx, gx, gy, pr.k * size, color);
}

function deckBoard(ctx: CanvasRenderingContext2D, pr: BoardProjector, s: BoardState, deck: [string, string], rail: string, stripe: string, glow: string): void {
  groundGlow(ctx, pr, s.fading ? rgba(rail, 0.18) : glow);
  shapePath(ctx, pr, HW, Z0, Z1, -0.07);
  ctx.fillStyle = '#0d1226';
  ctx.fill();
  shapePath(ctx, pr, HW, Z0, Z1, 0);
  const [ax, ay] = pr.P(0, Z0);
  const [bx, by] = pr.P(0, Z1);
  const g = ctx.createLinearGradient(ax, ay, bx, by);
  g.addColorStop(0, deck[0]);
  g.addColorStop(1, deck[1]);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = s.fading ? rgba(rail, 0.4) : rail;
  ctx.lineWidth = Math.max(1.5, pr.k * 0.035);
  shapePath(ctx, pr, HW - 0.03, Z0 + 0.03, Z1 - 0.03, 0.005);
  ctx.stroke();
  const [s0x, s0y] = pr.P(0, Z0 + 0.15, 0.01);
  const [s1x, s1y] = pr.P(0, Z1 - 0.2, 0.01);
  ctx.strokeStyle = stripe;
  ctx.lineWidth = Math.max(1.5, pr.k * 0.05);
  ctx.beginPath();
  ctx.moveTo(s0x, s0y);
  ctx.lineTo(s1x, s1y);
  ctx.stroke();
  for (const side of [-1, 1]) {
    const [tx, ty] = pr.P(side * HW * 0.6, Z0 + 0.05, -0.08);
    const flick = 0.8 + Math.sin(s.t * 40 + side) * 0.2;
    drawGlow(ctx, tx, ty, pr.k * 0.22 * flick, rgba(stripe, 0.8));
  }
  ctx.restore();
}

function drawCloud(ctx: CanvasRenderingContext2D, pr: BoardProjector, s: BoardState): void {
  groundGlow(ctx, pr, 'rgba(200,225,255,0.25)', 1);
  // puffs from back to front, so the near ones cover the far ones
  const puffs: Array<[number, number, number]> = [];
  for (let i = 0; i < 11; i++) {
    const x = (hash(i * 3.3) - 0.5) * 0.85;
    const z = -0.7 + hash(i * 1.9 + 4) * 1.5;
    const r = 0.2 + hash(i * 7.1) * 0.13;
    puffs.push([x, z, r]);
  }
  puffs.sort((a, b) => b[1] - a[1]);
  ctx.save();
  if (s.fading) ctx.globalAlpha *= 0.6;
  for (const [x, z, r] of puffs) {
    const rr = r * (1 + Math.sin(s.t * 3 + x * 9 + z * 5) * 0.08) * pr.k;
    const [cx, cy] = pr.P(x, z, -0.05);
    drawCircle(ctx, cx, cy + rr * 0.25, rr, '#b8c8e8');
    const g = ctx.createRadialGradient(cx - rr * 0.3, cy - rr * 0.4, rr * 0.1, cx, cy, rr);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#dfe9fb');
    drawCircle(ctx, cx, cy, rr, g);
  }
  ctx.restore();
  // a sparkle now and then
  const k = (s.t * 0.9) % 1;
  const [sx, sy] = pr.P(0.3 - k * 0.6, 0.3, 0.12);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, sx, sy, pr.k * 0.12 * Math.sin(k * Math.PI), 'rgba(255,255,255,0.9)');
  ctx.restore();
}

function drawCarpet(ctx: CanvasRenderingContext2D, pr: BoardProjector, s: BoardState): void {
  groundGlow(ctx, pr, 'rgba(255,90,60,0.22)');
  const w = 0.42;
  const rows = 6;
  const wave = (z: number): number => Math.sin(s.t * 7 - z * 4) * 0.05;
  // quads from back to front
  for (let i = 0; i < rows; i++) {
    const za = -0.75 + (1.6 * i) / rows;
    const zb = -0.75 + (1.6 * (i + 1)) / rows;
    const a = pr.P(-w, za, wave(za));
    const b = pr.P(w, za, wave(za));
    const c = pr.P(w, zb, wave(zb));
    const d = pr.P(-w, zb, wave(zb));
    ctx.fillStyle = i % 2 === 0 ? '#c62828' : '#b71c1c';
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.lineTo(d[0], d[1]);
    ctx.closePath();
    ctx.fill();
    // a golden diamond in the middle of each band
    const zm = (za + zb) / 2;
    const m = pr.P(0, zm, wave(zm));
    const l = pr.P(-0.14, zm, wave(zm));
    const r = pr.P(0.14, zm, wave(zm));
    const f = pr.P(0, zb - 0.02, wave(zb));
    const bk = pr.P(0, za + 0.02, wave(za));
    ctx.fillStyle = i % 2 === 0 ? '#ffd54f' : '#ff8f00';
    ctx.beginPath();
    ctx.moveTo(l[0], l[1]);
    ctx.lineTo(bk[0], bk[1]);
    ctx.lineTo(r[0], r[1]);
    ctx.lineTo(f[0], f[1]);
    ctx.closePath();
    ctx.fill();
    drawCircle(ctx, m[0], m[1], Math.max(1, pr.k * 0.02), '#1a237e');
  }
  // golden border and tassels
  ctx.strokeStyle = '#ffd54f';
  ctx.lineWidth = Math.max(1.5, pr.k * 0.035);
  ctx.beginPath();
  for (let i = 0; i <= rows; i++) {
    const z = -0.75 + (1.6 * i) / rows;
    const p = pr.P(-w + 0.03, z, wave(z) + 0.005);
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
  ctx.moveTo(...pr.P(w - 0.03, -0.75, wave(-0.75) + 0.005));
  for (let i = 1; i <= rows; i++) {
    const z = -0.75 + (1.6 * i) / rows;
    ctx.lineTo(...pr.P(w - 0.03, z, wave(z) + 0.005));
  }
  ctx.stroke();
  for (const x of [-w, w]) {
    for (const z of [-0.75, 0.85]) {
      const [tx, ty] = pr.P(x, z, wave(z));
      const sway = Math.sin(s.t * 9 + x + z) * pr.k * 0.04;
      ctx.strokeStyle = '#ffca28';
      ctx.lineWidth = Math.max(1, pr.k * 0.025);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + sway, ty + pr.k * 0.12);
      ctx.stroke();
      drawCircle(ctx, tx + sway, ty + pr.k * 0.13, Math.max(1.2, pr.k * 0.03), '#ffb300');
    }
  }
}

function drawLava(ctx: CanvasRenderingContext2D, pr: BoardProjector, s: BoardState): void {
  const pulse = 0.65 + 0.35 * Math.sin(s.t * 5);
  groundGlow(ctx, pr, `rgba(255,100,0,${0.45 * pulse})`, 1.1);
  shapePath(ctx, pr, HW, Z0, Z1 + 0.25, -0.07, 0.8);
  ctx.fillStyle = '#120a08';
  ctx.fill();
  shapePath(ctx, pr, HW, Z0, Z1 + 0.25, 0, 0.8);
  ctx.fillStyle = '#2b1d1a';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  const cracks: Array<Array<[number, number]>> = [
    [[-0.2, -0.5], [-0.05, -0.2], [-0.18, 0.1], [0.02, 0.45], [-0.05, 0.85]],
    [[0.22, -0.45], [0.08, -0.15], [0.2, 0.25]],
    [[-0.05, -0.2], [0.08, -0.15]],
  ];
  for (const c of cracks) {
    for (const [width, color] of [
      [0.07, `rgba(255,110,20,${0.5 * pulse})`],
      [0.025, `rgba(255,230,120,${pulse})`],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, pr.k * width);
      ctx.lineCap = 'round';
      ctx.beginPath();
      c.forEach(([x, z], i) => {
        const [px, py] = pr.P(x, z, 0.005);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
  }
  ctx.restore();
  // fire licking at the edges
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = -0.5 + Math.floor(i / 2) * 0.5;
    const [fx, fy] = pr.P(side * (HW + 0.02), z, -0.03);
    drawGlow(ctx, fx, fy, pr.k * (0.12 + 0.06 * Math.sin(s.t * 17 + i * 2)), 'rgba(255,140,20,0.85)');
  }
  ctx.restore();
}

function drawRocket(ctx: CanvasRenderingContext2D, pr: BoardProjector, s: BoardState): void {
  groundGlow(ctx, pr, 'rgba(255,120,40,0.35)', 1);
  // two big flames out of the back
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const side of [-1, 1]) {
    const len = 0.7 + Math.sin(s.t * 30 + side) * 0.15;
    for (const [w, color] of [
      [0.16, 'rgba(255,90,30,0.75)'],
      [0.1, 'rgba(255,200,60,0.9)'],
      [0.045, 'rgba(255,255,220,1)'],
    ] as const) {
      const a = pr.P(side * 0.18 - w, -0.78, -0.02);
      const b = pr.P(side * 0.18 + w, -0.78, -0.02);
      const tip = pr.P(side * 0.18, -0.78 - len * (w * 6), -0.02);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.quadraticCurveTo(tip[0] - (b[0] - a[0]) * 0.5, (a[1] + tip[1]) / 2, tip[0], tip[1]);
      ctx.quadraticCurveTo(tip[0] + (b[0] - a[0]) * 0.5, (b[1] + tip[1]) / 2, b[0], b[1]);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  // fins
  for (const side of [-1, 1]) {
    const a = pr.P(side * 0.22, -0.4, 0);
    const b = pr.P(side * 0.55, -0.85, -0.02);
    const c = pr.P(side * 0.22, -0.8, 0);
    ctx.fillStyle = '#c62828';
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.closePath();
    ctx.fill();
  }
  // body: a long rounded cylinder lying flat, with a red nose cone
  shapePath(ctx, pr, 0.3, -0.8, 0.75, -0.1, 0.4);
  ctx.fillStyle = '#607d8b';
  ctx.fill();
  shapePath(ctx, pr, 0.3, -0.8, 0.75, 0, 0.4);
  const [lx, ly] = pr.P(-0.3, 0);
  const [rx, ry] = pr.P(0.3, 0);
  const g = ctx.createLinearGradient(lx, ly, rx, ry);
  g.addColorStop(0, '#90a4ae');
  g.addColorStop(0.45, '#f5f7fa');
  g.addColorStop(1, '#78909c');
  ctx.fillStyle = g;
  ctx.fill();
  shapePath(ctx, pr, 0.22, 0.45, 1.05, 0.01, 0.55);
  ctx.fillStyle = '#e53935';
  ctx.fill();
  // a round window and stripes
  const [wx, wy] = pr.P(0, 0.2, 0.02);
  drawCircle(ctx, wx, wy, pr.k * 0.1, '#263238');
  drawCircle(ctx, wx, wy, pr.k * 0.07, '#4fc3f7');
  for (const z of [-0.55, -0.62]) {
    const a = pr.P(-0.29, z, 0.01);
    const b = pr.P(0.29, z, 0.01);
    ctx.strokeStyle = '#e53935';
    ctx.lineWidth = Math.max(1, pr.k * 0.03);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
}

const RAINBOW = ['#ff5252', '#ffab40', '#ffd740', '#69f0ae', '#40c4ff', '#7c4dff'];

function drawRainbow(ctx: CanvasRenderingContext2D, pr: BoardProjector, s: BoardState): void {
  groundGlow(ctx, pr, 'rgba(255,128,255,0.3)', 1.1);
  // a rainbow band that also streams far behind
  const bands = RAINBOW.length;
  const w = 0.42;
  ctx.save();
  ctx.globalAlpha *= s.fading ? 0.55 : 1;
  for (let i = 0; i < bands; i++) {
    const x0 = -w + (2 * w * i) / bands;
    const x1 = -w + (2 * w * (i + 1)) / bands;
    const arc = (x: number): number => 0.08 * (1 - (x / w) * (x / w));
    const zs = [-2.4, -1.6, -0.8, -0.6, 0.2, 0.9];
    for (let j = 0; j < zs.length - 1; j++) {
      const za = zs[j];
      const zb = zs[j + 1];
      const fadeA = za < -0.6 ? Math.max(0, 1 + (za + 0.6) / 1.8) : 1;
      const a = pr.P(x0, za, arc(x0) - (za < -0.6 ? 0.05 : 0));
      const b = pr.P(x1, za, arc(x1) - (za < -0.6 ? 0.05 : 0));
      const c = pr.P(x1, zb, arc(x1));
      const d = pr.P(x0, zb, arc(x0));
      ctx.globalAlpha = (s.fading ? 0.55 : 1) * (za < -0.6 ? fadeA * 0.6 : 1);
      ctx.fillStyle = RAINBOW[i];
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.lineTo(c[0], c[1]);
      ctx.lineTo(d[0], d[1]);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const k = (s.t * 1.2 + i / 5) % 1;
    const [sx, sy] = pr.P((hash(i) - 0.5) * 0.8, 0.8 - k * 1.8, 0.15 + k * 0.2);
    drawGlow(ctx, sx, sy, pr.k * 0.1 * Math.sin(k * Math.PI), 'rgba(255,255,255,0.9)');
  }
  ctx.restore();
}

function drawUfo(ctx: CanvasRenderingContext2D, pr: BoardProjector, s: BoardState): void {
  // tractor beam down to the ground
  const [c0x, c0y] = pr.P(0, 0.1, -0.12);
  const [g0x, g0y] = pr.P(-0.5, 0.1, pr.ground);
  const [g1x, g1y] = pr.P(0.5, 0.1, pr.ground);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beam = ctx.createLinearGradient(c0x, c0y, c0x, g0y);
  beam.addColorStop(0, 'rgba(105,240,174,0.45)');
  beam.addColorStop(1, 'rgba(105,240,174,0.05)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(c0x - pr.k * 0.15, c0y);
  ctx.lineTo(g0x, g0y);
  ctx.lineTo(g1x, g1y);
  ctx.lineTo(c0x + pr.k * 0.15, c0y);
  ctx.closePath();
  ctx.fill();
  groundGlow(ctx, pr, 'rgba(105,240,174,0.35)', 0.8);
  ctx.restore();
  // the disc: an ellipse in the deck plane, with a rim and a lower dome
  const ring = (r: number, dy: number): void => {
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * TAU;
      const [x, y] = pr.P(Math.cos(a) * r, 0.1 + Math.sin(a) * r, dy);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };
  ring(0.32, -0.16);
  ctx.fillStyle = '#455a64';
  ctx.fill();
  ring(0.66, -0.05);
  ctx.fillStyle = '#546e7a';
  ctx.fill();
  ring(0.64, 0);
  const [lx, ly] = pr.P(-0.6, 0.1);
  const [rx, ry] = pr.P(0.6, 0.1);
  const g = ctx.createLinearGradient(lx, ly, rx, ry);
  g.addColorStop(0, '#b0bec5');
  g.addColorStop(0.5, '#eceff1');
  g.addColorStop(1, '#90a4ae');
  ctx.fillStyle = g;
  ctx.fill();
  ring(0.4, 0.01);
  ctx.strokeStyle = '#78909c';
  ctx.lineWidth = Math.max(1, pr.k * 0.02);
  ctx.stroke();
  // blinking lights going round the rim
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + s.t * 2;
    const [x, y] = pr.P(Math.cos(a) * 0.56, 0.1 + Math.sin(a) * 0.56, 0.01);
    const on = (i + Math.floor(s.t * 8)) % 3 === 0;
    const color = i % 2 === 0 ? '#69f0ae' : '#ffee58';
    drawGlow(ctx, x, y, pr.k * (on ? 0.14 : 0.07), rgba(color, on ? 0.95 : 0.5));
    drawCircle(ctx, x, y, Math.max(1, pr.k * 0.025), on ? '#ffffff' : color);
  }
  ctx.restore();
}

function drawDragon(ctx: CanvasRenderingContext2D, pr: BoardProjector, s: BoardState): void {
  groundGlow(ctx, pr, 'rgba(76,175,80,0.3)', 1.1);
  const flap = Math.sin(s.t * 6);
  // wings to both sides, flapping
  for (const side of [-1, 1]) {
    const root0 = pr.P(side * 0.2, 0.25, -0.02);
    const root1 = pr.P(side * 0.2, -0.3, -0.02);
    const tip = pr.P(side * 1.15, 0.15, 0.25 + flap * 0.3);
    const mid = pr.P(side * 0.8, -0.35, 0.05 + flap * 0.18);
    const back = pr.P(side * 0.55, -0.55, -0.02 + flap * 0.08);
    ctx.fillStyle = 'rgba(46,125,50,0.92)';
    ctx.beginPath();
    ctx.moveTo(root0[0], root0[1]);
    ctx.lineTo(tip[0], tip[1]);
    ctx.quadraticCurveTo((tip[0] + mid[0]) / 2, (tip[1] + mid[1]) / 2 + pr.k * 0.08, mid[0], mid[1]);
    ctx.quadraticCurveTo((mid[0] + back[0]) / 2, (mid[1] + back[1]) / 2 + pr.k * 0.06, back[0], back[1]);
    ctx.lineTo(root1[0], root1[1]);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = Math.max(1, pr.k * 0.03);
    ctx.beginPath();
    ctx.moveTo(root0[0], root0[1]);
    ctx.lineTo(tip[0], tip[1]);
    ctx.moveTo(root0[0], root0[1]);
    ctx.lineTo(mid[0], mid[1]);
    ctx.moveTo(root0[0], root0[1]);
    ctx.lineTo(back[0], back[1]);
    ctx.stroke();
  }
  // tail behind, waving
  ctx.strokeStyle = '#2e7d32';
  ctx.lineCap = 'round';
  let prev = pr.P(0, -0.55, -0.05);
  for (let i = 1; i <= 6; i++) {
    const z = -0.55 - i * 0.18;
    const p = pr.P(Math.sin(s.t * 5 - i * 0.7) * 0.06 * i, z, -0.05 - i * 0.01);
    ctx.lineWidth = Math.max(1, pr.k * (0.2 - i * 0.025));
    ctx.beginPath();
    ctx.moveTo(prev[0], prev[1]);
    ctx.lineTo(p[0], p[1]);
    ctx.stroke();
    prev = p;
  }
  // body and neck, head in front
  shapePath(ctx, pr, 0.26, -0.6, 0.7, -0.08, 0.6);
  ctx.fillStyle = '#1b5e20';
  ctx.fill();
  shapePath(ctx, pr, 0.26, -0.6, 0.7, 0, 0.6);
  ctx.fillStyle = '#388e3c';
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const [x, y] = pr.P(0, -0.45 + i * 0.25, 0.01);
    drawCircle(ctx, x, y, Math.max(1, pr.k * 0.04), '#ffd54f');
  }
  const head = pr.P(0, 0.95, 0.12);
  const hr = pr.k * 0.17;
  ctx.fillStyle = '#43a047';
  ctx.beginPath();
  ctx.ellipse(head[0], head[1], hr * 1.05, hr * 0.85, 0, 0, TAU);
  ctx.fill();
  for (const side of [-1, 1]) {
    const h0 = pr.P(side * 0.08, 0.9, 0.2);
    const h1 = pr.P(side * 0.2, 0.75, 0.42);
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = Math.max(1.2, pr.k * 0.04);
    ctx.beginPath();
    ctx.moveTo(h0[0], h0[1]);
    ctx.lineTo(h1[0], h1[1]);
    ctx.stroke();
    const e = pr.P(side * 0.08, 0.98, 0.17);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, e[0], e[1], pr.k * 0.08, 'rgba(255,234,0,0.9)');
    ctx.restore();
  }
  // a puff of fire now and then
  const k = (s.t * 0.8) % 1;
  if (k < 0.35) {
    const [fx, fy] = pr.P(0, 1.15 + k * 1.5, 0.12);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, fx, fy, pr.k * (0.12 + k * 0.5), `rgba(255,140,20,${0.9 - k * 2})`);
    ctx.restore();
  }
}

function drawGalaxy(ctx: CanvasRenderingContext2D, pr: BoardProjector, s: BoardState): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  groundGlow(ctx, pr, 'rgba(160,110,255,0.45)', 1.3);
  // a comet tail streaming behind
  for (let i = 0; i < 12; i++) {
    const k = i / 12;
    const [x, y] = pr.P(Math.sin(s.t * 3 + i * 0.5) * 0.08, -0.7 - k * 2.2, -0.02);
    drawGlow(ctx, x, y, pr.k * (0.32 - k * 0.22), `rgba(${160 - i * 6},${140 + i * 8},255,${0.5 - k * 0.4})`);
  }
  // the disc: glowing ring, spiral arms of stars around a bright core
  const ring = (r: number, color: string, width: number): void => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * TAU;
      const [x, y] = pr.P(Math.cos(a) * r, 0.1 + Math.sin(a) * r, 0);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  const [cx, cy] = pr.P(0, 0.1, 0);
  drawGlow(ctx, cx, cy, pr.k * 0.9, 'rgba(80,40,200,0.55)');
  ring(0.74, 'rgba(179,136,255,0.9)', Math.max(1.5, pr.k * 0.04));
  ring(0.78, 'rgba(125,249,255,0.5)', Math.max(1, pr.k * 0.02));
  for (let arm = 0; arm < 3; arm++) {
    for (let i = 0; i < 14; i++) {
      const k = i / 14;
      const a = -s.t * 1.6 + arm * (TAU / 3) + k * 3.2;
      const r = 0.06 + k * 0.62;
      const [x, y] = pr.P(Math.cos(a) * r, 0.1 + Math.sin(a) * r, 0.01);
      const color = arm === 0 ? '#ff80ff' : arm === 1 ? '#7df9ff' : '#ffffff';
      drawCircle(ctx, x, y, Math.max(0.8, pr.k * (0.05 - k * 0.03)), color);
    }
  }
  drawGlow(ctx, cx, cy, pr.k * 0.28, 'rgba(255,255,255,0.95)');
  // two comets circling the rim
  for (let i = 0; i < 2; i++) {
    const a = s.t * 2.4 + i * Math.PI;
    for (let j = 0; j < 6; j++) {
      const aa = a - j * 0.12;
      const [x, y] = pr.P(Math.cos(aa) * 0.76, 0.1 + Math.sin(aa) * 0.76, 0.02);
      drawGlow(ctx, x, y, pr.k * (0.12 - j * 0.015), `rgba(255,255,255,${0.9 - j * 0.14})`);
    }
  }
  ctx.restore();
}

/** Draws the skin around the board center (the runner's feet). */
export function drawBoardSkin(ctx: CanvasRenderingContext2D, id: string, pr: BoardProjector, s: BoardState): void {
  ctx.save();
  switch (id) {
    case 'neon':
      deckBoard(ctx, pr, s, ['#1b3a10', '#33691e'], '#c6ff00', '#76ff03', 'rgba(198,255,0,0.45)');
      break;
    case 'cloud':
      drawCloud(ctx, pr, s);
      break;
    case 'carpet':
      drawCarpet(ctx, pr, s);
      break;
    case 'lava':
      drawLava(ctx, pr, s);
      break;
    case 'rocket':
      drawRocket(ctx, pr, s);
      break;
    case 'rainbow':
      drawRainbow(ctx, pr, s);
      break;
    case 'ufo':
      drawUfo(ctx, pr, s);
      break;
    case 'dragon':
      drawDragon(ctx, pr, s);
      break;
    case 'galaxy':
      drawGalaxy(ctx, pr, s);
      break;
    default:
      deckBoard(ctx, pr, s, ['#1b2440', '#2c3a6a'], '#3df5ff', '#ff4fd8', 'rgba(61,245,255,0.38)');
  }
  ctx.restore();
}

/** A projector for menus: the board seen from the side and a little above, its nose to the right. */
export function sideProjector(cx: number, cy: number, size: number): BoardProjector {
  return {
    P: (dx, dz, dy = 0) => [cx + dz * size * 0.85 - dx * size * 0.42, cy + dx * size * 0.26 + dz * size * 0.08 - dy * size],
    k: size,
    ground: -0.35,
  };
}
