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
  { id: 'panda', name: 'Panda', price: 50, color: '#f4f4f4' },
  { id: 'robot', name: 'Robo', price: 60, color: '#9aa5b1' },
  { id: 'pizza', name: 'Pizza', price: 75, color: '#ffb347' },
  { id: 'frog', name: 'Frosch', price: 90, color: '#4caf50' },
  { id: 'alien', name: 'Alien', price: 110, color: '#8bea4a' },
  { id: 'donut', name: 'Donut', price: 125, color: '#e0a96d' },
  { id: 'king', name: 'König', price: 140, color: '#8e44ad' },
  { id: 'zombie', name: 'Zombie', price: 160, color: '#7fa57a' },
  { id: 'fire', name: 'Feuer', price: 180, color: '#ff6a2b' },
  { id: 'galaxy', name: 'Galaxy', price: 200, color: '#1b1035' },
  { id: 'diamond', name: 'Diamant', price: 250, color: '#7fe7ff' },
  { id: 'astronaut', name: 'Astronaut', price: 300, color: '#eef2f7' },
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
  /** >0 stretches the body (after a tap), <0 squashes it. */
  stretch = 0,
): void {
  const skin = findSkin(id);
  const s = size;
  const h = s / 2;
  const r = s * 0.2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (stretch !== 0) ctx.scale(1 - stretch * 0.18, 1 + stretch * 0.22);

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
  if (skin.id === 'panda') {
    drawCircle(ctx, -s * 0.32, -h + s * 0.04, s * 0.15, '#1f1f24');
    drawCircle(ctx, s * 0.32, -h + s * 0.04, s * 0.15, '#1f1f24');
  }
  if (skin.id === 'alien') {
    ctx.strokeStyle = '#5fb82e';
    ctx.lineWidth = s * 0.05;
    for (const dx of [-0.2, 0.2]) {
      ctx.beginPath();
      ctx.moveTo(s * dx, -h);
      ctx.lineTo(s * dx * 1.6, -h - s * 0.26);
      ctx.stroke();
      drawCircle(ctx, s * dx * 1.6, -h - s * 0.28, s * 0.07, '#d6ff6b');
    }
  }
  if (skin.id === 'fire') {
    for (let i = 0; i < 4; i++) {
      const fx = -h + s * 0.12 + i * s * 0.25;
      const fh = s * (0.25 + 0.12 * Math.sin(t * 16 + i * 2));
      ctx.fillStyle = i % 2 === 0 ? '#ffb02e' : '#ff4d1a';
      ctx.beginPath();
      ctx.moveTo(fx - s * 0.13, -h + 4);
      ctx.quadraticCurveTo(fx, -h - fh * 1.2, fx + s * 0.13, -h + 4);
      ctx.fill();
    }
  }

  // body
  fillRoundRect(ctx, -h, -h, s, s, r, shade(skin.color, -0.3));
  const body = ctx.createLinearGradient(0, -h, 0, h);
  body.addColorStop(0, shade(skin.color, 0.18));
  body.addColorStop(1, skin.color);
  fillRoundRect(ctx, -h, -h, s, s * 0.88, r, body);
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
    case 'panda':
      drawCircle(ctx, -s * 0.02, -s * 0.08, s * 0.15, '#1f1f24');
      drawCircle(ctx, s * 0.28, -s * 0.08, s * 0.15, '#1f1f24');
      drawCircle(ctx, -s * 0.0, -s * 0.09, s * 0.06, '#ffffff');
      drawCircle(ctx, s * 0.3, -s * 0.09, s * 0.06, '#ffffff');
      drawCircle(ctx, s * 0.14, s * 0.1, s * 0.06, '#1f1f24');
      smile(ctx, s * 0.14, s * 0.24, s * 0.08);
      break;
    case 'pizza':
      fillRoundRect(ctx, -h, -h, s, s * 0.22, r, '#c8782f');
      ctx.fillStyle = 'rgba(255,230,120,0.9)';
      ctx.fillRect(-h + s * 0.05, -h + s * 0.2, s * 0.9, s * 0.06);
      drawCircle(ctx, -s * 0.22, s * 0.18, s * 0.09, '#d93b3b');
      drawCircle(ctx, s * 0.05, s * 0.3, s * 0.08, '#d93b3b');
      drawCircle(ctx, -s * 0.28, -s * 0.08, s * 0.06, '#d93b3b');
      drawCircle(ctx, s * 0.3, s * 0.24, s * 0.04, '#2f8f3a');
      eye(ctx, s * 0.18, -s * 0.06, s * 0.14);
      break;
    case 'alien':
      ctx.fillStyle = '#10141f';
      ctx.beginPath();
      ctx.ellipse(s * 0.12, -s * 0.06, s * 0.24, s * 0.17, 0.15, 0, Math.PI * 2);
      ctx.fill();
      drawCircle(ctx, s * 0.2, -s * 0.12, s * 0.06, 'rgba(255,255,255,0.85)');
      ctx.strokeStyle = '#2f6b14';
      ctx.lineWidth = s * 0.05;
      ctx.beginPath();
      ctx.moveTo(s * 0.02, s * 0.26);
      ctx.lineTo(s * 0.24, s * 0.26);
      ctx.stroke();
      break;
    case 'donut': {
      ctx.fillStyle = '#ff7ab6';
      ctx.beginPath();
      ctx.moveTo(-h, -h + r);
      ctx.arcTo(-h, -h, -h + r, -h, r);
      ctx.lineTo(h - r, -h);
      ctx.arcTo(h, -h, h, -h + r, r);
      ctx.lineTo(h, s * 0.05);
      for (let i = 0; i <= 4; i++) {
        const dx = h - (i * s) / 4;
        ctx.quadraticCurveTo(dx - s * 0.06, s * (i % 2 === 0 ? 0.2 : 0.02), dx - s * 0.125, s * 0.06);
      }
      ctx.closePath();
      ctx.fill();
      const colors = ['#ffffff', '#ffd23f', '#5ce1e6', '#7cff6b'];
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = colors[i % colors.length];
        ctx.save();
        ctx.translate((hash(i + 3) - 0.5) * s * 0.8, -h + s * 0.1 + hash(i + 9) * s * 0.4);
        ctx.rotate(hash(i) * 3);
        ctx.fillRect(-s * 0.05, -s * 0.015, s * 0.1, s * 0.03);
        ctx.restore();
      }
      eye(ctx, s * 0.16, s * 0.2, s * 0.11);
      break;
    }
    case 'zombie':
      eye(ctx, -s * 0.02, -s * 0.1, s * 0.13, '#7a1f1f');
      drawCircle(ctx, s * 0.27, -s * 0.06, s * 0.08, '#ffffff');
      drawCircle(ctx, s * 0.29, -s * 0.05, s * 0.035, '#111111');
      ctx.strokeStyle = '#2b3b29';
      ctx.lineWidth = s * 0.04;
      ctx.beginPath();
      ctx.moveTo(-s * 0.15, s * 0.22);
      for (let i = 1; i <= 5; i++) ctx.lineTo(-s * 0.15 + i * s * 0.08, s * (i % 2 === 0 ? 0.22 : 0.17));
      ctx.stroke();
      ctx.lineWidth = s * 0.025;
      ctx.beginPath();
      ctx.moveTo(-h + s * 0.12, -h + s * 0.15);
      ctx.lineTo(-h + s * 0.3, -h + s * 0.32);
      for (let i = 0; i < 3; i++) {
        const k = i / 2;
        const px = -h + s * (0.14 + 0.16 * k);
        const py = -h + s * (0.17 + 0.15 * k);
        ctx.moveTo(px - s * 0.04, py + s * 0.04);
        ctx.lineTo(px + s * 0.04, py - s * 0.04);
      }
      ctx.stroke();
      break;
    case 'fire': {
      const glow = ctx.createLinearGradient(0, -h, 0, h);
      glow.addColorStop(0, 'rgba(255,230,120,0.7)');
      glow.addColorStop(1, 'rgba(255,60,0,0)');
      fillRoundRect(ctx, -h, -h, s, s * 0.6, r, glow);
      eye(ctx, s * 0.16, -s * 0.04, s * 0.15, '#7a1600');
      smile(ctx, s * 0.12, s * 0.24, s * 0.12, '#7a1600');
      break;
    }
    case 'diamond': {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = s * 0.03;
      ctx.beginPath();
      ctx.moveTo(-h, -s * 0.15);
      ctx.lineTo(h, -s * 0.15);
      ctx.moveTo(-s * 0.25, -h);
      ctx.lineTo(-s * 0.1, -s * 0.15);
      ctx.lineTo(0, h);
      ctx.moveTo(s * 0.25, -h);
      ctx.lineTo(s * 0.1, -s * 0.15);
      ctx.lineTo(0, h);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(-h + 2, -s * 0.15);
      ctx.lineTo(-s * 0.1, -s * 0.15);
      ctx.lineTo(0, h - 2);
      ctx.closePath();
      ctx.fill();
      const tw = Math.abs(Math.sin(t * 3));
      ctx.fillStyle = `rgba(255,255,255,${tw})`;
      ctx.fillRect(s * 0.22 - s * 0.12, -s * 0.32 - s * 0.02, s * 0.24, s * 0.04);
      ctx.fillRect(s * 0.22 - s * 0.02, -s * 0.32 - s * 0.12, s * 0.04, s * 0.24);
      break;
    }
    case 'astronaut': {
      fillRoundRect(ctx, -s * 0.34, -s * 0.3, s * 0.72, s * 0.42, s * 0.16, '#cfd8e3');
      const visor = ctx.createLinearGradient(0, -s * 0.26, 0, s * 0.08);
      visor.addColorStop(0, '#2b4a8f');
      visor.addColorStop(1, '#0d1633');
      fillRoundRect(ctx, -s * 0.28, -s * 0.25, s * 0.6, s * 0.32, s * 0.13, visor);
      fillRoundRect(ctx, -s * 0.2, -s * 0.21, s * 0.18, s * 0.07, s * 0.035, 'rgba(255,255,255,0.6)');
      drawCircle(ctx, s * 0.2, -s * 0.05, s * 0.03, 'rgba(255,255,255,0.8)');
      fillRoundRect(ctx, -s * 0.18, s * 0.22, s * 0.16, s * 0.1, s * 0.03, '#ff5d73');
      fillRoundRect(ctx, s * 0.04, s * 0.22, s * 0.16, s * 0.1, s * 0.03, '#4dd8ff');
      break;
    }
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
