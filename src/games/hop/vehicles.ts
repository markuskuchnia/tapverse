import { drawCircle, drawGlow, fillRoundRect } from '../../core/ui';
import { W } from '../../core/ui';
import { sprite } from './cache';
import { HOP } from './config';
import { trainState, type LaneItem, type Train, type VehicleKind } from './logic';
import { CAR_COLORS, TRAIN_COLORS } from './palette';
import { drawBlock, drawBox, drawShadow, poly, stroke, tone } from './voxel';

/** Vehicles stand this far below the lane's top edge; their footprint is DEPTH deep. */
const LIFT = 10;
const DEPTH = 30;

const SPORT_COLORS = ['#ff3b3b', '#ffd23f', '#2ed3a0', '#ff6fb5', '#3fa7ff', '#9b6bff', '#ff8a3d'];
const BUS_COLORS = ['#ff5a5f', '#ffc23d', '#3fa7ff', '#2ed3a0', '#9b6bff'];

function glass(lit: boolean): string {
  return lit ? '#ffe29a' : '#a9dcff';
}

function glassDark(lit: boolean): string {
  return lit ? '#f2b85a' : '#5d9fd6';
}

function wheel(c: CanvasRenderingContext2D, x: number, w = 13): void {
  fillRoundRect(c, x, DEPTH - 7, w, 10, 3, '#1d1f27');
  drawCircle(c, x + w / 2, DEPTH - 2, 2.6, '#8a93a3');
  drawCircle(c, x + w / 2, DEPTH - 2, 1, '#1d1f27');
}

function lightsOnSide(c: CanvasRenderingContext2D, len: number, lead: boolean, y: number): void {
  fillRoundRect(c, lead ? len - 6 : 1, y, 5, 4, 1.5, '#fff6c2');
  fillRoundRect(c, lead ? 1 : len - 6, y, 5, 4, 1.5, '#ff4d5e');
  c.fillStyle = 'rgba(210,216,226,0.9)';
  c.fillRect(lead ? len - 3 : 0, y + 5, 3, 5);
  c.fillRect(lead ? 0 : len - 3, y + 5, 3, 5);
}

/** Geometry of a small car's cabin (used for the roof and the police lights). */
function cabin(kind: VehicleKind, len: number, lead: boolean, variant: number): { x: number; w: number; h: number; e: number } {
  if (kind === 'sport') {
    const w = len * 0.36;
    return { x: lead ? len * 0.3 : len - len * 0.3 - w, w, h: 8, e: 11 };
  }
  const w = variant === 1 ? len * 0.58 : variant === 2 ? len * 0.36 : len * 0.5;
  let x = lead ? len * 0.2 : len - len * 0.2 - w;
  if (variant === 1) x = lead ? len * 0.12 : len - len * 0.12 - w;
  if (variant === 2) x = lead ? len - 8 - w : 8;
  return { x, w, h: 11, e: 14 };
}

function smallCar(c: CanvasRenderingContext2D, kind: VehicleKind, len: number, lead: boolean, seed: number, lit: boolean): void {
  const variant = kind === 'car' ? Math.floor(seed / 10) % 3 : 0;
  let color = CAR_COLORS[seed % CAR_COLORS.length];
  if (kind === 'taxi') color = '#ffcc33';
  if (kind === 'police') color = '#f4f6fb';
  if (kind === 'sport') color = SPORT_COLORS[seed % SPORT_COLORS.length];
  const bodyH = kind === 'sport' ? 11 : 14;
  wheel(c, 7, kind === 'sport' ? 15 : 13);
  wheel(c, len - (kind === 'sport' ? 22 : 20), kind === 'sport' ? 15 : 13);
  drawBlock(c, 0, 0, len, DEPTH, bodyH, color, 8, 0, 0.14, -0.26);
  const fTop = DEPTH - bodyH;
  // side details: door line, handle, skirt
  c.fillStyle = tone(color, -0.42);
  c.fillRect(len * 0.5, fTop + 1, 1, bodyH - 4);
  c.fillStyle = 'rgba(255,255,255,0.55)';
  c.fillRect(len * 0.5 + (lead ? -7 : 3), fTop + 4, 4, 1.5);
  lightsOnSide(c, len, lead, fTop + 2);
  if (kind === 'taxi') {
    for (let i = 0; i < Math.floor((len - 16) / 4); i++) {
      c.fillStyle = i % 2 ? '#1d1f27' : '#ffffff';
      c.fillRect(8 + i * 4, fTop + 7, 4, 3);
    }
  }
  if (kind === 'police') {
    fillRoundRect(c, 3, fTop + 6, len - 6, bodyH - 8, 3, '#2a3f8f');
    drawCircle(c, len * 0.5 + (lead ? -12 : 12), fTop + 5, 2.6, '#ffd23f');
  }
  if (kind === 'sport') {
    // racing stripes on the bonnet and roof
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.fillRect(4, -bodyH + 10, len - 8, 2);
    c.fillRect(4, -bodyH + 15, len - 8, 2);
    // spoiler at the back
    const sx = lead ? 2 : len - 12;
    drawBlock(c, sx + 3, 6, 3, 3, 6, '#1d1f27', 1, bodyH);
    drawBlock(c, sx, 2, 10, 24, 3, tone(color, -0.15), 2, bodyH + 6, 0.2, -0.3);
  }
  if (variant === 2) {
    // pickup: open bed with a crate
    const bx = lead ? 4 : len - 4 - len * 0.5;
    fillRoundRect(c, bx, -bodyH + 4, len * 0.5, DEPTH - 8, 4, tone(color, -0.35));
    drawBlock(c, bx + 6, 14, 14, 12, 8, '#c8955a', 2, bodyH - 2);
  }
  const cab = cabin(kind, len, lead, variant);
  const roof = kind === 'police' ? '#f4f6fb' : tone(color, 0.28);
  drawBox(c, cab.x, 3, cab.w, 23, cab.h, roof, glass(lit), 6, cab.e);
  const gTop = 3 - cab.e + 23 - cab.h;
  c.fillStyle = tone(color, -0.3);
  c.fillRect(cab.x + cab.w / 2 - 1, gTop, 2, cab.h + 1);
  c.fillStyle = 'rgba(255,255,255,0.5)';
  c.fillRect(cab.x + 4, gTop + 1, 5, 2);
  const rTop = 3 - cab.e - cab.h;
  fillRoundRect(c, lead ? cab.x + cab.w - 9 : cab.x + 3, rTop + 2, 6, 19, 2, glassDark(lit));
  fillRoundRect(c, lead ? cab.x + 3 : cab.x + cab.w - 8, rTop + 3, 5, 17, 2, tone(glassDark(lit), 0.2));
  fillRoundRect(c, cab.x + 8, rTop + 2, cab.w - 18, 2, 1, 'rgba(255,255,255,0.5)');
  if (kind === 'taxi') {
    drawBlock(c, cab.x + cab.w / 2 - 9, 9, 18, 8, 6, '#ffffff', 2, cab.e + cab.h);
    c.fillStyle = '#ff5a5f';
    c.fillRect(cab.x + cab.w / 2 - 6, 9 - cab.e - cab.h + 8 - 4, 12, 2);
  }
  if (kind === 'car' && variant === 0 && seed % 7 === 0) {
    // roof box
    drawBlock(c, cab.x + 6, 7, cab.w - 12, 14, 5, '#2b2f3a', 4, cab.e + cab.h);
  }
}

function van(c: CanvasRenderingContext2D, len: number, lead: boolean, seed: number, lit: boolean): void {
  const camper = seed % 2 === 1;
  const color = camper ? CAR_COLORS[seed % CAR_COLORS.length] : '#f4f6fb';
  wheel(c, 8);
  wheel(c, len - 21);
  drawBlock(c, 0, 0, len, DEPTH, 26, camper ? '#f4f6fb' : color, 8, 0, 0.1, -0.2);
  const fTop = DEPTH - 26;
  if (camper) fillRoundRect(c, 1, fTop + 12, len - 2, 13, 5, tone(color, -0.1));
  else fillRoundRect(c, 2, fTop + 15, len - 4, 4, 2, CAR_COLORS[(seed >> 1) % CAR_COLORS.length]);
  // windscreen, windows, sliding door
  fillRoundRect(c, lead ? len - 17 : 3, fTop + 3, 14, 9, 2, glass(lit));
  const wins = camper ? 3 : 1;
  for (let i = 0; i < wins; i++) {
    const wx = lead ? 8 + i * 15 : len - 22 - i * 15;
    fillRoundRect(c, wx, fTop + 3, 12, 8, 2, glass(lit));
    if (camper) fillRoundRect(c, wx, fTop + 3, 4, 8, 1, lit ? '#ffb86b' : '#ff9cc6');
  }
  c.fillStyle = 'rgba(0,0,0,0.25)';
  c.fillRect(len * 0.45, fTop + 2, 1, 22);
  if (!camper) {
    // a parcel logo
    const lx = lead ? len * 0.25 : len * 0.62;
    fillRoundRect(c, lx, fTop + 5, 10, 8, 1.5, '#c8955a');
    c.fillStyle = '#8a5a36';
    c.fillRect(lx + 4.3, fTop + 5, 1.4, 8);
  }
  lightsOnSide(c, len, lead, fTop + 17);
  fillRoundRect(c, lead ? len - 13 : 4, -26 + 2, 9, 26, 3, glassDark(lit));
  if (camper) drawBlock(c, len * 0.3, 6, len * 0.35, 18, 4, '#d8dde6', 3, 26);
  else for (let i = 0; i < 3; i++) fillRoundRect(c, 12 + i * ((len - 30) / 2), -26 + 4, 2, 24, 1, 'rgba(0,0,0,0.12)');
}

function truck(c: CanvasRenderingContext2D, len: number, lead: boolean, seed: number, lit: boolean): void {
  const color = CAR_COLORS[seed % CAR_COLORS.length];
  const variant = Math.floor(seed / 10) % 4;
  const cabW = 36;
  const cabX = lead ? len - cabW : 0;
  const boxX = lead ? 0 : cabW + 3;
  const boxW = len - cabW - 3;
  wheel(c, 7);
  wheel(c, 24);
  wheel(c, len - 20);
  // chassis
  fillRoundRect(c, 3, DEPTH - 9, len - 6, 5, 2, '#2b2f3a');
  // cab
  drawBlock(c, cabX, 0, cabW, DEPTH, 21, color, 7, 0, 0.16, -0.25);
  fillRoundRect(c, lead ? cabX + 18 : cabX + 4, DEPTH - 19, 14, 8, 2, glass(lit));
  fillRoundRect(c, lead ? cabX + cabW - 10 : cabX + 4, -21 + 2, 6, 25, 2, glassDark(lit));
  lightsOnSide(c, len, lead, DEPTH - 9);
  drawBlock(c, lead ? cabX + 2 : cabX + cabW - 6, 2, 4, 4, 10, '#8a93a3', 1, 21);
  // cargo
  if (variant === 0) {
    drawBlock(c, boxX, -1, boxW, DEPTH + 1, 30, '#f6f7fb', 5, 0, 0.05, -0.16);
    fillRoundRect(c, boxX + 4, DEPTH - 16, boxW - 8, 5, 2, color);
    drawCircle(c, boxX + boxW / 2, DEPTH - 22, 4.5, '#3ddc6b');
    drawCircle(c, boxX + boxW / 2, DEPTH - 22, 2.2, '#b8ffca');
    for (let i = 1; i < 4; i++) fillRoundRect(c, boxX + (i * boxW) / 4, -31 + 3, 1.5, 26, 1, 'rgba(0,0,0,0.1)');
  } else if (variant === 1 || variant === 3) {
    drawBlock(c, boxX, 0, boxW, DEPTH, 8, '#6b5a4a', 3, 0, 0.12, -0.25);
    if (variant === 1) {
      const crates = ['#c8955a', '#d9a86a', '#b5824c'];
      for (let i = 0; i < 3; i++) {
        const cx = boxX + 4 + i * ((boxW - 8) / 3);
        drawBlock(c, cx, 3 + (i % 2) * 2, (boxW - 14) / 3, 22, 14 + (i % 2) * 6, crates[i], 2, 8, 0.15, -0.25);
        c.strokeStyle = 'rgba(90,55,25,0.55)';
        c.lineWidth = 1;
        c.strokeRect(cx + 2, DEPTH - 8 - 14 - (i % 2) * 2 - 8 + 3, (boxW - 14) / 3 - 4, 8);
      }
    } else {
      for (let r = 0; r < 3; r++) {
        const ly = 6 + r * 7;
        fillRoundRect(c, boxX + 2, ly - 8 - 6, boxW - 4, 9, 4.5, r % 2 ? '#9a6236' : '#a8703f');
        const ex = lead ? boxX + 2 : boxX + boxW - 11;
        fillRoundRect(c, ex, ly - 8 - 6, 9, 9, 4.5, '#e0ad74');
      }
    }
  } else {
    drawBlock(c, boxX, 1, boxW, DEPTH - 2, 24, '#c9d2de', 12, 0, 0.18, -0.2);
    c.fillStyle = 'rgba(0,0,0,0.18)';
    for (let i = 1; i < 4; i++) c.fillRect(boxX + (i * boxW) / 4, DEPTH - 24 - 1, 2, 24);
    fillRoundRect(c, boxX + 6, DEPTH - 17, boxW - 12, 3, 1.5, 'rgba(255,255,255,0.6)');
    drawCircle(c, boxX + boxW * 0.3, -14, 3.5, '#8a93a3');
    drawCircle(c, boxX + boxW * 0.7, -14, 3.5, '#8a93a3');
    fillRoundRect(c, boxX + 4, DEPTH - 14, 6, 4, 1, color);
  }
}

function bus(c: CanvasRenderingContext2D, len: number, lead: boolean, seed: number, lit: boolean): void {
  const color = BUS_COLORS[seed % BUS_COLORS.length];
  wheel(c, 10);
  wheel(c, 28);
  wheel(c, len - 24);
  drawBlock(c, 0, -1, len, DEPTH + 1, 26, color, 8, 0, 0.18, -0.14);
  const fTop = DEPTH - 26;
  fillRoundRect(c, 2, fTop + 17, len - 4, 4, 2, 'rgba(255,255,255,0.6)');
  // windows, door
  const doorX = lead ? len - 34 : 22;
  for (let wx = 8; wx < len - 12; wx += 18) {
    if (Math.abs(wx - doorX) < 14) continue;
    fillRoundRect(c, wx, fTop + 3, 14, 9, 2, glass(lit));
    fillRoundRect(c, wx + 2, fTop + 4, 4, 2, 1, 'rgba(255,255,255,0.6)');
  }
  fillRoundRect(c, doorX, fTop + 2, 12, 22, 2, tone(color, -0.35));
  fillRoundRect(c, doorX + 2, fTop + 4, 8, 16, 1, glass(lit));
  fillRoundRect(c, lead ? len - 16 : 4, fTop + 2, 12, 12, 2, glass(lit));
  lightsOnSide(c, len, lead, fTop + 15);
  // roof: windscreen, sign, air conditioners
  fillRoundRect(c, lead ? len - 11 : 3, -27 + 3, 8, 25, 3, glassDark(lit));
  drawBlock(c, len * 0.25, 7, 26, 16, 4, '#d8dde6', 3, 26);
  drawBlock(c, len * 0.6, 7, 20, 16, 4, '#d8dde6', 3, 26);
  c.fillStyle = 'rgba(0,0,0,0.15)';
  for (let i = 0; i < 4; i++) c.fillRect(len * 0.25 + 4 + i * 5.5, 7 - 26 - 4 + 4, 2, 8);
}

/** Draws a vehicle whose left edge is x on the lane starting at top. */
export function drawVehicle(ctx: CanvasRenderingContext2D, item: LaneItem, x: number, top: number, dir: 1 | -1, t: number, lit: boolean): void {
  const kind = item.kind as VehicleKind;
  const lead = dir > 0;
  const len = item.len;
  const fy = top + LIFT;
  const key = `v|${kind}|${item.color}|${lead ? 1 : 0}|${lit ? 1 : 0}|${len}`;
  sprite(ctx, key, x, fy, len + 16, 96, 6, 54, (c) => {
    drawShadow(c, 0, 0, len, DEPTH, 8, 6);
    if (kind === 'van') van(c, len, lead, item.color, lit);
    else if (kind === 'truck') truck(c, len, lead, item.color, lit);
    else if (kind === 'bus') bus(c, len, lead, item.color, lit);
    else smallCar(c, kind, len, lead, item.color, lit);
  });
  if (kind === 'police') {
    const cab = cabin(kind, len, lead, 0);
    const on = Math.floor(t * 8 + item.color) % 2 === 0;
    const bx = x + cab.x + cab.w / 2;
    const by = fy + 3 - cab.e - cab.h + 12;
    drawBlock(ctx, bx - 9, by, 9, 6, 4, on ? '#ff3b4a' : '#7a1f2a', 2, 0, 0.3, -0.2);
    drawBlock(ctx, bx, by, 9, 6, 4, on ? '#28306a' : '#3b6bff', 2, 0, 0.3, -0.2);
  }
}

/** Headlights, tail lights and police flashes (drawn after the darkening). */
export function vehicleLights(ctx: CanvasRenderingContext2D, item: LaneItem, x: number, top: number, dir: 1 | -1, amount: number, t: number): void {
  const len = item.len;
  const y = top + LIFT + DEPTH - 8;
  const front = dir > 0 ? x + len : x;
  // light cone on the road
  ctx.save();
  ctx.globalAlpha = 0.32 * amount;
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(front, 0, front + dir * 90, 0);
  g.addColorStop(0, 'rgba(255,240,190,0.9)');
  g.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(front, y - 4);
  ctx.lineTo(front + dir * 90, y - 16);
  ctx.lineTo(front + dir * 90, y + 12);
  ctx.lineTo(front, y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  drawGlow(ctx, front, y, 12, 'rgba(255,246,200,0.9)', amount);
  drawGlow(ctx, dir > 0 ? x : x + len, y, 10, 'rgba(255,60,80,0.8)', amount);
  if (item.kind === 'police') {
    const on = Math.floor(t * 8 + item.color) % 2 === 0;
    drawGlow(ctx, x + len / 2, top + LIFT - 16, 34, on ? 'rgba(255,50,70,0.7)' : 'rgba(60,100,255,0.7)', Math.max(0.35, amount));
  }
}

// ------------------------------------------------------------ trains

const TRAIN_LIFT = 7;
const TRAIN_DEPTH = 36;

function bogies(c: CanvasRenderingContext2D, w: number): void {
  for (const bx of [8, w - 30]) {
    fillRoundRect(c, bx, TRAIN_DEPTH - 6, 22, 9, 3, '#23262f');
    drawCircle(c, bx + 5, TRAIN_DEPTH - 1, 3, '#5c6470');
    drawCircle(c, bx + 17, TRAIN_DEPTH - 1, 3, '#5c6470');
  }
}

function engineCar(c: CanvasRenderingContext2D, w: number, lead: boolean, body: string, stripe: string, lit: boolean): void {
  bogies(c, w);
  drawBlock(c, 0, 0, w, TRAIN_DEPTH, 34, body, 12, 0, 0.18, -0.2);
  const fTop = TRAIN_DEPTH - 34;
  fillRoundRect(c, 4, fTop + 22, w - 8, 4, 2, stripe);
  fillRoundRect(c, 4, fTop + 27, w - 8, 2, 1, tone(body, -0.35));
  // cab window and front light
  fillRoundRect(c, lead ? w - 30 : 6, fTop + 6, 24, 11, 3, glass(lit));
  fillRoundRect(c, lead ? w - 26 : 10, fTop + 7, 7, 2, 1, 'rgba(255,255,255,0.7)');
  fillRoundRect(c, lead ? w - 6 : 2, fTop + 18, 4, 6, 1.5, '#fff6c2');
  // number plate
  fillRoundRect(c, w / 2 - 8, fTop + 9, 16, 7, 2, '#2b2f3a');
  c.fillStyle = '#ffe27a';
  c.fillRect(w / 2 - 5, fTop + 11.5, 3, 2);
  c.fillRect(w / 2 + 1, fTop + 11.5, 3, 2);
  // sloped nose: windscreen on the roof
  const nx = lead ? w - 22 : 4;
  poly(c, lead ? [nx, -32, nx + 16, -30, nx + 16, 0, nx, 2] : [nx + 18, -32, nx + 2, -30, nx + 2, 0, nx + 18, 2], glassDark(lit));
  // roof: vents and the pantograph
  drawBlock(c, w * 0.3, 8, 20, 18, 3, tone(body, -0.1), 3, 34);
  for (let i = 0; i < 4; i++) {
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.fillRect(w * 0.3 + 3 + i * 4.5, 8 - 34 - 3 + 4, 2, 10);
  }
  const px = lead ? w * 0.35 : w * 0.55;
  stroke(c, [px, -22, px + 10, -40, px + 20, -22], '#3a3f4a', 1.6);
  stroke(c, [px + 2, -40, px + 18, -40], '#3a3f4a', 2);
}

function wagon(c: CanvasRenderingContext2D, w: number, body: string, stripe: string, lit: boolean): void {
  bogies(c, w);
  drawBlock(c, 0, 0, w, TRAIN_DEPTH, 30, body, 8, 0, 0.22, -0.14);
  const fTop = TRAIN_DEPTH - 30;
  for (let i = 0; i < 4; i++) {
    const wx = 7 + i * 21;
    if (i === 2) {
      fillRoundRect(c, wx, fTop + 3, 14, 24, 2, tone(body, -0.3));
      fillRoundRect(c, wx + 3, fTop + 5, 8, 10, 1, glass(lit));
      continue;
    }
    fillRoundRect(c, wx, fTop + 5, 15, 10, 2, glass(lit));
    fillRoundRect(c, wx + 2, fTop + 6, 5, 2, 1, 'rgba(255,255,255,0.6)');
  }
  fillRoundRect(c, 4, fTop + 19, w - 8, 3, 1.5, stripe);
  c.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 1; i < 6; i++) c.fillRect((i * w) / 6, -30 + 3, 1.5, TRAIN_DEPTH - 6);
  drawBlock(c, w * 0.4, 10, 18, 14, 3, '#d8dde6', 3, 30);
}

/** The train of a rail row (if it is on screen). */
export function drawTrain(ctx: CanvasRenderingContext2D, train: Train, top: number, t: number, lit: boolean): void {
  const s = trainState(train, t);
  if (!s.span) return;
  const [a, b] = s.span;
  const { body, stripe } = TRAIN_COLORS[train.color % TRAIN_COLORS.length];
  const fy = top + TRAIN_LIFT;
  const L = HOP.trainCarLen;
  const lead = train.dir > 0;
  for (let k = train.cars - 1; k >= 0; k--) {
    const x0 = lead ? b - (k + 1) * L + 3 : a + k * L + 3;
    const w = L - 6;
    if (x0 > W + 10 || x0 + w < -10) continue;
    // coupler to the next car
    if (k > 0) fillRoundRect(ctx, lead ? x0 - 6 : x0 + w - 2, fy + TRAIN_DEPTH - 16, 8, 6, 2, '#23262f');
    const key = `t|${train.color}|${k === 0 ? 'e' : 'w'}|${lead ? 1 : 0}|${lit ? 1 : 0}`;
    sprite(ctx, key, x0, fy, w + 18, 110, 6, 60, (c) => {
      drawShadow(c, 0, 0, w, TRAIN_DEPTH, 8, 7);
      if (k === 0) engineCar(c, w, lead, body, stripe, lit);
      else wagon(c, w, body, stripe, lit);
    });
  }
}

export function trainLights(ctx: CanvasRenderingContext2D, train: Train, top: number, t: number, amount: number): void {
  const s = trainState(train, t);
  if (!s.span) return;
  const head = train.dir > 0 ? s.span[1] : s.span[0];
  const y = top + TRAIN_LIFT + TRAIN_DEPTH - 12;
  ctx.save();
  ctx.globalAlpha = 0.4 * amount;
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(head, 0, head + train.dir * 180, 0);
  g.addColorStop(0, 'rgba(255,245,200,0.9)');
  g.addColorStop(1, 'rgba(255,245,200,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(head, y - 6);
  ctx.lineTo(head + train.dir * 180, y - 26);
  ctx.lineTo(head + train.dir * 180, y + 20);
  ctx.lineTo(head, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  drawGlow(ctx, head, y, 22, 'rgba(255,246,200,0.95)', amount);
}
