/**
 * The sky of Nose Up: colours blend smoothly from zone to zone while climbing, each zone
 * brings its own sights (hills and sun, cloud banks, sunset, aurora, planets, nebula).
 * Decorations move slower than the platforms (parallax). Expensive parts are painted once
 * into hidden canvases; without a DOM (tests) they are drawn directly.
 */
import { mix } from '../../core/color';
import { clamp01, hash, mod, smoothstep } from '../../core/math';
import { H, W, drawCircle, drawGlow } from '../../core/ui';
import { NOSE } from './config';
import { ZONES } from './zones';

/** How strongly each zone shows at a height (weights add up to 1). Blends over 350 points. */
export function zoneWeights(score: number): number[] {
  const w = ZONES.map(() => 0);
  let i = 0;
  for (let z = 0; z < ZONES.length; z++) if (score >= ZONES[z].from - 350) i = z;
  if (i === 0) {
    w[0] = 1;
    return w;
  }
  const k = smoothstep(ZONES[i].from - 350, ZONES[i].from, score);
  w[i] = k;
  w[i - 1] = 1 - k;
  return w;
}

const cache = new Map<string, HTMLCanvasElement | null>();

function sprite(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  if (cache.has(key)) return cache.get(key) ?? null;
  let canvas: HTMLCanvasElement | null = null;
  if (typeof document !== 'undefined') {
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    if (c) paint(c);
    else canvas = null;
  }
  cache.set(key, canvas);
  return canvas;
}

function paintCloud(c: CanvasRenderingContext2D, w: number, h: number, color: string, shade: string): void {
  const puffs = [
    [0.22, 0.62, 0.2],
    [0.4, 0.45, 0.27],
    [0.6, 0.5, 0.24],
    [0.78, 0.64, 0.18],
    [0.5, 0.7, 0.22],
  ];
  // radii relative to the width, kept small enough to stay inside the sprite
  const k = Math.min(w, h * 1.7) * 0.55;
  for (const [x, y, r] of puffs) drawCircle(c, x * w, y * h + h * 0.05, r * k, shade);
  for (const [x, y, r] of puffs) drawCircle(c, x * w, y * h, r * k, color);
}

/** A soft cloud, drawn from a cached sprite. */
function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, tint: string, alpha: number): void {
  const key = `cloud:${tint}`;
  const img = sprite(key, 256, 160, (c) => paintCloud(c, 256, 160, tint, 'rgba(120,140,200,0.25)'));
  ctx.save();
  ctx.globalAlpha *= alpha;
  const h = w * 0.625;
  if (img) ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
  else {
    ctx.translate(x - w / 2, y - h / 2);
    paintCloud(ctx, w, h, tint, 'rgba(120,140,200,0.25)');
  }
  ctx.restore();
}

function skyGradient(ctx: CanvasRenderingContext2D, weights: number[]): void {
  let a = 0;
  let b = 0;
  let k = 0;
  for (let i = 0; i < weights.length; i++) {
    if (weights[i] > 0) {
      a = i;
      b = Math.min(weights.length - 1, i + 1);
      k = weights[b] > 0 && b !== a ? weights[b] : 0;
      break;
    }
  }
  const za = ZONES[a].sky;
  const zb = ZONES[b].sky;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, mix(za[0], zb[0], k));
  g.addColorStop(0.55, mix(za[1], zb[1], k));
  g.addColorStop(1, mix(za[2], zb[2], k));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function stars(ctx: CanvasRenderingContext2D, camY: number, t: number, alpha: number, count: number): void {
  if (alpha <= 0.01) return;
  for (let i = 0; i < count; i++) {
    const y = mod(hash(i * 3 + 2) * H + camY * (0.03 + hash(i) * 0.05), H);
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.8 + hash(i) * 1.6) + i));
    ctx.globalAlpha = alpha * tw;
    drawCircle(ctx, hash(i * 3 + 1) * W, y, 0.5 + hash(i * 3 + 3) * 1.5, '#ffffff');
  }
  ctx.globalAlpha = 1;
}

function meadow(ctx: CanvasRenderingContext2D, camY: number, t: number, a: number): void {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = a;
  // a big friendly sun
  drawGlow(ctx, 360, 120, 150, 'rgba(255,240,170,0.9)', 0.8);
  drawCircle(ctx, 360, 120, 38, '#fff3b0');
  ctx.strokeStyle = 'rgba(255,240,170,0.6)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const ang = t * 0.25 + (i * Math.PI) / 5;
    ctx.beginPath();
    ctx.moveTo(360 + Math.cos(ang) * 50, 120 + Math.sin(ang) * 50);
    ctx.lineTo(360 + Math.cos(ang) * 64, 120 + Math.sin(ang) * 64);
    ctx.stroke();
  }
  // drifting clouds (slow parallax)
  for (let i = 0; i < 7; i++) {
    const y = mod(hash(i + 3) * 1400 - camY * 0.25, 1400) - 200;
    const x = mod(hash(i + 9) * W + t * (8 + hash(i) * 10), W + 240) - 120;
    cloud(ctx, x, H - y, 110 + hash(i + 1) * 90, '#ffffff', 0.9);
  }
  // rolling hills at the start (world anchored, slower than the platforms)
  const base = H + camY * 0.5 + 60;
  if (base < H + 260) {
    for (const [k, color, amp, off] of [
      [0, '#8be08a', 40, 90],
      [1, '#5fcf6f', 30, 40],
      [2, '#3fb55a', 22, 0],
    ] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, H + 10);
      for (let x = 0; x <= W; x += 15) {
        const y = base - off - Math.sin(x * 0.012 + k * 2) * amp - Math.sin(x * 0.03 + k) * amp * 0.3;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H + 10);
      ctx.closePath();
      ctx.fill();
    }
    // little flowers
    for (let i = 0; i < 18; i++) {
      const x = hash(i + 70) * W;
      const y = base - Math.sin(x * 0.012 + 4) * 22 - Math.sin(x * 0.03 + 2) * 7 + 10 + hash(i) * 30;
      drawCircle(ctx, x, y, 3, i % 3 === 0 ? '#ffe14d' : i % 3 === 1 ? '#ff7ac8' : '#ffffff');
    }
  }
  ctx.restore();
}

function cloudSea(ctx: CanvasRenderingContext2D, camY: number, t: number, a: number): void {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = a;
  // light rays from above
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const x = 60 + i * 120 + Math.sin(t * 0.2 + i) * 20;
    const g = ctx.createLinearGradient(x, 0, x + 80, H);
    g.addColorStop(0, 'rgba(255,255,255,0.14)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 20, 0);
    ctx.lineTo(x + 20, 0);
    ctx.lineTo(x + 120, H);
    ctx.lineTo(x + 40, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // two layers of cloud banks
  for (const [layer, speed, size, tint] of [
    [0, 0.12, 190, '#e6ddff'],
    [1, 0.3, 150, '#ffffff'],
  ] as const) {
    for (let i = 0; i < 7; i++) {
      const y = mod(hash(i * 5 + layer * 31) * 1600 - camY * speed, 1600) - 300;
      const x = mod(hash(i * 7 + layer * 13) * W + t * (4 + layer * 6), W + 300) - 150;
      cloud(ctx, x, H - y, size + hash(i + layer) * 80, tint, layer === 0 ? 0.6 : 0.85);
    }
  }
  ctx.restore();
}

function sunset(ctx: CanvasRenderingContext2D, camY: number, t: number, a: number): void {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = a;
  const sy = 560 + Math.sin(t * 0.1) * 6;
  drawGlow(ctx, 150, sy, 260, 'rgba(255,170,90,0.9)', 0.75);
  const g = ctx.createLinearGradient(0, sy - 80, 0, sy + 80);
  g.addColorStop(0, '#fff0a8');
  g.addColorStop(1, '#ff6f61');
  drawCircle(ctx, 150, sy, 78, g);
  // stripes across the sun
  ctx.save();
  ctx.beginPath();
  ctx.arc(150, sy, 78, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,111,145,0.55)';
  for (let i = 0; i < 4; i++) ctx.fillRect(60, sy + 18 + i * 14, 180, 4 + i);
  ctx.restore();
  // long pink clouds
  for (let i = 0; i < 8; i++) {
    const y = mod(hash(i + 40) * 1500 - camY * 0.18, 1500) - 250;
    const x = mod(hash(i + 60) * W + t * 6, W + 300) - 150;
    ctx.fillStyle = i % 2 ? 'rgba(255,150,190,0.55)' : 'rgba(255,200,150,0.5)';
    ctx.beginPath();
    ctx.ellipse(x, H - y, 90 + hash(i) * 60, 9 + hash(i + 2) * 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // birds
  ctx.strokeStyle = 'rgba(60,20,60,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const x = mod(hash(i + 90) * W + t * 30, W + 60) - 30;
    const y = 180 + hash(i + 91) * 200 + Math.sin(t + i) * 10;
    const f = Math.sin(t * 8 + i) * 4;
    ctx.beginPath();
    ctx.moveTo(x - 7, y - f);
    ctx.quadraticCurveTo(x - 3, y - 3, x, y);
    ctx.quadraticCurveTo(x + 3, y - 3, x + 7, y - f);
    ctx.stroke();
  }
  ctx.restore();
}

function aurora(ctx: CanvasRenderingContext2D, camY: number, t: number, a: number): void {
  if (a <= 0.01) return;
  stars(ctx, camY, t, a * 0.8, 90);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const ribbons = [
    { y: 200, amp: 50, c: '46,230,197', speed: 0.35, width: 140 },
    { y: 300, amp: 60, c: '63,176,255', speed: 0.27, width: 160 },
    { y: 250, amp: 36, c: '196,255,77', speed: 0.45, width: 80 },
  ];
  for (const [k, r] of ribbons.entries()) {
    for (let x = -10; x <= W + 10; x += 6) {
      const wave = Math.sin(x * 0.012 + t * r.speed + k * 1.7) * r.amp + Math.sin(x * 0.027 - t * r.speed * 0.7 + k) * r.amp * 0.4;
      const top = r.y + wave - r.width + ((camY * 0.02) % 40);
      const strength = (0.55 + 0.45 * Math.sin(x * 0.02 + t * 0.8 + k * 2)) * a;
      const band = ctx.createLinearGradient(0, top, 0, top + r.width);
      band.addColorStop(0, `rgba(${r.c},0)`);
      band.addColorStop(0.75, `rgba(${r.c},${0.22 * strength})`);
      band.addColorStop(1, `rgba(${r.c},0)`);
      ctx.fillStyle = band;
      ctx.fillRect(x, top, 6, r.width);
    }
  }
  ctx.restore();
  // snowy peaks far below (parallax), only shortly after entering
  ctx.save();
  ctx.globalAlpha = a;
  for (let i = 0; i < 6; i++) {
    const y = mod(hash(i + 20) * 2000 - camY * 0.1, 2000) - 200;
    const x = hash(i + 21) * W;
    ctx.fillStyle = 'rgba(180,230,255,0.08)';
    ctx.beginPath();
    ctx.arc(x, H - y, 40 + hash(i) * 60, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function planet(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c1: string, c2: string, ring: boolean): void {
  const key = `planet:${c1}:${c2}:${ring}`;
  const size = 256;
  const img = sprite(key, size, size, (c) => paintPlanet(c, size / 2, size / 2, size * 0.28, c1, c2, ring));
  if (img) {
    const s = r / (size * 0.28);
    ctx.drawImage(img, x - (size / 2) * s, y - (size / 2) * s, size * s, size * s);
  } else paintPlanet(ctx, x, y, r, c1, c2, ring);
}

function paintPlanet(c: CanvasRenderingContext2D, x: number, y: number, r: number, c1: string, c2: string, ring: boolean): void {
  const glow = c.createRadialGradient(x, y, r * 0.8, x, y, r * 1.6);
  glow.addColorStop(0, 'rgba(160,190,255,0.35)');
  glow.addColorStop(1, 'rgba(160,190,255,0)');
  c.fillStyle = glow;
  c.beginPath();
  c.arc(x, y, r * 1.6, 0, Math.PI * 2);
  c.fill();
  if (ring) {
    c.strokeStyle = 'rgba(255,230,190,0.55)';
    c.lineWidth = r * 0.12;
    c.beginPath();
    c.ellipse(x, y, r * 1.7, r * 0.42, -0.35, Math.PI * 0.95, Math.PI * 2.05);
    c.stroke();
  }
  const g = c.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 4; i++) c.fillRect(x - r, y - r * 0.6 + i * r * 0.4, r * 2, r * 0.12);
  c.fillStyle = 'rgba(0,0,20,0.35)';
  c.beginPath();
  c.arc(x + r * 0.45, y + r * 0.35, r * 1.05, 0, Math.PI * 2);
  c.fill();
  c.restore();
  if (ring) {
    c.strokeStyle = 'rgba(255,230,190,0.75)';
    c.lineWidth = r * 0.12;
    c.beginPath();
    c.ellipse(x, y, r * 1.7, r * 0.42, -0.35, -Math.PI * 0.05, Math.PI * 0.95);
    c.stroke();
  }
}

function space(ctx: CanvasRenderingContext2D, camY: number, t: number, a: number): void {
  if (a <= 0.01) return;
  stars(ctx, camY, t, a, 150);
  ctx.save();
  ctx.globalAlpha = a;
  const planets: Array<[number, number, number, string, string, boolean]> = [
    [0, 90, 46, '#ffd9a0', '#c2672f', true],
    [1, 360, 30, '#a0e4ff', '#2f5fc2', false],
    [2, 200, 20, '#ffb0d9', '#a02f7a', false],
    [3, 330, 60, '#c9ffb0', '#2f8a5a', true],
  ];
  for (const [i, x, r, c1, c2, ring] of planets) {
    const y = mod(i * 700 + 200 - camY * 0.06, 2800) - 200;
    if (y < -r * 2 || y > H + r * 2) continue;
    planet(ctx, x, H - y, r, c1, c2, ring);
  }
  // shooting star now and then
  const k = (t * 0.25) % 1;
  if (k < 0.15) {
    const p = k / 0.15;
    const x = 420 - p * 300;
    const y = 80 + p * 160;
    ctx.strokeStyle = `rgba(255,255,255,${1 - p})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 40, y - 22);
    ctx.stroke();
  }
  ctx.restore();
}

function nebula(ctx: CanvasRenderingContext2D, camY: number, t: number, a: number): void {
  if (a <= 0.01) return;
  stars(ctx, camY, t, a, 120);
  ctx.save();
  ctx.globalAlpha = a;
  const clouds: Array<[number, number, number, string]> = [
    [80, 0, 220, '255,80,200'],
    [360, 500, 240, '80,160,255'],
    [200, 1000, 260, '150,80,255'],
    [320, 1500, 200, '46,230,197'],
  ];
  for (const [x, off, r, c] of clouds) {
    const y = mod(off - camY * 0.08, 2000) - 300;
    drawGlow(ctx, x + Math.sin(t * 0.2 + off) * 30, H - y, r, `rgba(${c},0.5)`, 0.7);
  }
  // a spiral galaxy
  const gy = mod(600 - camY * 0.05, 2400) - 300;
  if (gy > -150 && gy < H + 150) {
    const gx = 110;
    ctx.save();
    ctx.translate(gx, H - gy);
    ctx.rotate(t * 0.05);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 160; i++) {
      const arm = i % 2;
      const k = i / 160;
      const ang = k * 9 + arm * Math.PI;
      const rr = k * 80;
      drawCircle(ctx, Math.cos(ang) * rr, Math.sin(ang) * rr * 0.45, 1.6 * (1 - k) + 0.6, `rgba(255,${200 - k * 80},255,${0.8 - k * 0.5})`);
    }
    drawGlow(ctx, 0, 0, 30, 'rgba(255,240,220,0.9)', 0.8);
    ctx.restore();
  }
  ctx.restore();
}

/** The whole sky for a camera position. score = current height in points (for the zone). */
export function drawSky(ctx: CanvasRenderingContext2D, camY: number, t: number): void {
  const score = Math.max(0, (camY + H * NOSE.cameraLine) / NOSE.pxPerPoint);
  const w = zoneWeights(score);
  skyGradient(ctx, w);
  meadow(ctx, camY, t, w[0]);
  cloudSea(ctx, camY, t, w[1] + w[0] * clamp01((score - 500) / 500) * 0.5);
  sunset(ctx, camY, t, w[2]);
  aurora(ctx, camY, t, w[3]);
  space(ctx, camY, t, w[4]);
  nebula(ctx, camY, t, w[5]);
}
