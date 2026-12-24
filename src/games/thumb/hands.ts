/**
 * Drawing of the hands. Every hand is drawn in the frame of its owner: forearm from the
 * bottom, fist just below the middle, thumb on top pointing to the middle (450 x 800 frame).
 * The upper hand is the same drawing turned by 180 degrees around the screen center.
 */
import { rgba, shade } from '../../core/color';
import { clamp01, hash, lerp } from '../../core/math';
import { H, W } from '../../core/ui';
import type { ThumbPose } from './logic';
import { getSkin, type ThumbSkin } from './skins';

export const HAND = {
  /** Knuckle row of the fist, just below the middle line. */
  bodyTop: 410,
  knuckles: [188, 220, 252, 283] as const,
  /** Curled fingers reach over the other hand up to here. */
  fingerTop: [384, 381, 384, 391] as const,
  fingerW: [29, 30, 28, 25] as const,
  base: { x: 178, y: 474 },
  idleTipY: 440,
  downTipY: 405,
  pinTipY: 393,
};

export interface ThumbDrawPose {
  /** Tip x in the owner's frame. */
  x: number;
  y: number;
  /** 0 = pressed flat, 1 = raised high. */
  lift: number;
  /** 1 = normal, > 1 = squashed flat and wide. */
  squash: number;
  /** Extra trembling (tension warning), pixels. */
  shake: number;
}

const easeOut = (k: number): number => 1 - (1 - k) * (1 - k);
const easeIn = (k: number): number => k * k;
const easeInOut = (k: number): number => (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k));

/**
 * Thumb pose from the rule state. x = tip x in the owner's frame, k = progress in the pose,
 * since = seconds in the pose (for the wobble after landing), t = clock for the idle motion.
 */
export function thumbPose(pose: ThumbPose, k: number, x: number, t: number, seed: number, tension: number): ThumbDrawPose {
  const idleY = HAND.idleTipY + Math.sin(t * 2.3 + seed) * 2.2;
  const idleLift = 0.55 + Math.sin(t * 1.7 + seed * 2) * 0.05;
  const shake = tension > 0.72 ? ((tension - 0.72) / 0.28) * 2.2 : 0;
  k = clamp01(k);
  switch (pose) {
    case 'idle':
    case 'cool':
      return { x, y: idleY, lift: idleLift, squash: 1, shake };
    case 'windup': {
      if (k < 0.5) {
        const e = easeOut(k / 0.5);
        return { x, y: lerp(idleY, idleY + 14, e), lift: lerp(idleLift, 1.05, e), squash: 1 - 0.05 * e, shake: 0 };
      }
      const e = easeIn((k - 0.5) / 0.5);
      return { x, y: lerp(idleY + 14, HAND.downTipY - 4, e), lift: lerp(1.05, 0, e), squash: 0.95, shake: 0 };
    }
    case 'down': {
      const u = k * 0.45;
      const wobble = Math.exp(-u * 26) * Math.cos(u * 46);
      return { x, y: HAND.downTipY - 5 * wobble, lift: 0.03, squash: 1 + 0.22 * Math.exp(-u * 18), shake: 0 };
    }
    case 'back': {
      const e = easeInOut(k);
      return { x, y: lerp(HAND.downTipY, idleY, e), lift: lerp(0.05, idleLift, e), squash: 1, shake: 0 };
    }
    case 'stun': {
      const b = Math.sin(k * Math.PI);
      return {
        x: x + Math.sin(k * 34) * 7 * (1 - k),
        y: idleY + 26 * b,
        lift: idleLift + 0.45 * b,
        squash: 1 - 0.08 * b,
        shake: 0,
      };
    }
    case 'pinned':
      return { x, y: HAND.downTipY + 3 * easeOut(k), lift: 0, squash: 1 + 0.28 * easeOut(k), shake: (1 - k) * 2 };
    case 'pinning':
      return { x, y: lerp(HAND.downTipY, HAND.pinTipY, easeOut(k)), lift: 0.08, squash: 1.08, shake: 0 };
  }
}

// ------------------------------------------------------------------ cached layers

/** Offscreen canvas, or null without a DOM (tests). */
export function makeLayer(w: number, h: number, scale: number, draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * scale);
  c.height = Math.ceil(h * scale);
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);
  draw(ctx);
  return c;
}

const BODY_BOX = { x: 150, y: 400, w: 180, h: 480 };
const bodyCache = new Map<string, HTMLCanvasElement | null>();

function cachedBody(skin: ThumbSkin, arm: boolean): HTMLCanvasElement | null {
  const key = `${skin.id}:${arm ? 1 : 0}`;
  if (!bodyCache.has(key)) {
    if (bodyCache.size > 12) bodyCache.clear();
    bodyCache.set(
      key,
      makeLayer(BODY_BOX.w, BODY_BOX.h, 2, (c) => {
        c.translate(-BODY_BOX.x, -BODY_BOX.y);
        drawBody(c, skin, arm);
      }),
    );
  }
  return bodyCache.get(key) ?? null;
}

/** Fist, fingers and forearm (no thumb), in the owner's frame. */
export function drawHandBody(ctx: CanvasRenderingContext2D, skinId: string, arm = true, t = 0): void {
  const skin = getSkin(skinId);
  const layer = cachedBody(skin, arm);
  if (layer) ctx.drawImage(layer, BODY_BOX.x, BODY_BOX.y, BODY_BOX.w, BODY_BOX.h);
  else drawBody(ctx, skin, arm);
  drawBodyLive(ctx, skin, t);
}

/** Small animated details on top of the cached body. */
function drawBodyLive(ctx: CanvasRenderingContext2D, skin: ThumbSkin, t: number): void {
  if (skin.style === 'lava') {
    const a = 0.25 + 0.2 * Math.sin(t * 3);
    glow(ctx, 238, 474, 70, skin.glow ?? '#ff6a1a', a);
  } else if (skin.style === 'galaxy' || skin.style === 'gold' || skin.style === 'diamond' || skin.style === 'ice') {
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.7 + i * 0.25) % 1;
      const x = 184 + hash(i * 3 + Math.floor(t * 0.7 + i * 0.25)) * 104;
      const y = 424 + hash(i * 5 + 2 + Math.floor(t * 0.7 + i * 0.25)) * 100;
      sparkle(ctx, x, y, 6 * Math.sin(k * Math.PI), '#ffffff');
    }
  } else if (skin.style === 'neon' || skin.style === 'robot' || skin.style === 'alien') {
    glow(ctx, 238, 530, 60, skin.glow ?? '#ffffff', 0.12 + 0.08 * Math.sin(t * 4));
  }
}

export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
  if (alpha <= 0 || r <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color.startsWith('#') ? rgba(color, 1) : color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  if (r <= 0.2) return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ body

function fistPath(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.moveTo(168, 432);
  ctx.bezierCurveTo(168, 414, 182, 408, 198, 409);
  ctx.lineTo(278, 408);
  ctx.bezierCurveTo(296, 408, 306, 418, 304, 436);
  ctx.lineTo(298, 512);
  ctx.bezierCurveTo(296, 534, 282, 542, 262, 542);
  ctx.lineTo(206, 543);
  ctx.bezierCurveTo(186, 543, 175, 532, 173, 512);
  ctx.closePath();
}

function forearmPath(ctx: CanvasRenderingContext2D, arm: boolean): void {
  ctx.beginPath();
  if (arm) {
    ctx.moveTo(190, 520);
    ctx.lineTo(290, 522);
    ctx.bezierCurveTo(300, 600, 304, 720, 304, 880);
    ctx.lineTo(170, 880);
    ctx.bezierCurveTo(172, 720, 178, 600, 190, 520);
  } else {
    ctx.moveTo(192, 520);
    ctx.lineTo(288, 522);
    ctx.lineTo(286, 584);
    ctx.lineTo(194, 584);
  }
  ctx.closePath();
}

function drawBody(ctx: CanvasRenderingContext2D, s: ThumbSkin, arm: boolean): void {
  // soft shadow on the table
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.translate(6, 12);
  forearmPath(ctx, arm);
  ctx.fill();
  fistPath(ctx);
  ctx.fill();
  ctx.restore();

  // forearm with sleeve
  const fa = ctx.createLinearGradient(168, 0, 308, 0);
  fa.addColorStop(0, shade(s.dark, -0.15));
  fa.addColorStop(0.35, s.skin);
  fa.addColorStop(0.6, s.light);
  fa.addColorStop(1, s.dark);
  ctx.fillStyle = s.style === 'glove' ? s.sleeve : fa;
  forearmPath(ctx, arm);
  ctx.fill();
  drawSleeve(ctx, s, arm);

  // back of the hand
  const fg = ctx.createLinearGradient(0, 406, 0, 544);
  fg.addColorStop(0, s.light);
  fg.addColorStop(0.25, s.skin);
  fg.addColorStop(1, shade(s.dark, -0.05));
  ctx.fillStyle = fg;
  fistPath(ctx);
  ctx.fill();
  // side shading for roundness
  const side = ctx.createLinearGradient(168, 0, 304, 0);
  side.addColorStop(0, rgba(shade(s.dark, -0.2), 0.55));
  side.addColorStop(0.22, 'rgba(0,0,0,0)');
  side.addColorStop(0.78, 'rgba(0,0,0,0)');
  side.addColorStop(1, rgba(shade(s.dark, -0.2), 0.6));
  ctx.fillStyle = side;
  fistPath(ctx);
  ctx.fill();

  // knuckles
  HAND.knuckles.forEach((kx, i) => {
    const w = HAND.fingerW[i];
    ctx.fillStyle = rgba(s.light, 0.55);
    ctx.beginPath();
    ctx.ellipse(kx, 419, w * 0.38, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba(shade(s.dark, -0.25), 0.45);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(kx, 430, w * 0.32, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  });
  // tendons
  ctx.strokeStyle = rgba(s.light, 0.22);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const kx of HAND.knuckles) {
    ctx.beginPath();
    ctx.moveTo(kx, 438);
    ctx.quadraticCurveTo(kx + (236 - kx) * 0.3, 488, 236 + (kx - 236) * 0.35, 530);
    ctx.stroke();
  }
  // thumb muscle (the thumb grows out of it)
  const tm = ctx.createRadialGradient(184, 478, 4, 184, 486, 34);
  tm.addColorStop(0, s.light);
  tm.addColorStop(0.6, s.skin);
  tm.addColorStop(1, rgba(s.skin, 0));
  ctx.fillStyle = tm;
  ctx.beginPath();
  ctx.ellipse(186, 486, 26, 34, -0.3, 0, Math.PI * 2);
  ctx.fill();

  drawBodyStyle(ctx, s);

  // rim light from the arena
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(172, 424);
  ctx.bezierCurveTo(178, 412, 190, 409, 200, 410);
  ctx.lineTo(278, 409);
  ctx.stroke();
}

/**
 * The curled fingers that reach over the other hand (drawn after both fists, so the
 * fingers of both hands hook into each other).
 */
export function drawFingers(ctx: CanvasRenderingContext2D, skinId: string): void {
  const s = getSkin(skinId);
  for (let i = 0; i < 4; i++) drawFinger(ctx, s, i);
}

function drawFinger(ctx: CanvasRenderingContext2D, s: ThumbSkin, i: number): void {
  const x = HAND.knuckles[i];
  const w = HAND.fingerW[i];
  const top = HAND.fingerTop[i];
  const bottom = 428;
  // shadow on the other hand
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 2, top + 6, w * 0.5, 7, 0, Math.PI, 0);
  ctx.fill();
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, shade(s.dark, -0.15));
  g.addColorStop(0.4, s.skin);
  g.addColorStop(0.62, s.light);
  g.addColorStop(1, s.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, bottom);
  ctx.lineTo(x - w / 2, top + w / 2);
  ctx.arc(x, top + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(x + w / 2, bottom);
  ctx.closePath();
  ctx.fill();
  // the finger bends down at the tip (darker)
  const tip = ctx.createLinearGradient(0, top, 0, top + 16);
  tip.addColorStop(0, rgba(shade(s.dark, -0.4), 0.6));
  tip.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = tip;
  ctx.beginPath();
  ctx.arc(x, top + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(x + w / 2, top + 16);
  ctx.lineTo(x - w / 2, top + 16);
  ctx.closePath();
  ctx.fill();
  // joint crease and knuckle shine
  ctx.strokeStyle = rgba(shade(s.dark, -0.3), 0.55);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.3, top + 22);
  ctx.quadraticCurveTo(x, top + 25, x + w * 0.3, top + 22);
  ctx.stroke();
  ctx.fillStyle = rgba(s.light, 0.45);
  ctx.beginPath();
  ctx.ellipse(x - w * 0.08, top + 34, w * 0.28, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // style details
  if (s.style === 'glove') {
    ctx.strokeStyle = rgba(shade(s.dark, -0.3), 0.5);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, top + 6);
    ctx.lineTo(x, bottom);
    ctx.stroke();
  } else if (s.style === 'robot') {
    ctx.fillStyle = rgba(shade(s.dark, -0.3), 0.8);
    ctx.fillRect(x - w / 2, top + 20, w, 3);
    ctx.fillStyle = s.glow ?? '#39d0ff';
    ctx.fillRect(x - 2, top + 28, 4, 5);
  } else if (s.style === 'ring' && i === 2) {
    band(ctx, x, top + 31, w, '#ffd23f', '#a87a00');
  } else if (s.style === 'bandage' && i === 1) {
    tape(ctx, x - w / 2 - 1, top + 14, w + 2, 11);
  } else if (s.style === 'ninja' || s.style === 'rainbow' || s.style === 'neon' || s.style === 'alien' || s.style === 'galaxy') {
    // painted fingertips
    ctx.fillStyle = s.style === 'rainbow' ? ['#ff5d73', '#ffcc33', '#6cf08f', '#3fb0ff'][i] : s.nail;
    ctx.beginPath();
    ctx.arc(x, top + w / 2, w / 2 - 2, Math.PI * 1.1, Math.PI * 1.9);
    ctx.lineTo(x, top + w / 2);
    ctx.closePath();
    ctx.fill();
  } else if (s.style === 'zombie' && i === 0) {
    ctx.strokeStyle = '#3c2a20';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.35, top + 28);
    ctx.lineTo(x + w * 0.35, top + 36);
    ctx.stroke();
  } else if (s.style === 'lava') {
    ctx.strokeStyle = s.glow ?? '#ff6a1a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 3, top + 8);
    ctx.lineTo(x + 2, top + 20);
    ctx.lineTo(x - 2, top + 34);
    ctx.stroke();
  }
}

function band(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, color: string, dark: string): void {
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, dark);
  g.addColorStop(0.45, '#fff6c8');
  g.addColorStop(0.6, color);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.fillRect(x - w / 2 - 1.5, y - 4, w + 3, 8);
  ctx.fillStyle = '#ff3fa4';
  ctx.beginPath();
  ctx.arc(x, y, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function tape(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = '#f4f1ea';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(160,150,130,0.35)';
  for (let i = 0; i < w; i += 5) ctx.fillRect(x + i, y, 1.2, h);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(x, y, w, 2);
}

function drawSleeve(ctx: CanvasRenderingContext2D, s: ThumbSkin, arm: boolean): void {
  if (!arm) {
    // short cuff for the small previews
    const g = ctx.createLinearGradient(192, 0, 288, 0);
    g.addColorStop(0, shade(s.cuff, -0.35));
    g.addColorStop(0.5, s.cuff);
    g.addColorStop(1, shade(s.cuff, -0.4));
    ctx.fillStyle = g;
    ctx.fillRect(192, 552, 96, 32);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let x = 196; x < 286; x += 7) ctx.fillRect(x, 554, 2, 28);
    return;
  }
  ctx.save();
  forearmPath(ctx, arm);
  ctx.clip();
  const g = ctx.createLinearGradient(166, 0, 310, 0);
  g.addColorStop(0, shade(s.sleeve, -0.5));
  g.addColorStop(0.4, s.sleeve);
  g.addColorStop(0.62, shade(s.sleeve, 0.2));
  g.addColorStop(1, shade(s.sleeve, -0.4));
  ctx.fillStyle = g;
  ctx.fillRect(150, 648, 180, 260);
  // folds
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (const y of [690, 740]) {
    ctx.beginPath();
    ctx.moveTo(180, y);
    ctx.quadraticCurveTo(230, y + 10, 290, y - 4);
    ctx.stroke();
  }
  // ribbed cuff
  const cg = ctx.createLinearGradient(166, 0, 310, 0);
  cg.addColorStop(0, shade(s.cuff, -0.4));
  cg.addColorStop(0.5, s.cuff);
  cg.addColorStop(1, shade(s.cuff, -0.35));
  ctx.fillStyle = cg;
  ctx.fillRect(150, 630, 180, 24);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let x = 170; x < 310; x += 7) ctx.fillRect(x, 632, 2, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(150, 630, 180, 2);
  if (s.style === 'rainbow') {
    ['#ff5d73', '#ffcc33', '#6cf08f', '#3fb0ff', '#b04dff'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(150, 664 + i * 14, 180, 7);
    });
  }
  ctx.restore();
}

function drawBodyStyle(ctx: CanvasRenderingContext2D, s: ThumbSkin): void {
  ctx.save();
  fistPath(ctx);
  ctx.clip();
  // the details were laid out for a fist 74 px lower
  ctx.translate(0, -74);
  switch (s.style) {
    case 'tattoo': {
      // star with flames
      ctx.fillStyle = 'rgba(30,30,50,0.75)';
      star(ctx, 250, 552, 22, 9);
      ctx.fillStyle = 'rgba(255,77,94,0.75)';
      star(ctx, 250, 552, 12, 5);
      ctx.strokeStyle = 'rgba(30,30,50,0.65)';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(214 + i * 10, 600);
        ctx.quadraticCurveTo(206 + i * 12, 580, 220 + i * 9, 568);
        ctx.stroke();
      }
      break;
    }
    case 'bandage':
      ctx.save();
      ctx.translate(240, 540);
      ctx.rotate(-0.35);
      tape(ctx, -80, -12, 160, 20);
      ctx.rotate(0.75);
      tape(ctx, -80, 14, 160, 16);
      ctx.restore();
      break;
    case 'glove': {
      ctx.strokeStyle = rgba(shade(s.dark, -0.3), 0.6);
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.save();
      ctx.translate(0, 74);
      fistPath(ctx);
      ctx.restore();
      ctx.stroke();
      ctx.setLineDash([]);
      const sh = ctx.createRadialGradient(222, 520, 2, 222, 520, 70);
      sh.addColorStop(0, 'rgba(255,255,255,0.45)');
      sh.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(160, 480, 160, 140);
      // laces
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(222, 568 + i * 12);
        ctx.lineTo(252, 576 + i * 12);
        ctx.moveTo(252, 568 + i * 12);
        ctx.lineTo(222, 576 + i * 12);
        ctx.stroke();
      }
      break;
    }
    case 'ninja':
      ctx.strokeStyle = 'rgba(255,255,255,0.09)';
      ctx.lineWidth = 7;
      for (let i = -4; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(150, 470 + i * 22);
        ctx.lineTo(330, 530 + i * 22);
        ctx.stroke();
      }
      ctx.fillStyle = s.cuff;
      ctx.fillRect(160, 596, 160, 10);
      break;
    case 'zombie':
      ctx.strokeStyle = '#3c2a20';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(200, 520);
      ctx.quadraticCurveTo(240, 545, 286, 532);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const x = 206 + i * 14;
        const y = 524 + Math.sin(i * 0.9) * 6 + i * 1.2;
        ctx.beginPath();
        ctx.moveTo(x - 3, y - 6);
        ctx.lineTo(x + 3, y + 6);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(120,40,60,0.35)';
      ctx.beginPath();
      ctx.ellipse(270, 580, 14, 9, 0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'robot': {
      ctx.strokeStyle = rgba(shade(s.dark, -0.4), 0.75);
      ctx.lineWidth = 2;
      ctx.strokeRect(196, 516, 86, 70);
      ctx.beginPath();
      ctx.moveTo(239, 516);
      ctx.lineTo(239, 586);
      ctx.stroke();
      ctx.fillStyle = shade(s.dark, -0.2);
      for (const [x, y] of [
        [202, 522],
        [276, 522],
        [202, 580],
        [276, 580],
      ]) {
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = s.glow ?? '#39d0ff';
      ctx.fillRect(250, 540, 22, 5);
      ctx.fillRect(250, 550, 14, 5);
      break;
    }
    case 'alien':
      ctx.fillStyle = rgba(s.dark, 0.55);
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.arc(190 + hash(i * 3) * 110, 510 + hash(i * 3 + 1) * 90, 3 + hash(i * 3 + 2) * 6, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'ice':
    case 'diamond': {
      ctx.strokeStyle = s.style === 'ice' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(180 + hash(i) * 120, 490 + hash(i + 9) * 120);
        ctx.lineTo(180 + hash(i + 3) * 120, 490 + hash(i + 12) * 120);
        ctx.lineTo(180 + hash(i + 6) * 120, 490 + hash(i + 15) * 120);
        ctx.stroke();
      }
      if (s.style === 'diamond') {
        ctx.fillStyle = 'rgba(255,157,226,0.18)';
        ctx.fillRect(170, 540, 140, 30);
        ctx.fillStyle = 'rgba(120,220,255,0.18)';
        ctx.fillRect(170, 570, 140, 30);
      }
      break;
    }
    case 'lava':
      ctx.strokeStyle = s.glow ?? '#ff6a1a';
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        let x = 180 + hash(i * 7) * 110;
        let y = 492 + hash(i * 7 + 1) * 20;
        ctx.moveTo(x, y);
        for (let j = 0; j < 5; j++) {
          x += (hash(i * 7 + j + 2) - 0.5) * 30;
          y += 16 + hash(i * 9 + j) * 8;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,230,120,0.8)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      break;
    case 'galaxy':
      for (let i = 0; i < 30; i++) {
        const r = 0.6 + hash(i * 5) * 1.6;
        ctx.fillStyle = i % 5 === 0 ? 'rgba(255,107,207,0.9)' : 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(176 + hash(i * 5 + 1) * 130, 490 + hash(i * 5 + 2) * 120, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(133,102,255,0.25)';
      ctx.beginPath();
      ctx.ellipse(246, 552, 50, 18, -0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'gold': {
      const sh = ctx.createLinearGradient(180, 490, 300, 610);
      sh.addColorStop(0.2, 'rgba(255,255,255,0)');
      sh.addColorStop(0.4, 'rgba(255,255,255,0.45)');
      sh.addColorStop(0.5, 'rgba(255,255,255,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(160, 480, 160, 140);
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, inner: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : inner;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

// ------------------------------------------------------------------ thumb

function capsule(ctx: CanvasRenderingContext2D, bx: number, by: number, rb: number, tx: number, ty: number, rt: number): void {
  const a = Math.atan2(ty - by, tx - bx);
  const n = a + Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(bx + Math.cos(n) * rb, by + Math.sin(n) * rb);
  ctx.lineTo(tx + Math.cos(n) * rt, ty + Math.sin(n) * rt);
  ctx.arc(tx, ty, rt, n, n - Math.PI, true);
  ctx.lineTo(bx - Math.cos(n) * rb, by - Math.sin(n) * rb);
  ctx.arc(bx, by, rb, n - Math.PI, n, true);
  ctx.closePath();
}

/** The thumb, in the owner's frame. */
export function drawThumb(ctx: CanvasRenderingContext2D, skinId: string, p: ThumbDrawPose, t: number, highlight = 0): void {
  const s = getSkin(skinId);
  const bx = HAND.base.x;
  const by = HAND.base.y;
  const jx = p.shake ? Math.sin(t * 61) * p.shake : 0;
  const jy = p.shake ? Math.cos(t * 53) * p.shake : 0;
  const tx = p.x + jx;
  const ty = p.y + jy;
  const lift = Math.max(0, p.lift);
  const size = 1 + 0.17 * lift;
  const rb = 23 * size * p.squash;
  const rt = 18.5 * size * p.squash;
  const a = Math.atan2(ty - by, tx - bx);
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const nx = -uy;
  const ny = ux;

  // shadow falls forward when the thumb is raised
  ctx.fillStyle = `rgba(0,0,0,${0.22 + 0.14 * (1 - lift)})`;
  const so = 3 + lift * 20;
  capsule(ctx, bx + ux * so * 0.4, by + uy * so * 0.4 + 4, rb, tx + ux * so, ty + uy * so + 6, rt * (1 + lift * 0.1));
  ctx.fill();

  // thumb body
  const mx = (bx + tx) / 2;
  const my = (by + ty) / 2;
  const g = ctx.createLinearGradient(mx + nx * rb, my + ny * rb, mx - nx * rb, my - ny * rb);
  g.addColorStop(0, shade(s.dark, -0.15));
  g.addColorStop(0.3, s.skin);
  g.addColorStop(0.55, s.light);
  g.addColorStop(0.8, s.skin);
  g.addColorStop(1, s.dark);
  ctx.fillStyle = g;
  capsule(ctx, bx, by, rb, tx, ty, rt);
  ctx.fill();
  if (lift > 0.6) {
    // closer to the light when raised
    ctx.fillStyle = `rgba(255,255,255,${(lift - 0.6) * 0.18})`;
    capsule(ctx, bx, by, rb, tx, ty, rt);
    ctx.fill();
  }
  if (highlight > 0) {
    ctx.save();
    ctx.globalAlpha = highlight;
    ctx.strokeStyle = '#ff4d5e';
    ctx.lineWidth = 3;
    capsule(ctx, bx, by, rb + 2, tx, ty, rt + 2);
    ctx.stroke();
    ctx.restore();
  }

  // joint
  const len = Math.hypot(tx - bx, ty - by);
  const jxp = bx + ux * len * 0.5;
  const jyp = by + uy * len * 0.5;
  const jr = lerp(rb, rt, 0.5);
  ctx.strokeStyle = rgba(shade(s.dark, -0.3), 0.55);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(jxp - ux * 4, jyp - uy * 4, jr * 0.6, a + Math.PI / 2 + 0.6, a + Math.PI * 1.5 - 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(jxp + ux * 2, jyp + uy * 2, jr * 0.5, a + Math.PI / 2 + 0.8, a + Math.PI * 1.5 - 0.8);
  ctx.stroke();
  ctx.fillStyle = rgba(s.light, 0.35);
  ctx.beginPath();
  ctx.ellipse(jxp + ux * 8, jyp + uy * 8, jr * 0.5, jr * 0.3, a, 0, Math.PI * 2);
  ctx.fill();

  drawThumbStyle(ctx, s, bx, by, tx, ty, ux, uy, rt, t);
  drawNail(ctx, s, tx, ty, ux, uy, a, rt, t);
}

function drawThumbStyle(
  ctx: CanvasRenderingContext2D,
  s: ThumbSkin,
  bx: number,
  by: number,
  tx: number,
  ty: number,
  ux: number,
  uy: number,
  rt: number,
  t: number,
): void {
  const at = (k: number): [number, number] => [bx + (tx - bx) * k, by + (ty - by) * k];
  const a = Math.atan2(uy, ux);
  switch (s.style) {
    case 'ring': {
      const [x, y] = at(0.62);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a + Math.PI / 2);
      band(ctx, 0, 0, rt * 2.1, '#ffd23f', '#a87a00');
      ctx.restore();
      break;
    }
    case 'bandage': {
      const [x, y] = at(0.45);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a + Math.PI / 2);
      tape(ctx, -rt * 1.15, -7, rt * 2.3, 14);
      ctx.restore();
      break;
    }
    case 'robot': {
      for (const k of [0.35, 0.7]) {
        const [x, y] = at(k);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = rgba(shade(s.dark, -0.3), 0.85);
        ctx.fillRect(-rt * 1.1, -1.5, rt * 2.2, 3);
        ctx.restore();
      }
      break;
    }
    case 'zombie': {
      const [x, y] = at(0.4);
      ctx.strokeStyle = '#3c2a20';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - ux * 14, y - uy * 14);
      ctx.lineTo(x + ux * 14, y + uy * 14);
      for (let i = -2; i <= 2; i++) {
        const cx = x + ux * i * 6;
        const cy = y + uy * i * 6;
        ctx.moveTo(cx - uy * 5, cy + ux * 5);
        ctx.lineTo(cx + uy * 5, cy - ux * 5);
      }
      ctx.stroke();
      break;
    }
    case 'ninja': {
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 5;
      for (const k of [0.25, 0.45, 0.65]) {
        const [x, y] = at(k);
        ctx.beginPath();
        ctx.moveTo(x - uy * rt, y + ux * rt);
        ctx.lineTo(x + uy * rt + ux * 6, y - ux * rt + uy * 6);
        ctx.stroke();
      }
      break;
    }
    case 'galaxy':
    case 'gold':
    case 'diamond':
    case 'ice': {
      const k = (t * 0.9) % 1;
      const [x, y] = at(0.3 + 0.5 * k);
      sparkle(ctx, x + uy * 6, y - ux * 6, 5 * Math.sin(k * Math.PI), '#ffffff');
      break;
    }
    case 'tattoo': {
      const [x, y] = at(0.4);
      ctx.fillStyle = 'rgba(30,30,50,0.7)';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(0, -5);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
    default:
      break;
  }
}

function drawNail(ctx: CanvasRenderingContext2D, s: ThumbSkin, tx: number, ty: number, ux: number, uy: number, a: number, rt: number, t: number): void {
  const cx = tx - ux * rt * 0.42;
  const cy = ty - uy * rt * 0.42;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  if (s.style === 'glove') {
    ctx.strokeStyle = rgba(shade(s.dark, -0.3), 0.6);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-4, 0, rt * 0.75, -1.1, 1.1);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, -rt * 0.35, rt * 0.6, rt * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  const lw = rt * 0.95;
  const lh = rt * 0.7;
  // nail bed shadow
  ctx.fillStyle = rgba(shade(s.dark, -0.35), 0.5);
  ctx.beginPath();
  ctx.ellipse(-1, 0, lw + 1.5, lh + 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  let fill: string | CanvasGradient;
  if (s.style === 'rainbow') {
    const g = ctx.createLinearGradient(-lw, -lh, lw, lh);
    ['#ff5d73', '#ffcc33', '#6cf08f', '#3fb0ff', '#b04dff'].forEach((c, i) => g.addColorStop(i / 4, c));
    fill = g;
  } else {
    const g = ctx.createLinearGradient(-lw, -lh, lw, lh);
    g.addColorStop(0, shade(s.nail, 0.35));
    g.addColorStop(0.5, s.nail);
    g.addColorStop(1, shade(s.nail, -0.25));
    fill = g;
  }
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(0, 0, lw, lh, 0, 0, Math.PI * 2);
  ctx.fill();
  // white tip and shine
  if (s.style === 'plain' || s.style === 'bandage' || s.style === 'ring') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(lw * 0.55, 0, lw * 0.4, lh * 0.9, 0, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(-lw * 0.15, -lh * 0.45, lw * 0.45, lh * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
  // cuticle
  ctx.strokeStyle = rgba(shade(s.dark, -0.2), 0.55);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(-lw * 0.2, 0, lh * 1.05, Math.PI * 0.6, Math.PI * 1.4);
  ctx.stroke();
  ctx.restore();
  if (s.glow) glow(ctx, cx, cy, rt * 2.2, s.glow, s.style === 'neon' || s.style === 'robot' ? 0.55 + 0.2 * Math.sin(t * 5) : 0.3);
}

// ------------------------------------------------------------------ whole hand

/** Turns the frame by 180 degrees around the screen center (upper hand). */
export function flipFrame(ctx: CanvasRenderingContext2D): void {
  ctx.translate(W, H);
  ctx.rotate(Math.PI);
}

/** A hand with thumb for menus and the shop: centered at cx/cy, scaled. */
export function drawHandIcon(
  ctx: CanvasRenderingContext2D,
  skinId: string,
  cx: number,
  cy: number,
  scale: number,
  t: number,
  pose?: ThumbDrawPose,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-238, -478);
  drawHandBody(ctx, skinId, false, t);
  drawFingers(ctx, skinId);
  drawThumb(ctx, skinId, pose ?? thumbPose('idle', 0, 228 + Math.sin(t * 2) * 18, t, 0, 0), t);
  ctx.restore();
}
