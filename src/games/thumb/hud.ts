/** Buttons, score panels and the animated hands preview of Daumen-Duell. */
import { mix, rgba, shade } from '../../core/color';
import { clamp01, mod } from '../../core/math';
import { W, drawCircle, drawGlow, drawText, fillRoundRect, roundRect } from '../../core/ui';
import { THUMB } from './config';
import { drawFingers, drawHandBody, drawThumb, flipFrame, thumbPose, type ThumbDrawPose } from './hands';

export const BUTTON_R = 60;
/** Thumb button of the lower player; the upper one is the same turned by 180 degrees. */
export const BTN = { x: 372, y: 716 };

export interface ButtonLook {
  color: string;
  tension: number;
  /** 0..1: how far the button is pressed in. */
  pressed: number;
  ready: boolean;
  icon: string;
  t: number;
}

/** Big round thumb button with the tension ring around it. */
export function drawThumbButton(ctx: CanvasRenderingContext2D, x: number, y: number, look: ButtonLook): void {
  const r = BUTTON_R;
  const warn = look.tension >= THUMB.tensionWarn;
  const tensionColor = warn ? mix('#ffcc33', '#ff3048', (look.tension - THUMB.tensionWarn) / (1 - THUMB.tensionWarn)) : look.color;
  // tension ring
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(x, y, r + 12, 0, Math.PI * 2);
  ctx.stroke();
  if (look.tension > 0.005) {
    const pulse = warn ? 0.6 + 0.4 * Math.sin(look.t * 22) : 1;
    ctx.strokeStyle = tensionColor;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(x, y, r + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp01(look.tension));
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (warn) drawGlow(ctx, x, y, r + 40, rgba(tensionColor, 0.35 * pulse));
  }
  ctx.lineCap = 'butt';

  const s = 1 - 0.08 * look.pressed;
  const c = look.ready ? look.color : mix(look.color, '#3a4256', 0.55);
  drawCircle(ctx, x, y + 7, r * s, shade(c, -0.55));
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 4, x, y, r * s);
  g.addColorStop(0, shade(c, 0.45));
  g.addColorStop(0.55, c);
  g.addColorStop(1, shade(c, -0.3));
  drawCircle(ctx, x, y + look.pressed * 5, r * s, g);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y + look.pressed * 5, r * s - 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.15, y - r * 0.45 + look.pressed * 5, r * 0.55, r * 0.22, -0.2, 0, Math.PI * 2);
  ctx.fill();
  drawText(ctx, look.icon, x, y + 2 + look.pressed * 5, { size: 46 });
  if (warn) {
    drawText(ctx, '!', x + r * 0.72, y - r * 0.72, { size: 26, weight: 900, color: '#ffffff', outline: '#ff3048', outlineWidth: 6 });
  }
}

export interface PanelLook {
  name: string;
  sub?: string;
  score: number;
  color: string;
  t: number;
  /** Time since the last point (for the pop), or a big number. */
  popAge: number;
  hint?: string;
}

/** Name, big score digit and five pips. Drawn with its top-left at x/y (130 x 150). */
export function drawPanel(ctx: CanvasRenderingContext2D, x: number, y: number, p: PanelLook): void {
  const w = 132;
  const h = 146;
  fillRoundRect(ctx, x, y + 5, w, h, 20, 'rgba(0,0,0,0.35)');
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, rgba(shade(p.color, -0.55), 0.92));
  g.addColorStop(1, 'rgba(8,14,30,0.92)');
  fillRoundRect(ctx, x, y, w, h, 20, g);
  ctx.strokeStyle = rgba(p.color, 0.7);
  ctx.lineWidth = 2;
  roundRect(ctx, x + 1, y + 1, w - 2, h - 2, 20);
  ctx.stroke();
  drawText(ctx, p.name, x + w / 2, y + 20, { size: p.name.length > 8 ? 16 : 20, weight: 900, color: p.color });
  if (p.sub) drawText(ctx, p.sub, x + w / 2, y + 39, { size: 12, weight: 700, color: 'rgba(255,255,255,0.65)' });
  const pop = p.popAge < 0.5 ? 1 + 0.5 * Math.sin((p.popAge / 0.5) * Math.PI) : 1;
  drawText(ctx, String(p.score), x + w / 2, y + 80, {
    size: 56 * pop,
    weight: 900,
    color: '#ffffff',
    outline: shade(p.color, -0.5),
    outlineWidth: 8,
  });
  for (let i = 0; i < THUMB.winScore; i++) {
    const px = x + w / 2 + (i - 2) * 22;
    const on = i < p.score;
    drawCircle(ctx, px, y + 118, 8, 'rgba(0,0,0,0.4)');
    drawCircle(ctx, px, y + 118, 6, on ? p.color : 'rgba(255,255,255,0.12)');
    if (on) drawCircle(ctx, px - 2, y + 116, 2, 'rgba(255,255,255,0.8)');
  }
  if (p.hint) drawText(ctx, p.hint, x + w / 2, y + 137, { size: 11, weight: 700, color: 'rgba(255,255,255,0.55)' });
}

// ------------------------------------------------------------------ hands preview

/**
 * Both hands hooked together, thumbs fighting by themselves (hub and home tile).
 * Drawn in the 450 x 800 frame; the caller sets up position and scale.
 */
export function drawDuelPreview(ctx: CanvasRenderingContext2D, t: number, bottomSkin: string, topSkin: string): void {
  const [p0, p1] = demoPoses(t);
  ctx.save();
  flipFrame(ctx);
  drawHandBody(ctx, topSkin, true, t);
  ctx.restore();
  drawHandBody(ctx, bottomSkin, true, t);
  ctx.save();
  flipFrame(ctx);
  drawFingers(ctx, topSkin);
  ctx.restore();
  drawFingers(ctx, bottomSkin);
  const top = (): void => {
    ctx.save();
    flipFrame(ctx);
    drawThumb(ctx, topSkin, p1, t);
    ctx.restore();
  };
  const bottom = (): void => drawThumb(ctx, bottomSkin, p0, t);
  if (p1.lift < p0.lift) {
    top();
    bottom();
  } else {
    bottom();
    top();
  }
}

/** A short scripted fight: one strikes, the other pins it; then the other way round. */
function demoPoses(t: number): [ThumbDrawPose, ThumbDrawPose] {
  const cycle = 2.6;
  const round = Math.floor(t / cycle);
  const u = mod(t, cycle);
  const first = round % 2 === 0 ? 1 : 0;
  const sway = (p: number): number => THUMB.centerX + Math.sin(t * 2.6 + p * 1.9) * 14;
  const poses: ThumbDrawPose[] = [0, 1].map((p) => thumbPose('idle', 0, p === 0 ? sway(0) : W - sway(1), t, p, 0));
  const strikeAt = 0.9;
  const pinAt = strikeAt + 0.32;
  const x = THUMB.centerX;
  const local = (p: number): number => (p === 0 ? x : W - x);
  const second = 1 - first;
  if (u >= strikeAt) {
    const k = u - strikeAt;
    poses[first] =
      k < 0.1
        ? thumbPose('windup', k / 0.1, local(first), t, first, 0)
        : u < pinAt + 0.1
          ? thumbPose('down', (k - 0.1) / 0.45, local(first), t, first, 0)
          : thumbPose('pinned', clamp01((u - pinAt - 0.1) / 0.4), local(first), t, first, 0);
    if (u > 2.3) poses[first] = thumbPose('back', (u - 2.3) / 0.3, local(first), t, first, 0);
  }
  if (u >= pinAt) {
    const k = u - pinAt;
    poses[second] =
      k < 0.1 ? thumbPose('windup', k / 0.1, local(second), t, second, 0) : thumbPose('pinning', clamp01((k - 0.1) / 0.4), local(second), t, second, 0);
    if (u > 2.3) poses[second] = thumbPose('back', (u - 2.3) / 0.3, local(second), t, second, 0);
  }
  return [poses[0], poses[1]];
}
