/**
 * Drawing of platforms, items, monsters, shots and flying gear. Everything gets screen
 * coordinates; looks never change the rules. Each platform kind has its own colour and
 * mark in every zone, so it is always clear what it does.
 */
import { drawCircle, drawGlow, fillRoundRect, roundRect } from '../../core/ui';
import type { ItemKind, MonsterKind, PlatformKind } from './logic';

export const PLATFORM_LOOK: Record<PlatformKind, { top: string; side: string; glow: string; name: string }> = {
  normal: { top: '#6cf7c8', side: '#16a57e', glow: 'rgba(108,247,200,0.45)', name: 'Gummi-Kissen' },
  moveX: { top: '#6cc4ff', side: '#1f6fd1', glow: 'rgba(108,196,255,0.45)', name: 'Schiebe-Kissen' },
  moveY: { top: '#c9a2ff', side: '#7546d9', glow: 'rgba(201,162,255,0.45)', name: 'Fahrstuhl-Kissen' },
  break: { top: '#e8b47a', side: '#9a5f2a', glow: 'rgba(0,0,0,0)', name: 'Keks' },
  vanish: { top: '#ffffff', side: '#c9dcff', glow: 'rgba(255,255,255,0.5)', name: 'Puste-Wolke' },
  bomb: { top: '#ff6a4d', side: '#b3261e', glow: 'rgba(255,90,60,0.5)', name: 'Knallbonbon' },
  ghost: { top: '#aef8ff', side: '#3fb8d0', glow: 'rgba(150,240,255,0.55)', name: 'Geister-Kissen' },
};

export interface PlatformFx {
  /** 0..1 squish right after a bounce. */
  squish: number;
  /** 0..1 visibility (ghost platforms). */
  alpha: number;
  /** Seconds left on a bomb fuse (-1 = not lit). */
  fuse: number;
  /** A broken platform: spin of the two halves. */
  broken: number;
  t: number;
}

function capsule(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, top: string, side: string): void {
  const r = h / 2;
  fillRoundRect(ctx, x - w / 2, y + 3, w, h, r, side);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.18, top);
  g.addColorStop(1, top);
  fillRoundRect(ctx, x - w / 2, y, w, h - 1, r, g);
  fillRoundRect(ctx, x - w / 2 + 6, y + 2.5, w - 12, 3.5, 1.75, 'rgba(255,255,255,0.55)');
}

/** A platform whose top centre is at (x, y) on screen. */
export function drawPlatform(ctx: CanvasRenderingContext2D, kind: PlatformKind, x: number, y: number, w: number, fx: PlatformFx): void {
  const look = PLATFORM_LOOK[kind];
  const h = 16;
  const sq = fx.squish;
  ctx.save();
  ctx.globalAlpha *= fx.alpha;
  ctx.translate(x, y);
  ctx.scale(1 + sq * 0.08, 1 - sq * 0.25);
  ctx.translate(-x, -y);
  if (kind === 'vanish') {
    drawCloudPlatform(ctx, x, y, w, fx.t);
    ctx.restore();
    return;
  }
  if (kind === 'break') {
    drawCookie(ctx, x, y, w, h, fx.broken);
    ctx.restore();
    return;
  }
  if (look.glow !== 'rgba(0,0,0,0)') drawGlow(ctx, x, y + 10, w * 0.7, look.glow, 0.55);
  let top: string = look.top;
  let side: string = look.side;
  if (kind === 'bomb' && fx.fuse >= 0) {
    const blink = fx.fuse < 1 ? Math.sin(fx.t * 30) > 0 : Math.sin(fx.t * 10) > 0.3;
    if (blink) {
      top = '#ffe14d';
      side = '#ff7a1f';
    }
  }
  if (kind === 'ghost') {
    ctx.globalAlpha *= 0.85;
  }
  capsule(ctx, x, y, w, h, top, side);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  if (kind === 'moveX') {
    // < > chevrons
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + s * (w / 2 - 8), y + 8);
      ctx.lineTo(x + s * (w / 2 - 14), y + 4);
      ctx.lineTo(x + s * (w / 2 - 14), y + 12);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'moveY') {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + s * 10, y + (s < 0 ? 4 : 12));
      ctx.lineTo(x + s * 10 - 5, y + 8);
      ctx.lineTo(x + s * 10 + 5, y + 8);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'bomb') {
    // wrapper ends and a fuse
    ctx.fillStyle = side;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + s * (w / 2 - 2), y + 8);
      ctx.lineTo(x + s * (w / 2 + 8), y + 1);
      ctx.lineTo(x + s * (w / 2 + 8), y + 15);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = -2; i <= 2; i++) ctx.fillRect(x + i * 9 - 1.5, y + 3, 3, 10);
    if (fx.fuse >= 0) {
      // countdown dots
      const n = Math.ceil(fx.fuse);
      for (let i = 0; i < 3; i++) drawCircle(ctx, x - 8 + i * 8, y - 7, 2.6, i < n ? '#ffe14d' : 'rgba(0,0,0,0.35)');
    }
  } else if (kind === 'ghost') {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    roundRect(ctx, x - w / 2 - 2, y - 2, w + 4, h + 4, 10);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawCloudPlatform(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, t: number): void {
  drawGlow(ctx, x, y + 8, w * 0.7, 'rgba(255,255,255,0.5)', 0.5);
  const puffs = 5;
  ctx.fillStyle = '#d6e4ff';
  for (let i = 0; i < puffs; i++) {
    const px = x - w / 2 + 10 + (i * (w - 20)) / (puffs - 1);
    drawCircle(ctx, px, y + 10 + Math.sin(t * 2 + i) * 0.8, 9, '#c9dcff');
  }
  for (let i = 0; i < puffs; i++) {
    const px = x - w / 2 + 10 + (i * (w - 20)) / (puffs - 1);
    const r = i % 2 ? 10 : 8;
    drawCircle(ctx, px, y + 6 + Math.sin(t * 2 + i) * 0.8, r, '#ffffff');
  }
  drawCircle(ctx, x - w / 4, y + 3, 3, 'rgba(255,255,255,0.9)');
}

function drawCookie(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, broken: number): void {
  const halves = broken > 0 ? [-1, 1] : [0];
  for (const s of halves) {
    ctx.save();
    if (broken > 0) {
      ctx.translate(x + s * w * 0.25, y + h / 2);
      ctx.rotate(s * broken * 0.9);
      ctx.translate(-(x + s * w * 0.25), -(y + h / 2));
      ctx.beginPath();
      ctx.rect(s < 0 ? x - w : x + 1, y - 10, w, h + 20);
      ctx.clip();
      ctx.translate(s * broken * 8, 0);
    }
    fillRoundRect(ctx, x - w / 2, y + 3, w, h, 7, '#8a5224');
    fillRoundRect(ctx, x - w / 2, y, w, h - 1, 7, '#e8b47a');
    fillRoundRect(ctx, x - w / 2 + 4, y + 2, w - 8, 3, 1.5, 'rgba(255,240,210,0.6)');
    // chocolate chips and a crack
    for (let i = 0; i < 5; i++) drawCircle(ctx, x - w / 2 + 9 + i * ((w - 18) / 4), y + 7 + (i % 2) * 3, 2.2, '#5a2f12');
    ctx.strokeStyle = '#7a4418';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 3, y);
    ctx.lineTo(x + 2, y + 5);
    ctx.lineTo(x - 2, y + 9);
    ctx.lineTo(x + 3, y + 15);
    ctx.stroke();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- items

/** Items: springs and trampolines stand on the platform, power-ups float above it. */
export function drawItem(ctx: CanvasRenderingContext2D, kind: ItemKind, x: number, y: number, t: number, press = 0): void {
  switch (kind) {
    case 'spring': {
      // y = platform top
      const h = 14 - press * 7 + (press < 0 ? -press * 6 : 0);
      ctx.strokeStyle = '#d7e0ea';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i <= 5; i++) {
        const yy = y - (i / 5) * h;
        ctx.lineTo(x + (i % 2 ? 6 : -6), yy);
      }
      ctx.stroke();
      fillRoundRect(ctx, x - 9, y - h - 5, 18, 5, 2.5, '#ff3b5c');
      fillRoundRect(ctx, x - 7, y - h - 4.5, 10, 1.6, 0.8, 'rgba(255,255,255,0.7)');
      break;
    }
    case 'trampoline': {
      const sag = press * 5;
      ctx.strokeStyle = '#2a3a5a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x - 15, y);
      ctx.lineTo(x - 12, y - 9);
      ctx.moveTo(x + 15, y);
      ctx.lineTo(x + 12, y - 9);
      ctx.stroke();
      ctx.strokeStyle = '#3fd0ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 19, y - 10);
      ctx.quadraticCurveTo(x, y - 10 + sag * 2, x + 19, y - 10);
      ctx.stroke();
      ctx.strokeStyle = '#ffe14d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 19, y - 12);
      ctx.lineTo(x + 19, y - 12);
      ctx.stroke();
      break;
    }
    case 'cap':
      drawGlow(ctx, x, y, 26, 'rgba(255,220,120,0.6)', 0.6 + 0.2 * Math.sin(t * 5));
      drawCap(ctx, x, y + 6 + Math.sin(t * 3) * 3, t, 1);
      break;
    case 'rocket':
      drawGlow(ctx, x, y, 28, 'rgba(255,120,220,0.55)', 0.6 + 0.2 * Math.sin(t * 5));
      drawRocket(ctx, x, y + 10 + Math.sin(t * 3) * 3, t, false, 1);
      break;
    case 'shield':
      drawBubble(ctx, x, y + Math.sin(t * 3) * 3, 15, t);
      break;
    case 'pepper':
      drawGlow(ctx, x, y, 26, 'rgba(255,80,60,0.55)', 0.6 + 0.2 * Math.sin(t * 6));
      drawPepper(ctx, x, y + Math.sin(t * 3) * 3, t);
      break;
  }
}

/** Blüten-Kappe: a cap whose flower petals spin like a propeller. (x, y) = bottom centre. */
export function drawCap(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, spin: number): void {
  ctx.save();
  ctx.translate(x, y);
  // cap
  ctx.fillStyle = '#3fb0ff';
  ctx.beginPath();
  ctx.arc(0, 0, 12, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  fillRoundRect(ctx, -4, -2, 20, 4, 2, '#1f6fd1');
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.arc(-3, -5, 4, Math.PI, 0);
  ctx.fill();
  // stem and petals (squashed ellipses = seen from the side)
  ctx.fillStyle = '#2e9e5a';
  ctx.fillRect(-1, -17, 2, 6);
  const a = t * 18 * spin;
  for (let i = 0; i < 5; i++) {
    const ang = a + (i * Math.PI * 2) / 5;
    const px = Math.cos(ang) * 11;
    const depth = Math.sin(ang);
    ctx.fillStyle = depth > 0 ? '#ff7ac8' : '#ffb0de';
    ctx.beginPath();
    ctx.ellipse(px, -18, 6.5 * (0.4 + 0.6 * Math.abs(Math.cos(ang))), 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawCircle(ctx, 0, -18, 3.5, '#ffd23f');
  ctx.restore();
}

/** Brause-Rakete: two fizzy soda bottles on the back. (x, y) = bottom centre. */
export function drawRocket(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, firing: boolean, facing: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  for (const [dx, color] of [
    [-6, '#ff5db8'],
    [6, '#3fe0ff'],
  ] as const) {
    if (firing) {
      const len = 22 + Math.sin(t * 40 + dx) * 6;
      const g = ctx.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.4, `${color}cc`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(dx - 4, 0);
      ctx.quadraticCurveTo(dx, len * 1.2, dx + 4, 0);
      ctx.closePath();
      ctx.fill();
    }
    fillRoundRect(ctx, dx - 5, -24, 10, 22, 4, color);
    fillRoundRect(ctx, dx - 2.5, -30, 5, 7, 2, color);
    fillRoundRect(ctx, dx - 3, -31, 6, 2.5, 1, '#ffffff');
    fillRoundRect(ctx, dx - 5, -17, 10, 6, 1, 'rgba(255,255,255,0.85)');
    fillRoundRect(ctx, dx - 3.5, -22, 2, 16, 1, 'rgba(255,255,255,0.35)');
  }
  ctx.restore();
}

/** Seifenblase: an iridescent soap bubble. */
export function drawBubble(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,0.05)');
  g.addColorStop(0.75, 'rgba(160,220,255,0.12)');
  g.addColorStop(1, 'rgba(255,160,240,0.45)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.07);
  const hue = (t * 80) % 360;
  ctx.strokeStyle = `hsla(${hue},90%,75%,0.85)`;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `hsla(${(hue + 140) % 360},90%,80%,0.7)`;
  ctx.beginPath();
  ctx.arc(x, y, r - ctx.lineWidth, t * 2, t * 2 + 1.4);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.42, y - r * 0.42, r * 0.18, r * 0.1, -0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Riesen-Nieser: a pepper shaker. */
export function drawPepper(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 4) * 0.2);
  fillRoundRect(ctx, -8, -8, 16, 20, 5, '#ff4d4d');
  fillRoundRect(ctx, -8, 0, 16, 5, 0, '#ffffff');
  ctx.fillStyle = '#d7e0ea';
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.quadraticCurveTo(0, -20, 8, -8);
  ctx.closePath();
  ctx.fill();
  for (const [dx, dy] of [
    [-3, -12],
    [0, -14],
    [3, -12],
  ]) drawCircle(ctx, dx, dy, 1, '#3a3a4a');
  fillRoundRect(ctx, -5, -6, 2.5, 14, 1, 'rgba(255,255,255,0.45)');
  ctx.restore();
  // pepper flakes
  for (let i = 0; i < 3; i++) {
    const k = (t * 1.5 + i / 3) % 1;
    drawCircle(ctx, x + Math.sin(i * 2 + t) * 6, y - 20 - k * 16, 1.4 * (1 - k), '#3a2a2a');
  }
}

// ---------------------------------------------------------------- monsters

export interface MonsterFx {
  t: number;
  /** 0..1 flash after a hit. */
  hit: number;
  hp: number;
  maxHp: number;
  dead: boolean;
  /** Ufo beam strength 0..1. */
  beam: number;
}

function eyes(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, gap: number, angry: boolean, t: number): void {
  for (const s of [-1, 1]) {
    drawCircle(ctx, x + s * gap, y, r, '#ffffff');
    drawCircle(ctx, x + s * gap + Math.sin(t * 1.3) * r * 0.25, y + r * 0.15, r * 0.5, '#1a1020');
    if (angry) {
      ctx.strokeStyle = '#1a1020';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x + s * (gap + r), y - r * 1.1);
      ctx.lineTo(x + s * (gap - r * 0.6), y - r * 0.55);
      ctx.stroke();
    }
  }
}

function hpPips(ctx: CanvasRenderingContext2D, x: number, y: number, hp: number, max: number): void {
  if (max <= 1) return;
  for (let i = 0; i < max; i++) drawCircle(ctx, x + (i - (max - 1) / 2) * 9, y, 3.2, i < hp ? '#ff4d5e' : 'rgba(0,0,0,0.35)');
}

/** A monster centred at (x, y) on screen. */
export function drawMonster(ctx: CanvasRenderingContext2D, kind: MonsterKind, x: number, y: number, r: number, fx: MonsterFx): void {
  ctx.save();
  if (fx.dead) {
    ctx.translate(x, y);
    ctx.rotate(fx.t * 9);
    ctx.translate(-x, -y);
  }
  switch (kind) {
    case 'blob':
      drawBlob(ctx, x, y, r, fx);
      break;
    case 'flutter':
      drawFlutter(ctx, x, y, r, fx);
      break;
    case 'brummi':
      drawBrummi(ctx, x, y, r, fx);
      break;
    case 'spiky':
      drawSpiky(ctx, x, y, r, fx);
      break;
    case 'ufo':
      drawUfo(ctx, x, y, r, fx);
      break;
    case 'vortex':
      drawVortex(ctx, x, y, r, fx);
      break;
  }
  if (fx.hit > 0) {
    ctx.globalCompositeOperation = 'lighter';
    drawCircle(ctx, x, y, r * 0.9, `rgba(255,255,255,${fx.hit * 0.6})`);
  }
  ctx.restore();
  if (!fx.dead && kind !== 'vortex') hpPips(ctx, x, y - r - 10, fx.hp, fx.maxHp);
}

/** Glibber: a wobbly jelly with eyes on stalks. */
function drawBlob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fx: MonsterFx): void {
  const t = fx.t;
  drawGlow(ctx, x, y, r * 1.6, 'rgba(200,107,255,0.45)', 0.7);
  // stalks
  ctx.strokeStyle = '#8a3fd9';
  ctx.lineWidth = 3;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + s * r * 0.35, y - r * 0.6);
    ctx.quadraticCurveTo(x + s * r * 0.5, y - r * 1.1, x + s * r * 0.55 + Math.sin(t * 4 + s) * 3, y - r * 1.25);
    ctx.stroke();
    drawCircle(ctx, x + s * r * 0.55 + Math.sin(t * 4 + s) * 3, y - r * 1.3, 6, '#ffffff');
    drawCircle(ctx, x + s * r * 0.55 + Math.sin(t * 4 + s) * 3, y - r * 1.27, 3, '#1a1020');
  }
  // jelly body with a wobbly outline and drips
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r * 1.1);
  g.addColorStop(0, '#f0c2ff');
  g.addColorStop(0.5, '#c86bff');
  g.addColorStop(1, '#7a2fd0');
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const drip = Math.sin(a) > 0.3 ? Math.max(0, Math.sin(a * 5 + t * 2)) * 5 : 0;
    const rr = r * (1 + Math.sin(a * 3 + t * 5) * 0.06) + drip;
    ctx.lineTo(x + Math.cos(a) * rr * 1.08, y + Math.sin(a) * rr * 0.92);
  }
  ctx.closePath();
  ctx.fill();
  // mouth
  ctx.fillStyle = '#3a0a5a';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.25, r * 0.42, r * 0.2 + Math.sin(t * 6) * 2, 0, 0, Math.PI);
  ctx.fill();
  drawCircle(ctx, x - r * 0.45, y - r * 0.35, r * 0.18, 'rgba(255,255,255,0.6)');
}

/** Flatter-Auge: one big eyeball with bat wings, flying left and right. */
function drawFlutter(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fx: MonsterFx): void {
  const flap = Math.sin(fx.t * 18);
  ctx.fillStyle = '#1f7a8a';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + s * r * 0.7, y - 2);
    ctx.quadraticCurveTo(x + s * r * 1.6, y - r * (0.9 + flap * 0.7), x + s * r * 2.1, y - r * flap * 0.5);
    ctx.quadraticCurveTo(x + s * r * 1.7, y + r * 0.1, x + s * r * 1.5, y + r * 0.35);
    ctx.quadraticCurveTo(x + s * r * 1.2, y + r * 0.05, x + s * r * 0.9, y + r * 0.4);
    ctx.closePath();
    ctx.fill();
  }
  drawCircle(ctx, x, y, r, '#fff6f0');
  ctx.strokeStyle = 'rgba(220,60,80,0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + 0.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95);
    ctx.lineTo(x + Math.cos(a + 0.2) * r * 0.6, y + Math.sin(a + 0.2) * r * 0.6);
    ctx.stroke();
  }
  const look = Math.sin(fx.t * 2) * r * 0.2;
  drawCircle(ctx, x + look, y + 2, r * 0.55, '#2ea8ff');
  drawCircle(ctx, x + look, y + 2, r * 0.28, '#0a0a18');
  drawCircle(ctx, x + look - 3, y - 2, r * 0.12, '#ffffff');
  // lid
  ctx.fillStyle = '#1f7a8a';
  ctx.beginPath();
  ctx.arc(x, y, r + 0.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.closePath();
  ctx.fill();
}

/** Brummi: a big, fuzzy, grumpy bumble monster that needs three hits. */
function drawBrummi(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fx: MonsterFx): void {
  const t = fx.t;
  // wings
  ctx.fillStyle = 'rgba(220,240,255,0.7)';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + s * r * 0.6, y - r * 0.9, r * 0.45, r * 0.22, s * (0.6 + Math.sin(t * 30) * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
  // fuzzy body
  ctx.fillStyle = '#ff9a2e';
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const rr = r * (1 + (i % 2 ? 0.06 : -0.02));
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.92);
  }
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#5a2a14';
  for (let i = -1; i <= 1; i++) ctx.fillRect(x - r, y + i * r * 0.5 + r * 0.15, r * 2, r * 0.2);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.35, y - r * 0.5, r * 0.4, r * 0.2, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  eyes(ctx, x, y - r * 0.25, r * 0.22, r * 0.32, true, t);
  // grumpy mouth with a tooth
  ctx.strokeStyle = '#3a1408';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y + r * 0.45, r * 0.3, 1.15 * Math.PI, 1.85 * Math.PI);
  ctx.stroke();
  // antennae
  ctx.strokeStyle = '#3a1408';
  ctx.lineWidth = 2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + s * r * 0.25, y - r * 0.85);
    ctx.quadraticCurveTo(x + s * r * 0.4, y - r * 1.3, x + s * r * 0.55, y - r * 1.3);
    ctx.stroke();
    drawCircle(ctx, x + s * r * 0.58, y - r * 1.3, 3.5, '#3a1408');
  }
}

/** Stachi: a spiky ball. Landing on it hurts, it can only be sneezed away (two hits). */
function drawSpiky(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fx: MonsterFx): void {
  const t = fx.t;
  ctx.fillStyle = '#ffffff';
  const n = 12;
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 + t * 0.8;
    const rr = i % 2 ? r * 0.85 : r * 1.35;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 2, x, y, r);
  g.addColorStop(0, '#ff7a8a');
  g.addColorStop(1, '#c2102e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.9, 0, Math.PI * 2);
  ctx.fill();
  eyes(ctx, x, y - r * 0.1, r * 0.22, r * 0.3, true, t);
  ctx.fillStyle = '#4a0010';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.35, y + r * 0.42);
  for (let i = 0; i <= 4; i++) ctx.lineTo(x - r * 0.35 + i * r * 0.175, y + r * (i % 2 ? 0.3 : 0.45));
  ctx.closePath();
  ctx.fill();
}

/** Saug-Ufo: a saucer with a little one-eyed pilot and a pulling beam. */
function drawUfo(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fx: MonsterFx): void {
  const t = fx.t;
  if (!fx.dead) {
    // the beam
    const a = 0.12 + fx.beam * 0.3 + Math.sin(t * 8) * 0.03;
    const g = ctx.createLinearGradient(0, y, 0, y + 290);
    g.addColorStop(0, `rgba(150,255,170,${a * 1.6})`);
    g.addColorStop(1, 'rgba(150,255,170,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 14, y + 8);
    ctx.lineTo(x + 14, y + 8);
    ctx.lineTo(x + 52, y + 290);
    ctx.lineTo(x - 52, y + 290);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.9 + i / 4) % 1;
      ctx.strokeStyle = `rgba(200,255,210,${(1 - k) * 0.5})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y + 290 - k * 270, 14 + (1 - k) * 36, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // dome with pilot
  ctx.fillStyle = 'rgba(170,230,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(x, y - r * 0.25, r * 0.5, r * 0.5, 0, Math.PI, 0);
  ctx.fill();
  drawCircle(ctx, x, y - r * 0.32, r * 0.24, '#7cff8a');
  drawCircle(ctx, x, y - r * 0.36, r * 0.12, '#ffffff');
  drawCircle(ctx, x + Math.sin(t * 2) * 1.5, y - r * 0.35, r * 0.06, '#1a1020');
  // saucer
  const g2 = ctx.createLinearGradient(0, y - r * 0.3, 0, y + r * 0.35);
  g2.addColorStop(0, '#eef3fb');
  g2.addColorStop(1, '#6f8096');
  ctx.fillStyle = g2;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a5870';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.1, r * 0.55, r * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    const a = t * 3 + i;
    const lx = x + Math.cos(a) * r * 0.78;
    if (Math.sin(a) < 0) continue;
    drawCircle(ctx, lx, y + r * 0.05, 3, i % 2 ? '#ffe14d' : '#ff5db8');
  }
}

/** Strudel: a swirling vortex. It pulls the hero in and swallows sneeze bubbles. */
function drawVortex(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fx: MonsterFx): void {
  const t = fx.t;
  drawGlow(ctx, x, y, r * 3.2, 'rgba(120,60,255,0.35)', 0.9);
  const g = ctx.createRadialGradient(x, y, 2, x, y, r * 1.3);
  g.addColorStop(0, '#000000');
  g.addColorStop(0.55, '#12002a');
  g.addColorStop(1, 'rgba(18,0,42,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = 'round';
  for (let arm = 0; arm < 4; arm++) {
    ctx.strokeStyle = arm % 2 ? 'rgba(46,230,255,0.85)' : 'rgba(200,110,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const k = i / 20;
      const a = -t * 4 + arm * (Math.PI / 2) + k * 4.2;
      const rr = r * 1.35 * (1 - k * 0.85);
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.9);
    }
    ctx.stroke();
  }
  // specks being pulled in
  for (let i = 0; i < 8; i++) {
    const k = (t * 0.7 + i / 8) % 1;
    const a = i * 2.1 - t * 3 - k * 3;
    const rr = r * 2.6 * (1 - k);
    drawCircle(ctx, x + Math.cos(a) * rr, y + Math.sin(a) * rr, 1.6 * (1 - k) + 0.5, 'rgba(220,200,255,0.85)');
  }
  drawCircle(ctx, x, y, r * 0.28, '#000000');
}

/** A sneeze bubble shot. */
export function drawShot(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, t: number): void {
  drawGlow(ctx, x, y, 18, color, 0.55);
  const wob = 1 + Math.sin(t * 30) * 0.08;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(wob, 2 - wob);
  ctx.fillStyle = color;
  ctx.globalAlpha *= 0.55;
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha /= 0.55;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.stroke();
  drawCircle(ctx, -3, -3, 2.2, 'rgba(255,255,255,0.95)');
  ctx.restore();
}
