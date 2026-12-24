import { shade } from '../../core/color';
import { hash, mod } from '../../core/math';
import { H, W, drawCircle, drawCoin, drawGlow, drawText, fillRoundRect } from '../../core/ui';
import { HOP } from './config';
import { colX, itemX, trainState, type GrassRow, type Lane, type PropKind, type RailRow, type Row } from './logic';
import { CAR_COLORS, TRAIN_COLORS, mixHex, type Palette } from './palette';

const T = HOP.tile;

/** Screen y of a row's center. */
export function rowY(index: number, cam: number): number {
  return HOP.focusY - (index - cam) * T;
}

/**
 * A block in the slight 3/4 view: footprint (x, y, w, d) on the ground, height h,
 * raised by e. Darker front face, lighter top face.
 */
export function drawBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  top: string | CanvasGradient,
  front: string | CanvasGradient,
  r = 6,
  e = 0,
): void {
  const yy = y - e;
  fillRoundRect(ctx, x, yy + d - h - r, w, h + r, r, front);
  fillRoundRect(ctx, x, yy - h, w, d, r, top);
}

/** Soft shadow on the ground, falling to the lower right. */
export function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, r = 8, off = 5): void {
  fillRoundRect(ctx, x + off - 1, y + off - 2, w + 4, d + 3, r + 2, 'rgba(0,0,0,0.08)');
  fillRoundRect(ctx, x + off, y + off, w, d, r, 'rgba(0,0,0,0.16)');
}

// ------------------------------------------------------------ ground

function drawFlower(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    drawCircle(ctx, x + Math.cos(a) * 2.4, y + Math.sin(a) * 2.4, 2, color);
  }
  drawCircle(ctx, x, y, 1.5, '#ffd23f');
}

function drawGrassGround(ctx: CanvasRenderingContext2D, row: GrassRow, top: number): void {
  const pal = row.pal;
  ctx.fillStyle = row.index % 2 === 0 ? pal.grassA : pal.grassB;
  ctx.fillRect(0, top, W, T);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let c = (row.index & 1); c < HOP.cols; c += 2) ctx.fillRect(c * T, top, T, T);
  // tufts and flowers
  ctx.fillStyle = 'rgba(0,60,0,0.12)';
  for (let i = 0; i < 6; i++) {
    const x = hash(row.index * 19 + i) * W;
    const y = top + 8 + hash(row.index * 23 + i) * 34;
    ctx.fillRect(x, y, 2, 5);
    ctx.fillRect(x + 3, y + 1, 2, 4);
  }
  for (let i = 0; i < 3; i++) {
    const x = hash(row.index * 31 + i * 7) * W;
    const col = Math.min(HOP.cols - 1, Math.floor(x / T));
    if (row.props[col]) continue;
    const y = top + 10 + hash(row.index * 37 + i) * 30;
    drawFlower(ctx, x, y, pal.flowers[i % pal.flowers.length]);
  }
}

function drawRoadGround(ctx: CanvasRenderingContext2D, row: Extract<Row, { kind: 'road' }>, top: number): void {
  const pal = row.pal;
  ctx.fillStyle = pal.road;
  ctx.fillRect(0, top, W, T);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 8; i++) ctx.fillRect(hash(row.index * 11 + i) * W, top + hash(row.index * 13 + i) * T, 3, 2);
  // dashed line to the lane above
  if (row.laneInGroup < row.groupSize - 1) {
    ctx.fillStyle = pal.roadLine;
    ctx.globalAlpha = 0.75;
    for (let x = 10; x < W; x += 46) ctx.fillRect(x, top - 1.5, 24, 3);
    ctx.globalAlpha = 1;
  }
  if (row.laneInGroup === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, top + T - 4, W, 4);
  }
  if (row.laneInGroup === row.groupSize - 1) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, top, W, 5);
  }
}

function drawRailGround(ctx: CanvasRenderingContext2D, row: RailRow, top: number): void {
  const pal = row.pal;
  ctx.fillStyle = pal.railBed;
  ctx.fillRect(0, top, W, T);
  ctx.fillStyle = 'rgba(0,0,0,0.1)';
  for (let i = 0; i < 14; i++) ctx.fillRect(hash(row.index * 7 + i) * W, top + hash(row.index * 5 + i) * T, 3, 3);
  ctx.fillStyle = '#6b4a32';
  for (let x = 4; x < W; x += 25) ctx.fillRect(x, top + 8, 11, 34);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let x = 4; x < W; x += 25) ctx.fillRect(x, top + 8, 11, 3);
  for (const ry of [top + 14, top + 32]) {
    ctx.fillStyle = '#5c6470';
    ctx.fillRect(0, ry + 2, W, 4);
    ctx.fillStyle = '#d5dce6';
    ctx.fillRect(0, ry, W, 3);
  }
}

function drawRiverGround(ctx: CanvasRenderingContext2D, row: Extract<Row, { kind: 'river' }>, top: number, t: number, above: Row | undefined): void {
  const pal = row.pal;
  const g = ctx.createLinearGradient(0, top, 0, top + T);
  g.addColorStop(0, pal.waterDeep);
  g.addColorStop(1, pal.water);
  ctx.fillStyle = g;
  ctx.fillRect(0, top, W, T);
  if (above?.kind !== 'river') {
    ctx.fillStyle = 'rgba(0,20,60,0.18)';
    ctx.fillRect(0, top, W, 9);
  }
  // ripples drifting with the current
  const flow = row.still ? 8 : row.lane.speed * 0.5 + 8;
  const dir = row.lane.dir;
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  for (let i = 0; i < 7; i++) {
    const x = mod(hash(row.index * 17 + i) * 600 + t * flow * dir, 520) - 35;
    const y = top + 10 + hash(row.index * 29 + i) * 32 + Math.sin(t * 2 + i) * 1.5;
    const w = 12 + hash(i * 41 + row.index) * 16;
    fillRoundRect(ctx, x, y, w, 2.5, 1.2, 'rgba(255,255,255,0.28)');
  }
}

export function drawGround(ctx: CanvasRenderingContext2D, row: Row, y: number, t: number, above: Row | undefined): void {
  const top = y - T / 2;
  switch (row.kind) {
    case 'grass':
      drawGrassGround(ctx, row, top);
      break;
    case 'road':
      drawRoadGround(ctx, row, top);
      break;
    case 'rail':
      drawRailGround(ctx, row, top);
      break;
    case 'river':
      drawRiverGround(ctx, row, top, t, above);
      break;
  }
}

/** Raised meadow: dirt edge where a meadow ends towards the viewer. */
export function drawEdge(ctx: CanvasRenderingContext2D, row: Row, y: number, below: Row | undefined, t: number): void {
  if (row.kind !== 'grass' || !below || below.kind === 'grass') return;
  const bottom = y + T / 2;
  const h = below.kind === 'river' ? 10 : 7;
  ctx.fillStyle = row.pal.dirt;
  ctx.fillRect(0, bottom, W, h);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.fillRect(0, bottom + h - 2, W, 2);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(0, bottom, W, 2);
  if (below.kind === 'river') {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let x = 0; x < W; x += 18) {
      const k = Math.sin(t * 3 + x * 0.3) * 1.5;
      fillRoundRect(ctx, x, bottom + h - 1 + k * 0.4, 12, 3, 1.5, 'rgba(255,255,255,0.35)');
    }
  }
}

// ------------------------------------------------------------ floating things

export function drawFloaters(ctx: CanvasRenderingContext2D, row: Row, y: number, t: number): void {
  if (row.kind !== 'river') return;
  const top = y - T / 2;
  const lane = row.lane;
  for (const it of lane.items) {
    const x = itemX(lane, it, t);
    if (x > W + 10 || x + it.len < -10) continue;
    const bob = Math.sin(t * 2.4 + it.color) * 1.2;
    if (it.kind === 'pad') {
      const cx = x + it.len / 2;
      const cy = top + 26 + bob * 0.5;
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 25 + Math.sin(t * 3 + it.color) * 1.5, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2e8f4a';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 21, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4fcf6c';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 21, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = row.pal.water;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 18, cy - 8);
      ctx.lineTo(cx + 21, cy - 1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(30,110,50,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - 13, cy - 6);
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - 8, cy + 9);
      ctx.stroke();
      if (it.color % 3 === 0) {
        drawCircle(ctx, cx - 8, cy - 2, 4, '#ff9cc6');
        drawCircle(ctx, cx - 8, cy - 2, 1.8, '#ffe066');
      }
      continue;
    }
    const fy = top + 11 + bob;
    // foam around it
    const foam = 3 + Math.sin(t * 5 + it.color) * 1;
    fillRoundRect(ctx, x - foam, fy - 2 - foam * 0.5, it.len + foam * 2, 32 + foam, 14, 'rgba(255,255,255,0.32)');
    if (it.kind === 'log') {
      drawBox(ctx, x, fy, it.len, 28, 9, '#b0703f', '#7a4824', 13);
      ctx.fillStyle = 'rgba(80,40,15,0.35)';
      for (let i = 0; i < 3; i++) {
        const ly = fy - 9 + 7 + i * 6;
        ctx.fillRect(x + 14 + (i * 13) % 20, ly, it.len - 40, 1.5);
      }
      fillRoundRect(ctx, x + 2, fy - 7, 12, 24, 6, '#e0ad74');
      fillRoundRect(ctx, x + it.len - 14, fy - 7, 12, 24, 6, '#e0ad74');
      drawCircle(ctx, x + it.len - 8, fy + 5, 3, '#b98250');
    } else {
      drawBox(ctx, x, fy, it.len, 28, 8, '#d4a062', '#8f6234', 6);
      ctx.fillStyle = 'rgba(90,55,25,0.45)';
      for (let px = x + 12; px < x + it.len - 4; px += 12) ctx.fillRect(px, fy - 8, 1.5, 28);
      ctx.fillStyle = '#e9d9b8';
      ctx.fillRect(x + 6, fy + 2, it.len - 12, 2);
    }
  }
}

// ------------------------------------------------------------ obstacles

function drawProp(ctx: CanvasRenderingContext2D, kind: PropKind, x: number, top: number, pal: Palette, seed: number): void {
  const v = hash(seed);
  switch (kind) {
    case 'tree':
    case 'tallTree': {
      const leaf = mixHex(pal.canopy, pal.canopy2, v * 0.6);
      drawShadow(ctx, x + 6, top + 14, 38, 30, 10, 9);
      drawBox(ctx, x + 20, top + 30, 10, 8, 14, shade(pal.trunk, 0.15), pal.trunk, 3);
      if (kind === 'tree') {
        drawBox(ctx, x + 6, top + 12, 38, 30, 28, shade(leaf, 0.14), shade(leaf, -0.2), 9, 12);
        fillRoundRect(ctx, x + 11, top - 25, 14, 5, 2.5, 'rgba(255,255,255,0.25)');
      } else {
        drawBox(ctx, x + 4, top + 12, 42, 32, 22, shade(leaf, 0.1), shade(leaf, -0.24), 9, 12);
        drawBox(ctx, x + 11, top + 15, 28, 22, 20, shade(leaf, 0.22), shade(leaf, -0.12), 8, 34);
        fillRoundRect(ctx, x + 15, top - 36, 10, 4, 2, 'rgba(255,255,255,0.28)');
      }
      break;
    }
    case 'rock':
      drawShadow(ctx, x + 8, top + 16, 34, 26, 9, 5);
      drawBox(ctx, x + 8, top + 16, 34, 26, 14, shade(pal.rock, 0.16), shade(pal.rock, -0.22), 9);
      fillRoundRect(ctx, x + 13, top + 5, 10, 4, 2, 'rgba(255,255,255,0.35)');
      drawCircle(ctx, x + 32, top + 12, 2.5, 'rgba(0,0,0,0.12)');
      break;
    case 'bush':
      drawShadow(ctx, x + 5, top + 18, 40, 25, 12, 5);
      drawBox(ctx, x + 5, top + 18, 40, 25, 16, shade(pal.bush, 0.16), shade(pal.bush, -0.22), 12);
      for (let i = 0; i < 3; i++) drawCircle(ctx, x + 14 + i * 10, top + 8 + (i % 2) * 6, 2.2, i === 1 ? '#ffffff' : '#ff5a6e');
      break;
  }
}

function drawVehicle(ctx: CanvasRenderingContext2D, lane: Lane, kind: string, x: number, top: number, len: number, colorIndex: number): void {
  const color = CAR_COLORS[colorIndex % CAR_COLORS.length];
  const fy = top + 10;
  const d = 30;
  const lead = lane.dir > 0;
  const wheels = (n: number): void => {
    for (let i = 0; i < n; i++) {
      const wx = x + 7 + (i * (len - 26)) / Math.max(1, n - 1);
      fillRoundRect(ctx, wx, fy + d - 6, 12, 9, 3, '#1d1f27');
    }
  };
  drawShadow(ctx, x, fy, len, d, 8, 6);
  if (kind === 'car') {
    wheels(2);
    drawBox(ctx, x, fy, len, d, 14, shade(color, 0.12), shade(color, -0.28), 8);
    const cx = x + (lead ? len * 0.18 : len * 0.32);
    drawBox(ctx, cx, fy + 3, len * 0.5, 23, 11, shade(color, 0.32), '#bfe6ff', 6, 14);
    fillRoundRect(ctx, cx + 4, fy + 3 + 23 - 11 - 14 + 2, len * 0.5 - 8, 3, 1.5, 'rgba(255,255,255,0.7)');
  } else if (kind === 'truck') {
    wheels(3);
    const cabW = 36;
    const cabX = lead ? x + len - cabW : x;
    const boxX = lead ? x : x + cabW + 3;
    drawBox(ctx, cabX, fy, cabW, d, 18, shade(color, 0.15), shade(color, -0.25), 7);
    fillRoundRect(ctx, cabX + 6, fy + d - 16, cabW - 12, 6, 2, '#bfe6ff');
    drawBox(ctx, boxX, fy - 1, len - cabW - 3, d + 1, 28, '#f6f7fb', '#cfd5e0', 5);
    fillRoundRect(ctx, boxX + 4, fy + d - 14, len - cabW - 11, 5, 2, color);
  } else {
    wheels(3);
    drawBox(ctx, x, fy, len, d, 24, shade(color, 0.2), shade(color, -0.12), 8);
    for (let wx = x + 10; wx < x + len - 16; wx += 20) fillRoundRect(ctx, wx, fy + d - 20, 14, 8, 2, '#bfe6ff');
    fillRoundRect(ctx, x + 6, fy - 22, len - 12, 4, 2, 'rgba(255,255,255,0.3)');
  }
  // lights
  const hx = lead ? x + len - 5 : x + 1;
  const tx = lead ? x + 1 : x + len - 5;
  ctx.fillStyle = '#fff6c2';
  ctx.fillRect(hx, fy + d - 11, 4, 4);
  ctx.fillStyle = '#ff4d5e';
  ctx.fillRect(tx, fy + d - 11, 4, 4);
}

function drawTrain(ctx: CanvasRenderingContext2D, row: RailRow, top: number, t: number): void {
  const train = row.train;
  const s = trainState(train, t);
  if (!s.span) return;
  const [a, b] = s.span;
  const { body, stripe } = TRAIN_COLORS[train.color % TRAIN_COLORS.length];
  const fy = top + 7;
  const d = 36;
  const L = HOP.trainCarLen;
  for (let k = train.cars - 1; k >= 0; k--) {
    const x0 = train.dir > 0 ? b - (k + 1) * L + 3 : a + k * L + 3;
    const w = L - 6;
    if (x0 > W + 10 || x0 + w < -10) continue;
    drawShadow(ctx, x0, fy, w, d, 8, 7);
    if (k === 0) {
      drawBox(ctx, x0, fy, w, d, 34, shade(body, 0.18), shade(body, -0.2), 12);
      const winX = train.dir > 0 ? x0 + w - 34 : x0 + 8;
      fillRoundRect(ctx, winX, fy + d - 26, 26, 10, 3, '#bfe6ff');
      fillRoundRect(ctx, x0 + 6, fy + d - 10, w - 12, 4, 2, stripe);
      const lx = train.dir > 0 ? x0 + w - 6 : x0 + 2;
      ctx.fillStyle = '#fff6c2';
      ctx.fillRect(lx, fy + d - 14, 4, 5);
      fillRoundRect(ctx, x0 + 10, fy - 36, w - 20, 6, 3, 'rgba(255,255,255,0.3)');
    } else {
      drawBox(ctx, x0, fy, w, d, 30, shade(body, 0.22), shade(body, -0.12), 8);
      for (let wx = x0 + 9; wx < x0 + w - 14; wx += 21) fillRoundRect(ctx, wx, fy + d - 22, 14, 9, 2, '#bfe6ff');
      fillRoundRect(ctx, x0 + 4, fy + d - 9, w - 8, 3, 1.5, stripe);
    }
  }
}

function drawSignal(ctx: CanvasRenderingContext2D, x: number, top: number, on: boolean, blink: boolean): void {
  ctx.fillStyle = '#3a3f4a';
  ctx.fillRect(x - 1.5, top - 6, 3, 16);
  fillRoundRect(ctx, x - 6, top - 20, 12, 15, 4, '#2a2e38');
  drawCircle(ctx, x, top - 12.5, 4, on && blink ? '#ff3b3b' : '#5a1f24');
  if (on && blink) drawCircle(ctx, x - 1, top - 14, 1.3, '#ffd0d0');
}

/** Obstacles, vehicles and trains of one row (things that stick up). */
export function drawObjects(ctx: CanvasRenderingContext2D, row: Row, y: number, t: number): void {
  const top = y - T / 2;
  switch (row.kind) {
    case 'grass':
      row.props.forEach((p, c) => {
        if (p) drawProp(ctx, p, c * T, top, row.pal, row.index * 13 + c);
      });
      row.coins.forEach((coin, c) => {
        if (!coin) return;
        const x = colX(c);
        const bob = Math.sin(t * 3 + c) * 3;
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.beginPath();
        ctx.ellipse(x + 2, top + 32, 9 - bob * 0.5, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        drawGlow(ctx, x, top + 14 - bob, 20, 'rgba(110,240,143,0.4)');
        drawCoin(ctx, x, top + 14 - bob, 10, t + c, 'green');
      });
      break;
    case 'road':
      for (const it of row.lane.items) {
        const x = itemX(row.lane, it, t);
        if (x > W + 10 || x + it.len < -10) continue;
        drawVehicle(ctx, row.lane, it.kind, x, top, it.len, it.color);
      }
      break;
    case 'rail': {
      const s = trainState(row.train, t);
      const blink = Math.floor(t * 6) % 2 === 0;
      if (s.light && blink) {
        ctx.fillStyle = 'rgba(255,60,60,0.13)';
        ctx.fillRect(0, top, W, T);
      }
      drawSignal(ctx, 10, top, s.light, blink);
      drawSignal(ctx, W - 10, top, s.light, !blink);
      drawTrain(ctx, row, top, t);
      break;
    }
    case 'river':
      break;
  }
}

/** Lights that shine at night (drawn after the dark overlay). */
export function drawLights(ctx: CanvasRenderingContext2D, row: Row, y: number, t: number, amount: number): void {
  const top = y - T / 2;
  if (row.kind === 'road') {
    for (const it of row.lane.items) {
      const x = itemX(row.lane, it, t);
      if (x > W + 40 || x + it.len < -40) continue;
      const hx = row.lane.dir > 0 ? x + it.len + 14 : x - 14;
      drawGlow(ctx, hx, top + 31, 34, 'rgba(255,240,180,0.55)', amount);
      drawGlow(ctx, row.lane.dir > 0 ? x : x + it.len, top + 31, 14, 'rgba(255,60,80,0.5)', amount);
    }
  } else if (row.kind === 'rail') {
    const s = trainState(row.train, t);
    if (s.light && Math.floor(t * 6) % 2 === 0) {
      drawGlow(ctx, 10, top - 12, 26, 'rgba(255,60,60,0.8)', Math.max(0.5, amount));
      drawGlow(ctx, W - 10, top - 12, 26, 'rgba(255,60,60,0.5)', Math.max(0.5, amount));
    }
    if (s.span) {
      const head = row.train.dir > 0 ? s.span[1] + 20 : s.span[0] - 20;
      drawGlow(ctx, head, top + 28, 60, 'rgba(255,245,200,0.7)', amount);
    }
  } else if (row.kind === 'grass') {
    row.coins.forEach((coin, c) => {
      if (coin) drawGlow(ctx, colX(c), top + 14, 26, 'rgba(110,240,143,0.6)', amount);
    });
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
  // wavy glowing body
  const g = ctx.createLinearGradient(0, edge - 30, 0, H);
  g.addColorStop(0, 'rgba(120,70,255,0)');
  g.addColorStop(0.12, 'rgba(140,80,255,0.55)');
  g.addColorStop(0.35, 'rgba(70,30,170,0.9)');
  g.addColorStop(1, 'rgba(20,8,50,0.98)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 15) {
    const wave = Math.sin(x * 0.03 + t * 2.2) * 7 + Math.sin(x * 0.07 - t * 3.1) * 4;
    ctx.lineTo(x, edge + wave);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  // bright rim
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(90,240,255,${0.45 + danger * 0.4})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 15) {
    const wave = Math.sin(x * 0.03 + t * 2.2) * 7 + Math.sin(x * 0.07 - t * 3.1) * 4;
    if (x === 0) ctx.moveTo(x, edge + wave);
    else ctx.lineTo(x, edge + wave);
  }
  ctx.stroke();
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
  // little lightning flicker
  if (hash(Math.floor(t * 8)) > 0.93) {
    ctx.fillStyle = 'rgba(200,180,255,0.18)';
    ctx.fillRect(0, edge, W, H - edge);
  }
  ctx.restore();
}
