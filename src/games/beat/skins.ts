/** Beat Rush player designs: rounded cubes with faces, plus the matching jet. */
import { shade } from '../../core/color';
import { hash } from '../../core/math';
import { drawCircle, drawGlow, fillRoundRect, roundRect } from '../../core/ui';
import { INK, eye, line, mouth, star, type Skin } from './skinParts';
import { PLUS_ART, PLUS_SKINS, drawPlusArrow, drawPlusAura, drawPlusFigure, drawPlusJetHull, plusFeathers } from './skinsPlus';

export type { Skin } from './skinParts';

export const SKINS: Skin[] = [
  { id: 'classic', name: 'Beaty', price: 0, color: '#ff3fa4', color2: '#3ff0ff' },
  { id: 'lime', name: 'Limo', price: 5, color: '#9dff3d', color2: '#2f8f1a' },
  { id: 'frost', name: 'Frosti', price: 8, color: '#8fe9ff', color2: '#ffffff' },
  { id: 'magma', name: 'Magma', price: 10, color: '#ff5a1f', color2: '#ffd23f' },
  { id: 'speaker', name: 'Bassbox', price: 12, color: '#2b2f3a', color2: '#3ff0ff' },
  { id: 'kitty', name: 'Miezi', price: 14, color: '#ffb3d9', color2: '#ff6fae' },
  { id: 'ghost', name: 'Geisti', price: 16, color: '#e9f0ff', color2: '#a8b8ff' },
  { id: 'shades', name: 'Coolio', price: 18, color: '#ffd23f', color2: '#1a1a2e' },
  { id: 'neon', name: 'Neon', price: 20, color: '#12082a', color2: '#ff4fd8' },
  { id: 'melon', name: 'Melone', price: 22, color: '#ff4d6d', color2: '#3ddc84' },
  { id: 'byte', name: 'Byte', price: 24, color: '#9aa5b1', color2: '#ff4f4f' },
  { id: 'cyclops', name: 'Zyklop', price: 26, color: '#8b5cf6', color2: '#f5d0fe' },
  { id: 'cosmo', name: 'Kosmo', price: 28, color: '#1b1045', color2: '#8be9ff' },
  { id: 'rainbow', name: 'Regenbogen', price: 30, color: '#ff5d5d', color2: '#5dd5ff' },
  { id: 'pumpkin', name: 'Kürbis', price: 35, color: '#ff8c1a', color2: '#3a2a10' },
  { id: 'royal', name: 'Majestät', price: 40, color: '#7c3aed', color2: '#ffd23f' },
  // the big update: 25 more designs, 50 to 700 coins (drawn in skinsPlus.ts)
  ...PLUS_SKINS,
];

export function findSkin(id: string): Skin {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}

/**
 * Draws a design centered at x/y.
 * stretch > 0 stretches (jump), < 0 squashes (landing). pulse 0..1 = beat of the music.
 * aura = false leaves out the glow and particles of the expensive designs (e.g. for the jet pilot).
 */
export function drawSkin(
  ctx: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number,
  size: number,
  rot = 0,
  t = 0,
  stretch = 0,
  pulse = 0,
  aura = true,
): void {
  const skin = findSkin(id);
  const art = PLUS_ART[skin.id];
  if (art) {
    ctx.save();
    ctx.translate(x, y);
    drawPlusFigure(ctx, skin, art, size, rot, t, stretch, pulse, aura);
    ctx.restore();
    return;
  }
  const s = size;
  const h = s / 2;
  const r = s * 0.24;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (stretch !== 0) ctx.scale(1 - stretch * 0.2, 1 + stretch * 0.24);

  // behind the body
  if (skin.id === 'kitty') {
    for (const dx of [-1, 1]) {
      ctx.fillStyle = skin.color;
      ctx.beginPath();
      ctx.moveTo(dx * s * 0.42, -h + s * 0.12);
      ctx.lineTo(dx * s * 0.34, -h - s * 0.26);
      ctx.lineTo(dx * s * 0.06, -h + s * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.color2;
      ctx.beginPath();
      ctx.moveTo(dx * s * 0.34, -h + s * 0.06);
      ctx.lineTo(dx * s * 0.31, -h - s * 0.14);
      ctx.lineTo(dx * s * 0.16, -h + s * 0.02);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (skin.id === 'pumpkin') {
    line(ctx, [0, -h + 2, s * 0.06, -h - s * 0.16, s * 0.16, -h - s * 0.2], '#3f7a1f', s * 0.1);
  }
  if (skin.id === 'cyclops') {
    ctx.fillStyle = skin.color2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, -h + 2);
    ctx.quadraticCurveTo(s * 0.02, -h - s * 0.3, s * 0.12, -h + 2);
    ctx.closePath();
    ctx.fill();
  }
  if (skin.id === 'neon') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.35 + pulse * 0.4;
    fillRoundRect(ctx, -h - s * 0.12, -h - s * 0.12, s * 1.24, s * 1.24, r * 1.4, skin.color2);
    ctx.restore();
  }

  // body
  if (skin.id === 'ghost') ctx.globalAlpha *= 0.88;
  fillRoundRect(ctx, -h, -h, s, s, r, shade(skin.color, -0.35));
  const body = ctx.createLinearGradient(0, -h, 0, h);
  if (skin.id === 'rainbow') {
    const hue = (t * 60) % 360;
    for (let i = 0; i < 6; i++) body.addColorStop(i / 5, `hsl(${(hue + i * 60) % 360}, 90%, 62%)`);
  } else if (skin.id === 'cosmo') {
    body.addColorStop(0, '#3b1f8f');
    body.addColorStop(0.6, skin.color);
    body.addColorStop(1, '#0b0620');
  } else {
    body.addColorStop(0, shade(skin.color, 0.22));
    body.addColorStop(1, skin.color);
  }
  fillRoundRect(ctx, -h, -h, s, s * 0.9, r, body);
  // sheen
  fillRoundRect(ctx, -h + s * 0.1, -h + s * 0.07, s * 0.36, s * 0.12, s * 0.06, 'rgba(255,255,255,0.32)');

  switch (skin.id) {
    case 'classic': {
      // headphones
      ctx.strokeStyle = skin.color2;
      ctx.lineWidth = s * 0.09;
      ctx.beginPath();
      ctx.arc(0, -h + s * 0.12, s * 0.5, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      for (const dx of [-1, 1]) {
        fillRoundRect(ctx, dx * h - s * 0.1, -s * 0.2, s * 0.2, s * 0.34, s * 0.08, shade(skin.color2, -0.25));
        fillRoundRect(ctx, dx * h - s * 0.07, -s * 0.17, s * 0.14, s * 0.12, s * 0.05, 'rgba(255,255,255,0.45)');
      }
      eye(ctx, -s * 0.12, -s * 0.06, s * 0.13);
      eye(ctx, s * 0.18, -s * 0.06, s * 0.13);
      mouth(ctx, s * 0.03, s * 0.24, s * 0.13);
      break;
    }
    case 'lime':
      for (const dx of [-0.14, 0.18]) {
        drawCircle(ctx, s * dx, -s * 0.04, s * 0.12, '#ffffff');
        fillRoundRect(ctx, s * dx - s * 0.13, -s * 0.18, s * 0.26, s * 0.13, 2, shade(skin.color, -0.05));
        drawCircle(ctx, s * dx + s * 0.03, -s * 0.0, s * 0.06, INK);
      }
      mouth(ctx, s * 0.02, s * 0.22, s * 0.09);
      break;
    case 'frost': {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-h, -h + r);
      ctx.arcTo(-h, -h, -h + r, -h, r);
      ctx.lineTo(h - r, -h);
      ctx.arcTo(h, -h, h, -h + r, r);
      for (let i = 0; i <= 5; i++) ctx.lineTo(h - (i * s) / 5, -h + s * (i % 2 === 0 ? 0.24 : 0.14));
      ctx.closePath();
      ctx.fill();
      eye(ctx, -s * 0.13, s * 0.02, s * 0.11);
      eye(ctx, s * 0.17, s * 0.02, s * 0.11);
      drawCircle(ctx, -s * 0.28, s * 0.2, s * 0.07, 'rgba(80,160,255,0.45)');
      drawCircle(ctx, s * 0.32, s * 0.2, s * 0.07, 'rgba(80,160,255,0.45)');
      mouth(ctx, s * 0.02, s * 0.28, s * 0.08);
      break;
    }
    case 'magma': {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = 0.6 + 0.4 * Math.sin(t * 6);
      line(ctx, [-h + 3, s * 0.28, -s * 0.2, s * 0.18, -s * 0.05, s * 0.36], `rgba(255,210,63,${glow})`, s * 0.05);
      line(ctx, [h - 3, -s * 0.3, s * 0.25, -s * 0.38, s * 0.1, -h + 2], `rgba(255,210,63,${glow})`, s * 0.05);
      ctx.restore();
      line(ctx, [-s * 0.26, -s * 0.2, -s * 0.04, -s * 0.12], INK, s * 0.07);
      line(ctx, [s * 0.32, -s * 0.2, s * 0.1, -s * 0.12], INK, s * 0.07);
      eye(ctx, -s * 0.13, -s * 0.02, s * 0.1);
      eye(ctx, s * 0.19, -s * 0.02, s * 0.1);
      line(ctx, [-s * 0.08, s * 0.24, s * 0.18, s * 0.24], INK, s * 0.07);
      break;
    }
    case 'speaker': {
      const k = 1 + pulse * 0.18;
      drawCircle(ctx, 0, s * 0.04, s * 0.34, '#11141b');
      drawCircle(ctx, 0, s * 0.04, s * 0.27 * k, shade(skin.color, 0.25));
      drawCircle(ctx, 0, s * 0.04, s * 0.17 * k, '#11141b');
      drawCircle(ctx, 0, s * 0.04, s * 0.08 * k, skin.color2);
      drawCircle(ctx, -s * 0.32, -s * 0.32, s * 0.05, skin.color2);
      drawCircle(ctx, s * 0.32, -s * 0.32, s * 0.05, skin.color2);
      break;
    }
    case 'kitty':
      eye(ctx, -s * 0.14, -s * 0.06, s * 0.12, 0.2);
      eye(ctx, s * 0.16, -s * 0.06, s * 0.12, 0.2);
      drawCircle(ctx, s * 0.01, s * 0.1, s * 0.04, skin.color2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = s * 0.04;
      ctx.beginPath();
      ctx.arc(-s * 0.04, s * 0.16, s * 0.05, 0, Math.PI);
      ctx.arc(s * 0.06, s * 0.16, s * 0.05, 0, Math.PI);
      ctx.stroke();
      line(ctx, [-h + 2, s * 0.1, -s * 0.24, s * 0.12], 'rgba(26,26,46,0.6)', s * 0.025);
      line(ctx, [h - 2, s * 0.1, s * 0.26, s * 0.12], 'rgba(26,26,46,0.6)', s * 0.025);
      break;
    case 'ghost':
      for (let i = 0; i < 4; i++) drawCircle(ctx, -h + s * 0.125 + i * s * 0.25, h - s * 0.06, s * 0.13, shade(skin.color, -0.35));
      drawCircle(ctx, -s * 0.14, -s * 0.06, s * 0.09, INK);
      drawCircle(ctx, s * 0.16, -s * 0.06, s * 0.09, INK);
      drawCircle(ctx, -s * 0.12, -s * 0.09, s * 0.03, '#ffffff');
      drawCircle(ctx, s * 0.18, -s * 0.09, s * 0.03, '#ffffff');
      drawCircle(ctx, s * 0.02, s * 0.18, s * 0.07 + Math.sin(t * 5) * s * 0.015, INK);
      break;
    case 'shades': {
      fillRoundRect(ctx, -s * 0.36, -s * 0.16, s * 0.32, s * 0.2, s * 0.08, INK);
      fillRoundRect(ctx, s * 0.04, -s * 0.16, s * 0.32, s * 0.2, s * 0.08, INK);
      line(ctx, [-s * 0.06, -s * 0.1, s * 0.06, -s * 0.1], INK, s * 0.05);
      line(ctx, [-s * 0.3, -s * 0.12, -s * 0.2, -s * 0.12], 'rgba(255,255,255,0.7)', s * 0.035);
      line(ctx, [s * 0.1, -s * 0.12, s * 0.2, -s * 0.12], 'rgba(255,255,255,0.7)', s * 0.035);
      mouth(ctx, s * 0.06, s * 0.26, s * 0.12);
      break;
    }
    case 'neon': {
      ctx.strokeStyle = skin.color2;
      ctx.lineWidth = s * 0.06;
      roundRect(ctx, -h + s * 0.05, -h + s * 0.05, s * 0.9, s * 0.9, r * 0.8);
      ctx.stroke();
      fillRoundRect(ctx, -s * 0.3, -s * 0.12, s * 0.6, s * 0.14, s * 0.07, skin.color2);
      fillRoundRect(ctx, -s * 0.22, -s * 0.1, s * 0.2, s * 0.05, s * 0.03, 'rgba(255,255,255,0.8)');
      line(ctx, [-s * 0.12, s * 0.22, s * 0.16, s * 0.22], skin.color2, s * 0.06);
      break;
    }
    case 'melon': {
      ctx.strokeStyle = skin.color2;
      ctx.lineWidth = s * 0.1;
      roundRect(ctx, -h + s * 0.05, -h + s * 0.05, s * 0.9, s * 0.9, r * 0.8);
      ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const sx = -s * 0.26 + hash(i * 3 + 1) * s * 0.52;
        const sy = s * 0.12 + hash(i * 3 + 2) * s * 0.18;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(0.4);
        fillRoundRect(ctx, -s * 0.025, -s * 0.045, s * 0.05, s * 0.09, s * 0.025, INK);
        ctx.restore();
      }
      eye(ctx, -s * 0.12, -s * 0.12, s * 0.1);
      eye(ctx, s * 0.16, -s * 0.12, s * 0.1);
      break;
    }
    case 'byte': {
      fillRoundRect(ctx, -s * 0.34, -s * 0.28, s * 0.68, s * 0.5, s * 0.1, '#1b2430');
      const blink = Math.sin(t * 2.3) > 0.95;
      const px = s * 0.07;
      for (const dx of [-0.2, 0.08]) {
        if (blink) fillRoundRect(ctx, s * dx, -s * 0.08, px * 2, px * 0.6, 1, skin.color2);
        else fillRoundRect(ctx, s * dx, -s * 0.16, px * 2, px * 2, 1, skin.color2);
      }
      for (let i = 0; i < 4; i++) fillRoundRect(ctx, -s * 0.16 + i * px * 1.2, s * 0.08, px, px * (i % 2 ? 0.6 : 1), 1, '#7cffb2');
      drawCircle(ctx, -s * 0.38, s * 0.34, s * 0.04, shade(skin.color, -0.3));
      drawCircle(ctx, s * 0.38, s * 0.34, s * 0.04, shade(skin.color, -0.3));
      break;
    }
    case 'cyclops': {
      const look = Math.sin(t * 1.7) * 0.3;
      drawCircle(ctx, s * 0.02, -s * 0.04, s * 0.22, '#ffffff');
      drawCircle(ctx, s * 0.02 + s * 0.08 + look * s * 0.06, -s * 0.04, s * 0.12, INK);
      drawCircle(ctx, s * 0.1 + look * s * 0.06, -s * 0.09, s * 0.04, '#ffffff');
      mouth(ctx, s * 0.02, s * 0.32, s * 0.12);
      break;
    }
    case 'cosmo': {
      for (let i = 0; i < 6; i++) {
        const a = 0.4 + 0.6 * Math.abs(Math.sin(t * (1.2 + hash(i) * 2) + i));
        star(ctx, -s * 0.36 + hash(i * 5 + 1) * s * 0.72, -s * 0.36 + hash(i * 5 + 2) * s * 0.7, s * (0.04 + hash(i) * 0.04), `rgba(220,245,255,${a})`);
      }
      eye(ctx, -s * 0.12, -s * 0.02, s * 0.11);
      eye(ctx, s * 0.18, -s * 0.02, s * 0.11);
      mouth(ctx, s * 0.03, s * 0.25, s * 0.1, skin.color2);
      break;
    }
    case 'rainbow':
      eye(ctx, -s * 0.12, -s * 0.06, s * 0.12);
      eye(ctx, s * 0.18, -s * 0.06, s * 0.12);
      mouth(ctx, s * 0.03, s * 0.24, s * 0.13);
      break;
    case 'pumpkin': {
      line(ctx, [-s * 0.18, -h + 3, -s * 0.22, h - 4], 'rgba(0,0,0,0.12)', s * 0.04);
      line(ctx, [s * 0.18, -h + 3, s * 0.22, h - 4], 'rgba(0,0,0,0.12)', s * 0.04);
      ctx.fillStyle = skin.color2;
      for (const dx of [-0.16, 0.18]) {
        ctx.beginPath();
        ctx.moveTo(s * dx, -s * 0.2);
        ctx.lineTo(s * (dx + 0.1), -s * 0.02);
        ctx.lineTo(s * (dx - 0.1), -s * 0.02);
        ctx.closePath();
        ctx.fill();
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.25 + pulse * 0.5;
      drawCircle(ctx, -s * 0.16, -s * 0.08, s * 0.06, '#ffd23f');
      drawCircle(ctx, s * 0.18, -s * 0.08, s * 0.06, '#ffd23f');
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(-s * 0.26, s * 0.14);
      for (let i = 0; i <= 6; i++) ctx.lineTo(-s * 0.26 + (i * s * 0.52) / 6, s * (i % 2 === 0 ? 0.14 : 0.26));
      ctx.lineTo(s * 0.26, s * 0.3);
      ctx.lineTo(-s * 0.26, s * 0.3);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'royal': {
      ctx.fillStyle = skin.color2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, -h + s * 0.04);
      ctx.lineTo(-s * 0.3, -h - s * 0.2);
      ctx.lineTo(-s * 0.15, -h - s * 0.06);
      ctx.lineTo(0, -h - s * 0.26);
      ctx.lineTo(s * 0.15, -h - s * 0.06);
      ctx.lineTo(s * 0.3, -h - s * 0.2);
      ctx.lineTo(s * 0.3, -h + s * 0.04);
      ctx.closePath();
      ctx.fill();
      drawCircle(ctx, 0, -h - s * 0.1, s * 0.04, '#ff4d6d');
      eye(ctx, -s * 0.13, -s * 0.02, s * 0.11);
      eye(ctx, s * 0.17, -s * 0.02, s * 0.11);
      drawCircle(ctx, -s * 0.3, s * 0.16, s * 0.07, 'rgba(255,120,170,0.5)');
      drawCircle(ctx, s * 0.32, s * 0.16, s * 0.07, 'rgba(255,120,170,0.5)');
      mouth(ctx, s * 0.02, s * 0.26, s * 0.1);
      fillRoundRect(ctx, -h, h - s * 0.14, s, s * 0.08, 2, skin.color2);
      break;
    }
  }
  ctx.restore();
}

/** The jet for flying parts: a small craft in the design's colors with the cube as pilot. */
export function drawJet(
  ctx: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number,
  size: number,
  rot = 0,
  t = 0,
  thrust = 1,
  pulse = 0,
): void {
  const skin = findSkin(id);
  const art = PLUS_ART[skin.id];
  const s = size;
  ctx.save();
  ctx.translate(x, y);
  if (art) drawPlusAura(ctx, art, s * 0.55, t, pulse, false);
  ctx.rotate(rot);

  // flame
  const f = s * (0.35 + 0.35 * thrust + Math.sin(t * 40) * 0.06);
  const flame = ctx.createLinearGradient(-s * 0.55, 0, -s * 0.55 - f, 0);
  flame.addColorStop(0, '#ffffff');
  flame.addColorStop(0.3, skin.color2);
  flame.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.14);
  ctx.quadraticCurveTo(-s * 0.55 - f, 0, -s * 0.5, s * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // pilot (small cube) sits in the cockpit
  drawSkin(ctx, id, s * 0.05, -s * 0.22, s * 0.56, 0, t, 0, pulse, false);
  if (art) {
    drawPlusJetHull(ctx, skin, art, s, t, pulse);
    ctx.rotate(-rot);
    drawPlusAura(ctx, art, s * 0.55, t, pulse, true);
    ctx.restore();
    return;
  }

  // hull
  const hull = skin.id === 'rainbow' ? `hsl(${(t * 60) % 360}, 85%, 60%)` : skin.color2;
  const dark = skin.id === 'rainbow' ? '#333344' : shade(hull, -0.4);
  // tail fin
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-s * 0.48, -s * 0.02);
  ctx.lineTo(-s * 0.62, -s * 0.36);
  ctx.lineTo(-s * 0.3, -s * 0.06);
  ctx.closePath();
  ctx.fill();
  const g = ctx.createLinearGradient(0, -s * 0.1, 0, s * 0.3);
  g.addColorStop(0, skin.id === 'rainbow' ? hull : shade(hull, 0.3));
  g.addColorStop(1, skin.id === 'rainbow' ? hull : shade(hull, -0.15));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-s * 0.52, -s * 0.06);
  ctx.lineTo(s * 0.34, -s * 0.06);
  ctx.quadraticCurveTo(s * 0.66, s * 0.02, s * 0.34, s * 0.28);
  ctx.lineTo(-s * 0.46, s * 0.28);
  ctx.quadraticCurveTo(-s * 0.6, s * 0.1, -s * 0.52, -s * 0.06);
  ctx.closePath();
  ctx.fill();
  // stripe and highlight
  fillRoundRect(ctx, -s * 0.4, s * 0.08, s * 0.72, s * 0.06, s * 0.03, skin.color);
  fillRoundRect(ctx, -s * 0.3, -s * 0.03, s * 0.5, s * 0.05, s * 0.025, 'rgba(255,255,255,0.45)');
  ctx.restore();
}

/** The arrow ("Pfeil"): a slim dart in the design's colors, pointing where it flies. */
export function drawArrowShip(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, size: number, rot = 0, t = 0, pulse = 0): void {
  const skin = findSkin(id);
  const art = PLUS_ART[skin.id];
  const s = size;
  const main = skin.id === 'rainbow' ? `hsl(${(t * 90) % 360}, 90%, 62%)` : skin.color;
  ctx.save();
  ctx.translate(x, y);
  if (art) {
    drawPlusAura(ctx, art, s * 0.5, t, pulse, false);
    ctx.save();
    ctx.rotate(rot);
    drawPlusArrow(ctx, skin, art, s, t, pulse);
    ctx.restore();
    drawPlusAura(ctx, art, s * 0.5, t, pulse, true);
    ctx.restore();
    return;
  }
  ctx.rotate(rot);
  // outer dart
  ctx.fillStyle = shade(skin.color2, -0.35);
  ctx.beginPath();
  ctx.moveTo(s * 0.62, 0);
  ctx.lineTo(-s * 0.46, -s * 0.42);
  ctx.lineTo(-s * 0.22, 0);
  ctx.lineTo(-s * 0.46, s * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(s * 0.52, 0);
  ctx.lineTo(-s * 0.38, -s * 0.33);
  ctx.lineTo(-s * 0.18, 0);
  ctx.lineTo(-s * 0.38, s * 0.33);
  ctx.closePath();
  ctx.fill();
  // glossy upper half and a glowing core
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(s * 0.5, -1);
  ctx.lineTo(-s * 0.36, -s * 0.3);
  ctx.lineTo(-s * 0.2, -1);
  ctx.closePath();
  ctx.fill();
  drawCircle(ctx, s * 0.06, 0, s * 0.11 + pulse * s * 0.03, skin.color2);
  drawCircle(ctx, s * 0.06, 0, s * 0.05, '#ffffff');
  ctx.restore();
}

/** The ball ("Kugel"): the cube design rolled into a round shell. rot = rolling angle. */
export function drawBall(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, size: number, rot = 0, t = 0, pulse = 0): void {
  const skin = findSkin(id);
  const art = PLUS_ART[skin.id];
  const r = size / 2;
  ctx.save();
  ctx.translate(x, y);
  if (art) drawPlusAura(ctx, art, r, t, pulse, false);
  // shell
  drawCircle(ctx, 0, 0, r + 2, shade(skin.color2, -0.45));
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  drawSkin(ctx, id, 0, 0, size * 1.02, rot, t, 0, pulse, false);
  // spokes on the rim turn with the ball
  ctx.rotate(rot);
  ctx.strokeStyle = skin.color2;
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.5, a, a + 0.7);
    ctx.stroke();
  }
  ctx.restore();
  // shine
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.35, -r * 0.42, r * 0.38, r * 0.2, -0.5, 0, Math.PI * 2);
  ctx.fill();
  if (art) drawPlusAura(ctx, art, r, t, pulse, true);
  ctx.restore();
}

/** Wings ("Flügel"): the cube with two feathered wings. flap = 0..1 wing position (1 = just beat down). */
export function drawWings(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, size: number, rot = 0, t = 0, flap = 0, pulse = 0): void {
  const skin = findSkin(id);
  const art = PLUS_ART[skin.id];
  const feathers = plusFeathers(skin, art);
  const s = size;
  ctx.save();
  ctx.translate(x, y);
  if (art) drawPlusAura(ctx, art, s * 0.5, t, pulse, false);
  ctx.save();
  ctx.rotate(rot);
  const lift = -0.9 + flap * 1.5;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(-s * 0.05, -s * 0.05);
    ctx.scale(1, side === -1 ? 1 : 0.75);
    ctx.rotate(lift * (side === -1 ? 1 : 0.8));
    ctx.globalAlpha = side === 1 ? 0.75 : 1;
    if (art?.wingGlow) drawGlow(ctx, -s * 0.45, -s * 0.25, s * 0.55, art.wingGlow, 0.5 + pulse * 0.3);
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = feathers[k];
      ctx.beginPath();
      ctx.ellipse(-s * (0.35 + k * 0.12), -s * (0.2 + k * 0.05), s * (0.42 - k * 0.08), s * 0.12, -0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  drawSkin(ctx, id, 0, 0, s * 0.8, 0, t, 0, pulse, false);
  ctx.restore();
  if (art) drawPlusAura(ctx, art, s * 0.5, t, pulse, true);
  ctx.restore();
}
