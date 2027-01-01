/**
 * Niesel, the hero of Nose Up: a round bean creature with big goofy eyes, a striped scarf,
 * sneakers and a long, bendy nose with two big nostrils that sneezes bubbles. 18 looks for the
 * shop. Pure drawing: looks never change the rules.
 */
import { drawCircle, fillRoundRect } from '../../core/ui';

export type Accessory =
  | 'none'
  | 'sprout'
  | 'strawberry'
  | 'penguin'
  | 'pirate'
  | 'chef'
  | 'wizard'
  | 'ninja'
  | 'robot'
  | 'astro'
  | 'dino'
  | 'vampire'
  | 'unicorn'
  | 'punk'
  | 'king'
  | 'ghost'
  | 'lava'
  | 'galaxy';

export interface Skin {
  id: string;
  name: string;
  price: number;
  body: string;
  bodyDark: string;
  belly: string;
  nose: string;
  noseDark: string;
  scarf: string;
  shoes: string;
  acc: Accessory;
  /** Colour of the sneeze bubbles. */
  shot: string;
  /** Soft glow around the hero (expensive looks). */
  glow?: string;
}

export const SKINS: readonly Skin[] = [
  { id: 'classic', name: 'Niesel', price: 0, body: '#ffa53d', bodyDark: '#e0641f', belly: '#ffe0a8', nose: '#ff7fa8', noseDark: '#d9457a', scarf: '#ff3b5c', shoes: '#6b4cff', acc: 'none', shot: '#9ff3ff' },
  { id: 'mint', name: 'Minzi', price: 80, body: '#6ff0d0', bodyDark: '#1fae99', belly: '#e0fff6', nose: '#ff8fb8', noseDark: '#d9508a', scarf: '#3b6bff', shoes: '#ff8a3d', acc: 'sprout', shot: '#c4ff9e' },
  { id: 'berry', name: 'Erdbeer-Niesel', price: 160, body: '#ff4d6d', bodyDark: '#b81d3c', belly: '#ffc2cf', nose: '#ffb347', noseDark: '#d9781f', scarf: '#ffffff', shoes: '#2e9e5a', acc: 'strawberry', shot: '#ffd1dc' },
  { id: 'penguin', name: 'Pingu-Nase', price: 250, body: '#2a3a5a', bodyDark: '#141d30', belly: '#ffffff', nose: '#ffa52e', noseDark: '#d9701a', scarf: '#3fd0ff', shoes: '#ffa52e', acc: 'penguin', shot: '#d8f4ff' },
  { id: 'pirate', name: "Käpt'n Nies", price: 350, body: '#d99a62', bodyDark: '#a0612f', belly: '#ffe1bd', nose: '#ff8a8a', noseDark: '#cc4f4f', scarf: '#1d2a44', shoes: '#4a2a14', acc: 'pirate', shot: '#fff1a8' },
  { id: 'chef', name: 'Koch Schnupf', price: 450, body: '#ffdcae', bodyDark: '#d9a266', belly: '#ffffff', nose: '#ff9a7a', noseDark: '#d9604a', scarf: '#ff4d4d', shoes: '#3a3a4a', acc: 'chef', shot: '#fffbe0' },
  { id: 'wizard', name: 'Zauber-Niesel', price: 600, body: '#8f7bff', bodyDark: '#5540d9', belly: '#d6ceff', nose: '#ff9ad5', noseDark: '#d95aa5', scarf: '#ffd23f', shoes: '#2a1d66', acc: 'wizard', shot: '#e0b8ff' },
  { id: 'ninja', name: 'Nasen-Ninja', price: 750, body: '#3a3f55', bodyDark: '#1d2030', belly: '#5a607a', nose: '#ff8fa0', noseDark: '#cc5566', scarf: '#ff2e4d', shoes: '#15171f', acc: 'ninja', shot: '#ff9eb0' },
  { id: 'robot', name: 'Robo-Rüssel', price: 950, body: '#b9c6d6', bodyDark: '#6f8096', belly: '#e2e9f2', nose: '#8fa3ba', noseDark: '#56687d', scarf: '#2ee6c5', shoes: '#39455a', acc: 'robot', shot: '#7cfff0' },
  { id: 'astro', name: 'Astro-Nase', price: 1200, body: '#f4f7ff', bodyDark: '#b6c2dc', belly: '#ffffff', nose: '#ff8fb0', noseDark: '#d9507a', scarf: '#ff7a1f', shoes: '#56627a', acc: 'astro', shot: '#bfe3ff' },
  { id: 'dino', name: 'Dino-Niesel', price: 1500, body: '#b46bff', bodyDark: '#7432cc', belly: '#f0d8ff', nose: '#ffb0d0', noseDark: '#d96a9a', scarf: '#ffd23f', shoes: '#ff7a1f', acc: 'dino', shot: '#ffe27a' },
  { id: 'vampire', name: 'Graf Schnief', price: 1800, body: '#d8d2ff', bodyDark: '#9a90d9', belly: '#f4f1ff', nose: '#c9a6ff', noseDark: '#8d66d9', scarf: '#b3122e', shoes: '#15101f', acc: 'vampire', shot: '#ff5d73' },
  { id: 'unicorn', name: 'Einhorn-Nase', price: 2200, body: '#fff6fb', bodyDark: '#e0c6e8', belly: '#ffffff', nose: '#ffb8e0', noseDark: '#e07ab8', scarf: '#7cdcff', shoes: '#ffcf3d', acc: 'unicorn', shot: '#ffffff', glow: 'rgba(255,200,240,0.55)' },
  { id: 'punk', name: 'Iro-Niesel', price: 2700, body: '#ff6bd5', bodyDark: '#c22d9c', belly: '#ffd1f1', nose: '#ffd23f', noseDark: '#d9a01f', scarf: '#1d1d2a', shoes: '#15151f', acc: 'punk', shot: '#c4ff4d' },
  { id: 'king', name: 'König Hatschi', price: 3300, body: '#ffcf4a', bodyDark: '#d98f1a', belly: '#fff0c0', nose: '#ff8f8f', noseDark: '#d95555', scarf: '#c2185b', shoes: '#7a1f3d', acc: 'king', shot: '#ffe27a', glow: 'rgba(255,210,80,0.5)' },
  { id: 'ghost', name: 'Geister-Niesel', price: 4000, body: '#e8f4ff', bodyDark: '#9fc0e0', belly: '#ffffff', nose: '#c9e4ff', noseDark: '#8fb2d9', scarf: '#7cffea', shoes: '#e8f4ff', acc: 'ghost', shot: '#b8fff4', glow: 'rgba(150,255,240,0.55)' },
  { id: 'lava', name: 'Lava-Nase', price: 5000, body: '#3a2a2e', bodyDark: '#1a1012', belly: '#5a3a30', nose: '#ff7a2e', noseDark: '#c2410c', scarf: '#ffb13d', shoes: '#1a1012', acc: 'lava', shot: '#ffb13d', glow: 'rgba(255,120,30,0.6)' },
  { id: 'galaxy', name: 'Galaxie-Niesel', price: 6500, body: '#2a2f8f', bodyDark: '#140f4a', belly: '#4a4fd0', nose: '#ff6bd5', noseDark: '#b82d9c', scarf: '#2ee6c5', shoes: '#ffffff', acc: 'galaxy', shot: '#ff9ef0', glow: 'rgba(160,120,255,0.65)' },
];

export function findSkin(id: string): Skin {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}

export interface HeroPose {
  facing: 1 | -1;
  /** > 0 squashed (after landing), < 0 stretched (flying up fast). */
  squash: number;
  /** Aim of the nose while shooting (radians from straight up), null = nose forward. */
  aim: number | null;
  /** 0..1: how far the nose is turned up towards the aim. */
  aimK: number;
  /** 0..1 right after a sneeze: recoil and squeezed eyes. */
  sneeze: number;
  /** Vertical speed (for nose wobble, arms and scarf). */
  vy: number;
  t: number;
  /** Beaten: dizzy stars and cross eyes. */
  dizzy?: boolean;
  /** Fear face (eyes wide), e.g. while falling out. */
  scared?: boolean;
}

export const DEFAULT_POSE: HeroPose = { facing: 1, squash: 0, aim: null, aimK: 0, sneeze: 0, vy: 0, t: 0 };

/** Where the nose tip is relative to the feet (canvas coordinates, facing right, scale 1). */
export function noseTip(pose: HeroPose): { x: number; y: number } {
  const k = pose.aimK;
  const a = pose.aim ?? 0;
  const fx = 40;
  const fy = -40;
  const ux = 14 + Math.sin(a) * 26 * pose.facing;
  const uy = -62 + (1 - Math.cos(a)) * 20;
  return { x: fx + (ux - fx) * k, y: fy + (uy - fy) * k };
}

function bodyPath(ctx: CanvasRenderingContext2D, sx: number, sy: number): void {
  // a bean: wide bottom, rounder narrower top
  const h = 46 * sy;
  const bw = 22 * sx;
  const tw = 18 * sx;
  ctx.beginPath();
  ctx.moveTo(0, -h);
  ctx.bezierCurveTo(tw * 1.05, -h, tw * 1.2, -h * 0.62, bw, -h * 0.3);
  ctx.bezierCurveTo(bw * 1.08, -h * 0.05, bw * 0.75, 0, 0, 0);
  ctx.bezierCurveTo(-bw * 0.75, 0, -bw * 1.08, -h * 0.05, -bw, -h * 0.3);
  ctx.bezierCurveTo(-tw * 1.2, -h * 0.62, -tw * 1.05, -h, 0, -h);
  ctx.closePath();
}

function drawEye(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, lookX: number, lookY: number, pose: HeroPose): void {
  if (pose.sneeze > 0.35) {
    // squeezed shut: > <
    ctx.strokeStyle = '#1a1020';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.7, y - r * 0.5);
    ctx.lineTo(x + r * 0.5, y);
    ctx.lineTo(x - r * 0.7, y + r * 0.5);
    ctx.stroke();
    return;
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 1.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,10,30,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (pose.dizzy) {
    ctx.strokeStyle = '#1a1020';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5, y - r * 0.5);
    ctx.lineTo(x + r * 0.5, y + r * 0.5);
    ctx.moveTo(x + r * 0.5, y - r * 0.5);
    ctx.lineTo(x - r * 0.5, y + r * 0.5);
    ctx.stroke();
    return;
  }
  const pr = pose.scared ? r * 0.32 : r * 0.5;
  drawCircle(ctx, x + lookX * r * 0.38, y + lookY * r * 0.4, pr, '#1a1020');
  drawCircle(ctx, x + lookX * r * 0.38 - pr * 0.35, y + lookY * r * 0.4 - pr * 0.4, pr * 0.38, '#ffffff');
}

/** Long bendy nose from the face to the tip, with a bulb and two big nostrils. */
function drawNose(ctx: CanvasRenderingContext2D, skin: Skin, pose: HeroPose): void {
  const tip = noseTip(pose);
  const rootX = 14;
  const rootY = -31;
  const wob = Math.sin(pose.t * 11) * Math.min(1, Math.abs(pose.vy) / 900) * 3 + (pose.vy < 0 ? 3 : -2) * (1 - pose.aimK);
  const k = pose.aimK;
  // control point: forward first, then bending towards the tip
  const cx = rootX + 20 * (1 - k) + 4 * k;
  const cy = rootY + 2 * (1 - k) - 18 * k + wob;
  const tipX = tip.x;
  const tipY = tip.y + wob * 0.6;
  // tube
  ctx.lineCap = 'round';
  ctx.strokeStyle = skin.noseDark;
  ctx.lineWidth = 12.5;
  ctx.beginPath();
  ctx.moveTo(rootX - 2, rootY);
  ctx.quadraticCurveTo(cx, cy, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = skin.nose;
  ctx.lineWidth = 9.5;
  ctx.beginPath();
  ctx.moveTo(rootX - 2, rootY);
  ctx.quadraticCurveTo(cx, cy, tipX, tipY);
  ctx.stroke();
  // shine along the top
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(rootX + 2, rootY - 3);
  ctx.quadraticCurveTo(cx, cy - 4, tipX - 3, tipY - 3);
  ctx.stroke();
  // wrinkles (rings) along the nose
  const ring = (u: number): void => {
    const x = (1 - u) * (1 - u) * rootX + 2 * (1 - u) * u * cx + u * u * tipX;
    const y = (1 - u) * (1 - u) * rootY + 2 * (1 - u) * u * cy + u * u * tipY;
    const dx = 2 * (1 - u) * (cx - rootX) + 2 * u * (tipX - cx);
    const dy = 2 * (1 - u) * (cy - rootY) + 2 * u * (tipY - cy);
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    ctx.beginPath();
    ctx.moveTo(x + nx * 4, y + ny * 4);
    ctx.lineTo(x - nx * 4, y - ny * 4);
    ctx.stroke();
  };
  ctx.strokeStyle = skin.noseDark;
  ctx.lineWidth = 1.3;
  ring(0.38);
  ring(0.55);
  // bulb at the tip
  const dirX = tipX - cx;
  const dirY = tipY - cy;
  const dl = Math.hypot(dirX, dirY) || 1;
  const ux = dirX / dl;
  const uy = dirY / dl;
  const bx = tipX + ux * 2;
  const by = tipY + uy * 2;
  drawCircle(ctx, bx, by, 8.5, skin.noseDark);
  drawCircle(ctx, bx, by, 7.4, skin.nose);
  drawCircle(ctx, bx - 2.5, by - 3, 2.4, 'rgba(255,255,255,0.6)');
  // nostrils: two dark ovals on the front of the bulb
  const px = -uy;
  const py = ux;
  const flare = 1 + pose.sneeze * 0.5;
  ctx.fillStyle = '#3a0f24';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(bx + ux * 4 + px * s * 3.2, by + uy * 4 + py * s * 3.2, 2.1 * flare, 3 * flare, Math.atan2(uy, ux), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScarf(ctx: CanvasRenderingContext2D, skin: Skin, pose: HeroPose, sx: number, sy: number): void {
  const y = -17 * sy;
  // tail flapping behind
  const flap = Math.sin(pose.t * 14) * 4;
  const lift = Math.max(-10, Math.min(12, -pose.vy / 90));
  ctx.fillStyle = skin.scarf;
  ctx.beginPath();
  ctx.moveTo(-14 * sx, y - 3);
  ctx.quadraticCurveTo(-26 * sx, y - 2 + lift * 0.5 + flap * 0.4, -34 * sx, y + lift + flap);
  ctx.lineTo(-31 * sx, y + 7 + lift + flap);
  ctx.quadraticCurveTo(-24 * sx, y + 5 + lift * 0.5, -12 * sx, y + 4);
  ctx.closePath();
  ctx.fill();
  // band around the body
  ctx.save();
  bodyPath(ctx, sx, sy);
  ctx.clip();
  ctx.fillStyle = skin.scarf;
  ctx.fillRect(-30, y - 4, 60, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = -3; i <= 3; i++) ctx.fillRect(i * 8 - 1.5, y - 4, 3, 8);
  ctx.restore();
}

function drawFeet(ctx: CanvasRenderingContext2D, skin: Skin, pose: HeroPose, sx: number): void {
  if (skin.acc === 'ghost') {
    return;
  }
  const kick = pose.vy > 0 ? Math.min(1, pose.vy / 800) : 0;
  for (const s of [-1, 1]) {
    const fx = s * 9 * sx;
    const fy = -1 - kick * (s > 0 ? 4 : 1);
    fillRoundRect(ctx, fx - 7 + 2, fy - 5, 14, 8, 4, skin.shoes);
    fillRoundRect(ctx, fx - 7 + 2, fy + 1, 14, 3, 1.5, 'rgba(255,255,255,0.85)');
  }
}

function drawArms(ctx: CanvasRenderingContext2D, skin: Skin, pose: HeroPose, sx: number, sy: number): void {
  const up = Math.max(-1, Math.min(1, pose.vy / 700));
  ctx.strokeStyle = skin.bodyDark;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    const x0 = s * 19 * sx;
    const y0 = -20 * sy;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + s * 7, y0 - 2 - up * 6, x0 + s * 9, y0 - 8 - up * 9 + Math.sin(pose.t * 9 + s) * 1.5);
    ctx.stroke();
  }
}

/** Accessories behind the body (capes, spikes, mane). */
function drawBack(ctx: CanvasRenderingContext2D, skin: Skin, pose: HeroPose, sx: number, sy: number): void {
  const h = 46 * sy;
  switch (skin.acc) {
    case 'dino':
      ctx.fillStyle = '#ffd23f';
      for (let i = 0; i < 4; i++) {
        const y = -h * 0.92 + i * 9;
        const x = -15 * sx - i * 2;
        ctx.beginPath();
        ctx.moveTo(x + 4, y - 4);
        ctx.lineTo(x - 7, y + 1);
        ctx.lineTo(x + 3, y + 6);
        ctx.closePath();
        ctx.fill();
      }
      break;
    case 'vampire':
    case 'king': {
      const sway = Math.sin(pose.t * 5) * 3 - Math.max(-8, Math.min(8, pose.vy / 120));
      ctx.fillStyle = skin.acc === 'vampire' ? '#1a0a14' : '#c2185b';
      ctx.beginPath();
      ctx.moveTo(-14 * sx, -h * 0.72);
      ctx.quadraticCurveTo(-30 * sx, -h * 0.3, -26 * sx + sway, 2);
      ctx.lineTo(16 * sx + sway * 0.5, 2);
      ctx.quadraticCurveTo(26 * sx, -h * 0.3, 14 * sx, -h * 0.72);
      ctx.closePath();
      ctx.fill();
      if (skin.acc === 'vampire') {
        ctx.fillStyle = '#b3122e';
        ctx.beginPath();
        ctx.moveTo(-12 * sx, -h * 0.7);
        ctx.quadraticCurveTo(-24 * sx, -h * 0.3, -20 * sx + sway, -2);
        ctx.lineTo(12 * sx + sway * 0.5, -2);
        ctx.quadraticCurveTo(20 * sx, -h * 0.3, 12 * sx, -h * 0.7);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 5; i++) drawCircle(ctx, -22 * sx + i * 9 + sway * 0.6, 0, 2.6, '#ffffff');
      }
      break;
    }
    case 'unicorn': {
      const cols = ['#ff5d73', '#ffb13d', '#ffe14d', '#6cf08f', '#3fb0ff', '#a06bff'];
      cols.forEach((c, i) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const y = -h * 0.95 + i * 5;
        ctx.moveTo(-4, y);
        ctx.quadraticCurveTo(-20 * sx, y + 2 + Math.sin(pose.t * 6 + i) * 2, -24 * sx, y + 12 + Math.sin(pose.t * 7 + i) * 3);
        ctx.stroke();
      });
      break;
    }
    default:
      break;
  }
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

/** Patterns on the body (clipped to it). */
function drawPattern(ctx: CanvasRenderingContext2D, skin: Skin, pose: HeroPose, sx: number, sy: number): void {
  const h = 46 * sy;
  switch (skin.acc) {
    case 'strawberry':
      ctx.fillStyle = '#ffe14d';
      for (let i = 0; i < 14; i++) {
        const x = ((i * 37) % 34) - 17;
        const y = -h * 0.15 - ((i * 53) % 30);
        ctx.beginPath();
        ctx.ellipse(x * sx, y, 1.2, 2, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'robot':
      for (const [x, y] of [
        [-15, -12],
        [15, -12],
        [-13, -34],
        [13, -34],
      ]) {
        drawCircle(ctx, x * sx, y * sy, 1.8, skin.bodyDark);
        drawCircle(ctx, x * sx - 0.5, y * sy - 0.5, 0.8, '#ffffff');
      }
      ctx.strokeStyle = skin.bodyDark;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-22, -h * 0.55);
      ctx.lineTo(22, -h * 0.55);
      ctx.stroke();
      break;
    case 'lava': {
      ctx.strokeStyle = `rgba(255,${140 + Math.sin(pose.t * 4) * 40},40,0.95)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, -8);
      ctx.lineTo(-9, -16);
      ctx.lineTo(-12, -26);
      ctx.moveTo(-9, -16);
      ctx.lineTo(-2, -14);
      ctx.moveTo(12, -6);
      ctx.lineTo(8, -20);
      ctx.lineTo(16, -30);
      ctx.moveTo(-4, -40);
      ctx.lineTo(3, -36);
      ctx.stroke();
      break;
    }
    case 'galaxy': {
      for (let i = 0; i < 12; i++) {
        const x = (((i * 41) % 36) - 18) * sx;
        const y = -((i * 29) % 42) - 3;
        const tw = 0.5 + 0.5 * Math.sin(pose.t * 3 + i);
        drawCircle(ctx, x, y, 0.8 + tw * 0.9, `rgba(255,255,255,${0.5 + tw * 0.5})`);
      }
      ctx.fillStyle = 'rgba(255,107,213,0.28)';
      ctx.beginPath();
      ctx.ellipse(-6, -26, 14, 6, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(46,230,197,0.22)';
      ctx.beginPath();
      ctx.ellipse(8, -14, 12, 5, 0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'ghost': {
      ctx.fillStyle = 'rgba(160,220,255,0.25)';
      ctx.beginPath();
      ctx.ellipse(0, -30, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default:
      break;
  }
}

/** Hats, masks and other things on the head. */
function drawHead(ctx: CanvasRenderingContext2D, skin: Skin, pose: HeroPose, sx: number, sy: number): void {
  const top = -46 * sy;
  switch (skin.acc) {
    case 'none':
    case 'penguin':
    case 'dino':
    case 'lava':
    case 'galaxy':
    case 'ghost': {
      // three curly hairs
      ctx.strokeStyle = skin.acc === 'penguin' ? '#141d30' : skin.bodyDark;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (const [dx, bend] of [
        [-4, -6],
        [0, 2],
        [4, 7],
      ]) {
        ctx.beginPath();
        ctx.moveTo(dx, top + 1);
        ctx.quadraticCurveTo(dx + bend, top - 7, dx + bend * 0.4, top - 11 + Math.sin(pose.t * 6 + dx) * 1.2);
        ctx.stroke();
      }
      break;
    }
    case 'sprout':
      ctx.strokeStyle = '#2e9e5a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, top + 1);
      ctx.lineTo(0, top - 8);
      ctx.stroke();
      ctx.fillStyle = '#4fd97a';
      ctx.beginPath();
      ctx.ellipse(-5, top - 9, 5, 2.6, -0.5 + Math.sin(pose.t * 4) * 0.15, 0, Math.PI * 2);
      ctx.ellipse(5, top - 10, 5, 2.6, 0.5 - Math.sin(pose.t * 4) * 0.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'strawberry':
      ctx.fillStyle = '#2e9e5a';
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.55;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 7, top + 3 + Math.sin(a) * 4, 6, 2.6, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillRect(-1, top - 7, 2, 7);
      break;
    case 'pirate':
      // red bandana with knot
      ctx.fillStyle = '#d92b3a';
      ctx.beginPath();
      ctx.moveTo(-17 * sx, top * 0.78);
      ctx.quadraticCurveTo(0, top - 6, 17 * sx, top * 0.78);
      ctx.lineTo(16 * sx, top * 0.66);
      ctx.quadraticCurveTo(0, top * 0.8, -16 * sx, top * 0.66);
      ctx.closePath();
      ctx.fill();
      drawCircle(ctx, -17 * sx, top * 0.72, 3, '#d92b3a');
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 4; i++) drawCircle(ctx, -9 + i * 6, top * 0.85, 1.1, '#ffffff');
      break;
    case 'chef': {
      ctx.fillStyle = '#ffffff';
      fillRoundRect(ctx, -11, top - 6, 22, 9, 3, '#ffffff');
      drawCircle(ctx, -8, top - 10, 7, '#ffffff');
      drawCircle(ctx, 0, top - 14, 8, '#ffffff');
      drawCircle(ctx, 8, top - 10, 7, '#ffffff');
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-10, top - 2);
      ctx.lineTo(10, top - 2);
      ctx.stroke();
      break;
    }
    case 'wizard': {
      ctx.fillStyle = '#3b2a9e';
      ctx.beginPath();
      ctx.moveTo(-15, top + 4);
      ctx.quadraticCurveTo(-2, top - 14, 6 + Math.sin(pose.t * 3) * 2, top - 30);
      ctx.quadraticCurveTo(6, top - 10, 15, top + 4);
      ctx.closePath();
      ctx.fill();
      fillRoundRect(ctx, -19, top + 1, 38, 6, 3, '#2a1d66');
      star(ctx, 0, top - 8, 3.5, '#ffd23f');
      star(ctx, -6, top - 1, 2, '#ffffff');
      break;
    }
    case 'ninja': {
      ctx.fillStyle = '#ff2e4d';
      ctx.fillRect(-20, top * 0.86, 40, 6);
      const flap = Math.sin(pose.t * 12) * 3;
      ctx.beginPath();
      ctx.moveTo(-17, top * 0.86);
      ctx.lineTo(-30, top * 0.86 - 4 + flap);
      ctx.lineTo(-29, top * 0.86 + 3 + flap);
      ctx.lineTo(-17, top * 0.86 + 6);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'robot': {
      ctx.strokeStyle = '#6f8096';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.lineTo(0, top - 10);
      ctx.stroke();
      const on = Math.sin(pose.t * 6) > 0;
      drawCircle(ctx, 0, top - 12, 3.4, on ? '#ff3b5c' : '#7a2030');
      break;
    }
    case 'astro': {
      // the glass helmet (the nose pokes out through a hole, of course)
      ctx.fillStyle = 'rgba(160,220,255,0.22)';
      ctx.beginPath();
      ctx.ellipse(2, top * 0.72, 22, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(220,240,255,0.9)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(2, top * 0.72, 16, -2.6, -1.9);
      ctx.stroke();
      drawCircle(ctx, 0, top - 8, 2.5, '#ff7a1f');
      break;
    }
    case 'vampire':
      ctx.fillStyle = '#15101f';
      ctx.beginPath();
      ctx.moveTo(-17, top * 0.74);
      ctx.quadraticCurveTo(-14, top - 3, 0, top - 2);
      ctx.quadraticCurveTo(14, top - 3, 17, top * 0.74);
      ctx.lineTo(4, top * 0.86);
      ctx.lineTo(0, top * 0.78);
      ctx.lineTo(-4, top * 0.86);
      ctx.closePath();
      ctx.fill();
      break;
    case 'unicorn': {
      const g = ctx.createLinearGradient(0, top, 6, top - 18);
      g.addColorStop(0, '#ffcf3d');
      g.addColorStop(1, '#fff6c0');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-4, top + 3);
      ctx.lineTo(5, top - 18);
      ctx.lineTo(5, top + 3);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'punk': {
      ctx.fillStyle = '#7cff4d';
      for (let i = 0; i < 5; i++) {
        const x = -8 + i * 4;
        ctx.beginPath();
        ctx.moveTo(x - 2.5, top + 3);
        ctx.lineTo(x + Math.sin(pose.t * 5 + i) * 0.8, top - 11 - (i === 2 ? 4 : i % 2 ? 2 : 0));
        ctx.lineTo(x + 2.5, top + 3);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'king': {
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(-12, top + 2);
      ctx.lineTo(-13, top - 10);
      ctx.lineTo(-6, top - 4);
      ctx.lineTo(0, top - 13);
      ctx.lineTo(6, top - 4);
      ctx.lineTo(13, top - 10);
      ctx.lineTo(12, top + 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d98f1a';
      ctx.lineWidth = 1;
      ctx.stroke();
      drawCircle(ctx, 0, top - 3, 2.2, '#ff3b5c');
      drawCircle(ctx, -8, top - 2, 1.6, '#3fb0ff');
      drawCircle(ctx, 8, top - 2, 1.6, '#3fb0ff');
      break;
    }
    default:
      break;
  }
}

/** Face extras in front of the eyes (eye patch, mustache, glasses, mask). */
function drawFaceExtra(ctx: CanvasRenderingContext2D, skin: Skin, eyes: Array<[number, number]>): void {
  switch (skin.acc) {
    case 'pirate': {
      const [x, y] = eyes[1];
      drawCircle(ctx, x, y, 6.5, '#15101f');
      ctx.strokeStyle = '#15101f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 3);
      ctx.lineTo(-18, -40);
      ctx.moveTo(x + 5, y - 3);
      ctx.lineTo(18, -42);
      ctx.stroke();
      break;
    }
    case 'chef':
      ctx.fillStyle = '#4a2a14';
      ctx.beginPath();
      ctx.ellipse(10, -25, 7, 2.6, -0.2, 0, Math.PI * 2);
      ctx.ellipse(20, -26, 6, 2.4, 0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'ninja':
      ctx.fillStyle = 'rgba(21,23,31,0.92)';
      fillRoundRect(ctx, -12, -44, 34, 14, 6, 'rgba(21,23,31,0.92)');
      break;
    case 'punk':
      fillRoundRect(ctx, -4, -42, 28, 9, 4, '#15151f');
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(0, -40, 6, 2);
      ctx.fillRect(13, -40, 6, 2);
      break;
    case 'robot':
      fillRoundRect(ctx, -3, -43, 26, 11, 4, '#1d2a3a');
      break;
    default:
      break;
  }
}

/**
 * Draws Niesel with its feet at (x, y) in canvas coordinates. scale 1 is about 48 px tall
 * (without the nose and hat).
 */
export function drawHero(ctx: CanvasRenderingContext2D, skinId: string, x: number, y: number, pose: HeroPose, scale = 1): void {
  const skin = findSkin(skinId);
  const sq = Math.max(-0.35, Math.min(0.45, pose.squash));
  const sx = 1 + sq * 0.55;
  const sy = 1 - sq * 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (skin.glow) {
    const g = ctx.createRadialGradient(0, -24, 4, 0, -24, 46);
    g.addColorStop(0, skin.glow);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-50, -74, 100, 100);
  }
  ctx.scale(pose.facing, 1);
  // recoil after a sneeze
  if (pose.sneeze > 0) ctx.translate(-pose.sneeze * 2, pose.sneeze * 2);
  drawBack(ctx, skin, pose, sx, sy);
  drawFeet(ctx, skin, pose, sx);
  drawArms(ctx, skin, pose, sx, sy);
  // body
  bodyPath(ctx, sx, sy);
  const g = ctx.createLinearGradient(-20, -46, 18, 0);
  g.addColorStop(0, skin.body);
  g.addColorStop(1, skin.bodyDark);
  ctx.fillStyle = g;
  ctx.globalAlpha *= skin.acc === 'ghost' ? 0.88 : 1;
  ctx.fill();
  ctx.globalAlpha = skin.acc === 'ghost' ? ctx.globalAlpha / 0.88 : ctx.globalAlpha;
  ctx.strokeStyle = 'rgba(20,10,30,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.save();
  bodyPath(ctx, sx, sy);
  ctx.clip();
  // belly
  ctx.fillStyle = skin.belly;
  ctx.beginPath();
  ctx.ellipse(4 * sx, -12 * sy, 13 * sx, 11 * sy, 0, 0, Math.PI * 2);
  ctx.fill();
  drawPattern(ctx, skin, pose, sx, sy);
  // soft top light
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(-6 * sx, -38 * sy, 9, 5, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (skin.acc === 'ghost') {
    // wavy ghost tail instead of feet
    ctx.fillStyle = skin.body;
    ctx.beginPath();
    ctx.moveTo(-20 * sx, -8);
    for (let i = 0; i <= 4; i++) ctx.lineTo(-20 * sx + i * 10 * sx, (i % 2 ? 4 : -2) + Math.sin(pose.t * 8 + i) * 2);
    ctx.lineTo(20 * sx, -8);
    ctx.closePath();
    ctx.fill();
  }
  drawScarf(ctx, skin, pose, sx, sy);
  // face
  const lookX = pose.aimK > 0.5 ? Math.sin(pose.aim ?? 0) * pose.facing : 0.6;
  const lookY = pose.aimK > 0.5 ? -0.8 : pose.vy < -200 ? 0.5 : -0.1;
  const eyes: Array<[number, number]> = [
    [1 * sx, -37 * sy],
    [13 * sx, -36 * sy],
  ];
  drawEye(ctx, eyes[0][0], eyes[0][1], 6.2, lookX, lookY, pose);
  drawEye(ctx, eyes[1][0], eyes[1][1], 7, lookX, lookY, pose);
  // goofy mouth with one tooth
  ctx.strokeStyle = '#3a0f24';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (pose.dizzy || pose.scared) ctx.ellipse(6 * sx, -19 * sy, 3.5, 4, 0, 0, Math.PI * 2);
  else ctx.arc(6 * sx, -23 * sy, 5, 0.25 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  if (!pose.dizzy && !pose.scared) fillRoundRect(ctx, 5 * sx, -19 * sy, 3, 3, 1, '#ffffff');
  if (skin.acc === 'vampire') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(3, -19);
    ctx.lineTo(4.5, -14);
    ctx.lineTo(6, -19);
    ctx.moveTo(8, -19);
    ctx.lineTo(9.5, -14);
    ctx.lineTo(11, -19);
    ctx.fill();
  }
  drawFaceExtra(ctx, skin, eyes);
  drawHead(ctx, skin, pose, sx, sy);
  drawNose(ctx, skin, pose);
  ctx.restore();
  if (pose.dizzy) {
    for (let i = 0; i < 3; i++) {
      const a = pose.t * 5 + (i * Math.PI * 2) / 3;
      star(ctx, x + Math.cos(a) * 20 * scale, y - 56 * scale + Math.sin(a) * 6 * scale, 4.5 * scale, '#ffe14d');
    }
  }
}
