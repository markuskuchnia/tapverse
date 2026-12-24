/** The arena: night stadium with spotlights, crowd lights and a neon ring around the grip. */
import { hash } from '../../core/math';
import { H, W, drawGlow } from '../../core/ui';
import { makeLayer } from './hands';

export const ARENA = { cx: W / 2, cy: H / 2, r: 196 };
export const P1_COLOR = '#2ee6c5';
export const P2_COLOR = '#ff7a6b';
const NEON = '#ff8a3d';

let layer: HTMLCanvasElement | null | undefined;

function drawStatic(ctx: CanvasRenderingContext2D): void {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#150a2e');
  bg.addColorStop(0.5, '#0d0b24');
  bg.addColorStop(1, '#071a26');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // team color halves
  drawGlow(ctx, W / 2, H, 420, 'rgba(46,230,197,0.22)');
  drawGlow(ctx, W / 2, 0, 420, 'rgba(255,122,107,0.22)');

  // crowd: rows of blurry lights in the dark
  for (let i = 0; i < 160; i++) {
    const side = hash(i * 3.1);
    const y = hash(i * 7.3) * H;
    const edge = side < 0.5 ? hash(i * 1.7) * 70 : W - hash(i * 1.7) * 70;
    const near = Math.abs(y - H / 2) / (H / 2);
    const x = near > 0.75 ? hash(i * 5.9) * W : edge;
    const hue = [190, 330, 45, 160, 270][i % 5];
    const r = 2 + hash(i * 2.2) * 5;
    drawGlow(ctx, x, y, r * 3, `hsla(${hue},90%,65%,0.35)`);
    ctx.fillStyle = `hsla(${hue},90%,75%,0.55)`;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // stadium floor lines
  ctx.strokeStyle = 'rgba(120,160,255,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -8; i <= 8; i++) {
    ctx.moveTo(W / 2 + i * 34, 0);
    ctx.lineTo(W / 2 + i * 34, H);
  }
  for (let y = 0; y <= H; y += 34) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // the mat
  const { cx, cy, r } = ARENA;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.arc(cx, cy + 10, r + 12, 0, Math.PI * 2);
  ctx.fill();
  const mat = ctx.createRadialGradient(cx, cy - 40, 20, cx, cy, r);
  mat.addColorStop(0, '#3a2a5e');
  mat.addColorStop(0.6, '#24193f');
  mat.addColorStop(1, '#130d26');
  ctx.fillStyle = mat;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  // halves of the mat
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const bot = ctx.createLinearGradient(0, cy, 0, cy + r);
  bot.addColorStop(0, 'rgba(46,230,197,0)');
  bot.addColorStop(1, 'rgba(46,230,197,0.16)');
  ctx.fillStyle = bot;
  ctx.fillRect(cx - r, cy, r * 2, r);
  const top = ctx.createLinearGradient(0, cy, 0, cy - r);
  top.addColorStop(0, 'rgba(255,122,107,0)');
  top.addColorStop(1, 'rgba(255,122,107,0.16)');
  ctx.fillStyle = top;
  ctx.fillRect(cx - r, cy - r, r * 2, r);
  // fine mat texture
  for (let i = 0; i < 500; i++) {
    const a = hash(i * 1.3) * Math.PI * 2;
    const d = Math.sqrt(hash(i * 2.9)) * r;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2, 2);
  }
  ctx.restore();
  // rings and ticks
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 2;
  for (const rr of [r * 0.42, r * 0.7, r * 0.9]) {
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r0 = i % 4 === 0 ? r * 0.9 : r * 0.94;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r * 0.98, cy + Math.sin(a) * r * 0.98);
    ctx.stroke();
  }
  // middle line
  ctx.setLineDash([8, 10]);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.stroke();
  ctx.setLineDash([]);

  // neon rim (base, the pulse is drawn live)
  ctx.strokeStyle = '#7a3a14';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = NEON;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // spotlight lamps in the corners
  for (const [x, y] of [
    [24, 24],
    [W - 24, 24],
    [24, H - 24],
    [W - 24, H - 24],
  ]) {
    drawGlow(ctx, x, y, 90, 'rgba(255,240,210,0.35)');
    ctx.fillStyle = '#fff6e0';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(x + (i % 2) * 10 - 5, y + Math.floor(i / 2) * 10 - 5, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // vignette
  const v = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 560);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

/** Static part (cached) plus moving lights. beat = musical beat count (for the neon pulse). */
export function drawArena(ctx: CanvasRenderingContext2D, t: number, beat: number, heat = 0): void {
  if (layer === undefined) layer = makeLayer(W, H, 2, drawStatic);
  if (layer) ctx.drawImage(layer, 0, 0, W, H);
  else drawStatic(ctx);

  // sweeping light beams
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2; i++) {
    const ox = i === 0 ? 20 : W - 20;
    const oy = i === 0 ? 20 : H - 20;
    const a = (i === 0 ? 0.95 : 0.95 + Math.PI) + Math.sin(t * 0.45 + i * 2) * 0.32;
    const len = 760;
    const spread = 0.13;
    const g = ctx.createRadialGradient(ox, oy, 10, ox, oy, len);
    g.addColorStop(0, 'rgba(255,240,210,0.16)');
    g.addColorStop(1, 'rgba(255,240,210,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + Math.cos(a - spread) * len, oy + Math.sin(a - spread) * len);
    ctx.lineTo(ox + Math.cos(a + spread) * len, oy + Math.sin(a + spread) * len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // neon pulse on the beat
  const pulse = Math.exp(-(beat - Math.floor(beat)) * 4);
  const { cx, cy, r } = ARENA;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(255,138,61,${0.18 + 0.3 * pulse + heat * 0.3})`;
  ctx.lineWidth = 12 + 6 * pulse;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,220,180,${0.35 + 0.4 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  // running lights on the rim
  for (let i = 0; i < 3; i++) {
    const a = t * 1.3 + (i * Math.PI * 2) / 3;
    drawGlow(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 26, 'rgba(255,190,120,0.6)');
  }
  ctx.restore();

  // dust in the light
  for (let i = 0; i < 18; i++) {
    const x = (hash(i * 4.1) * W + t * (6 + hash(i) * 10)) % W;
    const y = (hash(i * 8.3) * H + Math.sin(t * 0.5 + i) * 20 + H) % H;
    ctx.fillStyle = `rgba(255,240,220,${0.15 + 0.25 * Math.abs(Math.sin(t + i))})`;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
}
