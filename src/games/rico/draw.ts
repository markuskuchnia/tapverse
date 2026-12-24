/** Drawing of Rico Shot levels: chapter backgrounds, wall materials, crates, TNT and ninjas. */
import { mix, rgba, shade } from '../../core/color';
import { hash } from '../../core/math';
import { H, W, drawCircle, drawGlow, drawText, fillRoundRect, roundRect } from '../../core/ui';
import type { Body, PlateSpec, Wall } from './world';

// ------------------------------------------------------------ offscreen layers

/** Paints into an offscreen canvas (sharp on high-dpi screens). Returns null without a DOM (tests). */
export function makeLayer(paint: (ctx: CanvasRenderingContext2D) => void, scale = 2): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = W * scale;
  c.height = H * scale;
  const x = c.getContext('2d');
  if (!x) return null;
  x.scale(scale, scale);
  paint(x);
  return c;
}

const backgroundCache = new Map<number, HTMLCanvasElement | null>();

/** The static picture of a chapter, cached when a DOM exists. */
export function drawBackground(ctx: CanvasRenderingContext2D, chapter: number): void {
  if (!backgroundCache.has(chapter)) backgroundCache.set(chapter, makeLayer((c) => paintBackground(c, chapter)));
  const layer = backgroundCache.get(chapter);
  if (layer) ctx.drawImage(layer, 0, 0, W, H);
  else paintBackground(ctx, chapter);
}

export function paintBackground(ctx: CanvasRenderingContext2D, chapter: number): void {
  if (chapter === 1) paintNeon(ctx);
  else if (chapter === 2) paintHarbor(ctx);
  else paintDojo(ctx);
  // a soft veil keeps the background behind the level objects
  ctx.fillStyle = chapter === 0 ? 'rgba(40,10,40,0.12)' : 'rgba(4,6,16,0.22)';
  ctx.fillRect(0, 0, W, H);
}

/** A light version of a hex color, as hex. */
function mix2(c: string): string {
  const m = mix(c, '#ffffff', 0.5).match(/\d+/g) ?? ['255', '255', '255'];
  return '#' + m.slice(0, 3).map((v) => Number(v).toString(16).padStart(2, '0')).join('');
}

function ridge(
  ctx: CanvasRenderingContext2D,
  base: number,
  amp: number,
  seed: number,
  color: string | CanvasGradient,
  freq = 0.018,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-10, H);
  for (let x = -10; x <= W + 10; x += 6) {
    const y =
      base -
      amp * (0.55 * Math.sin(x * freq + seed) + 0.3 * Math.sin(x * freq * 2.3 + seed * 1.7) + 0.15 * Math.sin(x * freq * 5.1 + seed * 0.3));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W + 10, H);
  ctx.closePath();
  ctx.fill();
}

// ---- chapter 1: dojo at sunset

function paintDojo(ctx: CanvasRenderingContext2D): void {
  const sky = ctx.createLinearGradient(0, 0, 0, 760);
  sky.addColorStop(0, '#1d1140');
  sky.addColorStop(0.28, '#56296d');
  sky.addColorStop(0.52, '#c94d6c');
  sky.addColorStop(0.72, '#ff9a4f');
  sky.addColorStop(1, '#ffd88c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) {
    const y = hash(i * 3 + 1) * 260;
    drawCircle(ctx, hash(i * 3 + 2) * W, y, 0.5 + hash(i * 3) * 1.1, `rgba(255,240,255,${0.5 - y / 600})`);
  }
  // sun with soft halo and cloud bands
  drawGlow(ctx, 300, 500, 260, 'rgba(255,190,110,0.55)');
  const sun = ctx.createLinearGradient(0, 400, 0, 590);
  sun.addColorStop(0, '#fff6c8');
  sun.addColorStop(0.6, '#ffc46b');
  sun.addColorStop(1, '#ff8a4a');
  drawCircle(ctx, 300, 495, 92, sun);
  ctx.fillStyle = 'rgba(214,80,110,0.55)';
  for (let i = 0; i < 6; i++) {
    const y = 470 + i * 17;
    fillRoundRect(ctx, 190 - i * 9, y, 240 + i * 20, 3 + i * 0.8, 2, 'rgba(201,77,108,0.45)');
  }
  // long clouds
  for (let i = 0; i < 7; i++) {
    const y = 180 + hash(i + 50) * 260;
    const x = hash(i + 60) * W - 80;
    const w = 120 + hash(i + 70) * 180;
    fillRoundRect(ctx, x, y, w, 7 + hash(i) * 6, 6, `rgba(255,${150 + Math.floor(y / 6)},170,0.28)`);
    fillRoundRect(ctx, x + 30, y - 6, w * 0.6, 6, 4, 'rgba(255,220,230,0.18)');
  }
  // mountains, far to near
  ridge(ctx, 560, 90, 1.3, '#a24a78', 0.012);
  ridge(ctx, 600, 70, 4.1, '#7a3569', 0.016);
  // pagoda on the middle hill
  const px = 104;
  const py = 560;
  ctx.fillStyle = '#4c1f4f';
  for (let i = 0; i < 4; i++) {
    const y = py - i * 30;
    const w = 70 - i * 13;
    ctx.beginPath();
    ctx.moveTo(px - w / 2 - 12, y - 6);
    ctx.quadraticCurveTo(px, y - 24, px + w / 2 + 12, y - 6);
    ctx.lineTo(px + w / 2, y - 12);
    ctx.lineTo(px - w / 2, y - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(px - w / 2 + 6, y - 12, w - 12, 18);
  }
  ctx.fillRect(px - 1.5, py - 150, 3, 36);
  ridge(ctx, 650, 50, 2.2, '#55224f', 0.02);
  // near hill with cherry trees
  ridge(ctx, 700, 26, 0.7, '#341634', 0.025);
  for (const [tx, ty, s] of [
    [30, 690, 1.1],
    [205, 696, 0.8],
    [400, 688, 1.2],
  ] as const) {
    ctx.strokeStyle = '#2a0f26';
    ctx.lineWidth = 6 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tx, ty + 40);
    ctx.quadraticCurveTo(tx + 8 * s, ty, tx - 10 * s, ty - 40 * s);
    ctx.moveTo(tx + 3 * s, ty - 4);
    ctx.quadraticCurveTo(tx + 25 * s, ty - 20 * s, tx + 38 * s, ty - 34 * s);
    ctx.stroke();
    for (let i = 0; i < 26; i++) {
      const a = hash(i + tx) * Math.PI * 2;
      const r = hash(i * 2 + tx) * 46 * s;
      const cx = tx + 10 * s + Math.cos(a) * r;
      const cy = ty - 46 * s + Math.sin(a) * r * 0.55;
      drawCircle(ctx, cx, cy, (9 + hash(i * 5 + tx) * 9) * s, i % 3 === 0 ? '#ffb3cf' : i % 3 === 1 ? '#ff86b0' : '#e8609a');
    }
  }
  // warm haze above the floor
  const haze = ctx.createLinearGradient(0, 620, 0, 760);
  haze.addColorStop(0, 'rgba(255,180,120,0)');
  haze.addColorStop(1, 'rgba(255,170,120,0.35)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 620, W, 140);
  // lantern string
  ctx.strokeStyle = 'rgba(40,14,30,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 150);
  ctx.quadraticCurveTo(W / 2, 200, W, 140);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const x = 38 + i * 76;
    const k = x / W;
    const y = (1 - k) * (1 - k) * 150 + 2 * (1 - k) * k * 200 + k * k * 140 - 25 * 0 + 4;
    drawGlow(ctx, x, y + 16, 34, 'rgba(255,120,60,0.45)');
    ctx.fillStyle = '#2a0f26';
    ctx.fillRect(x - 1, y, 2, 5);
    const lg = ctx.createLinearGradient(x - 11, 0, x + 11, 0);
    lg.addColorStop(0, '#b3202d');
    lg.addColorStop(0.5, '#ff4d3d');
    lg.addColorStop(1, '#9c1a28');
    fillRoundRect(ctx, x - 11, y + 5, 22, 26, 10, lg);
    ctx.fillStyle = '#2a0f26';
    ctx.fillRect(x - 7, y + 4, 14, 3);
    ctx.fillRect(x - 7, y + 29, 14, 3);
    ctx.strokeStyle = 'rgba(255,200,150,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 14);
    ctx.lineTo(x + 10, y + 14);
    ctx.moveTo(x - 10, y + 22);
    ctx.lineTo(x + 10, y + 22);
    ctx.stroke();
  }
}

// ---- chapter 2: neon rooftops

function paintNeon(ctx: CanvasRenderingContext2D): void {
  const sky = ctx.createLinearGradient(0, 0, 0, 760);
  sky.addColorStop(0, '#060212');
  sky.addColorStop(0.4, '#170734');
  sky.addColorStop(0.75, '#3a0d55');
  sky.addColorStop(1, '#7a1c62');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) {
    const y = hash(i * 5 + 3) * 420;
    drawCircle(ctx, hash(i * 5 + 4) * W, y, 0.4 + hash(i * 5 + 1) * 1.2, `rgba(220,210,255,${0.75 - y / 700})`);
  }
  // moon
  drawGlow(ctx, 350, 200, 150, 'rgba(190,150,255,0.35)');
  drawCircle(ctx, 350, 200, 40, '#f1e6ff');
  drawCircle(ctx, 338, 190, 8, 'rgba(180,160,220,0.5)');
  drawCircle(ctx, 362, 214, 6, 'rgba(180,160,220,0.45)');
  drawCircle(ctx, 356, 186, 4, 'rgba(180,160,220,0.4)');
  // far skyline
  const layers = [
    { top: 420, color: '#1d0f3a', win: 0.25, seed: 10, minW: 26, maxW: 50, var: 160 },
    { top: 500, color: '#140a2b', win: 0.45, seed: 40, minW: 34, maxW: 70, var: 170 },
  ];
  for (const L of layers) {
    let x = -10;
    let i = 0;
    while (x < W + 10) {
      const w = L.minW + hash(L.seed + i) * (L.maxW - L.minW);
      const top = L.top + hash(L.seed + i * 7) * L.var - L.var / 2;
      ctx.fillStyle = L.color;
      ctx.fillRect(x, top, w - 2, H - top);
      if (hash(L.seed + i * 3) > 0.6) {
        ctx.fillRect(x + w / 2 - 1, top - 26, 2, 26);
        drawCircle(ctx, x + w / 2, top - 27, 2, '#ff3b5c');
        drawGlow(ctx, x + w / 2, top - 27, 10, 'rgba(255,59,92,0.6)');
      }
      for (let wy = top + 8; wy < 740; wy += 11) {
        for (let wx = x + 5; wx < x + w - 7; wx += 8) {
          const r = hash(wx * 13.1 + wy * 7.7 + L.seed);
          if (r < L.win) {
            const c = r < L.win * 0.5 ? '#ffd36b' : r < L.win * 0.8 ? '#6ff3ff' : '#ff7ad9';
            ctx.fillStyle = rgba(c, 0.35 + r);
            ctx.fillRect(wx, wy, 4, 5);
          }
        }
      }
      x += w;
      i++;
    }
  }
  // neon signs
  const signs: [number, number, number, number, string, string][] = [
    [26, 470, 92, 34, '#ff4fd8', 'RAMEN'],
    [300, 520, 110, 30, '#35f0ff', 'ARCADE'],
    [170, 585, 60, 26, '#c4ff4d', '24/7'],
  ];
  for (const [x, y, w, h, c, label] of signs) {
    fillRoundRect(ctx, x, y, w, h, 6, 'rgba(10,4,24,0.9)');
    drawGlow(ctx, x + w / 2, y + h / 2, w * 0.8, rgba(c, 0.22));
    ctx.strokeStyle = rgba(c, 0.18);
    ctx.lineWidth = 7;
    roundRect(ctx, x, y, w, h, 6);
    ctx.stroke();
    ctx.strokeStyle = rgba(c, 0.6);
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 6);
    ctx.stroke();
    drawText(ctx, label, x + w / 2, y + h / 2 + 1, { size: h * 0.55, weight: 900, color: rgba(mix2(c), 0.6) });
  }
  // magenta haze at the horizon
  const haze = ctx.createLinearGradient(0, 560, 0, 760);
  haze.addColorStop(0, 'rgba(255,60,180,0)');
  haze.addColorStop(1, 'rgba(255,60,180,0.25)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 560, W, 200);
  // rooftop props in front
  ctx.fillStyle = '#0b0618';
  // water tank
  ctx.fillRect(352, 640, 6, 100);
  ctx.fillRect(420, 640, 6, 100);
  fillRoundRect(ctx, 344, 590, 90, 56, 8, '#0b0618');
  ctx.beginPath();
  ctx.moveTo(340, 592);
  ctx.lineTo(389, 560);
  ctx.lineTo(438, 592);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,80,200,0.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(346, 600 + i * 12);
    ctx.lineTo(432, 600 + i * 12);
    ctx.stroke();
  }
  // AC boxes and antenna
  fillRoundRect(ctx, 20, 700, 70, 40, 4, '#0b0618');
  fillRoundRect(ctx, 100, 712, 44, 28, 4, '#0b0618');
  ctx.strokeStyle = 'rgba(120,90,200,0.35)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(26 + i * 13, 706);
    ctx.lineTo(26 + i * 13, 734);
    ctx.stroke();
  }
  ctx.fillStyle = '#0b0618';
  ctx.fillRect(250, 640, 3, 100);
  ctx.fillRect(238, 660, 27, 2);
  ctx.fillRect(242, 676, 19, 2);
}

// ---- chapter 3: harbor warehouse at night

function paintHarbor(ctx: CanvasRenderingContext2D): void {
  // corrugated back wall
  const wall = ctx.createLinearGradient(0, 0, 0, 760);
  wall.addColorStop(0, '#0c1c22');
  wall.addColorStop(1, '#163640');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 9) {
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.fillRect(x, 0, 3, 760);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(x + 5, 0, 2, 760);
  }
  // two big windows to the harbor
  for (const wx of [40, 250]) {
    const wy = 150;
    const ww = 160;
    const wh = 230;
    const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
    sky.addColorStop(0, '#0d1a3a');
    sky.addColorStop(0.55, '#23406a');
    sky.addColorStop(0.62, '#0c2236');
    sky.addColorStop(1, '#061420');
    ctx.fillStyle = sky;
    ctx.fillRect(wx, wy, ww, wh);
    ctx.save();
    ctx.beginPath();
    ctx.rect(wx, wy, ww, wh);
    ctx.clip();
    if (wx === 250) {
      drawGlow(ctx, wx + 110, wy + 60, 70, 'rgba(200,220,255,0.4)');
      drawCircle(ctx, wx + 110, wy + 60, 20, '#eef4ff');
    }
    for (let i = 0; i < 18; i++) drawCircle(ctx, wx + hash(i + wx) * ww, wy + hash(i * 3 + wx) * 100, 0.8, 'rgba(255,255,255,0.7)');
    // cranes
    ctx.strokeStyle = '#05101a';
    ctx.fillStyle = '#05101a';
    ctx.lineWidth = 3;
    const cx = wx + (wx === 40 ? 50 : 30);
    ctx.fillRect(cx, wy + 50, 6, 100);
    ctx.fillRect(cx + 40, wy + 50, 6, 100);
    ctx.fillRect(cx - 30, wy + 46, 110, 8);
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 30 + i * 18, wy + 46);
      ctx.lineTo(cx - 21 + i * 18, wy + 54);
      ctx.stroke();
    }
    drawCircle(ctx, cx + 80, wy + 48, 2, '#ff4d4d');
    // water with reflections
    for (let i = 0; i < 14; i++) {
      const y = wy + 150 + i * 6;
      fillRoundRect(ctx, wx + hash(i + wx * 2) * ww - 20, y, 30 + hash(i) * 50, 1.5, 1, `rgba(150,190,255,${0.25 - i * 0.012})`);
    }
    // ship
    ctx.fillStyle = '#04101a';
    ctx.beginPath();
    ctx.moveTo(wx + (wx === 40 ? 90 : 60), wy + 145);
    ctx.lineTo(wx + (wx === 40 ? 190 : 170), wy + 145);
    ctx.lineTo(wx + (wx === 40 ? 180 : 160), wy + 158);
    ctx.lineTo(wx + (wx === 40 ? 98 : 68), wy + 158);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // frame and mullions
    ctx.strokeStyle = '#2c4f57';
    ctx.lineWidth = 6;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(wx + ww / 2, wy);
    ctx.lineTo(wx + ww / 2, wy + wh);
    for (let i = 1; i < 4; i++) {
      ctx.moveTo(wx, wy + (wh * i) / 4);
      ctx.lineTo(wx + ww, wy + (wh * i) / 4);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(160,220,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(wx + 10, wy + wh);
    ctx.lineTo(wx + 60, wy);
    ctx.lineTo(wx + 85, wy);
    ctx.lineTo(wx + 35, wy + wh);
    ctx.fill();
  }
  // roof girder with truss
  ctx.fillStyle = '#0a1418';
  ctx.fillRect(0, 112, W, 16);
  ctx.fillRect(0, 96, W, 5);
  ctx.strokeStyle = '#0a1418';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x < W; x += 30) {
    ctx.moveTo(x, 100);
    ctx.lineTo(x + 15, 114);
    ctx.lineTo(x + 30, 100);
  }
  ctx.stroke();
  // containers at the back
  const containers: [number, number, number, number, string, string][] = [
    [-10, 560, 150, 90, '#a5442f', 'TVX'],
    [140, 590, 120, 60, '#2f7f8a', 'RICO'],
    [260, 560, 200, 90, '#c49a35', 'HARBOR'],
    [20, 470, 130, 90, '#3b4f86', 'BLU'],
    [300, 480, 140, 80, '#7a3550', 'CARGO'],
  ];
  for (const [x, y, w, h, c, label] of containers) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, shade(c, -0.35));
    g.addColorStop(1, shade(c, -0.6));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = rgba(shade(c, -0.15), 0.6);
    for (let rx = x + 6; rx < x + w - 4; rx += 8) ctx.fillRect(rx, y + 4, 3, h - 8);
    ctx.strokeStyle = shade(c, -0.75);
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    drawText(ctx, label, x + w / 2, y + h / 2, { size: 16, weight: 900, color: 'rgba(255,255,255,0.12)' });
  }
  // lamps with light cones
  for (const lx of [110, 340]) {
    ctx.fillStyle = '#081014';
    ctx.fillRect(lx - 1, 128, 2, 60);
    ctx.beginPath();
    ctx.moveTo(lx - 22, 204);
    ctx.lineTo(lx - 8, 188);
    ctx.lineTo(lx + 8, 188);
    ctx.lineTo(lx + 22, 204);
    ctx.closePath();
    ctx.fillStyle = '#2b3d42';
    ctx.fill();
    drawCircle(ctx, lx, 205, 6, '#fff1b8');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cone = ctx.createLinearGradient(0, 204, 0, 740);
    cone.addColorStop(0, 'rgba(255,228,150,0.2)');
    cone.addColorStop(1, 'rgba(255,228,150,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx - 20, 204);
    ctx.lineTo(lx + 20, 204);
    ctx.lineTo(lx + 140, 740);
    ctx.lineTo(lx - 140, 740);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    drawGlow(ctx, lx, 210, 50, 'rgba(255,230,160,0.5)');
  }
  // fog near the floor
  const fog = ctx.createLinearGradient(0, 640, 0, 760);
  fog.addColorStop(0, 'rgba(120,200,210,0)');
  fog.addColorStop(1, 'rgba(120,200,210,0.18)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, 640, W, 120);
}

/** Moving details on top of the cached background. */
export function drawAmbient(ctx: CanvasRenderingContext2D, chapter: number, t: number): void {
  if (chapter === 0) {
    for (let i = 0; i < 14; i++) {
      const speed = 22 + hash(i + 3) * 30;
      const y = ((t * speed + hash(i) * 900) % 900) - 60;
      const x = (hash(i + 9) * W + Math.sin(t * 0.8 + i) * 30 + t * 12) % (W + 20);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * (1 + hash(i)) + i);
      ctx.fillStyle = i % 2 ? 'rgba(255,170,200,0.8)' : 'rgba(255,214,228,0.75)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 4, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (chapter === 1) {
    ctx.strokeStyle = 'rgba(190,170,255,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 46; i++) {
      const y = ((t * 900 + hash(i) * 900) % 900) - 50;
      const x = (hash(i + 21) * (W + 100) - t * 120 + 2000) % (W + 100) - 50;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 18);
    }
    ctx.stroke();
    // a flickering sign glow
    const flick = Math.sin(t * 23) > 0.6 || Math.sin(t * 3.1) > 0.2 ? 1 : 0.4;
    drawGlow(ctx, 72, 487, 70, `rgba(255,79,216,${0.12 * flick})`);
  } else {
    for (let i = 0; i < 24; i++) {
      const lx = i % 2 ? 110 : 340;
      const k = (t * (0.03 + hash(i) * 0.04) + hash(i + 4)) % 1;
      const y = 220 + k * 500;
      const x = lx + (hash(i + 8) - 0.5) * 2 * (20 + k * 110) + Math.sin(t + i) * 6;
      drawCircle(ctx, x, y, 1 + hash(i + 2), `rgba(255,236,180,${0.5 * Math.sin(k * Math.PI)})`);
    }
  }
}

// ------------------------------------------------------------ walls

interface StonePalette {
  base: string;
  light: string;
  dark: string;
  mortar: string;
}

const STONE: StonePalette[] = [
  { base: '#6e5b72', light: '#a28da0', dark: '#3d2f44', mortar: '#4b3b50' },
  { base: '#3b3f62', light: '#6d76aa', dark: '#1d2039', mortar: '#2a2e4b' },
  { base: '#4c565b', light: '#7f8c91', dark: '#252c2f', mortar: '#363f43' },
];

function isFloor(w: Wall): boolean {
  return w.y >= 700 && w.w > 400;
}

/** Walls that never change can be cached with the background. */
export function isStaticWall(w: Wall): boolean {
  return !w.move && (w.kind === 'stone' || w.kind === 'metal');
}

export function drawWall(ctx: CanvasRenderingContext2D, w: Wall, chapter: number, t = 0): void {
  if (w.broken) return;
  if (isFloor(w)) drawFloor(ctx, w, chapter);
  else if (w.kind === 'stone') drawStone(ctx, w, chapter);
  else if (w.kind === 'metal') drawMetal(ctx, w, !!w.move, t);
  else if (w.kind === 'wood') drawWoodWall(ctx, w);
  else drawGlass(ctx, w, t);
}

function drawStone(ctx: CanvasRenderingContext2D, w: Wall, chapter: number): void {
  const p = STONE[chapter] ?? STONE[0];
  const { x, y } = w;
  const ww = w.w;
  const hh = w.h;
  const g = ctx.createLinearGradient(x, y, x + ww * 0.3, y + hh);
  g.addColorStop(0, p.base);
  g.addColorStop(1, shade(p.base, -0.25));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, ww, hh);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, ww, hh);
  ctx.clip();
  // bricks
  const bh = 18;
  const bw = 36;
  ctx.fillStyle = p.mortar;
  for (let row = 0, by = y; by < y + hh; row++, by += bh) {
    ctx.fillRect(x, by, ww, 2);
    const off = row % 2 ? bw / 2 : 0;
    for (let bx = x - off; bx < x + ww; bx += bw) {
      ctx.fillRect(bx, by, 2, bh);
      const n = hash(Math.floor(bx * 0.7 + by * 1.3));
      if (n > 0.55) {
        ctx.fillStyle = `rgba(255,255,255,${(n - 0.55) * 0.14})`;
        ctx.fillRect(bx + 2, by + 2, bw - 2, bh - 2);
        ctx.fillStyle = p.mortar;
      } else if (n < 0.25) {
        ctx.fillStyle = `rgba(0,0,0,${(0.25 - n) * 0.4})`;
        ctx.fillRect(bx + 2, by + 2, bw - 2, bh - 2);
        ctx.fillStyle = p.mortar;
      }
    }
  }
  ctx.restore();
  // bevel
  ctx.fillStyle = rgba(p.light, 0.85);
  ctx.fillRect(x, y, ww, 3);
  ctx.fillStyle = rgba(p.light, 0.35);
  ctx.fillRect(x, y, 2, hh);
  ctx.fillStyle = rgba(p.dark, 0.9);
  ctx.fillRect(x, y + hh - 3, ww, 3);
  ctx.fillRect(x + ww - 2, y, 2, hh);
  if (chapter === 1) {
    // neon trim on concrete
    ctx.fillStyle = 'rgba(255,79,216,0.25)';
    ctx.fillRect(x, y - 1, ww, 5);
    ctx.fillStyle = '#ff7ae3';
    ctx.fillRect(x, y, ww, 1.5);
  }
}

function drawFloor(ctx: CanvasRenderingContext2D, w: Wall, chapter: number): void {
  const { x, y } = w;
  if (chapter === 0) {
    // polished dojo planks
    const g = ctx.createLinearGradient(0, y, 0, y + 60);
    g.addColorStop(0, '#9a5a32');
    g.addColorStop(1, '#5a301c');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w.w, w.h);
    ctx.fillStyle = '#c98a55';
    ctx.fillRect(x, y, w.w, 4);
    ctx.fillStyle = 'rgba(255,220,170,0.25)';
    ctx.fillRect(x, y + 4, w.w, 2);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = 'rgba(40,16,8,0.45)';
      ctx.fillRect(x, y + 16 + i * 14, w.w, 1.5);
      for (let k = 0; k < 7; k++) {
        const px = ((k * 97 + i * 53) % 470) - 10;
        ctx.fillRect(px, y + 16 + i * 14, 1.5, 14);
      }
    }
    ctx.strokeStyle = 'rgba(255,200,150,0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      const gy = y + 8 + hash(i) * 50;
      ctx.moveTo(x, gy);
      ctx.bezierCurveTo(120, gy + 3, 300, gy - 3, x + w.w, gy + 1);
      ctx.stroke();
    }
  } else if (chapter === 1) {
    // tar roof with a parapet edge
    ctx.fillStyle = '#1b1430';
    ctx.fillRect(x, y, w.w, w.h);
    ctx.fillStyle = '#3a2f5c';
    ctx.fillRect(x, y, w.w, 8);
    ctx.fillStyle = '#ff7ae3';
    ctx.fillRect(x, y, w.w, 1.5);
    ctx.fillStyle = 'rgba(255,79,216,0.18)';
    ctx.fillRect(x, y - 2, w.w, 6);
    for (let i = 0; i < 160; i++) {
      drawCircle(ctx, hash(i) * W, y + 12 + hash(i + 7) * 48, 0.8 + hash(i + 3), `rgba(150,130,200,${0.15 + hash(i + 1) * 0.2})`);
    }
  } else {
    // concrete with a safety line
    const g = ctx.createLinearGradient(0, y, 0, y + 60);
    g.addColorStop(0, '#59646a');
    g.addColorStop(1, '#2c3337');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w.w, w.h);
    ctx.fillStyle = '#8b989d';
    ctx.fillRect(x, y, w.w, 3);
    for (let sx = -20; sx < W + 20; sx += 28) {
      ctx.fillStyle = '#e8b82e';
      ctx.beginPath();
      ctx.moveTo(sx, y + 14);
      ctx.lineTo(sx + 14, y + 14);
      ctx.lineTo(sx + 8, y + 22);
      ctx.lineTo(sx - 6, y + 22);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 6; i++) ctx.fillRect(i * 80 + 20, y + 30, 1.5, 30);
  }
}

function rivet(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  drawCircle(ctx, x, y, 2.6, '#2b3138');
  drawCircle(ctx, x - 0.5, y - 0.5, 1.8, '#c9d3dc');
  drawCircle(ctx, x - 0.9, y - 0.9, 0.7, '#ffffff');
}

function drawMetal(ctx: CanvasRenderingContext2D, w: Wall, moving: boolean, t: number): void {
  const { x, y } = w;
  const g = ctx.createLinearGradient(0, y, 0, y + w.h);
  g.addColorStop(0, '#b9c4cf');
  g.addColorStop(0.45, '#7f8c99');
  g.addColorStop(1, '#4b5561');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w.w, w.h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w.w, w.h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -w.h; i < w.w; i += 7) {
    ctx.moveTo(x + i, y + w.h);
    ctx.lineTo(x + i + w.h, y);
  }
  ctx.stroke();
  if (moving) {
    // hazard stripes along the edges
    const off = (t * 30) % 16;
    for (let sx = x - 16 + off; sx < x + w.w + 16; sx += 16) {
      ctx.fillStyle = '#ffcc1a';
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.lineTo(sx + 8, y);
      ctx.lineTo(sx + 2, y + 5);
      ctx.lineTo(sx - 6, y + 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(20,20,20,0.6)';
    ctx.fillRect(x, y + 5, w.w, 1);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillRect(x, y, w.w, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x, y + w.h - 2, w.w, 2);
  ctx.strokeStyle = 'rgba(20,26,32,0.8)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w.w - 1, w.h - 1);
  const inset = 5;
  if (w.w > 14 && w.h > 14) {
    const nx = Math.max(1, Math.round((w.w - inset * 2) / 40));
    const ny = Math.max(1, Math.round((w.h - inset * 2) / 40));
    for (let i = 0; i <= nx; i++) {
      rivet(ctx, x + inset + ((w.w - inset * 2) * i) / nx, y + inset);
      rivet(ctx, x + inset + ((w.w - inset * 2) * i) / nx, y + w.h - inset);
    }
    for (let j = 1; j < ny; j++) {
      rivet(ctx, x + inset, y + inset + ((w.h - inset * 2) * j) / ny);
      rivet(ctx, x + w.w - inset, y + inset + ((w.h - inset * 2) * j) / ny);
    }
  }
}

function woodGrain(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, vertical: boolean): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(70,35,12,0.35)';
  ctx.lineWidth = 1;
  const n = Math.max(2, Math.floor((vertical ? w : h) / 5));
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n;
    ctx.beginPath();
    if (vertical) {
      const gx = x + k * w;
      ctx.moveTo(gx, y);
      ctx.bezierCurveTo(gx + (hash(seed + i) - 0.5) * 6, y + h * 0.3, gx - (hash(seed + i * 3) - 0.5) * 6, y + h * 0.7, gx, y + h);
    } else {
      const gy = y + k * h;
      ctx.moveTo(x, gy);
      ctx.bezierCurveTo(x + w * 0.3, gy + (hash(seed + i) - 0.5) * 6, x + w * 0.7, gy - (hash(seed + i * 3) - 0.5) * 6, x + w, gy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawWoodWall(ctx: CanvasRenderingContext2D, w: Wall): void {
  const vertical = w.h > w.w;
  const { x, y } = w;
  ctx.fillStyle = '#b07440';
  ctx.fillRect(x, y, w.w, w.h);
  const plank = 14;
  const count = Math.max(1, Math.round((vertical ? w.w : w.h) / plank));
  for (let i = 0; i < count; i++) {
    const c = ['#c4854b', '#b47a44', '#a86f3c'][i % 3];
    if (vertical) {
      const pw = w.w / count;
      ctx.fillStyle = c;
      ctx.fillRect(x + i * pw, y, pw - 1, w.h);
      woodGrain(ctx, x + i * pw, y, pw - 1, w.h, i * 17 + x, true);
    } else {
      const ph = w.h / count;
      ctx.fillStyle = c;
      ctx.fillRect(x, y + i * ph, w.w, ph - 1);
      woodGrain(ctx, x, y + i * ph, w.w, ph - 1, i * 17 + y, false);
    }
  }
  ctx.fillStyle = 'rgba(255,220,170,0.4)';
  ctx.fillRect(x, y, w.w, 2);
  ctx.fillStyle = 'rgba(60,25,8,0.6)';
  ctx.fillRect(x, y + w.h - 2, w.w, 2);
  ctx.strokeStyle = '#5a3012';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.75, y + 0.75, w.w - 1.5, w.h - 1.5);
  // nails
  for (const [nx, ny] of [
    [x + 5, y + 5],
    [x + w.w - 5, y + 5],
    [x + 5, y + w.h - 5],
    [x + w.w - 5, y + w.h - 5],
  ]) {
    drawCircle(ctx, nx, ny, 1.6, '#3a2a20');
    drawCircle(ctx, nx - 0.4, ny - 0.4, 0.7, '#a89888');
  }
}

function drawGlass(ctx: CanvasRenderingContext2D, w: Wall, t: number): void {
  const { x, y } = w;
  const g = ctx.createLinearGradient(x, y, x + w.w, y + w.h);
  g.addColorStop(0, 'rgba(170,235,255,0.42)');
  g.addColorStop(1, 'rgba(90,170,230,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w.w, w.h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w.w, w.h);
  ctx.clip();
  const shine = ((t * 0.25) % 1.6) - 0.3;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  const sx = x + shine * (w.w + w.h);
  ctx.beginPath();
  ctx.moveTo(sx, y);
  ctx.lineTo(sx + 8, y);
  ctx.lineTo(sx + 8 - w.h, y + w.h);
  ctx.lineTo(sx - w.h, y + w.h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.moveTo(x + 4, y + w.h);
  ctx.lineTo(x + 4 + w.h * 0.6, y);
  ctx.lineTo(x + 8 + w.h * 0.6, y);
  ctx.lineTo(x + 8, y + w.h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(220,250,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.75, y + 0.75, w.w - 1.5, w.h - 1.5);
}

export function drawPlate(ctx: CanvasRenderingContext2D, p: PlateSpec): void {
  const ang = Math.atan2(p.y2 - p.y1, p.x2 - p.x1);
  const len = Math.hypot(p.x2 - p.x1, p.y2 - p.y1);
  ctx.save();
  ctx.translate(p.x1, p.y1);
  ctx.rotate(ang);
  const g = ctx.createLinearGradient(0, -5, 0, 5);
  g.addColorStop(0, '#e8f0f7');
  g.addColorStop(0.5, '#8d9aa8');
  g.addColorStop(1, '#46505c');
  fillRoundRect(ctx, -2, -5, len + 4, 10, 3, g);
  ctx.strokeStyle = 'rgba(20,26,32,0.8)';
  ctx.lineWidth = 1;
  roundRect(ctx, -2, -5, len + 4, 10, 3);
  ctx.stroke();
  rivet(ctx, 4, 0);
  rivet(ctx, len - 4, 0);
  ctx.restore();
}

// ------------------------------------------------------------ bodies

export function drawRope(ctx: CanvasRenderingContext2D, b: Body): void {
  const h = b.hang;
  if (!h || h.cut || b.gone) return;
  const ex = b.x;
  const ey = b.y - b.h / 2;
  // bracket
  fillRoundRect(ctx, h.px - 9, h.py - 5, 18, 7, 2, '#3a3f47');
  drawCircle(ctx, h.px, h.py, 3, '#9aa3ad');
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(h.px, h.py);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = '#c9a26b';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(h.px, h.py);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);
  drawCircle(ctx, ex, ey, 3, '#8a8f96');
}

export function drawBody(ctx: CanvasRenderingContext2D, b: Body, t: number, tint: string): void {
  if (b.gone) return;
  switch (b.kind) {
    case 'ninja':
    case 'armored':
      drawNinja(ctx, b, t, tint);
      return;
    case 'hostage':
      drawHostage(ctx, b, t);
      return;
  }
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.rot);
  const w = b.w;
  const h = b.h;
  switch (b.kind) {
    case 'crate':
      drawCrate(ctx, w, h, b.id);
      break;
    case 'plank':
      drawPlank(ctx, w, h, b.id);
      break;
    case 'barrel':
      drawBarrel(ctx, w, h);
      break;
    case 'tnt':
      drawTnt(ctx, w, h, b.fuse >= 0, t);
      break;
    case 'steel':
      drawSteel(ctx, w, h);
      break;
  }
  ctx.restore();
}

function drawCrate(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const x = -w / 2;
  const y = -h / 2;
  fillRoundRect(ctx, x, y, w, h, 3, '#8a5528');
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#e0a05c');
  g.addColorStop(1, '#b0703a');
  fillRoundRect(ctx, x + 5, y + 5, w - 10, h - 10, 2, g);
  woodGrain(ctx, x + 5, y + 5, w - 10, h - 10, seed * 31, false);
  // diagonal brace
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 5, y + 5, w - 10, h - 10);
  ctx.clip();
  ctx.strokeStyle = '#9a6030';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x + 3, y + h - 3);
  ctx.lineTo(x + w - 3, y + 3);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,160,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 1, y + h - 8);
  ctx.lineTo(x + w - 8, y + 1);
  ctx.stroke();
  ctx.restore();
  // frame bevel
  ctx.strokeStyle = '#5c3416';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 3);
  ctx.stroke();
  ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
  ctx.fillStyle = 'rgba(255,226,180,0.5)';
  ctx.fillRect(x + 2, y + 1.5, w - 4, 1.5);
  for (const [nx, ny] of [
    [x + 2.5, y + 2.5],
    [x + w - 2.5, y + 2.5],
    [x + 2.5, y + h - 2.5],
    [x + w - 2.5, y + h - 2.5],
  ]) {
    drawCircle(ctx, nx, ny, 1.4, '#3a2a20');
  }
}

function drawPlank(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const x = -w / 2;
  const y = -h / 2;
  fillRoundRect(ctx, x, y, w, h, 3, '#c4854b');
  woodGrain(ctx, x, y, w, h, seed * 13, false);
  ctx.fillStyle = 'rgba(255,226,180,0.45)';
  ctx.fillRect(x + 2, y + 1, w - 4, 1.5);
  ctx.strokeStyle = '#5c3416';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 3);
  ctx.stroke();
}

function drawBarrel(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const x = -w / 2;
  const y = -h / 2;
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#1d5f8a');
  g.addColorStop(0.35, '#4fb3e8');
  g.addColorStop(0.6, '#2a83bd');
  g.addColorStop(1, '#123e5c');
  fillRoundRect(ctx, x, y, w, h, 7, g);
  for (const hy of [y + 7, y + h / 2 - 2, y + h - 11]) {
    const hg = ctx.createLinearGradient(x, 0, x + w, 0);
    hg.addColorStop(0, '#5a636d');
    hg.addColorStop(0.4, '#dfe6ec');
    hg.addColorStop(1, '#3d454e');
    ctx.fillStyle = hg;
    ctx.fillRect(x, hy, w, 4);
  }
  fillRoundRect(ctx, x + w * 0.22, y + 3, 4, h - 6, 2, 'rgba(255,255,255,0.3)');
  ctx.strokeStyle = 'rgba(8,24,40,0.8)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 7);
  ctx.stroke();
}

function drawTnt(ctx: CanvasRenderingContext2D, w: number, h: number, lit: boolean, t: number): void {
  const x = -w / 2;
  const y = -h / 2;
  fillRoundRect(ctx, x, y, w, h, 3, '#7a1010');
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#ff5a4a');
  g.addColorStop(1, '#c41d1d');
  fillRoundRect(ctx, x + 3, y + 3, w - 6, h - 6, 2, g);
  // stripes on the sides
  ctx.fillStyle = 'rgba(120,10,10,0.5)';
  for (let i = 1; i < 4; i++) ctx.fillRect(x + 3 + ((w - 6) * i) / 4 - 1, y + 3, 2, h - 6);
  // label band
  fillRoundRect(ctx, x + 2, y + h / 2 - 8, w - 4, 16, 2, '#1c1c1c');
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 2, y + h / 2 - 8, w - 4, 16);
  ctx.clip();
  ctx.fillStyle = '#ffcc1a';
  for (let sx = x - 10; sx < x + w + 10; sx += 10) {
    ctx.beginPath();
    ctx.moveTo(sx, y + h / 2 - 8);
    ctx.lineTo(sx + 4, y + h / 2 - 8);
    ctx.lineTo(sx - 2, y + h / 2 - 5);
    ctx.lineTo(sx - 6, y + h / 2 - 5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sx, y + h / 2 + 5);
    ctx.lineTo(sx + 4, y + h / 2 + 5);
    ctx.lineTo(sx - 2, y + h / 2 + 8);
    ctx.lineTo(sx - 6, y + h / 2 + 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  drawText(ctx, 'TNT', 0, 1, { size: 11, weight: 900, color: '#ffffff' });
  ctx.fillStyle = 'rgba(255,220,200,0.55)';
  ctx.fillRect(x + 4, y + 4, w - 8, 2);
  // fuse
  ctx.strokeStyle = '#3a2a20';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.quadraticCurveTo(6, y - 8, 3, y - 12);
  ctx.stroke();
  if (lit) {
    const f = 0.6 + 0.4 * Math.sin(t * 60);
    drawGlow(ctx, 3, y - 13, 16 * f, 'rgba(255,200,80,0.9)');
    drawCircle(ctx, 3, y - 13, 3 * f, '#fff3b0');
  }
}

function drawSteel(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const x = -w / 2;
  const y = -h / 2;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#c7d1db');
  g.addColorStop(0.5, '#7b8794');
  g.addColorStop(1, '#3f4853');
  fillRoundRect(ctx, x, y, w, h, 4, g);
  ctx.strokeStyle = 'rgba(30,36,44,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 6);
  ctx.lineTo(x + w - 6, y + h - 6);
  ctx.moveTo(x + w - 6, y + 6);
  ctx.lineTo(x + 6, y + h - 6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 4.5);
  ctx.lineTo(x + w - 6, y + h - 7.5);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(20,24,30,0.9)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 4);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(x + 3, y + 1.5, w - 6, 1.5);
  rivet(ctx, x + 5, y + 5);
  rivet(ctx, x + w - 5, y + 5);
  rivet(ctx, x + 5, y + h - 5);
  rivet(ctx, x + w - 5, y + h - 5);
}

// ------------------------------------------------------------ characters

/**
 * A cartoon ninja (own design): a round bean body, a big eye band, a headband with
 * fluttering tails and a short sword on the back. Armored ninjas wear a steel helmet and plate.
 */
export function drawNinja(ctx: CanvasRenderingContext2D, b: Body, t: number, band: string): void {
  const armored = b.kind === 'armored';
  const w = b.w;
  const h = b.h;
  const face = b.flip ? -1 : 1;
  const breathe = b.out ? 0 : Math.sin(t * 3 + b.id) * 0.025;
  const fade = b.out ? Math.max(0, 1 - Math.max(0, b.outT - 0.8) / 0.3) : 1;
  ctx.save();
  ctx.translate(b.x, b.y + h / 2);
  ctx.globalAlpha *= fade;
  if (b.out) {
    ctx.translate(0, -h / 2);
    ctx.rotate(b.rot);
    ctx.translate(0, h / 2);
  }
  ctx.scale(face * (1 - breathe), 1 + breathe);
  const top = -h;
  const suit = armored ? '#2a2e3f' : '#1f1d3d';
  // headband tails (behind)
  const flutter = Math.sin(t * 9 + b.id) * 3;
  ctx.strokeStyle = band;
  ctx.lineCap = 'round';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 3, top + 13);
  ctx.quadraticCurveTo(-w / 2 - 8, top + 10 + flutter, -w / 2 - 16, top + 16 - flutter);
  ctx.moveTo(-w / 2 + 3, top + 14);
  ctx.quadraticCurveTo(-w / 2 - 6, top + 18 - flutter, -w / 2 - 12, top + 24 + flutter);
  ctx.stroke();
  // sword on the back
  ctx.save();
  ctx.translate(-w / 2 + 4, top + 26);
  ctx.rotate(-0.7);
  fillRoundRect(ctx, -2, -16, 4, 26, 1.5, '#3a2b20');
  fillRoundRect(ctx, -4.5, 8, 9, 3, 1, '#d9b44a');
  fillRoundRect(ctx, -1.8, 10, 3.6, 9, 1.5, '#7a1f2a');
  ctx.restore();
  // feet
  fillRoundRect(ctx, -w / 2 + 2, -6, 10, 6, 3, '#121024');
  fillRoundRect(ctx, w / 2 - 11, -6, 10, 6, 3, '#121024');
  // body bean
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, shade(suit, -0.3));
  g.addColorStop(0.45, shade(suit, 0.18));
  g.addColorStop(1, shade(suit, -0.2));
  fillRoundRect(ctx, -w / 2, top, w, h - 4, w / 2, g);
  // belt
  fillRoundRect(ctx, -w / 2, top + h * 0.62, w, 4, 2, band);
  fillRoundRect(ctx, w * 0.1, top + h * 0.6, 5, 8, 2, shade(band, -0.2));
  // eye band
  const eyeY = top + 15;
  fillRoundRect(ctx, -w / 2 + 3, eyeY - 5, w - 1, 10, 5, '#f2c6a0');
  if (b.out) {
    ctx.strokeStyle = '#1b1430';
    ctx.lineWidth = 1.6;
    for (const ex of [w * 0.02, w * 0.32]) {
      ctx.beginPath();
      ctx.moveTo(ex - 2.5, eyeY - 2.5);
      ctx.lineTo(ex + 2.5, eyeY + 2.5);
      ctx.moveTo(ex + 2.5, eyeY - 2.5);
      ctx.lineTo(ex - 2.5, eyeY + 2.5);
      ctx.stroke();
    }
  } else {
    const blink = Math.sin(t * 1.3 + b.id * 2) > 0.985 ? 0.2 : 1;
    for (const ex of [w * 0.02, w * 0.32]) {
      ctx.save();
      ctx.translate(ex, eyeY);
      ctx.scale(1, blink);
      drawCircle(ctx, 0, 0, 3.2, '#ffffff');
      drawCircle(ctx, 1, 0.3, 1.8, '#1b1430');
      ctx.restore();
    }
    // angry brows
    ctx.strokeStyle = '#1b1430';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(w * 0.02 - 3.5, eyeY - 5.5);
    ctx.lineTo(w * 0.02 + 3, eyeY - 3.5);
    ctx.moveTo(w * 0.32 - 3, eyeY - 3.5);
    ctx.lineTo(w * 0.32 + 3.5, eyeY - 5.5);
    ctx.stroke();
  }
  // headband
  fillRoundRect(ctx, -w / 2 + 1, top + 6, w - 2, 4, 2, band);
  // highlight
  fillRoundRect(ctx, -w / 2 + 5, top + 3, 4, h * 0.45, 2, 'rgba(255,255,255,0.14)');
  if (armored) {
    // steel helmet
    const hg = ctx.createLinearGradient(0, top - 4, 0, top + 10);
    hg.addColorStop(0, '#eef3f8');
    hg.addColorStop(1, '#7d8996');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(-w / 2 - 1, top + 10);
    ctx.quadraticCurveTo(-w / 2, top - 6, 0, top - 7);
    ctx.quadraticCurveTo(w / 2, top - 6, w / 2 + 1, top + 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3c4550';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    fillRoundRect(ctx, -2, top - 11, 4, 8, 2, band);
    // chest plate
    const pg = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    pg.addColorStop(0, '#5d6874');
    pg.addColorStop(0.5, '#d3dbe3');
    pg.addColorStop(1, '#58626d');
    fillRoundRect(ctx, -w / 2 + 2, top + 22, w - 4, 14, 4, pg);
    rivet(ctx, -w / 2 + 6, top + 26);
    rivet(ctx, w / 2 - 6, top + 26);
  }
  ctx.restore();
}

/** A civilian to protect: hands up, worried face, green "do not hit" ring above. */
export function drawHostage(ctx: CanvasRenderingContext2D, b: Body, t: number): void {
  const w = b.w;
  const h = b.h;
  const fade = b.out ? Math.max(0, 1 - Math.max(0, b.outT - 0.8) / 0.3) : 1;
  ctx.save();
  ctx.translate(b.x, b.y + h / 2);
  ctx.globalAlpha *= fade;
  if (b.out) {
    ctx.translate(0, -h / 2);
    ctx.rotate(b.rot);
    ctx.translate(0, h / 2);
  }
  const top = -h;
  const wave = b.out ? 0 : Math.sin(t * 8 + b.id) * 0.25;
  // arms up
  ctx.strokeStyle = '#f2c6a0';
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 3, top + 22);
  ctx.lineTo(-w / 2 - 4 + Math.sin(wave) * 4, top + 4);
  ctx.moveTo(w / 2 - 3, top + 22);
  ctx.lineTo(w / 2 + 4 - Math.sin(wave) * 4, top + 4);
  ctx.stroke();
  // legs
  fillRoundRect(ctx, -w / 2 + 3, -16, 8, 16, 3, '#34405a');
  fillRoundRect(ctx, w / 2 - 11, -16, 8, 16, 3, '#34405a');
  fillRoundRect(ctx, -w / 2 + 1, -4, 11, 4, 2, '#222');
  fillRoundRect(ctx, w / 2 - 12, -4, 11, 4, 2, '#222');
  // shirt
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, '#e0a020');
  g.addColorStop(0.5, '#ffd35a');
  g.addColorStop(1, '#d99a1a');
  fillRoundRect(ctx, -w / 2 + 1, top + 18, w - 2, 18, 6, g);
  // head
  drawCircle(ctx, 0, top + 10, 9, '#f2c6a0');
  ctx.fillStyle = '#6b3d1e';
  ctx.beginPath();
  ctx.arc(0, top + 8, 9.5, Math.PI, 0);
  ctx.fill();
  if (b.out) {
    drawText(ctx, 'x  x', 0, top + 11, { size: 8, color: '#222' });
  } else {
    drawCircle(ctx, -3, top + 11, 1.6, '#222');
    drawCircle(ctx, 3, top + 11, 1.6, '#222');
    drawCircle(ctx, 0, top + 15.5, 1.8, '#7a2a2a');
  }
  ctx.restore();
  if (!b.out) {
    const y = b.y - h / 2 - 16 + Math.sin(t * 3) * 2;
    ctx.strokeStyle = 'rgba(124,255,178,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(b.x, y, 11, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Ninja headband color per chapter. */
export const BAND_COLORS = ['#ff3b4e', '#ff4fd8', '#ffb02e'];
