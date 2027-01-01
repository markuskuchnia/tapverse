/**
 * The look of Slam Hop: four courts (backgrounds), the hoop with its net, bumpers and
 * floating coins. Pure drawing, no rules. Still parts of a court are drawn once into a
 * hidden canvas; without a DOM (tests) everything is drawn directly.
 */
import { hash } from '../../core/math';
import { drawCircle, drawCoin, drawGlow, fillRoundRect, roundRect } from '../../core/ui';
import { SLAM } from './config';
import { boardTopY, boardX, type Hoop, type Point } from './logic';

const W = 450;
const H = 800;
const FLOOR = SLAM.floorY;

export interface Zone {
  name: string;
  /** Rim, glow and text color of this court. */
  accent: string;
  rim: string;
  board: string;
}

export const ZONES: readonly Zone[] = [
  { name: 'Dachplatz', accent: '#ff8a3d', rim: '#ff5a1f', board: '#ff8a3d' },
  { name: 'Neon-Halle', accent: '#3ff0ff', rim: '#ff3fb4', board: '#3ff0ff' },
  { name: 'Sonnenstrand', accent: '#ffd23f', rim: '#ff5a3d', board: '#ffe27a' },
  { name: 'Sternen-Arena', accent: '#b06bff', rim: '#c4ff4d', board: '#b06bff' },
];

// ---------------------------------------------------------------- cache

const HAS_DOM = typeof document !== 'undefined';
const cache = new Map<string, HTMLCanvasElement>();
let cacheScale = 2;

function pickScale(ctx: CanvasRenderingContext2D): void {
  let s = 2;
  try {
    const m = typeof ctx.getTransform === 'function' ? ctx.getTransform() : undefined;
    if (m && typeof m.a === 'number' && m.a > 0) s = m.a;
  } catch {
    // keep the default
  }
  s = Math.min(2, Math.max(1, Math.round(s * 2) / 2));
  if (s !== cacheScale) {
    cacheScale = s;
    cache.clear();
  }
}

function cached(ctx: CanvasRenderingContext2D, key: string, paint: (c: CanvasRenderingContext2D) => void): void {
  if (!HAS_DOM) {
    paint(ctx);
    return;
  }
  pickScale(ctx);
  let canvas = cache.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = Math.ceil(W * cacheScale);
    canvas.height = Math.ceil(H * cacheScale);
    const c = canvas.getContext('2d');
    if (!c) {
      paint(ctx);
      return;
    }
    c.scale(cacheScale, cacheScale);
    paint(c);
    // keep at most three courts in memory
    if (cache.size >= 3) cache.delete(cache.keys().next().value as string);
    cache.set(key, canvas);
  }
  ctx.drawImage(canvas, 0, 0, W, H);
}

// ---------------------------------------------------------------- courts

function skyline(c: CanvasRenderingContext2D, base: number, seed: number, minH: number, maxH: number, color: string, windows: string | null): void {
  let x = -10;
  let i = 0;
  while (x < W + 10) {
    const w = 28 + hash(seed + i * 3.1) * 46;
    const h = minH + hash(seed + i * 7.7) * (maxH - minH);
    c.fillStyle = color;
    c.fillRect(x, base - h, w, h + 2);
    if (hash(seed + i * 5.3) > 0.6) c.fillRect(x + w * 0.4, base - h - 14, 3, 14);
    if (windows) {
      for (let wy = base - h + 8; wy < base - 8; wy += 11) {
        for (let wx = x + 5; wx < x + w - 6; wx += 9) {
          if (hash(wx * 0.37 + wy * 1.71 + seed) > 0.62) {
            c.fillStyle = windows;
            c.fillRect(wx, wy, 4, 5);
          }
        }
      }
    }
    x += w + 2;
    i++;
  }
}

function floorLines(c: CanvasRenderingContext2D, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(0, FLOOR + 3);
  c.lineTo(W, FLOOR + 3);
  c.stroke();
  // three-point arcs and center circle, squashed (seen from the side)
  c.lineWidth = 2.5;
  c.beginPath();
  c.ellipse(W / 2, FLOOR + 30, 60, 16, 0, 0, Math.PI * 2);
  c.moveTo(W / 2, FLOOR + 3);
  c.lineTo(W / 2, H);
  c.stroke();
  c.beginPath();
  c.ellipse(0, FLOOR + 36, 150, 30, 0, -Math.PI / 2, Math.PI / 2);
  c.stroke();
  c.beginPath();
  c.ellipse(W, FLOOR + 36, 150, 30, 0, Math.PI / 2, (Math.PI * 3) / 2);
  c.stroke();
}

function paintRooftop(c: CanvasRenderingContext2D): void {
  const g = c.createLinearGradient(0, 0, 0, FLOOR);
  g.addColorStop(0, '#070b24');
  g.addColorStop(0.55, '#1d1650');
  g.addColorStop(0.85, '#4a2466');
  g.addColorStop(1, '#7a3464');
  c.fillStyle = g;
  c.fillRect(0, 0, W, FLOOR);
  for (let i = 0; i < 90; i++) {
    drawCircle(c, hash(i) * W, hash(i + 50) * 460, 0.5 + hash(i + 99) * 1.3, `rgba(255,255,255,${0.3 + hash(i + 7) * 0.6})`);
  }
  // moon
  drawGlow(c, 330, 150, 120, 'rgba(255,220,190,0.25)');
  drawCircle(c, 330, 150, 34, '#fff1dc');
  drawCircle(c, 318, 142, 7, 'rgba(200,180,170,0.5)');
  drawCircle(c, 340, 162, 5, 'rgba(200,180,170,0.45)');
  skyline(c, FLOOR - 40, 3, 90, 260, '#1a1238', 'rgba(255,200,120,0.55)');
  skyline(c, FLOOR - 10, 9, 50, 170, '#100a26', 'rgba(255,170,90,0.7)');
  // fence
  c.fillStyle = '#0a0618';
  c.fillRect(0, FLOOR - 70, W, 70);
  c.strokeStyle = 'rgba(150,140,200,0.28)';
  c.lineWidth = 1;
  c.beginPath();
  for (let x = -70; x < W + 70; x += 14) {
    c.moveTo(x, FLOOR - 70);
    c.lineTo(x + 70, FLOOR);
    c.moveTo(x + 70, FLOOR - 70);
    c.lineTo(x, FLOOR);
  }
  c.stroke();
  c.fillStyle = '#2a2440';
  c.fillRect(0, FLOOR - 74, W, 5);
  // asphalt floor
  const f = c.createLinearGradient(0, FLOOR, 0, H);
  f.addColorStop(0, '#3a3650');
  f.addColorStop(1, '#16142a');
  c.fillStyle = f;
  c.fillRect(0, FLOOR, W, H - FLOOR);
  floorLines(c, 'rgba(255,150,70,0.75)');
}

function paintArena(c: CanvasRenderingContext2D): void {
  const g = c.createLinearGradient(0, 0, 0, FLOOR);
  g.addColorStop(0, '#04050f');
  g.addColorStop(0.6, '#0c1030');
  g.addColorStop(1, '#1a1440');
  c.fillStyle = g;
  c.fillRect(0, 0, W, FLOOR);
  // roof trusses
  c.strokeStyle = 'rgba(120,140,200,0.18)';
  c.lineWidth = 2;
  c.beginPath();
  for (let x = 0; x <= W; x += 45) {
    c.moveTo(x, 40);
    c.lineTo(x + 22, 90);
    c.lineTo(x + 45, 40);
  }
  c.moveTo(0, 40);
  c.lineTo(W, 40);
  c.moveTo(0, 90);
  c.lineTo(W, 90);
  c.stroke();
  // hanging lamps
  for (let i = 0; i < 5; i++) {
    const x = 45 + i * 90;
    c.fillStyle = '#1a1e36';
    c.fillRect(x - 1, 90, 2, 30);
    fillRoundRect(c, x - 14, 118, 28, 10, 4, '#2a2f4a');
    drawGlow(c, x, 130, 40, 'rgba(200,230,255,0.35)');
  }
  // crowd rows: dark silhouettes, a few shirts catch the light
  for (let row = 0; row < 9; row++) {
    const y = 300 + row * 42;
    c.fillStyle = row % 2 ? '#0a0d24' : '#0c102a';
    c.fillRect(0, y, W, 42);
    for (let i = 0; i < 24; i++) {
      const x = i * 19 + (row % 2) * 9 + hash(row * 31 + i) * 6;
      const lit = hash(row * 13 + i * 7);
      const hue = Math.floor(hash(row * 17 + i * 3) * 360);
      const color = lit > 0.82 ? `hsla(${hue},45%,30%,1)` : `hsla(230,30%,${12 + lit * 6}%,1)`;
      drawCircle(c, x, y + 14, 6, lit > 0.82 ? `hsla(${hue},25%,26%,1)` : '#151a38');
      c.fillStyle = color;
      fillRoundRect(c, x - 8, y + 20, 16, 22, 6, color);
    }
  }
  const fade = c.createLinearGradient(0, 280, 0, FLOOR - 46);
  fade.addColorStop(0, 'rgba(6,8,22,0.85)');
  fade.addColorStop(0.5, 'rgba(6,8,22,0.35)');
  fade.addColorStop(1, 'rgba(6,8,22,0.55)');
  c.fillStyle = fade;
  c.fillRect(0, 280, W, FLOOR - 46 - 280);
  // boards around the court
  const b = c.createLinearGradient(0, FLOOR - 46, 0, FLOOR);
  b.addColorStop(0, '#ff3fb4');
  b.addColorStop(1, '#6a1a8a');
  c.fillStyle = b;
  c.fillRect(0, FLOOR - 46, W, 46);
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.font = '900 22px ui-rounded, system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('SLAM HOP  ★  SLAM HOP', W / 2, FLOOR - 23);
  // wooden floor
  const f = c.createLinearGradient(0, FLOOR, 0, H);
  f.addColorStop(0, '#e0a060');
  f.addColorStop(1, '#8a5428');
  c.fillStyle = f;
  c.fillRect(0, FLOOR, W, H - FLOOR);
  c.strokeStyle = 'rgba(90,50,20,0.35)';
  c.lineWidth = 1;
  c.beginPath();
  for (let y = FLOOR + 10; y < H; y += 12) {
    c.moveTo(0, y);
    c.lineTo(W, y);
  }
  c.stroke();
  floorLines(c, 'rgba(255,255,255,0.8)');
}

function paintBeach(c: CanvasRenderingContext2D): void {
  const g = c.createLinearGradient(0, 0, 0, FLOOR);
  g.addColorStop(0, '#3a1f6e');
  g.addColorStop(0.45, '#c2407a');
  g.addColorStop(0.72, '#ff8a4f');
  g.addColorStop(0.8, '#ffc36a');
  c.fillStyle = g;
  c.fillRect(0, 0, W, FLOOR);
  drawGlow(c, 225, 560, 260, 'rgba(255,200,120,0.5)');
  drawCircle(c, 225, 560, 70, '#ffe08a');
  // sea
  const s = c.createLinearGradient(0, 580, 0, FLOOR);
  s.addColorStop(0, '#5a3a9e');
  s.addColorStop(1, '#2a1a5e');
  c.fillStyle = s;
  c.fillRect(0, 580, W, FLOOR - 580);
  c.fillStyle = 'rgba(255,200,140,0.55)';
  for (let i = 0; i < 14; i++) {
    const y = 588 + i * 9;
    const w = 120 - i * 6;
    c.fillRect(225 - w / 2 + Math.sin(i * 2) * 10, y, w, 2);
  }
  // palms
  const palm = (x: number, h: number, lean: number): void => {
    c.strokeStyle = '#1a0a2a';
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x, FLOOR);
    c.quadraticCurveTo(x + lean * 0.3, FLOOR - h * 0.5, x + lean, FLOOR - h);
    c.stroke();
    c.fillStyle = '#1a0a2a';
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.55;
      c.beginPath();
      c.ellipse(x + lean + Math.cos(a) * 34, FLOOR - h + Math.sin(a) * 18 + 10, 40, 9, a, 0, Math.PI * 2);
      c.fill();
    }
  };
  palm(30, 300, 30);
  palm(420, 260, -40);
  // sand floor
  const f = c.createLinearGradient(0, FLOOR, 0, H);
  f.addColorStop(0, '#f2c98a');
  f.addColorStop(1, '#b07a44');
  c.fillStyle = f;
  c.fillRect(0, FLOOR, W, H - FLOOR);
  for (let i = 0; i < 120; i++) {
    c.fillStyle = `rgba(120,70,30,${0.15 + hash(i) * 0.2})`;
    c.fillRect(hash(i + 3) * W, FLOOR + hash(i + 9) * (H - FLOOR), 2, 2);
  }
  floorLines(c, 'rgba(40,120,255,0.75)');
}

function paintSpace(c: CanvasRenderingContext2D): void {
  c.fillStyle = '#04010e';
  c.fillRect(0, 0, W, FLOOR);
  drawGlow(c, 100, 220, 260, 'rgba(160,60,255,0.35)');
  drawGlow(c, 380, 420, 240, 'rgba(40,160,255,0.3)');
  drawGlow(c, 240, 120, 180, 'rgba(255,80,180,0.22)');
  for (let i = 0; i < 160; i++) {
    drawCircle(c, hash(i + 300) * W, hash(i + 500) * FLOOR, 0.4 + hash(i + 700) * 1.4, `rgba(255,255,255,${0.3 + hash(i + 900) * 0.7})`);
  }
  // planet
  const p = c.createRadialGradient(80, 560, 10, 110, 590, 110);
  p.addColorStop(0, '#ffb0e0');
  p.addColorStop(0.6, '#8a3aa8');
  p.addColorStop(1, '#2a0a4a');
  drawCircle(c, 110, 590, 100, p);
  c.strokeStyle = 'rgba(255,200,240,0.5)';
  c.lineWidth = 6;
  c.beginPath();
  c.ellipse(110, 590, 160, 30, -0.25, 0, Math.PI * 2);
  c.stroke();
  // glowing grid floor
  c.fillStyle = '#0a0424';
  c.fillRect(0, FLOOR, W, H - FLOOR);
  c.strokeStyle = 'rgba(176,107,255,0.6)';
  c.lineWidth = 1.5;
  c.beginPath();
  for (let i = -12; i <= 12; i++) {
    c.moveTo(W / 2 + i * 20, FLOOR);
    c.lineTo(W / 2 + i * 70, H);
  }
  for (let k = 0; k < 6; k++) {
    const y = FLOOR + (H - FLOOR) * ((k / 6) ** 1.6);
    c.moveTo(0, y);
    c.lineTo(W, y);
  }
  c.stroke();
  floorLines(c, 'rgba(196,255,77,0.8)');
}

const PAINTERS = [paintRooftop, paintArena, paintBeach, paintSpace];

/** Draws a court: the still picture and its moving parts. */
export function drawCourt(ctx: CanvasRenderingContext2D, zone: number, t: number): void {
  const z = Math.max(0, Math.min(PAINTERS.length - 1, zone));
  cached(ctx, `court:${z}`, PAINTERS[z]);
  switch (z) {
    case 0: {
      // blinking aircraft light, twinkling stars
      for (let i = 0; i < 12; i++) {
        const a = 0.5 + 0.5 * Math.sin(t * (1 + hash(i) * 2) + i);
        drawCircle(ctx, hash(i + 20) * W, hash(i + 40) * 420, 1.4, `rgba(255,255,255,${a * 0.8})`);
      }
      const px = ((t * 18) % (W + 80)) - 40;
      if (Math.sin(t * 6) > 0.3) drawCircle(ctx, px, 90, 2, '#ff5d5d');
      break;
    }
    case 1: {
      // sweeping spotlights and phone lights in the crowd
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const a = Math.PI / 2 + Math.sin(t * 0.6 + i * 2.1) * 0.5;
        const x0 = 75 + i * 150;
        const g = ctx.createLinearGradient(x0, 40, x0 + Math.cos(a) * 700, 40 + Math.sin(a) * 700);
        g.addColorStop(0, i === 1 ? 'rgba(255,63,180,0.22)' : 'rgba(63,240,255,0.2)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x0, 40);
        ctx.lineTo(x0 + Math.cos(a - 0.12) * 700, 40 + Math.sin(a - 0.12) * 700);
        ctx.lineTo(x0 + Math.cos(a + 0.12) * 700, 40 + Math.sin(a + 0.12) * 700);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      for (let i = 0; i < 26; i++) {
        if (Math.sin(t * 2 + i * 3.7) < 0.4) continue;
        drawCircle(ctx, hash(i + 61) * W, 300 + hash(i + 83) * 370, 1.8, 'rgba(255,255,230,0.9)');
      }
      break;
    }
    case 2: {
      // glittering waves and birds
      for (let i = 0; i < 10; i++) {
        const a = 0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.3);
        ctx.fillStyle = `rgba(255,240,200,${a * 0.6})`;
        ctx.fillRect(hash(i + 11) * W, 600 + hash(i + 17) * 110, 14, 2);
      }
      ctx.strokeStyle = 'rgba(40,10,40,0.7)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const bx = ((t * (20 + i * 6) + i * 160) % (W + 60)) - 30;
        const by = 200 + i * 40 + Math.sin(t + i) * 10;
        const f = Math.sin(t * 8 + i) * 4;
        ctx.beginPath();
        ctx.moveTo(bx - 8, by - f);
        ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
        ctx.quadraticCurveTo(bx + 3, by - 4, bx + 8, by - f);
        ctx.stroke();
      }
      break;
    }
    default: {
      // shooting star and pulsing grid
      const k = (t * 0.25) % 1;
      if (k < 0.2) {
        const x = 60 + k * 1500;
        const y = 80 + k * 400;
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 40, y - 12);
        ctx.stroke();
      }
      ctx.fillStyle = `rgba(176,107,255,${0.06 + 0.05 * Math.sin(t * 2)})`;
      ctx.fillRect(0, FLOOR, W, H - FLOOR);
      break;
    }
  }
}

// ---------------------------------------------------------------- hoop

/** How the net moves: pulse = stretch after a dunk (0..1), sway = sideways swing in px. */
export interface NetState {
  pulse: number;
  sway: number;
}

const STRANDS = 8;

function netPoint(cx: number, ry: number, half: number, i: number, level: number, net: NetState): Point {
  // level 0 = rim, 1 = bottom of the net
  const a = (i / STRANDS) * Math.PI;
  const top = half + SLAM.rimR;
  const rx = top * (1 - 0.42 * level) * (1 - 0.15 * net.pulse * level);
  const depth = SLAM.netDepth * (1 + 0.4 * net.pulse);
  return {
    x: cx - Math.cos(a) * rx + net.sway * level * level,
    y: ry + level * depth + Math.sin(a) * 6 * (1 - level * 0.5),
  };
}

function drawNet(ctx: CanvasRenderingContext2D, hoop: Hoop, ry: number, net: NetState, alpha: number): void {
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const levels = [0, 0.33, 0.66, 1];
  for (let i = 0; i <= STRANDS; i++) {
    // diamond mesh: each strand zigzags between neighbours
    for (let l = 0; l < levels.length - 1; l++) {
      const p = netPoint(hoop.cx, ry, hoop.half, i, levels[l], net);
      const j = Math.min(STRANDS, Math.max(0, i + (l % 2 === 0 ? 1 : -1)));
      const q = netPoint(hoop.cx, ry, hoop.half, (i + j) / 2, levels[l + 1], net);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
    }
  }
  for (const l of [0.33, 0.66, 1]) {
    for (let i = 0; i <= STRANDS; i++) {
      const p = netPoint(hoop.cx, ry, hoop.half, i, l, net);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

/** Board, arm and the back of the rim and net: drawn behind the ball. alpha fades old hoops. */
export function drawHoopBack(ctx: CanvasRenderingContext2D, hoop: Hoop, ry: number, zone: Zone, net: NetState, flash: number, alpha = 1): void {
  const side = hoop.side;
  const bx = boardX(hoop);
  const top = boardTopY(ry);
  const bottom = ry + SLAM.boardBottom;
  ctx.save();
  ctx.globalAlpha = alpha;
  // arm to the wall
  const wallX = side > 0 ? W : 0;
  ctx.fillStyle = '#2a3142';
  ctx.fillRect(Math.min(bx, wallX), ry - 66, Math.abs(wallX - bx), 8);
  ctx.fillRect(Math.min(bx, wallX), ry - 30, Math.abs(wallX - bx), 6);
  ctx.strokeStyle = '#2a3142';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(bx, ry - 30);
  ctx.lineTo(wallX, ry - 66);
  ctx.stroke();
  // board (seen from the side: a glass edge with a glowing frame)
  drawGlow(ctx, bx, (top + bottom) / 2, 80, `${zone.board}33`, 0.6 + flash);
  const g = ctx.createLinearGradient(bx - 6, 0, bx + 6, 0);
  g.addColorStop(0, 'rgba(210,240,255,0.55)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.9)');
  g.addColorStop(1, 'rgba(160,200,230,0.55)');
  fillRoundRect(ctx, bx - 6, top - 4, 12, bottom - top + 8, 4, g);
  ctx.strokeStyle = zone.board;
  ctx.lineWidth = 2.5;
  roundRect(ctx, bx - 6, top - 4, 12, bottom - top + 8, 4);
  ctx.stroke();
  if (flash > 0) fillRoundRect(ctx, bx - 6, top - 4, 12, bottom - top + 8, 4, `rgba(255,255,255,${Math.min(0.8, flash)})`);
  // bracket from board to rim
  ctx.fillStyle = '#c9d2e0';
  ctx.beginPath();
  ctx.moveTo(bx, ry - 14);
  ctx.lineTo(bx, ry + 4);
  ctx.lineTo(hoop.cx + side * hoop.half, ry + 2);
  ctx.lineTo(hoop.cx + side * hoop.half, ry - 2);
  ctx.closePath();
  ctx.fill();
  // back half of the rim
  const rx = hoop.half + SLAM.rimR;
  ctx.strokeStyle = shadeRim(zone.rim);
  ctx.lineWidth = SLAM.rimR * 1.6;
  ctx.beginPath();
  ctx.ellipse(hoop.cx, ry, rx, 7, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  drawNet(ctx, hoop, ry, net, 0.55);
  ctx.restore();
}

function shadeRim(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const k = 0.6;
  return `rgb(${Math.round(((n >> 16) & 255) * k)},${Math.round(((n >> 8) & 255) * k)},${Math.round((n & 255) * k)})`;
}

/** Front of the rim and net: drawn over the ball. glow = rim light after a swish (0..1). */
export function drawHoopFront(ctx: CanvasRenderingContext2D, hoop: Hoop, ry: number, zone: Zone, net: NetState, glow: number, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  drawNet(ctx, hoop, ry, net, 0.85);
  const rx = hoop.half + SLAM.rimR;
  if (glow > 0) drawGlow(ctx, hoop.cx, ry, rx * 2.2, zone.accent, glow);
  ctx.lineCap = 'round';
  ctx.strokeStyle = zone.rim;
  ctx.lineWidth = SLAM.rimR * 1.8;
  ctx.beginPath();
  ctx.ellipse(hoop.cx, ry, rx, 7, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(hoop.cx, ry - 1.5, rx, 6, 0, 0.2, Math.PI - 0.2);
  ctx.stroke();
  // the two rim edges (the parts the ball bounces on)
  drawCircle(ctx, hoop.cx - hoop.half, ry, SLAM.rimR, zone.rim);
  drawCircle(ctx, hoop.cx + hoop.half, ry, SLAM.rimR, zone.rim);
  ctx.restore();
}

/** A bumper: a glowing ring that kicks the ball away. hit = seconds since the last hit. */
export function drawBumper(ctx: CanvasRenderingContext2D, p: Point, t: number, hit: number): void {
  const k = Math.max(0, 1 - hit / 0.3);
  const r = SLAM.bumperR * (1 + 0.25 * k);
  drawGlow(ctx, p.x, p.y, r * 3, 'rgba(255,80,160,0.55)', 0.6 + 0.4 * k);
  const g = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, 1, p.x, p.y, r);
  g.addColorStop(0, '#ffd1ec');
  g.addColorStop(0.5, '#ff4fa8');
  g.addColorStop(1, '#8a0a4a');
  drawCircle(ctx, p.x, p.y, r, g);
  ctx.strokeStyle = `rgba(255,255,255,${0.6 + 0.4 * Math.sin(t * 6)})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r + 4 + 2 * Math.sin(t * 4), 0, Math.PI * 2);
  ctx.stroke();
  drawCircle(ctx, p.x, p.y, r * 0.35, '#ffffff');
}

/** A floating bronze coin. */
export function drawFloatingCoin(ctx: CanvasRenderingContext2D, p: Point, t: number): void {
  const y = p.y + Math.sin(t * 3) * 5;
  drawGlow(ctx, p.x, y, 34, 'rgba(255,170,90,0.5)');
  drawCoin(ctx, p.x, y, SLAM.floatingCoinR, t, 'bronze');
}
