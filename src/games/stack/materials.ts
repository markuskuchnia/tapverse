import type { SfxName } from '../../audio/types';
import { hash } from '../../core/math';
import { drawCircle, fillRoundRect, roundRect } from '../../core/ui';
import { blockHue } from './theme';

/** What happens to the cut-off piece. */
export type CutEffect = 'fall' | 'shatter' | 'splat';

export interface BlockMaterial {
  id: string;
  name: string;
  price: number;
  sound: SfxName;
  cut: CutEffect;
  /** Particles the tower gives off now and then. */
  ambient: 'none' | 'embers' | 'sparkle';
  /** How much the tower wobbles on landing (jelly). */
  wobble: number;
  /** Colors for debris and shards. */
  debris: (hue: number) => string;
}

/** Only the look changes, the game stays exactly the same (fair records). */
export const MATERIALS: BlockMaterial[] = [
  { id: 'classic', name: 'Klassik', price: 0, sound: 'place', cut: 'fall', ambient: 'none', wobble: 0, debris: (h) => `hsl(${h}, 80%, 60%)` },
  { id: 'wood', name: 'Holz', price: 15, sound: 'place', cut: 'fall', ambient: 'none', wobble: 0, debris: () => '#a8723f' },
  { id: 'ice', name: 'Eis', price: 30, sound: 'placeGlass', cut: 'shatter', ambient: 'sparkle', wobble: 0, debris: () => '#d9f6ff' },
  { id: 'glass', name: 'Glas', price: 50, sound: 'placeGlass', cut: 'shatter', ambient: 'none', wobble: 0, debris: (h) => `hsla(${h}, 70%, 88%, 0.8)` },
  { id: 'jelly', name: 'Wackelpudding', price: 75, sound: 'placeJelly', cut: 'splat', ambient: 'none', wobble: 1, debris: (h) => `hsla(${h}, 90%, 60%, 0.85)` },
  { id: 'neon', name: 'Neon', price: 100, sound: 'place', cut: 'fall', ambient: 'none', wobble: 0, debris: (h) => `hsl(${h}, 100%, 62%)` },
  { id: 'gold', name: 'Gold', price: 150, sound: 'placeMetal', cut: 'fall', ambient: 'sparkle', wobble: 0, debris: () => '#ffd23f' },
  { id: 'lava', name: 'Lava', price: 200, sound: 'place', cut: 'fall', ambient: 'embers', wobble: 0, debris: () => '#ff7a1a' },
  { id: 'rainbow', name: 'Regenbogen', price: 260, sound: 'place', cut: 'splat', ambient: 'sparkle', wobble: 0.3, debris: (h) => `hsl(${h}, 95%, 62%)` },
  { id: 'galaxy', name: 'Galaxie', price: 350, sound: 'placeGlass', cut: 'shatter', ambient: 'sparkle', wobble: 0, debris: () => '#c9a7ff' },
];

export function findMaterial(id: string): BlockMaterial {
  return MATERIALS.find((m) => m.id === id) ?? MATERIALS[0];
}

function clipBlock(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  roundRect(ctx, x, y, w, h, r);
  ctx.clip();
}

function spark(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.fillRect(x - s, y - s * 0.18, s * 2, s * 0.36);
  ctx.fillRect(x - s * 0.18, y - s, s * 0.36, s * 2);
}

/** Draws one block. level picks the color, t animates shimmer and glints. */
export function drawBlock(
  ctx: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  level: number,
  t: number,
  active = false,
): void {
  if (w <= 0) return;
  const hue = blockHue(level);
  const r = Math.min(6, h * 0.2);
  ctx.save();
  switch (id) {
    case 'wood': {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, '#d39a5c');
      g.addColorStop(1, '#8f5a2b');
      fillRoundRect(ctx, x, y, w, h, r, g);
      ctx.save();
      clipBlock(ctx, x, y, w, h, r);
      ctx.strokeStyle = 'rgba(90,50,20,0.45)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        const y0 = y + h * (0.25 + i * 0.25) + hash(level * 7 + i) * 3;
        ctx.beginPath();
        ctx.moveTo(x, y0);
        for (let xx = x; xx <= x + w; xx += 10) ctx.lineTo(xx, y0 + Math.sin(xx * 0.07 + level + i) * 1.8);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(90,50,20,0.4)';
      ctx.beginPath();
      ctx.ellipse(x + w * (0.2 + hash(level) * 0.6), y + h * 0.5, 5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      fillRoundRect(ctx, x + 3, y + 2, w - 6, 4, 2, 'rgba(255,230,190,0.35)');
      ctx.strokeStyle = '#6b3f1d';
      ctx.lineWidth = 1.5;
      roundRect(ctx, x, y, w, h, r);
      ctx.stroke();
      break;
    }
    case 'ice': {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, 'rgba(230,250,255,0.95)');
      g.addColorStop(1, 'rgba(120,200,240,0.88)');
      fillRoundRect(ctx, x, y, w, h, r, g);
      fillRoundRect(ctx, x + 2, y + 2, w - 4, 6, 3, 'rgba(255,255,255,0.85)');
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const cx = x + w * (0.3 + hash(level + 3) * 0.4);
      ctx.moveTo(cx, y + 8);
      ctx.lineTo(cx + 8, y + h * 0.55);
      ctx.lineTo(cx - 4, y + h - 4);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.5 + i * 2 + level));
        spark(ctx, x + w * hash(level * 5 + i), y + h * (0.3 + 0.5 * hash(level * 9 + i)), 3.5);
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, x, y, w, h, r);
      ctx.stroke();
      break;
    }
    case 'glass': {
      fillRoundRect(ctx, x, y, w, h, r, `hsla(${hue}, 70%, 85%, 0.2)`);
      ctx.save();
      clipBlock(ctx, x, y, w, h, r);
      const shift = ((level * 53) % 120) + Math.sin(t * 0.8) * 10;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(x + shift, y);
      ctx.lineTo(x + shift + 22, y);
      ctx.lineTo(x + shift + 4, y + h);
      ctx.lineTo(x + shift - 18, y + h);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x + shift + 30, y, 6, h);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      roundRect(ctx, x + 1, y + 1, w - 2, h - 2, r);
      ctx.stroke();
      ctx.strokeStyle = `hsla(${hue}, 80%, 80%, 0.55)`;
      ctx.lineWidth = 1;
      roundRect(ctx, x + 5, y + 5, w - 10, h - 10, r * 0.6);
      ctx.stroke();
      break;
    }
    case 'jelly': {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, `hsla(${hue}, 95%, 70%, 0.88)`);
      g.addColorStop(1, `hsla(${hue}, 85%, 48%, 0.88)`);
      fillRoundRect(ctx, x, y, w, h, h * 0.35, g);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(x + Math.min(30, w * 0.25), y + h * 0.3, Math.min(18, w * 0.15), h * 0.14, -0.2, 0, Math.PI * 2);
      ctx.fill();
      drawCircle(ctx, x + w * (0.5 + 0.3 * hash(level)), y + h * 0.62, 3, 'rgba(255,255,255,0.35)');
      drawCircle(ctx, x + w * (0.3 + 0.4 * hash(level + 1)), y + h * 0.45, 2, 'rgba(255,255,255,0.3)');
      break;
    }
    case 'neon': {
      fillRoundRect(ctx, x, y, w, h, r, '#0c0a1f');
      ctx.shadowColor = `hsl(${hue}, 100%, 60%)`;
      ctx.shadowBlur = active ? 22 : 12;
      ctx.strokeStyle = `hsl(${hue}, 100%, 64%)`;
      ctx.lineWidth = 3;
      roundRect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, r);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `hsla(${hue}, 100%, 82%, 0.55)`;
      ctx.lineWidth = 1;
      roundRect(ctx, x + 7, y + 7, w - 14, h - 14, r * 0.5);
      ctx.stroke();
      break;
    }
    case 'gold': {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, '#fff4b8');
      g.addColorStop(0.35, '#ffd23f');
      g.addColorStop(0.75, '#c8901a');
      g.addColorStop(1, '#ffe27a');
      fillRoundRect(ctx, x, y, w, h, r, g);
      ctx.save();
      clipBlock(ctx, x, y, w, h, r);
      const gx = x - 60 + ((t * 140 + level * 37) % (w + 160));
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx + 16, y);
      ctx.lineTo(gx - 4, y + h);
      ctx.lineTo(gx - 20, y + h);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#a06d00';
      ctx.lineWidth = 1.5;
      roundRect(ctx, x, y, w, h, r);
      ctx.stroke();
      break;
    }
    case 'lava': {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, '#3f1913');
      g.addColorStop(1, '#1c0a07');
      fillRoundRect(ctx, x, y, w, h, r, g);
      ctx.save();
      clipBlock(ctx, x, y, w, h, r);
      const pulse = 0.65 + 0.35 * Math.sin(t * 3 + level);
      const top = ctx.createLinearGradient(0, y, 0, y + 10);
      top.addColorStop(0, `rgba(255,140,40,${0.8 * pulse})`);
      top.addColorStop(1, 'rgba(255,90,0,0)');
      ctx.fillStyle = top;
      ctx.fillRect(x, y, w, 10);
      ctx.shadowColor = '#ff5a00';
      ctx.shadowBlur = 8;
      ctx.strokeStyle = `rgba(255,${Math.floor(110 + 60 * pulse)},30,1)`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      let cy = y + h * (0.3 + hash(level) * 0.4);
      ctx.moveTo(x, cy);
      for (let xx = x; xx <= x + w + 14; xx += 14) {
        cy = y + h * (0.2 + hash(level * 13 + xx) * 0.6);
        ctx.lineTo(xx, cy);
      }
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'rainbow': {
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      for (let i = 0; i <= 6; i++) {
        g.addColorStop(i / 6, `hsl(${(t * 80 + i * 60 + level * 12) % 360}, 92%, 62%)`);
      }
      fillRoundRect(ctx, x, y, w, h, r, g);
      fillRoundRect(ctx, x + 3, y + 2, w - 6, h * 0.3, r * 0.6, 'rgba(255,255,255,0.3)');
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(x + 3, y + h - 6, w - 6, 4);
      break;
    }
    case 'galaxy': {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, '#2a0f5c');
      g.addColorStop(1, '#130833');
      fillRoundRect(ctx, x, y, w, h, r, g);
      ctx.save();
      clipBlock(ctx, x, y, w, h, r);
      const nx = x + w * hash(level + 11);
      const neb = ctx.createRadialGradient(nx, y + h / 2, 0, nx, y + h / 2, w * 0.5);
      neb.addColorStop(0, 'rgba(255,80,200,0.55)');
      neb.addColorStop(1, 'rgba(255,80,200,0)');
      ctx.fillStyle = neb;
      ctx.fillRect(x, y, w, h);
      for (let i = 0; i < 6; i++) {
        ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i * 1.3 + level));
        drawCircle(ctx, x + w * hash(level * 17 + i), y + h * hash(level * 23 + i), 1 + hash(i + level) * 1.2, '#ffffff');
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(190,150,255,0.7)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, x, y, w, h, r);
      ctx.stroke();
      break;
    }
    default: {
      if (active) {
        ctx.shadowColor = `hsla(${hue}, 90%, 70%, 0.9)`;
        ctx.shadowBlur = 18;
      }
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, `hsl(${hue}, 85%, 68%)`);
      g.addColorStop(1, `hsl(${hue}, 72%, 48%)`);
      fillRoundRect(ctx, x, y, w, h, r, g);
      ctx.shadowBlur = 0;
      fillRoundRect(ctx, x + 3, y + 2, w - 6, Math.max(3, h * 0.2), r * 0.6, 'rgba(255,255,255,0.3)');
      ctx.fillStyle = `hsl(${hue}, 65%, 40%)`;
      ctx.fillRect(x + 3, y + h - 6, Math.max(0, w - 6), 3);
    }
  }
  ctx.restore();
}

/** Small tower for shop and menu previews. */
export function drawTowerPreview(
  ctx: CanvasRenderingContext2D,
  id: string,
  cx: number,
  bottom: number,
  t: number,
  scale = 1,
  sway = 0,
): void {
  const widths = [120, 108, 108, 96, 84];
  const h = 20 * scale;
  widths.forEach((w, i) => {
    const ww = w * scale;
    const dx = i === widths.length - 1 ? Math.sin(t * 2.5) * sway : 0;
    drawBlock(ctx, id, cx - ww / 2 + dx, bottom - (i + 1) * h, ww, h, i + 2, t);
  });
}
