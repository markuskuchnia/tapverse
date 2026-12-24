/** Drawing of the Beat Rush world: sky, ground, blocks, spikes, saws, pads, rings, portals. */
import { rgba, shade } from '../../core/color';
import { hash, mod } from '../../core/math';
import { H, W, drawCircle, drawCoin, drawGlow, fillRoundRect, roundRect } from '../../core/ui';
import { BEAT } from './config';
import type { Palette } from './levels';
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

/** Sky with parallax layers that pulse on the beat. beat = beats since the music started. */
export function drawSky(ctx: CanvasRenderingContext2D, pal: Palette, v: View, t: number, beat: number): void {
  const pulse = Math.exp(-mod(beat, 1) * 5);
  const g = ctx.createLinearGradient(0, 0, 0, v.groundY + v.camY);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // far glows
  drawGlow(ctx, W * 0.78, 170 + v.camY * 0.05, 230 + pulse * 30, rgba(pal.far, 0.32));
  drawGlow(ctx, W * 0.15, 360 + v.camY * 0.05, 200, rgba(pal.accent, 0.12));

  // stars
  for (let i = 0; i < 46; i++) {
    const x = mod(hash(i * 3 + 1) * 900 - v.camX * 0.05, 900) - 225;
    if (x < -4 || x > W + 4) continue;
    const y = hash(i * 3 + 2) * (v.groundY - 120) + v.camY * 0.05;
    const a = 0.25 + 0.55 * Math.abs(Math.sin(t * (0.5 + hash(i) * 1.5) + i));
    drawCircle(ctx, x, y, 0.7 + hash(i * 3 + 3) * 1.3, `rgba(255,255,255,${a})`);
  }

  // big sun disc with stripes (behind everything)
  const sunX = W * 0.62 - mod(v.camX * 0.02, 60);
  const sunY = v.groundY - 300 + v.camY * 0.1;
  const sunR = 70 * (1 + pulse * 0.04);
  ctx.save();
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.clip();
  const sun = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  sun.addColorStop(0, rgba(pal.accent, 0.45));
  sun.addColorStop(1, rgba(pal.far, 0.08));
  ctx.fillStyle = sun;
  ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
  ctx.fillStyle = rgba(pal.skyBottom, 0.85);
  for (let i = 0; i < 6; i++) {
    const yy = sunY + i * 12 + 4;
    ctx.fillRect(sunX - sunR, yy, sunR * 2, 2 + i * 1.3);
  }
  ctx.restore();

  // equalizer skyline (parallax 0.25), jumps on every beat
  const bar = 22;
  const base = v.groundY + v.camY * 0.4;
  const beatIndex = Math.floor(beat);
  const off = mod(v.camX * 0.25, bar);
  const first = Math.floor((v.camX * 0.25) / bar);
  for (let i = -1; i < W / bar + 2; i++) {
    const id = first + i;
    const x = i * bar - off;
    const level = 0.35 + 0.65 * hash(id * 7 + beatIndex * 13);
    const hgt = 40 + hash(id * 3) * 120 + level * 70 * pulse;
    const grad = ctx.createLinearGradient(0, base - hgt, 0, base);
    grad.addColorStop(0, rgba(pal.far, 0.42));
    grad.addColorStop(1, rgba(pal.far, 0.05));
    fillRoundRect(ctx, x + 3, base - hgt, bar - 6, hgt, 6, grad);
  }

  // floating rounded squares (parallax 0.5), turning slowly, pulsing on the beat
  ctx.save();
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const span = 700;
    const x = mod(hash(i * 11 + 4) * span - v.camX * 0.5, span) - 120;
    if (x < -80 || x > W + 80) continue;
    const y = 120 + hash(i * 11 + 5) * (v.groundY - 260) + v.camY * 0.3;
    const size = (18 + hash(i * 11 + 6) * 34) * (1 + pulse * 0.12);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * (0.2 + hash(i) * 0.4) * (i % 2 ? 1 : -1));
    ctx.strokeStyle = rgba(i % 3 === 0 ? pal.accent : pal.line, 0.16 + pulse * 0.12);
    roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.25);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Ground with scrolling tiles and a glowing edge. */
export function drawGround(ctx: CanvasRenderingContext2D, pal: Palette, v: View, beat: number): void {
  const pulse = Math.exp(-mod(beat, 1) * 5);
  const top = sy(v, 0);
  if (top > H) return;
  const g = ctx.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, shade(pal.ground, 0.12));
  g.addColorStop(1, pal.ground);
  ctx.fillStyle = g;
  ctx.fillRect(0, top, W, H - top);
  // tiles
  ctx.strokeStyle = rgba(pal.line, 0.13);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const tile = S * 2;
  for (let x = -mod(v.camX, tile); x < W; x += tile) {
    ctx.moveTo(x, top);
    ctx.lineTo(x - 40, H);
  }
  for (let y = top + tile; y < H; y += tile) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  // glowing edge
  const glow = ctx.createLinearGradient(0, top - 26, 0, top + 30);
  glow.addColorStop(0, rgba(pal.line, 0));
  glow.addColorStop(0.5, rgba(pal.line, 0.28 + pulse * 0.25));
  glow.addColorStop(1, rgba(pal.line, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, top - 26, W, 56);
  ctx.fillStyle = pal.line;
  ctx.fillRect(0, top - 1.5, W, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(0, top - 0.5, W, 1);
}

/** Ceiling band (gravity and jet parts) from screen x0 to x1 at world height roof. */
export function drawRoof(ctx: CanvasRenderingContext2D, pal: Palette, v: View, x0: number, x1: number, roof: number, beat: number): void {
  const pulse = Math.exp(-mod(beat, 1) * 5);
  const bottom = sy(v, roof);
  const a = Math.max(-10, x0);
  const b = Math.min(W + 10, x1);
  if (b <= a || bottom < 0) return;
  const g = ctx.createLinearGradient(0, bottom - 140, 0, bottom);
  g.addColorStop(0, pal.ground);
  g.addColorStop(1, shade(pal.ground, 0.15));
  ctx.fillStyle = g;
  ctx.fillRect(a, 0, b - a, bottom);
  ctx.strokeStyle = rgba(pal.line, 0.12);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = a - mod(v.camX + a, S * 2) + S * 2; x < b; x += S * 2) {
    ctx.moveTo(x, bottom);
    ctx.lineTo(x + 30, 0);
  }
  ctx.stroke();
  const glow = ctx.createLinearGradient(0, bottom - 24, 0, bottom + 24);
  glow.addColorStop(0, rgba(pal.line, 0));
  glow.addColorStop(0.5, rgba(pal.line, 0.25 + pulse * 0.25));
  glow.addColorStop(1, rgba(pal.line, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(a, bottom - 24, b - a, 48);
  ctx.fillStyle = pal.line;
  ctx.fillRect(a, bottom - 1.5, b - a, 3);
  // glowing front edge where the ceiling begins
  if (x0 > -10 && x0 < W + 10) {
    const edge = ctx.createLinearGradient(x0 - 16, 0, x0 + 16, 0);
    edge.addColorStop(0, rgba(pal.line, 0));
    edge.addColorStop(0.5, rgba(pal.line, 0.35));
    edge.addColorStop(1, rgba(pal.line, 0));
    ctx.fillStyle = edge;
    ctx.fillRect(x0 - 16, 0, 32, bottom);
    ctx.fillStyle = pal.line;
    ctx.fillRect(x0 - 1.5, 0, 3, bottom);
  }
}

/** A solid block (screen coordinates of its top-left corner). */
export function drawBlock(ctx: CanvasRenderingContext2D, pal: Palette, x: number, y: number, w: number, h: number, pulse: number): void {
  const r = Math.min(7, w / 2, h / 2);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(pal.block, 0.22));
  g.addColorStop(Math.min(1, 60 / h), pal.block);
  g.addColorStop(1, shade(pal.block, -0.35));
  fillRoundRect(ctx, x, y, w, h, r, g);
  // inner tiles
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.strokeStyle = rgba(pal.line, 0.14);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let xx = x + S; xx < x + w - 1; xx += S) {
    ctx.moveTo(xx, y);
    ctx.lineTo(xx, y + h);
  }
  for (let yy = y + S; yy < y + h - 1; yy += S) {
    ctx.moveTo(x, yy);
    ctx.lineTo(x + w, yy);
  }
  ctx.stroke();
  ctx.restore();
  // edge
  ctx.strokeStyle = rgba(pal.line, 0.65 + pulse * 0.35);
  ctx.lineWidth = 2;
  roundRect(ctx, x + 1, y + 1, w - 2, h - 2, r);
  ctx.stroke();
  fillRoundRect(ctx, x + 3, y + 3, w - 6, 3, 1.5, 'rgba(255,255,255,0.35)');
}

/** Spike: (x, y) = screen position of the left end of its base. dir 1 points up. */
export function drawSpike(ctx: CanvasRenderingContext2D, pal: Palette, x: number, y: number, dir: Grav, size: number, pulse: number): void {
  const h = S * size * (1 + pulse * 0.05);
  const tipY = y - h * dir;
  const g = ctx.createLinearGradient(0, tipY, 0, y);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, pal.spike);
  g.addColorStop(1, shade(pal.block, 0.15));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + 1.5, y);
  ctx.lineTo(x + S / 2 - 2.5, tipY + 3 * dir);
  ctx.quadraticCurveTo(x + S / 2, tipY - 1 * dir, x + S / 2 + 2.5, tipY + 3 * dir);
  ctx.lineTo(x + S - 1.5, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(pal.line, 0.75 + pulse * 0.25);
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // light edge on one side
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + S / 2 - 1, tipY + 5 * dir);
  ctx.lineTo(x + S * 0.28, y - h * 0.25 * dir);
  ctx.stroke();
}

export function drawSaw(ctx: CanvasRenderingContext2D, pal: Palette, x: number, y: number, r: number, t: number): void {
  ctx.save();
  ctx.translate(x, y);
  drawGlow(ctx, 0, 0, r * 1.6, rgba(pal.accent, 0.35));
  ctx.rotate(t * 7);
  ctx.fillStyle = shade(pal.spike, -0.15);
  ctx.beginPath();
  const teeth = 12;
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i * Math.PI) / teeth;
    const rr = i % 2 === 0 ? r : r * 0.78;
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawCircle(ctx, 0, 0, r * 0.56, shade(pal.block, -0.2));
  ctx.strokeStyle = rgba(pal.line, 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.4, 0, Math.PI * 1.3);
  ctx.stroke();
  drawCircle(ctx, 0, 0, r * 0.14, pal.line);
  ctx.restore();
}

const PAD_COLOR = '#ffe14d';
const RING_COLOR = '#ffe14d';

export function drawPad(ctx: CanvasRenderingContext2D, x: number, y: number, dir: Grav, t: number, used: boolean): void {
  ctx.save();
  ctx.translate(x + S / 2, y);
  if (dir === -1) ctx.scale(1, -1);
  drawGlow(ctx, 0, -6, 30, 'rgba(255,225,77,0.5)', used ? 0.4 : 1);
  ctx.fillStyle = PAD_COLOR;
  ctx.beginPath();
  ctx.moveTo(-S / 2 + 2, 0);
  ctx.quadraticCurveTo(0, -S * 0.55, S / 2 - 2, 0);
  ctx.closePath();
  ctx.fill();
  fillRoundRect(ctx, -S / 2 + 1, -3, S - 2, 4, 2, shade(PAD_COLOR, -0.3));
  // rising chevrons
  ctx.strokeStyle = 'rgba(255,240,170,0.8)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 2; i++) {
    const k = mod(t * 1.6 + i * 0.5, 1);
    const yy = -12 - k * 26;
    ctx.globalAlpha = 1 - k;
    ctx.beginPath();
    ctx.moveTo(-7, yy + 5);
    ctx.lineTo(0, yy);
    ctx.lineTo(7, yy + 5);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, used: boolean, pulse: number): void {
  const r = BEAT.ringRadius - 4;
  drawGlow(ctx, x, y, r * 2.4, 'rgba(255,225,77,0.55)', used ? 0.25 : 0.8 + pulse * 0.2);
  ctx.save();
  ctx.strokeStyle = RING_COLOR;
  ctx.lineWidth = 4;
  ctx.globalAlpha = used ? 0.4 : 1;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r - 4, -2.2, -1.0);
  ctx.stroke();
  // outer pulse ring
  const k = mod(t * 1.5, 1);
  ctx.globalAlpha = (1 - k) * (used ? 0.2 : 0.7);
  ctx.strokeStyle = RING_COLOR;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r + k * 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Color of a portal by what it changes. */
export function portalColor(p: PortalObj): string {
  if (p.mode === 'jet') return '#ff9a3d';
  if (p.mode === 'cube') return '#3dff9a';
  if (p.grav === -1) return '#ffe14d';
  return '#4dc3ff';
}

/** Portal: (x, y) screen center, h = height. */
export function drawPortal(ctx: CanvasRenderingContext2D, p: PortalObj, x: number, y: number, h: number, t: number): void {
  const color = portalColor(p);
  const w = 26;
  ctx.save();
  drawGlow(ctx, x, y, h * 0.6, rgba(color, 0.45));
  // dark inside so the color stays clean on every background
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y, w - 2, h / 2 - 2, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = i === 0 ? color : rgba(color, 0.75 - i * 0.2);
    ctx.lineWidth = 6 - i * 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y, w - i * 6 + Math.sin(t * 4 + i) * 2, h / 2 - i * 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x, y, w - 1, h / 2 - 1, 0, Math.PI * 1.1, Math.PI * 1.6);
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  // orbiting sparks
  for (let i = 0; i < 8; i++) {
    const a = t * 2.5 + (i * Math.PI) / 4;
    const px = x + Math.cos(a) * (w + 4);
    const py = y + Math.sin(a) * (h / 2 + 2);
    drawCircle(ctx, px, py, 2.2, '#ffffff');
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
export function drawSecretCoin(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, ghost: boolean): void {
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.35;
  drawGlow(ctx, x, y, 36, 'rgba(255,107,207,0.6)');
  drawCoin(ctx, x, y + Math.sin(t * 3) * 3, BEAT.coinRadius, t, 'pink');
  ctx.restore();
}

/** Finish line: a glowing gate. */
export function drawFinish(ctx: CanvasRenderingContext2D, pal: Palette, x: number, groundY: number, t: number): void {
  if (x < -60 || x > W + 60) return;
  const top = groundY - 360;
  const g = ctx.createLinearGradient(x - 40, 0, x + 40, 0);
  g.addColorStop(0, rgba(pal.accent, 0));
  g.addColorStop(0.5, rgba(pal.accent, 0.35));
  g.addColorStop(1, rgba(pal.accent, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - 40, top, 80, groundY - top);
  for (let i = 0; i < 12; i++) {
    const yy = groundY - ((t * 120 + i * 30) % 360);
    drawCircle(ctx, x + Math.sin(i * 2.1 + t * 3) * 14, yy, 2.5, '#ffffff');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 2, top, 4, groundY - top);
}
