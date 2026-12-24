/** Rico, the hero: outfits (shop items) and drawing with an aiming arm. */
import { rgba, shade } from '../../core/color';
import { drawCircle, drawGlow, fillRoundRect } from '../../core/ui';
import { RICO } from './config';
import { dirOf } from './logic';

type Hat = 'quiff' | 'slick' | 'cowboy' | 'tricorn' | 'bubble' | 'robot' | 'fedora' | 'knight' | 'crown' | 'cap' | 'toque' | 'messy' | 'hood';
type Face = 'shades' | 'patch' | 'visor' | 'eyes' | 'grill' | 'goggles';
type Extra = 'scarf' | 'tie' | 'badge' | 'flowers' | 'cape' | 'glow' | 'shine' | 'apron' | 'torn' | 'stripes' | 'none';

export interface Outfit {
  id: string;
  name: string;
  price: number;
  jacket: string;
  pants: string;
  shoes: string;
  skin: string;
  hair: string;
  accent: string;
  hat: Hat;
  face: Face;
  extra: Extra;
  /** Color of the laser sight. */
  laser: string;
}

export const OUTFITS: readonly Outfit[] = [
  { id: 'classic', name: 'Rico', price: 0, jacket: '#1fa39a', pants: '#24304f', shoes: '#1a1a22', skin: '#f2c29a', hair: '#4a2a18', accent: '#ff3b4e', hat: 'quiff', face: 'shades', extra: 'scarf', laser: '#ff2a3a' },
  { id: 'agent', name: 'Agent', price: 40, jacket: '#1b1d24', pants: '#15161c', shoes: '#0c0c10', skin: '#e9b98f', hair: '#111111', accent: '#e8233a', hat: 'slick', face: 'shades', extra: 'tie', laser: '#ff2a3a' },
  { id: 'skater', name: 'Skater', price: 60, jacket: '#ff8a1f', pants: '#3a4a6b', shoes: '#f4f4f4', skin: '#c98d62', hair: '#2b1a10', accent: '#2ee6c5', hat: 'cap', face: 'eyes', extra: 'stripes', laser: '#ff2a3a' },
  { id: 'chef', name: 'Koch', price: 75, jacket: '#f4f4f0', pants: '#2b2b2b', shoes: '#1a1a1a', skin: '#f2c29a', hair: '#7a4a28', accent: '#e23b3b', hat: 'toque', face: 'eyes', extra: 'apron', laser: '#ff2a3a' },
  { id: 'surfer', name: 'Surfer', price: 90, jacket: '#2fb7e8', pants: '#f2c94c', shoes: '#c97b3a', skin: '#d99a6c', hair: '#ffd34d', accent: '#ff6fa8', hat: 'messy', face: 'shades', extra: 'flowers', laser: '#ff2a3a' },
  { id: 'sheriff', name: 'Sheriff', price: 110, jacket: '#8a5a2e', pants: '#3b4a6b', shoes: '#4a2a14', skin: '#e9b98f', hair: '#5a3a1a', accent: '#ffd23f', hat: 'cowboy', face: 'eyes', extra: 'badge', laser: '#ff2a3a' },
  { id: 'pirate', name: 'Pirat', price: 130, jacket: '#b3202d', pants: '#2b2140', shoes: '#1a1010', skin: '#e0a878', hair: '#1a1010', accent: '#ffcc33', hat: 'tricorn', face: 'patch', extra: 'stripes', laser: '#ff2a3a' },
  { id: 'detective', name: 'Detektiv', price: 150, jacket: '#c9a46a', pants: '#4a3a2a', shoes: '#2a1a10', skin: '#f2c29a', hair: '#3a2a1a', accent: '#6b4a2b', hat: 'fedora', face: 'eyes', extra: 'tie', laser: '#ff2a3a' },
  { id: 'astro', name: 'Astronaut', price: 180, jacket: '#eef2f7', pants: '#d5dce5', shoes: '#9aa5b1', skin: '#f2c29a', hair: '#4a2a18', accent: '#ff8a1f', hat: 'bubble', face: 'eyes', extra: 'badge', laser: '#35f0ff' },
  { id: 'robot', name: 'Robo-Rico', price: 210, jacket: '#9aa5b1', pants: '#6b7682', shoes: '#3a424c', skin: '#c4ccd6', hair: '#5a6572', accent: '#c4ff4d', hat: 'robot', face: 'visor', extra: 'glow', laser: '#c4ff4d' },
  { id: 'zombie', name: 'Zombie', price: 230, jacket: '#5b6e8a', pants: '#3b3346', shoes: '#22202a', skin: '#9cc48a', hair: '#3c5a2a', accent: '#c4ff4d', hat: 'messy', face: 'eyes', extra: 'torn', laser: '#8cff4d' },
  { id: 'knight', name: 'Ritter', price: 260, jacket: '#b7c2cc', pants: '#8792a0', shoes: '#5d6874', skin: '#f2c29a', hair: '#4a2a18', accent: '#3f6fff', hat: 'knight', face: 'grill', extra: 'cape', laser: '#ff2a3a' },
  { id: 'ninja', name: 'Schatten', price: 290, jacket: '#2a2440', pants: '#1c182e', shoes: '#0e0c18', skin: '#f2c29a', hair: '#1c182e', accent: '#7cf2ff', hat: 'hood', face: 'goggles', extra: 'scarf', laser: '#7cf2ff' },
  { id: 'royal', name: 'König', price: 330, jacket: '#6a2fb3', pants: '#2b1a4a', shoes: '#1a1030', skin: '#f2c29a', hair: '#8a5a2e', accent: '#ffd23f', hat: 'crown', face: 'eyes', extra: 'cape', laser: '#ffd23f' },
  { id: 'neon', name: 'Neon', price: 380, jacket: '#10131c', pants: '#0b0d14', shoes: '#05060a', skin: '#e9b98f', hair: '#0b0d14', accent: '#35f0ff', hat: 'slick', face: 'visor', extra: 'glow', laser: '#35f0ff' },
  { id: 'gold', name: 'Goldjunge', price: 480, jacket: '#e8b02e', pants: '#b78a1e', shoes: '#6b4f10', skin: '#f2c29a', hair: '#ffe27a', accent: '#fff3b0', hat: 'quiff', face: 'shades', extra: 'shine', laser: '#ffd23f' },
];

export function findOutfit(id: string): Outfit {
  return OUTFITS.find((o) => o.id === id) ?? OUTFITS[0];
}

export interface RicoPose {
  /** Aim angle in degrees. */
  aim: number;
  /** 0..1, kicks the arm back right after a shot. */
  recoil?: number;
  /** Draw scale (1 = game size, about 76 px tall). */
  scale?: number;
}

/** Draws Rico standing with his feet at x/y, the gun arm pointing at pose.aim. */
export function drawRico(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, t: number, pose: RicoPose): void {
  const o = findOutfit(id);
  const s = pose.scale ?? 1;
  const d = dirOf(pose.aim);
  const f = d.x >= 0 ? 1 : -1;
  const recoil = pose.recoil ?? 0;
  const breathe = Math.sin(t * 2.4) * 0.8;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // ---- body (mirrored to face the aim)
  ctx.save();
  ctx.scale(f, 1);
  if (o.extra === 'cape') {
    const sway = Math.sin(t * 2) * 2;
    ctx.fillStyle = shade(o.accent, -0.15);
    ctx.beginPath();
    ctx.moveTo(-8, -50);
    ctx.quadraticCurveTo(-20 + sway, -24, -18 + sway, -6);
    ctx.lineTo(-2, -8);
    ctx.lineTo(4, -50);
    ctx.closePath();
    ctx.fill();
  }
  if (o.extra === 'scarf') {
    const flutter = Math.sin(t * 7) * 3;
    ctx.strokeStyle = o.accent;
    ctx.lineCap = 'round';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-4, -51);
    ctx.quadraticCurveTo(-16, -50 + flutter, -24, -44 - flutter);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-4, -50);
    ctx.quadraticCurveTo(-14, -44 - flutter, -20, -36 + flutter);
    ctx.stroke();
  }
  // back arm
  ctx.strokeStyle = shade(o.jacket, -0.3);
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-5, -45);
  ctx.lineTo(-8, -28 + breathe * 0.5);
  ctx.stroke();
  drawCircle(ctx, -8, -26 + breathe * 0.5, 3.5, o.skin);
  // legs
  fillRoundRect(ctx, -10, -24, 9, 22, 3, shade(o.pants, -0.15));
  fillRoundRect(ctx, 1, -24, 9, 22, 3, o.pants);
  fillRoundRect(ctx, -12, -5, 12, 5, 2.5, o.shoes);
  fillRoundRect(ctx, 0, -5, 13, 5, 2.5, o.shoes);
  fillRoundRect(ctx, 1, -5, 11, 1.5, 1, 'rgba(255,255,255,0.25)');
  // torso
  const tg = ctx.createLinearGradient(-12, 0, 12, 0);
  tg.addColorStop(0, shade(o.jacket, -0.25));
  tg.addColorStop(0.55, shade(o.jacket, 0.12));
  tg.addColorStop(1, shade(o.jacket, -0.15));
  fillRoundRect(ctx, -12, -54 + breathe * 0.3, 24, 34, 8, tg);
  // collar / shirt
  ctx.fillStyle = o.extra === 'apron' ? '#e6e6e0' : o.extra === 'tie' ? '#f4f4f4' : shade(o.jacket, -0.35);
  ctx.beginPath();
  ctx.moveTo(-3, -53);
  ctx.lineTo(7, -53);
  ctx.lineTo(3, -42);
  ctx.closePath();
  ctx.fill();
  switch (o.extra) {
    case 'tie':
      ctx.fillStyle = o.accent;
      ctx.beginPath();
      ctx.moveTo(2, -51);
      ctx.lineTo(5, -51);
      ctx.lineTo(5.5, -36);
      ctx.lineTo(3.5, -33);
      ctx.lineTo(1.5, -36);
      ctx.closePath();
      ctx.fill();
      break;
    case 'badge':
      drawStar(ctx, 6, -42, 4.5, o.accent);
      break;
    case 'flowers':
      for (const [fx, fy] of [
        [-6, -46],
        [5, -38],
        [-3, -30],
        [8, -50],
      ]) {
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          drawCircle(ctx, fx + Math.cos(a) * 2, fy + Math.sin(a) * 2, 1.6, o.accent);
        }
        drawCircle(ctx, fx, fy, 1.2, '#fff3b0');
      }
      break;
    case 'stripes':
      ctx.fillStyle = rgba('#ffffff', 0.5);
      ctx.fillRect(-12, -40, 24, 3);
      ctx.fillStyle = o.accent;
      ctx.fillRect(-12, -35, 24, 2);
      break;
    case 'apron':
      fillRoundRect(ctx, -9, -40, 18, 22, 4, '#ffffff');
      ctx.fillStyle = o.accent;
      ctx.fillRect(-12, -41, 24, 2);
      break;
    case 'torn':
      ctx.fillStyle = shade(o.jacket, -0.45);
      ctx.beginPath();
      ctx.moveTo(-12, -24);
      for (let i = 0; i < 6; i++) ctx.lineTo(-12 + i * 4.8 + 2.4, i % 2 ? -24 : -28);
      ctx.lineTo(12, -24);
      ctx.closePath();
      ctx.fill();
      drawCircle(ctx, -4, -44, 2, o.skin);
      break;
    case 'glow':
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = o.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-8, -52);
      ctx.lineTo(-8, -22);
      ctx.moveTo(8, -52);
      ctx.lineTo(8, -22);
      ctx.moveTo(-9, -36);
      ctx.lineTo(9, -36);
      ctx.moveTo(-6, -20);
      ctx.lineTo(-6, -3);
      ctx.moveTo(6, -20);
      ctx.lineTo(6, -3);
      ctx.stroke();
      ctx.restore();
      break;
    case 'shine': {
      const k = (t * 0.6) % 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,255,220,0.5)';
      ctx.beginPath();
      ctx.moveTo(-14 + k * 30, -56);
      ctx.lineTo(-8 + k * 30, -56);
      ctx.lineTo(-20 + k * 30, -2);
      ctx.lineTo(-26 + k * 30, -2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
    default:
      break;
  }
  // belt
  ctx.fillStyle = shade(o.pants, -0.4);
  ctx.fillRect(-12, -24, 24, 3);
  // head
  drawHead(ctx, o, t);
  ctx.restore();

  // ---- gun arm (true angle)
  const ang = Math.atan2(d.y, d.x);
  ctx.save();
  ctx.translate(0, -RICO.shoulder);
  ctx.rotate(ang);
  ctx.translate(-recoil * 6, 0);
  const flipY = f < 0 ? -1 : 1;
  ctx.scale(1, flipY);
  ctx.strokeStyle = shade(o.jacket, -0.05);
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(16, 0);
  ctx.stroke();
  drawCircle(ctx, 18, 0, 3.8, o.skin);
  // pistol (original chunky design)
  fillRoundRect(ctx, 16, -5, 20, 7, 2, '#2b2f38');
  fillRoundRect(ctx, 17, -5, 18, 2.5, 1, '#5a616e');
  fillRoundRect(ctx, 16, 0, 6, 9, 2, '#1c1f26');
  fillRoundRect(ctx, 33, -4, 4, 5, 1, o.accent);
  ctx.restore();
  ctx.restore();
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function drawHead(ctx: CanvasRenderingContext2D, o: Outfit, t: number): void {
  const hx = 1;
  const hy = -64;
  if (o.hat === 'robot') {
    const g = ctx.createLinearGradient(hx - 11, 0, hx + 11, 0);
    g.addColorStop(0, '#6b7682');
    g.addColorStop(0.5, '#d5dce5');
    g.addColorStop(1, '#6b7682');
    fillRoundRect(ctx, hx - 11, hy - 11, 22, 22, 5, g);
    ctx.strokeStyle = '#3a424c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hx, hy - 11);
    ctx.lineTo(hx, hy - 19);
    ctx.stroke();
    const blink = 0.6 + 0.4 * Math.sin(t * 5);
    drawCircle(ctx, hx, hy - 20, 2.5, rgba(o.accent, blink));
    drawGlow(ctx, hx, hy - 20, 8, rgba(o.accent, 0.6 * blink));
  } else {
    drawCircle(ctx, hx, hy, 11.5, o.skin);
    drawCircle(ctx, hx + 9, hy + 2, 2.5, o.skin);
    drawCircle(ctx, hx - 6, hy + 1, 2.6, shade(o.skin, -0.12));
  }
  // face
  switch (o.face) {
    case 'shades':
      fillRoundRect(ctx, hx + 1, hy - 3, 11, 5, 2, '#14141c');
      fillRoundRect(ctx, hx - 4, hy - 2.5, 6, 1.5, 0.8, '#14141c');
      fillRoundRect(ctx, hx + 3, hy - 2.5, 4, 1.2, 0.6, 'rgba(255,255,255,0.5)');
      break;
    case 'patch':
      drawCircle(ctx, hx + 7, hy - 1, 2, '#1a1a22');
      ctx.strokeStyle = '#1a1a22';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(hx - 9, hy - 7);
      ctx.lineTo(hx + 11, hy + 1);
      ctx.stroke();
      fillRoundRect(ctx, hx + 1, hy - 4, 6, 6, 2.5, '#1a1a22');
      break;
    case 'visor': {
      fillRoundRect(ctx, hx - 2, hy - 4, 14, 6, 3, '#0b0d14');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      fillRoundRect(ctx, hx - 1, hy - 3, 12, 3, 1.5, o.accent);
      ctx.restore();
      break;
    }
    case 'grill':
      break;
    case 'goggles':
      fillRoundRect(ctx, hx - 2, hy - 4, 14, 6, 3, '#1c182e');
      drawCircle(ctx, hx + 8, hy - 1, 2.4, o.accent);
      break;
    default:
      drawCircle(ctx, hx + 6, hy - 1, 1.8, '#1a1a22');
      drawCircle(ctx, hx + 6.6, hy - 1.6, 0.6, '#ffffff');
      ctx.strokeStyle = shade(o.hair, -0.2);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(hx + 3, hy - 5);
      ctx.lineTo(hx + 9, hy - 5.5);
      ctx.stroke();
  }
  if (o.hat !== 'robot' && o.hat !== 'knight' && o.hat !== 'hood') {
    // confident smirk
    ctx.strokeStyle = '#6b2a20';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx + 4, hy + 6);
    ctx.quadraticCurveTo(hx + 7, hy + 7, hx + 10, hy + 4.5);
    ctx.stroke();
  }
  // hair and hats
  const hair = o.hair;
  switch (o.hat) {
    case 'quiff':
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.moveTo(hx - 12, hy - 1);
      ctx.quadraticCurveTo(hx - 13, hy - 13, hx - 2, hy - 14);
      ctx.quadraticCurveTo(hx + 10, hy - 20, hx + 15, hy - 11);
      ctx.quadraticCurveTo(hx + 8, hy - 11, hx + 4, hy - 8);
      ctx.quadraticCurveTo(hx - 4, hy - 6, hx - 6, hy - 1);
      ctx.closePath();
      ctx.fill();
      fillRoundRect(ctx, hx + 1, hy - 16, 8, 2, 1, rgba('#ffffff', 0.25));
      break;
    case 'slick':
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.arc(hx, hy - 1, 12, Math.PI * 1.02, Math.PI * 1.95);
      ctx.lineTo(hx + 6, hy - 7);
      ctx.lineTo(hx - 8, hy - 4);
      ctx.closePath();
      ctx.fill();
      fillRoundRect(ctx, hx - 4, hy - 12, 9, 1.5, 1, rgba('#ffffff', 0.3));
      break;
    case 'messy':
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (1.05 + i * 0.13);
        drawCircle(ctx, hx + Math.cos(a) * 10, hy - 2 + Math.sin(a) * 10, 4.5, i % 2 ? hair : shade(hair, -0.12));
      }
      break;
    case 'cap':
      ctx.fillStyle = o.accent;
      ctx.beginPath();
      ctx.arc(hx, hy - 3, 12, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      fillRoundRect(ctx, hx - 20, hy - 5, 12, 4, 2, shade(o.accent, -0.25));
      drawCircle(ctx, hx, hy - 14, 2, shade(o.accent, -0.3));
      break;
    case 'toque':
      fillRoundRect(ctx, hx - 10, hy - 14, 20, 7, 2, '#ffffff');
      drawCircle(ctx, hx - 6, hy - 19, 6, '#ffffff');
      drawCircle(ctx, hx + 2, hy - 22, 7, '#ffffff');
      drawCircle(ctx, hx + 8, hy - 18, 5.5, '#f0f0ea');
      break;
    case 'cowboy':
      fillRoundRect(ctx, hx - 19, hy - 10, 38, 4, 2, shade(o.jacket, -0.3));
      fillRoundRect(ctx, hx - 10, hy - 22, 20, 14, 5, shade(o.jacket, -0.2));
      ctx.fillStyle = o.accent;
      ctx.fillRect(hx - 10, hy - 12, 20, 2);
      break;
    case 'tricorn':
      ctx.fillStyle = '#1a1010';
      ctx.beginPath();
      ctx.moveTo(hx - 18, hy - 8);
      ctx.quadraticCurveTo(hx, hy - 30, hx + 18, hy - 8);
      ctx.quadraticCurveTo(hx, hy - 14, hx - 18, hy - 8);
      ctx.fill();
      ctx.strokeStyle = o.accent;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      break;
    case 'fedora':
      fillRoundRect(ctx, hx - 16, hy - 10, 32, 4, 2, '#5a4030');
      fillRoundRect(ctx, hx - 10, hy - 20, 20, 12, 4, '#6b4a35');
      ctx.fillStyle = '#2a1a10';
      ctx.fillRect(hx - 10, hy - 12, 20, 2.5);
      break;
    case 'crown':
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.arc(hx, hy - 2, 12, Math.PI, Math.PI * 1.9);
      ctx.fill();
      ctx.fillStyle = o.accent;
      ctx.beginPath();
      ctx.moveTo(hx - 10, hy - 10);
      ctx.lineTo(hx - 11, hy - 22);
      ctx.lineTo(hx - 5, hy - 15);
      ctx.lineTo(hx, hy - 24);
      ctx.lineTo(hx + 5, hy - 15);
      ctx.lineTo(hx + 11, hy - 22);
      ctx.lineTo(hx + 10, hy - 10);
      ctx.closePath();
      ctx.fill();
      drawCircle(ctx, hx, hy - 14, 1.8, '#ff3b4e');
      break;
    case 'bubble': {
      ctx.save();
      ctx.strokeStyle = 'rgba(220,240,255,0.9)';
      ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(170,220,255,0.22)';
      ctx.beginPath();
      ctx.arc(hx, hy, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(hx - 6, hy - 8, 5, 2.5, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      fillRoundRect(ctx, hx - 10, hy + 13, 20, 4, 2, o.accent);
      break;
    }
    case 'knight': {
      const g = ctx.createLinearGradient(hx - 13, 0, hx + 13, 0);
      g.addColorStop(0, '#6d7884');
      g.addColorStop(0.5, '#eef3f8');
      g.addColorStop(1, '#6d7884');
      fillRoundRect(ctx, hx - 13, hy - 14, 26, 27, 10, g);
      ctx.fillStyle = '#1a1f26';
      for (let i = 0; i < 3; i++) ctx.fillRect(hx + 2, hy - 4 + i * 4, 11, 1.8);
      ctx.strokeStyle = o.accent;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      const sway = Math.sin(t * 3) * 2;
      ctx.beginPath();
      ctx.moveTo(hx - 2, hy - 14);
      ctx.quadraticCurveTo(hx - 8, hy - 26, hx - 18 + sway, hy - 22);
      ctx.stroke();
      break;
    }
    case 'hood':
      ctx.fillStyle = o.jacket;
      ctx.beginPath();
      ctx.arc(hx, hy, 13, Math.PI * 0.75, Math.PI * 2.25);
      ctx.closePath();
      ctx.fill();
      fillRoundRect(ctx, hx - 2, hy - 6, 14, 10, 4, o.skin);
      fillRoundRect(ctx, hx - 2, hy - 4, 14, 6, 3, '#1c182e');
      drawCircle(ctx, hx + 8, hy - 1, 2.2, o.accent);
      drawGlow(ctx, hx + 8, hy - 1, 7, rgba(o.accent, 0.5));
      break;
    default:
      break;
  }
}
