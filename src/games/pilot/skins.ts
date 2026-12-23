import { shade } from '../../core/color';
import { hash } from '../../core/math';
import { drawCircle, fillRoundRect, roundRect } from '../../core/ui';

export interface Skin {
  id: string;
  name: string;
  price: number;
  color: string;
}

export const SKINS: Skin[] = [
  { id: 'classic', name: 'Sunny', price: 0, color: '#ffd23f' },
  { id: 'cherry', name: 'Kirsche', price: 10, color: '#ff4d6d' },
  { id: 'ocean', name: 'Matrose', price: 25, color: '#3a86ff' },
  { id: 'ninja', name: 'Ninja', price: 40, color: '#2b2d42' },
  { id: 'robot', name: 'Robo', price: 60, color: '#9aa5b1' },
  { id: 'frog', name: 'Frosch', price: 90, color: '#4caf50' },
  { id: 'king', name: 'König', price: 140, color: '#8e44ad' },
  { id: 'galaxy', name: 'Galaxy', price: 200, color: '#1b1035' },
];

export function findSkin(id: string): Skin {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}

function eye(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, pupil = '#1a1a2e'): void {
  drawCircle(ctx, x, y, r, '#ffffff');
  drawCircle(ctx, x + r * 0.35, y, r * 0.5, pupil);
  drawCircle(ctx, x + r * 0.5, y - r * 0.2, r * 0.15, '#ffffff');
}

function smile(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color = '#1a1a2e'): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.35);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y - r * 0.6, r, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
}

/** Draws a character (always a square) centered at x/y. */
export function drawSkin(
  ctx: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number,
  size: number,
  rot = 0,
  t = 0,
): void {
  const skin = findSkin(id);
  const s = size;
  const h = s / 2;
  const r = s * 0.2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  // things behind the body
  if (skin.id === 'ninja') {
    ctx.strokeStyle = '#e63946';
    ctx.lineWidth = s * 0.1;
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-h + 2, -s * 0.1);
      ctx.quadraticCurveTo(
        -h - s * 0.25,
        -s * 0.15 + i * s * 0.12,
        -h - s * 0.5,
        -s * 0.05 + i * s * 0.16 + Math.sin(t * 14 + i) * s * 0.06,
      );
      ctx.stroke();
    }
  }
  if (skin.id === 'robot') {
    ctx.strokeStyle = '#5b6470';
    ctx.lineWidth = s * 0.06;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(0, -h - s * 0.24);
    ctx.stroke();
    const blink = 0.5 + 0.5 * Math.sin(t * 6);
    drawCircle(ctx, 0, -h - s * 0.27, s * 0.09, `rgba(255,${Math.floor(60 + 80 * blink)},80,1)`);
  }
  if (skin.id === 'frog') {
    drawCircle(ctx, -s * 0.2, -h + s * 0.02, s * 0.2, skin.color);
    drawCircle(ctx, s * 0.2, -h + s * 0.02, s * 0.2, skin.color);
  }

  // body
  fillRoundRect(ctx, -h, -h, s, s, r, shade(skin.color, -0.3));
  fillRoundRect(ctx, -h, -h, s, s * 0.88, r, skin.color);
  fillRoundRect(ctx, -h + s * 0.1, -h + s * 0.08, s * 0.3, s * 0.13, s * 0.065, 'rgba(255,255,255,0.3)');

  switch (skin.id) {
    case 'classic':
      eye(ctx, s * 0.16, -s * 0.1, s * 0.17);
      smile(ctx, s * 0.14, s * 0.2, s * 0.14);
      break;
    case 'cherry':
      ctx.strokeStyle = '#6b3e26';
      ctx.lineWidth = s * 0.06;
      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.quadraticCurveTo(s * 0.05, -h - s * 0.15, s * 0.12, -h - s * 0.22);
      ctx.stroke();
      ctx.fillStyle = '#2ecc71';
      ctx.beginPath();
      ctx.ellipse(s * 0.2, -h - s * 0.2, s * 0.14, s * 0.07, -0.5, 0, Math.PI * 2);
      ctx.fill();
      eye(ctx, -s * 0.02, -s * 0.08, s * 0.12);
      eye(ctx, s * 0.26, -s * 0.08, s * 0.12);
      smile(ctx, s * 0.12, s * 0.2, s * 0.12);
      break;
    case 'ocean':
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(-h, s * 0.1, s, s * 0.08);
      ctx.fillRect(-h, s * 0.26, s, s * 0.06);
      eye(ctx, s * 0.16, -s * 0.12, s * 0.16);
      break;
    case 'ninja':
      ctx.fillStyle = '#e63946';
      ctx.fillRect(-h, -s * 0.24, s, s * 0.24);
      fillRoundRect(ctx, s * 0.02, -s * 0.17, s * 0.36, s * 0.1, s * 0.05, '#ffffff');
      drawCircle(ctx, s * 0.27, -s * 0.12, s * 0.04, '#111111');
      break;
    case 'robot':
      fillRoundRect(ctx, -s * 0.3, -s * 0.24, s * 0.7, s * 0.22, s * 0.08, '#0b2b3a');
      fillRoundRect(ctx, s * 0.08, -s * 0.2, s * 0.24, s * 0.14, s * 0.05, '#4dd8ff');
      ctx.fillStyle = '#5b6470';
      for (let i = 0; i < 3; i++) ctx.fillRect(-s * 0.06 + i * s * 0.12, s * 0.14, s * 0.07, s * 0.12);
      break;
    case 'frog':
      eye(ctx, -s * 0.2, -h + s * 0.02, s * 0.13);
      eye(ctx, s * 0.2, -h + s * 0.02, s * 0.13);
      smile(ctx, 0, s * 0.14, s * 0.26, '#1d4d1f');
      drawCircle(ctx, -s * 0.3, s * 0.08, s * 0.07, 'rgba(255,120,150,0.6)');
      drawCircle(ctx, s * 0.32, s * 0.08, s * 0.07, 'rgba(255,120,150,0.6)');
      break;
    case 'king':
      ctx.fillStyle = '#ffcc33';
      ctx.beginPath();
      ctx.moveTo(-s * 0.32, -h + 2);
      ctx.lineTo(-s * 0.32, -h - s * 0.2);
      ctx.lineTo(-s * 0.16, -h - s * 0.08);
      ctx.lineTo(0, -h - s * 0.28);
      ctx.lineTo(s * 0.16, -h - s * 0.08);
      ctx.lineTo(s * 0.32, -h - s * 0.2);
      ctx.lineTo(s * 0.32, -h + 2);
      ctx.closePath();
      ctx.fill();
      drawCircle(ctx, 0, -h - s * 0.06, s * 0.045, '#e63946');
      drawCircle(ctx, -s * 0.2, -h - s * 0.04, s * 0.035, '#3a86ff');
      drawCircle(ctx, s * 0.2, -h - s * 0.04, s * 0.035, '#3a86ff');
      eye(ctx, s * 0.16, -s * 0.06, s * 0.15);
      smile(ctx, s * 0.12, s * 0.22, s * 0.13);
      break;
    case 'galaxy': {
      ctx.save();
      roundRect(ctx, -h, -h, s, s, r);
      ctx.clip();
      for (let i = 0; i < 12; i++) {
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7);
        drawCircle(ctx, (hash(i) - 0.5) * s, (hash(i + 20) - 0.5) * s, s * (0.02 + hash(i + 40) * 0.03), '#ffffff');
      }
      ctx.restore();
      ctx.lineWidth = s * 0.07;
      const g = ctx.createLinearGradient(-h, -h, h, h);
      g.addColorStop(0, '#ff4ecd');
      g.addColorStop(1, '#4dd8ff');
      ctx.strokeStyle = g;
      roundRect(ctx, -h, -h, s, s, r);
      ctx.stroke();
      ctx.shadowColor = '#4dd8ff';
      ctx.shadowBlur = s * 0.3;
      drawCircle(ctx, s * 0.16, -s * 0.08, s * 0.13, '#bff6ff');
      drawCircle(ctx, s * 0.2, -s * 0.08, s * 0.06, '#1b1035');
      break;
    }
  }
  ctx.restore();
}
