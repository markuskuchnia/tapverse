import { hash, mod } from '../../core/math';
import { H, W, drawCircle, drawCoin, drawGlow, drawText, fillRoundRect } from '../../core/ui';
import { cacheGeneration, drawLayer, makeLayer, sprite, type Layer } from './cache';
import { HOP } from './config';
import {
  colX,
  itemX,
  sinkDepth,
  sinkPhase,
  trainState,
  type GrassRow,
  type LaneItem,
  type RailRow,
  type RiverRow,
  type RoadRow,
  type Row,
} from './logic';
import { zoneIndex } from './palette';
import { drawProp, lampLight } from './props';
import { drawTrain, drawVehicle, trainLights, vehicleLights } from './vehicles';
import { drawBlock, ellipse, poly, speckle, stroke, tone } from './voxel';

export { drawBox, drawShadow } from './voxel';

const T = HOP.tile;

/** Screen y of a row's center. */
export function rowY(index: number, cam: number): number {
  return HOP.focusY - (index - cam) * T;
}

// ------------------------------------------------------------ row art cache

interface RowArt {
  gen: number;
  ground?: Layer | null;
  objects?: Layer | null;
}

const art = new WeakMap<Row, RowArt>();

function rowArt(row: Row): RowArt {
  let a = art.get(row);
  if (!a || a.gen !== cacheGeneration()) {
    a = { gen: cacheGeneration() };
    art.set(row, a);
  }
  return a;
}

// ------------------------------------------------------------ meadow

function flower(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.fillStyle = 'rgba(0,60,0,0.18)';
  ctx.fillRect(x - 0.5, y + 2, 1.2, 4);
  ctx.fillStyle = color;
  ctx.fillRect(x - 3, y - 1, 2, 2);
  ctx.fillRect(x + 1, y - 1, 2, 2);
  ctx.fillRect(x - 1, y - 3, 2, 2);
  ctx.fillRect(x - 1, y + 1, 2, 2);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(x - 1, y - 1, 2, 2);
}

function tuft(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, tip: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1.5, 5);
  ctx.fillRect(x + 2.5, y - 2, 1.5, 7);
  ctx.fillRect(x + 5, y + 1, 1.5, 4);
  ctx.fillStyle = tip;
  ctx.fillRect(x + 2.5, y - 2, 1.5, 1.5);
}

function drawGrassGround(ctx: CanvasRenderingContext2D, row: GrassRow, top: number): void {
  const pal = row.pal;
  const zone = zoneIndex(row.index);
  const s = row.index * 97;
  ctx.fillStyle = row.index % 2 === 0 ? pal.grassA : pal.grassB;
  ctx.fillRect(0, top, W, T);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let c = row.index & 1; c < HOP.cols; c += 2) ctx.fillRect(c * T, top, T, T);
  // pixel texture: tiny blades and light dots everywhere
  speckle(ctx, 0, top, W, T, 120, tone(pal.blade, 0), s + 1, 2);
  speckle(ctx, 0, top, W, T, 70, 'rgba(255,255,255,0.16)', s + 2, 1.5);
  speckle(ctx, 0, top, W, T, 40, 'rgba(0,0,0,0.06)', s + 3, 3);
  for (let i = 0; i < 10; i++) tuft(ctx, hash(s + i * 5) * (W - 8), top + 6 + hash(s + i * 9) * (T - 14), pal.blade, tone(pal.grassA, 0.3));
  // pebbles
  for (let i = 0; i < 4; i++) {
    const px = hash(s + i * 13) * W;
    const py = top + 6 + hash(s + i * 17) * (T - 10);
    ctx.fillStyle = 'rgba(80,80,90,0.35)';
    ctx.fillRect(px, py, 3, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(px, py, 1.5, 1);
  }
  const free = (x: number): boolean => !row.props[Math.min(HOP.cols - 1, Math.max(0, Math.floor(x / T)))];
  if (zone === 1) {
    // fallen leaves
    const leaves = ['#e0523a', '#ff8a3d', '#ffbe3d', '#b5452f'];
    for (let i = 0; i < 22; i++) {
      const lx = hash(s + i * 23) * W;
      const ly = top + 3 + hash(s + i * 29) * (T - 6);
      ctx.fillStyle = leaves[i % leaves.length];
      ctx.fillRect(lx, ly, 4, 2);
      ctx.fillRect(lx + 1, ly - 1, 2, 4);
    }
  }
  if (zone === 3) {
    speckle(ctx, 0, top, W, T, 50, '#ffffff', s + 7, 1.5);
    speckle(ctx, 0, top, W, T, 30, 'rgba(120,150,200,0.25)', s + 8, 3);
    if (hash(s + 99) > 0.6) {
      // footprints of a little animal
      const fy = top + 15 + hash(s + 98) * 20;
      for (let i = 0; i < 9; i++) ellipse(ctx, 20 + i * 48 + (i % 2) * 6, fy + (i % 2) * 6, 2.2, 1.6, 'rgba(120,150,200,0.35)');
    }
  }
  // flowers (not under obstacles)
  const count = zone === 3 ? 1 : zone === 1 ? 3 : 7;
  for (let i = 0; i < count; i++) {
    const x = 5 + hash(s + i * 31) * (W - 10);
    if (!free(x)) continue;
    const y = top + 9 + hash(s + i * 37) * (T - 18);
    flower(ctx, x, y, pal.flowers[i % pal.flowers.length]);
  }
  if (zone === 2) {
    for (let i = 0; i < 3; i++) {
      const x = hash(s + i * 41) * W;
      if (!free(x)) continue;
      const y = top + 12 + hash(s + i * 43) * 26;
      ctx.fillStyle = '#e8f4ff';
      ctx.fillRect(x, y, 1.5, 4);
      ellipse(ctx, x + 0.7, y, 3, 2, '#7fe0ff');
    }
  }
}

/** Raised meadow above a road, rail or river: grass lip and dirt face at the top of the lower row. */
function drawDirtFace(ctx: CanvasRenderingContext2D, above: Row, top: number, h: number): void {
  const pal = above.pal;
  ctx.fillStyle = pal.dirt;
  ctx.fillRect(0, top, W, h);
  ctx.fillStyle = pal.dirtDark;
  ctx.fillRect(0, top + h - 2, W, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let x = 0; x < W; x += 7) ctx.fillRect(x + hash(above.index + x) * 4, top + 4 + hash(x * 3 + above.index) * (h - 6), 3, 1.5);
  speckle(ctx, 0, top + 2, W, h - 3, 26, tone(pal.dirt, 0.2), above.index * 7 + 3, 2);
  // grass lip with drips
  const lip = above.index % 2 === 0 ? pal.grassA : pal.grassB;
  ctx.fillStyle = lip;
  ctx.fillRect(0, top, W, 2.5);
  for (let x = 0; x < W; x += 6) {
    const k = hash(above.index * 13 + x);
    if (k > 0.45) ctx.fillRect(x, top + 2, 3, 1 + k * 3);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, top, W, 1);
}

// ------------------------------------------------------------ road

function drawRoadGround(ctx: CanvasRenderingContext2D, row: RoadRow, top: number, above: Row | undefined): void {
  const pal = row.pal;
  const zone = zoneIndex(row.index);
  const s = row.index * 53;
  ctx.fillStyle = pal.road;
  ctx.fillRect(0, top, W, T);
  // asphalt grain: many small pixels
  speckle(ctx, 0, top, W, T, 160, 'rgba(255,255,255,0.07)', s + 1, 1.5);
  speckle(ctx, 0, top, W, T, 120, 'rgba(0,0,0,0.12)', s + 2, 1.5);
  speckle(ctx, 0, top, W, T, 30, 'rgba(255,255,255,0.1)', s + 3, 2.5);
  // patches, oil stains, cracks
  if (hash(s + 4) > 0.5) fillRoundRect(ctx, hash(s + 5) * 360, top + 8 + hash(s + 6) * 20, 50 + hash(s + 7) * 40, 16, 3, 'rgba(0,0,0,0.08)');
  for (let i = 0; i < 2; i++) ellipse(ctx, hash(s + 8 + i) * W, top + 18 + hash(s + 9 + i) * 18, 9, 4, 'rgba(10,10,20,0.13)');
  for (let i = 0; i < 2; i++) {
    const cx = hash(s + 11 + i * 3) * W;
    const cy = top + 10 + hash(s + 12 + i * 3) * 28;
    stroke(ctx, [cx, cy, cx + 6, cy + 3, cx + 9, cy + 1, cx + 15, cy + 5, cx + 19, cy + 4], 'rgba(0,0,0,0.28)', 1);
    stroke(ctx, [cx + 9, cy + 1, cx + 11, cy - 4], 'rgba(0,0,0,0.2)', 1);
  }
  // manhole
  if (hash(s + 14) > 0.6) {
    const mx = 30 + hash(s + 15) * (W - 60);
    const my = top + T / 2 + 2;
    ellipse(ctx, mx, my, 11, 7.5, tone(pal.road, -0.3));
    ellipse(ctx, mx, my - 0.5, 9.5, 6.3, tone(pal.road, 0.15));
    ctx.fillStyle = tone(pal.road, -0.25);
    for (let i = -2; i <= 2; i++) ctx.fillRect(mx - 7, my + i * 2.2 - 0.5, 14, 1);
  }
  // crosswalk shared by the whole road group
  const group = row.index - row.laneInGroup;
  if (hash(group * 7 + 1) > 0.5) {
    const cx = (1 + Math.floor(hash(group * 7 + 2) * (HOP.cols - 2))) * T + 5;
    ctx.fillStyle = 'rgba(245,247,250,0.75)';
    for (let y = top + 4; y < top + T - 3; y += 9) ctx.fillRect(cx, y, 40, 5);
  }
  // lane line to the lane above
  if (row.laneInGroup < row.groupSize - 1) {
    ctx.fillStyle = pal.roadLine;
    ctx.globalAlpha = 0.8;
    for (let x = 10; x < W; x += 46) ctx.fillRect(x, top - 1.5, 24, 3);
    ctx.globalAlpha = 1;
  }
  // curb towards the meadow below
  if (row.laneInGroup === 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(0, top + T - 8, W, 2);
    ctx.fillStyle = pal.curb;
    ctx.fillRect(0, top + T - 6, W, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    for (let x = 0; x < W; x += 18) ctx.fillRect(x, top + T - 6, 1, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(0, top + T - 6, W, 1.5);
    if (zone === 3) speckle(ctx, 0, top + T - 14, W, 8, 40, '#ffffff', s + 20, 2);
  }
  if (row.laneInGroup === row.groupSize - 1) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(0, top, W, 6);
    if (zone === 3) speckle(ctx, 0, top + 5, W, 6, 40, '#ffffff', s + 21, 2);
  }
  if (above?.kind === 'grass') drawDirtFace(ctx, above, top, 7);
}

// ------------------------------------------------------------ rail

function drawRailGround(ctx: CanvasRenderingContext2D, row: RailRow, top: number, above: Row | undefined): void {
  const pal = row.pal;
  const s = row.index * 71;
  ctx.fillStyle = pal.railBed;
  ctx.fillRect(0, top, W, T);
  // gravel: lots of little stones in three tones
  speckle(ctx, 0, top, W, T, 220, tone(pal.railBed, -0.22), s + 1, 2);
  speckle(ctx, 0, top, W, T, 160, tone(pal.railBed, 0.22), s + 2, 2);
  speckle(ctx, 0, top, W, T, 60, tone(pal.railBed, -0.4), s + 3, 1.5);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, top, W, 3);
  ctx.fillRect(0, top + T - 3, W, 3);
  // sleepers with wood grain
  for (let x = 4; x < W; x += 25) {
    const off = (hash(s + x) - 0.5) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x + 1.5, top + 9 + off, 11, 34);
    ctx.fillStyle = pal.sleeper;
    ctx.fillRect(x, top + 7 + off, 11, 34);
    ctx.fillStyle = tone(pal.sleeper, 0.18);
    ctx.fillRect(x, top + 7 + off, 11, 2);
    ctx.fillStyle = tone(pal.sleeper, -0.25);
    ctx.fillRect(x + 3, top + 12 + off, 1, 10);
    ctx.fillRect(x + 7, top + 22 + off, 1, 12);
  }
  // rails: shadow, web and the shiny top, with bolts
  for (const ry of [top + 14, top + 32]) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, ry + 4, W, 3);
    ctx.fillStyle = '#5c6470';
    ctx.fillRect(0, ry + 1.5, W, 3.5);
    ctx.fillStyle = '#dfe6ef';
    ctx.fillRect(0, ry, W, 2);
    ctx.fillStyle = '#3a3f4a';
    for (let x = 4; x < W; x += 25) {
      ctx.fillRect(x + 1, ry + 5, 2, 2);
      ctx.fillRect(x + 8, ry + 5, 2, 2);
    }
  }
  if (above?.kind === 'grass') drawDirtFace(ctx, above, top, 7);
}

// ------------------------------------------------------------ water

function drawRiverBase(ctx: CanvasRenderingContext2D, row: RiverRow, top: number, above: Row | undefined): void {
  const pal = row.pal;
  const g = ctx.createLinearGradient(0, top, 0, top + T);
  g.addColorStop(0, pal.waterDeep);
  g.addColorStop(1, pal.water);
  ctx.fillStyle = g;
  ctx.fillRect(0, top, W, T);
  // deeper patches and light pixels in the water
  for (let i = 0; i < 5; i++) ellipse(ctx, hash(row.index * 5 + i) * W, top + 14 + hash(row.index * 7 + i) * 24, 30 + hash(i + row.index) * 30, 7, 'rgba(0,30,90,0.1)');
  speckle(ctx, 0, top, W, T, 50, 'rgba(255,255,255,0.08)', row.index * 3, 2);
  if (above?.kind !== 'river') {
    ctx.fillStyle = 'rgba(0,20,60,0.22)';
    ctx.fillRect(0, top, W, 12);
  }
  if (above?.kind === 'grass') drawDirtFace(ctx, above, top, 10);
}

function drawRiverGround(ctx: CanvasRenderingContext2D, row: RiverRow, top: number, t: number, above: Row | undefined, below: Row | undefined): void {
  const a = rowArt(row);
  if (a.ground === undefined) a.ground = makeLayer(W, T, 0, 0, (c) => drawRiverBase(c, row, 0, above));
  if (a.ground) drawLayer(ctx, a.ground, 0, top);
  else drawRiverBase(ctx, row, top, above);

  const flow = row.still ? 6 : row.lane.speed * 0.6 + 6;
  const dir = row.lane.dir;
  // fish shadows swimming below
  const fishT = t * 0.35 + hash(row.index) * 10;
  const fishK = mod(fishT, 3);
  if (fishK < 2) {
    const fx = (hash(row.index * 3 + Math.floor(fishT / 3)) * 300 + 75 + (fishK - 1) * 60 * (row.index % 2 ? 1 : -1));
    const fy = top + 22 + Math.sin(t * 2 + row.index) * 3;
    const fdir = row.index % 2 ? 1 : -1;
    ctx.globalAlpha = Math.sin((fishK / 2) * Math.PI) * 0.6;
    ellipse(ctx, fx, fy, 9, 3.5, 'rgba(0,30,70,0.5)');
    poly(ctx, [fx - fdir * 8, fy, fx - fdir * 14, fy - 4, fx - fdir * 14, fy + 4], 'rgba(0,30,70,0.5)');
    ctx.globalAlpha = 1;
  }
  // wave highlights drifting with the current
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const x = mod(hash(row.index * 17 + i) * 600 + t * flow * dir, 540) - 45;
    const y = top + 12 + hash(row.index * 29 + i) * 30 + Math.sin(t * 2 + i) * 1.5;
    const w = 10 + hash(i * 41 + row.index) * 14;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w / 2, y - 3, x + w, y);
  }
  ctx.stroke();
  // sparkles
  for (let i = 0; i < 4; i++) {
    const k = mod(t * 0.9 + hash(row.index * 11 + i) * 5, 2.2);
    if (k > 0.5) continue;
    const a2 = Math.sin((k / 0.5) * Math.PI);
    const sx = mod(hash(row.index * 19 + i) * W + t * flow * dir * 0.5, W);
    const sy = top + 10 + hash(row.index * 23 + i) * 32;
    ctx.fillStyle = `rgba(255,255,255,${0.9 * a2})`;
    ctx.fillRect(sx - 0.75, sy - 3, 1.5, 6);
    ctx.fillRect(sx - 3, sy - 0.75, 6, 1.5);
  }
  // foam along the shores
  if (above?.kind === 'grass') {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let x = -10; x < W; x += 16) {
      const k = Math.sin(t * 3 + x * 0.3);
      fillRoundRect(ctx, x + k * 2, top + 10 + k * 0.8, 12, 3, 1.5, 'rgba(255,255,255,0.45)');
    }
  }
  if (below && below.kind !== 'river') {
    for (let x = -6; x < W; x += 14) {
      const k = Math.sin(t * 2.6 + x * 0.25);
      fillRoundRect(ctx, x + k * 2, top + T - 4 + k * 0.6, 10, 3, 1.5, 'rgba(255,255,255,0.38)');
    }
  }
}

// ------------------------------------------------------------ ground entry point

function drawStaticGround(ctx: CanvasRenderingContext2D, row: Row, top: number, above: Row | undefined): void {
  if (row.kind === 'grass') drawGrassGround(ctx, row, top);
  else if (row.kind === 'road') drawRoadGround(ctx, row, top, above);
  else if (row.kind === 'rail') drawRailGround(ctx, row, top, above);
}

export function drawGround(ctx: CanvasRenderingContext2D, row: Row, y: number, t: number, above: Row | undefined, below?: Row): void {
  const top = y - T / 2;
  if (row.kind === 'river') {
    drawRiverGround(ctx, row, top, t, above, below);
    return;
  }
  const a = rowArt(row);
  if (a.ground === undefined) a.ground = makeLayer(W, T, 0, 0, (c) => drawStaticGround(c, row, 0, above));
  if (a.ground) drawLayer(ctx, a.ground, 0, top);
  else drawStaticGround(ctx, row, top, above);
}

// ------------------------------------------------------------ floating things

function logArt(c: CanvasRenderingContext2D, len: number, seed: number): void {
  const bark = '#a8703f';
  fillRoundRect(c, 0, -2, len, 31, 13, 'rgba(0,0,0,0.12)');
  drawBlock(c, 0, 0, len, 28, 9, bark, 13, 0, 0.12, -0.3);
  // bark grooves and knots
  c.fillStyle = 'rgba(70,35,12,0.4)';
  for (let i = 0; i < 4; i++) {
    const ly = -9 + 5 + i * 6;
    const x0 = 14 + hash(seed + i) * 14;
    c.fillRect(x0, ly, len - x0 - 18 - hash(seed + i * 3) * 10, 1.5);
  }
  speckle(c, 14, -6, len - 28, 22, Math.round(len / 5), 'rgba(255,220,170,0.25)', seed, 2);
  speckle(c, 14, 20, len - 28, 7, Math.round(len / 8), 'rgba(40,20,5,0.35)', seed + 5, 2);
  ellipse(c, 14 + hash(seed + 9) * (len - 40), 4, 3.5, 2.5, '#7a4824');
  // moss
  if (seed % 3 === 0) speckle(c, len * 0.3, -8, len * 0.3, 8, 12, '#6cc24a', seed + 2, 2.5);
  // end caps with rings
  for (const ex of [2, len - 14]) {
    fillRoundRect(c, ex, -7, 12, 24, 6, '#e0ad74');
    c.strokeStyle = 'rgba(150,90,40,0.6)';
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(ex + 6, 5, 3.5, 8, 0, 0, Math.PI * 2);
    c.stroke();
    drawCircle(c, ex + 6, 5, 1.2, '#b98250');
  }
  if (seed % 5 === 1) {
    // a small mushroom on top
    const mx = len * 0.6;
    c.fillStyle = '#f4ecdc';
    c.fillRect(mx - 1, -12, 2, 4);
    ellipse(c, mx, -12, 4, 2.6, '#ff4d5e');
    drawCircle(c, mx - 1.5, -12.5, 0.8, '#fff');
  }
}

function raftArt(c: CanvasRenderingContext2D, len: number, seed: number): void {
  fillRoundRect(c, 0, -2, len, 31, 8, 'rgba(0,0,0,0.12)');
  drawBlock(c, 0, 0, len, 28, 8, '#d4a062', 6, 0, 0.12, -0.32);
  c.fillStyle = 'rgba(90,55,25,0.5)';
  for (let px = 11; px < len - 4; px += 11) c.fillRect(px, -8, 1.5, 28);
  speckle(c, 3, -7, len - 6, 26, Math.round(len / 4), 'rgba(255,240,200,0.3)', seed, 1.5);
  // rope bindings
  c.fillStyle = '#e9d9b8';
  c.fillRect(4, -2, len - 8, 2);
  c.fillRect(4, 12, len - 8, 2);
  c.fillStyle = 'rgba(120,90,50,0.6)';
  for (let x = 6; x < len - 6; x += 4) {
    c.fillRect(x, -2, 1, 2);
    c.fillRect(x, 12, 1, 2);
  }
  if (seed % 2 === 0) {
    // a little lantern
    drawBlock(c, len - 16, 2, 8, 6, 8, '#3a3f4a', 2, 0, 0.2, -0.2);
    fillRoundRect(c, len - 15, -4, 6, 5, 1, '#ffe29a');
  }
}

function padArt(c: CanvasRenderingContext2D, seed: number): void {
  ellipse(c, 0, 3, 22, 14.5, '#25784a');
  ellipse(c, 0, 0, 21, 14, '#4fcf6c');
  speckle(c, -16, -9, 32, 18, 14, '#79e08a', seed, 2);
  // notch
  poly(c, [0, 0, 18, -9, 22, -1], '#2b8fd0');
  c.strokeStyle = 'rgba(30,110,50,0.55)';
  c.lineWidth = 1;
  c.beginPath();
  for (const a of [2.4, 3.3, 4.2, 1.4]) {
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a) * 17, Math.sin(a) * 11);
  }
  c.stroke();
  if (seed % 3 === 0) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ellipse(c, -8 + Math.cos(a) * 3, -3 + Math.sin(a) * 2, 3, 2, '#ffb3d1');
    }
    drawCircle(c, -8, -3, 1.8, '#ffe066');
  }
}

/** The diving hippo: its back is the platform; it sinks with bubbles before it dives. */
function drawHippo(ctx: CanvasRenderingContext2D, it: LaneItem, x: number, top: number, dir: 1 | -1, t: number): void {
  const depth = sinkDepth(it, t);
  const phase = sinkPhase(it, t);
  const len = it.len;
  const fy = top + 11 + depth * 9;
  const body = '#9a8fb8';
  const headX = dir > 0 ? x + len - 30 : x;
  if (depth < 0.95) {
    ctx.save();
    ctx.globalAlpha = 1 - depth * 0.55;
    fillRoundRect(ctx, x - 3, fy - 4, len + 6, 34, 15, 'rgba(255,255,255,0.3)');
    drawBlock(ctx, x, fy, len, 28, 10 - depth * 6, body, 13, 0, 0.14, -0.28);
    speckle(ctx, x + 10, fy - 6, len - 20, 16, 10, tone(body, -0.15), it.color, 2);
    ellipse(ctx, x + len / 2, fy - 2, len * 0.25, 3, 'rgba(255,255,255,0.18)');
    // head with ears, eyes and nostrils
    drawBlock(ctx, headX, fy + 2, 30, 24, 12 - depth * 6, tone(body, 0.06), 10, 0, 0.14, -0.28);
    const hx = headX + 15;
    const hy = fy - 9 + depth * 4;
    for (const s of [-1, 1]) {
      fillRoundRect(ctx, hx - dir * 9 - 2.5, hy - 6 + s * 7, 5, 5, 2, tone(body, -0.2));
      drawCircle(ctx, hx - dir * 2, hy + s * 6, 3, '#ffffff');
      drawCircle(ctx, hx - dir * 1.2, hy + s * 6, 1.6, '#1b1d2e');
      drawCircle(ctx, hx + dir * 10, hy + 2 + s * 3, 1.3, '#4a3f66');
    }
    ellipse(ctx, hx + dir * 6, hy + 8, 3, 1.6, 'rgba(255,130,160,0.5)');
    ctx.restore();
  } else {
    // only ears and eyes peek out
    const hx = headX + 15;
    const hy = fy - 6;
    for (const s of [-1, 1]) {
      fillRoundRect(ctx, hx - dir * 9 - 2, hy - 4 + s * 6, 4, 3, 1.5, tone(body, -0.2));
      drawCircle(ctx, hx - dir * 2, hy + s * 5, 2, '#e8e4f4');
    }
  }
  // bubbles warn before it dives, rings while it is under
  if (phase !== 'up' || depth > 0) {
    for (let i = 0; i < 6; i++) {
      const k = mod(t * 1.6 + i * 0.37, 1);
      const bx = x + 8 + hash(it.color + i) * (len - 16) + Math.sin(t * 6 + i) * 2;
      const by = top + 30 - k * 22;
      ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(bx, by, 1.5 + k * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (phase === 'down') {
    const r = 10 + mod(t * 20, 18);
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - (r - 10) / 18)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x + len / 2, top + 26, len / 2 + r, 8 + r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawFloaters(ctx: CanvasRenderingContext2D, row: Row, y: number, t: number): void {
  if (row.kind !== 'river') return;
  const top = y - T / 2;
  const lane = row.lane;
  for (const it of lane.items) {
    const x = itemX(lane, it, t);
    if (x > W + 10 || x + it.len < -10) continue;
    const bob = Math.sin(t * 2.4 + it.color) * 1.2;
    if (it.kind === 'hippo') {
      drawHippo(ctx, it, x, top, lane.dir, t);
      continue;
    }
    if (it.kind === 'pad') {
      const cx = x + it.len / 2;
      const cy = top + 26 + bob * 0.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 25 + Math.sin(t * 3 + it.color) * 1.5, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      sprite(ctx, `pad|${it.color % 6}`, cx, cy, 50, 34, 25, 16, (c) => padArt(c, it.color % 6));
      continue;
    }
    const fy = top + 11 + bob;
    // wake: foam around it and a trail behind
    const foam = 3 + Math.sin(t * 5 + it.color) * 1;
    fillRoundRect(ctx, x - foam, fy - 2 - foam * 0.5, it.len + foam * 2, 32 + foam, 14, 'rgba(255,255,255,0.3)');
    const tail = lane.dir > 0 ? x - 18 : x + it.len + 4;
    for (let i = 0; i < 3; i++) {
      const k = mod(t * 2 + i / 3, 1);
      fillRoundRect(ctx, tail + (lane.dir > 0 ? -k * 10 : k * 10), fy + 4 + i * 7, 14 - k * 8, 2.5, 1.2, `rgba(255,255,255,${0.45 * (1 - k)})`);
    }
    const seed = it.color % 10;
    const key = `${it.kind}|${it.len}|${seed}`;
    sprite(ctx, key, x, fy, it.len + 12, 60, 4, 26, (c) => (it.kind === 'log' ? logArt(c, it.len, seed) : raftArt(c, it.len, seed)));
  }
}

// ------------------------------------------------------------ obstacles

function drawProps(ctx: CanvasRenderingContext2D, row: GrassRow, top: number): void {
  const zone = zoneIndex(row.index);
  row.props.forEach((p, c) => {
    if (p) drawProp(ctx, p, c * T, top, row.pal, row.index * 13 + c, zone);
  });
}

function drawSignal(ctx: CanvasRenderingContext2D, x: number, top: number, on: boolean, blink: boolean): void {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(x - 2, top + 8, 9, 4);
  drawBlock(ctx, x - 2, top + 8, 4, 3, 30, '#e8ecf2', 1, 0, 0.1, -0.2);
  ctx.fillStyle = '#e8474c';
  for (let i = 0; i < 3; i++) ctx.fillRect(x - 2, top - 16 + i * 9, 4, 4);
  // crossbuck
  ctx.save();
  ctx.translate(x, top - 22);
  for (const a of [0.6, -0.6]) {
    ctx.save();
    ctx.rotate(a);
    fillRoundRect(ctx, -9, -2, 18, 4, 1, '#ffffff');
    ctx.fillStyle = '#e8474c';
    ctx.fillRect(-9, -2, 3, 4);
    ctx.fillRect(6, -2, 3, 4);
    ctx.restore();
  }
  ctx.restore();
  fillRoundRect(ctx, x - 9, top - 13, 18, 9, 4, '#2a2e38');
  drawCircle(ctx, x - 4.5, top - 8.5, 3, on && blink ? '#ff3b3b' : '#5a1f24');
  drawCircle(ctx, x + 4.5, top - 8.5, 3, on && !blink ? '#ff3b3b' : '#5a1f24');
}

/** Obstacles, coins, vehicles and trains of one row (things that stick up). */
export function drawObjects(ctx: CanvasRenderingContext2D, row: Row, y: number, t: number, lit = false): void {
  const top = y - T / 2;
  switch (row.kind) {
    case 'grass': {
      if (row.props.some((p) => p !== null)) {
        const a = rowArt(row);
        if (a.objects === undefined) a.objects = makeLayer(W + 20, T + 100, 10, 86, (c) => drawProps(c, row, 0));
        if (a.objects) drawLayer(ctx, a.objects, 0, top);
        else drawProps(ctx, row, top);
      }
      row.coins.forEach((coin, c) => {
        if (!coin) return;
        const x = colX(c);
        const bob = Math.sin(t * 3 + c) * 3;
        ellipse(ctx, x + 2, top + 32, 9 - bob * 0.5, 4, 'rgba(0,0,0,0.16)');
        drawGlow(ctx, x, top + 14 - bob, 20, 'rgba(110,240,143,0.4)');
        drawCoin(ctx, x, top + 14 - bob, 10, t + c, 'green');
      });
      break;
    }
    case 'road':
      for (const it of row.lane.items) {
        const x = itemX(row.lane, it, t);
        if (x > W + 10 || x + it.len < -10) continue;
        drawVehicle(ctx, it, x, top, row.lane.dir, t, lit);
      }
      break;
    case 'rail': {
      const s = trainState(row.train, t);
      const blink = Math.floor(t * 6) % 2 === 0;
      if (s.light) {
        ctx.fillStyle = `rgba(255,60,60,${blink ? 0.16 : 0.07})`;
        ctx.fillRect(0, top, W, T);
      }
      drawSignal(ctx, 12, top, s.light, blink);
      drawSignal(ctx, W - 12, top, s.light, !blink);
      drawTrain(ctx, row.train, top, t, lit);
      break;
    }
    case 'river':
      break;
  }
}

/** Lights that shine in the dark (drawn after the darkening). */
export function drawLights(ctx: CanvasRenderingContext2D, row: Row, y: number, t: number, amount: number): void {
  const top = y - T / 2;
  if (row.kind === 'road') {
    if (amount < 0.05 && !row.lane.items.some((i) => i.kind === 'police')) return;
    for (const it of row.lane.items) {
      const x = itemX(row.lane, it, t);
      if (x > W + 60 || x + it.len < -60) continue;
      vehicleLights(ctx, it, x, top, row.lane.dir, amount, t);
    }
  } else if (row.kind === 'rail') {
    const s = trainState(row.train, t);
    if (s.light) {
      const blink = Math.floor(t * 6) % 2 === 0;
      const a = Math.max(0.45, amount);
      drawGlow(ctx, 12 + (blink ? -4.5 : 4.5), top - 8.5, 22, 'rgba(255,60,60,0.8)', a);
      drawGlow(ctx, W - 12 + (blink ? 4.5 : -4.5), top - 8.5, 22, 'rgba(255,60,60,0.8)', a);
    }
    if (amount > 0.05) trainLights(ctx, row.train, top, t, amount);
  } else if (row.kind === 'grass') {
    row.coins.forEach((coin, c) => {
      if (coin) drawGlow(ctx, colX(c), top + 14, 26, 'rgba(110,240,143,0.6)', amount);
    });
    if (amount < 0.05) return;
    row.props.forEach((p, c) => {
      if (p === 'lamp') {
        const l = lampLight(c * T, top);
        const flick = 0.92 + 0.08 * Math.sin(t * 13 + c * 3);
        drawGlow(ctx, l.x, l.y, 70, 'rgba(255,220,140,0.45)', amount * flick);
        drawGlow(ctx, l.x, l.y, 16, 'rgba(255,246,210,0.95)', amount);
        // light pool on the ground
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.18 * amount;
        ellipse(ctx, l.x, top + 40, 40, 16, '#ffd98a');
        ctx.restore();
      } else if (p === 'pumpkin') {
        drawGlow(ctx, c * T + 25, top + 18, 30, 'rgba(255,150,40,0.7)', amount * (0.85 + 0.15 * Math.sin(t * 9 + c)));
      }
    });
  } else if (row.kind === 'river' && amount > 0.05) {
    for (const it of row.lane.items) {
      if (it.kind !== 'raft' || (it.color % 10) % 2 !== 0) continue;
      const x = itemX(row.lane, it, t);
      if (x > W + 30 || x + it.len < -30) continue;
      drawGlow(ctx, x + it.len - 12, top + 7, 30, 'rgba(255,220,140,0.7)', amount);
    }
  }
}

/** Golden line across the world at the best score so far. */
export function drawRecordLine(ctx: CanvasRenderingContext2D, y: number, t: number): void {
  const top = y - T / 2;
  ctx.fillStyle = 'rgba(255,214,90,0.9)';
  for (let x = mod(t * 20, 24) - 24; x < W; x += 24) ctx.fillRect(x, top - 1.5, 14, 3);
  fillRoundRect(ctx, W - 116, top - 13, 104, 24, 12, 'rgba(20,16,4,0.55)');
  drawText(ctx, '🏆 Rekord', W - 64, top - 1, { size: 13, color: '#ffe27a' });
}

// ------------------------------------------------------------ the pixel storm

/** The glowing pixel storm that rolls in from the bottom. lineY = where it catches you. */
export function drawStorm(ctx: CanvasRenderingContext2D, lineY: number, t: number, danger: number): void {
  const edge = lineY - 18;
  ctx.save();
  const g = ctx.createLinearGradient(0, edge - 30, 0, H);
  g.addColorStop(0, 'rgba(120,70,255,0)');
  g.addColorStop(0.12, 'rgba(140,80,255,0.55)');
  g.addColorStop(0.35, 'rgba(70,30,170,0.9)');
  g.addColorStop(1, 'rgba(20,8,50,0.98)');
  ctx.fillStyle = g;
  const wave = (x: number): number => Math.round((Math.sin(x * 0.03 + t * 2.2) * 7 + Math.sin(x * 0.07 - t * 3.1) * 4) / 3) * 3;
  // stepped (pixel) edge
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 10) {
    ctx.lineTo(x, edge + wave(x));
    ctx.lineTo(x + 10, edge + wave(x));
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(90,240,255,${0.45 + danger * 0.4})`;
  for (let x = 0; x <= W; x += 10) ctx.fillRect(x, edge + wave(x) - 1.5, 10, 3);
  // pixel grid shimmer inside the storm
  for (let i = 0; i < 26; i++) {
    const gx = Math.floor(hash(i * 5 + Math.floor(t * 4)) * 45) * 10;
    const gy = edge + 20 + Math.floor(hash(i * 9 + Math.floor(t * 4)) * 6) * 10;
    ctx.fillStyle = i % 2 ? 'rgba(90,240,255,0.18)' : 'rgba(255,90,220,0.16)';
    ctx.fillRect(gx, gy, 9, 9);
  }
  // swirling pixels
  for (let i = 0; i < 46; i++) {
    const speed = 20 + hash(i * 3) * 50;
    const x = mod(hash(i * 7) * W + Math.sin(t * 1.3 + i) * 30 + t * (i % 2 ? speed : -speed), W + 20) - 10;
    const rise = mod(t * (18 + hash(i * 11) * 30) + hash(i * 5) * 90, 90);
    const y = edge + 50 - rise;
    const size = 3 + hash(i * 13) * 5;
    const a = Math.min(1, rise / 30) * (1 - rise / 90);
    ctx.fillStyle = i % 3 === 0 ? `rgba(90,240,255,${a})` : i % 3 === 1 ? `rgba(255,90,220,${a})` : `rgba(190,150,255,${a})`;
    ctx.fillRect(x, y, size, size);
  }
  if (hash(Math.floor(t * 8)) > 0.93) {
    ctx.fillStyle = 'rgba(200,180,255,0.18)';
    ctx.fillRect(0, edge, W, H - edge);
  }
  ctx.restore();
}
