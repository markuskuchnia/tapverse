/** Behind the goal: sky, scenery of each world and a stand with a cheering crowd. Plus weather. */
import { shade } from '../../../core/color';
import { hash } from '../../../core/math';
import { drawSprite, rng } from './cache';
import { PALETTES } from './palette';
import { kAt, sy, type View } from './view';

export const BACK_TOP = -290;
const BACK_H = 250;
const ROWS = [-160, -138, -116, -94, -72];

function ell(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient): void {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  c.fill();
}

/** Static picture of a world's backdrop, local y 0 = world y BACK_TOP. */
function paintBackdrop(c: CanvasRenderingContext2D, world: number, withSky = true): void {
  const p = PALETTES[world];
  const Y = (wy: number): number => wy - BACK_TOP;
  if (withSky) {
    const sky = c.createLinearGradient(0, 0, 0, Y(-170));
    sky.addColorStop(0, p.sky[0]);
    sky.addColorStop(1, p.sky[1]);
    c.fillStyle = sky;
    c.fillRect(0, 0, 450, Y(-150));
  }
  const r = rng(world * 77 + 5);
  switch (world) {
    case 0: {
      // clouds, trees and town roofs
      for (let i = 0; i < 4; i++) {
        const x = r() * 450;
        const y = 14 + r() * 30;
        for (let k = 0; k < 4; k++) ell(c, x + k * 14 - 20, y + (k % 2) * 4, 16, 10, 'rgba(255,255,255,0.9)');
      }
      for (let x = -10; x < 470; x += 34) {
        const h = 26 + r() * 22;
        c.fillStyle = shade('#e8a070', r() * 0.3 - 0.15);
        c.fillRect(x, Y(-180) - h, 30, h);
        c.fillStyle = '#c4523a';
        c.beginPath();
        c.moveTo(x - 3, Y(-180) - h);
        c.lineTo(x + 15, Y(-180) - h - 14);
        c.lineTo(x + 33, Y(-180) - h);
        c.fill();
      }
      for (let x = -20; x < 480; x += 26) ell(c, x + r() * 10, Y(-176), 20, 18, r() < 0.5 ? '#2f7d32' : '#3f9a3a');
      break;
    }
    case 1: {
      // sea horizon, lighthouse, cliffs
      const sea = c.createLinearGradient(0, Y(-230), 0, Y(-160));
      sea.addColorStop(0, '#2f8fd0');
      sea.addColorStop(1, '#1a5d92');
      c.fillStyle = sea;
      c.fillRect(0, Y(-230), 450, 80);
      c.strokeStyle = 'rgba(255,255,255,0.4)';
      c.lineWidth = 1.5;
      for (let i = 0; i < 20; i++) {
        const x = r() * 450;
        const y = Y(-225) + r() * 60;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 10, y);
        c.stroke();
      }
      ell(c, 380, Y(-190), 70, 30, '#8f7f69');
      c.fillStyle = '#ffffff';
      c.fillRect(366, Y(-268), 22, 76);
      c.fillStyle = '#e8303a';
      for (let k = 0; k < 3; k++) c.fillRect(366, Y(-258) + k * 24, 22, 10);
      c.fillStyle = '#2a2a3a';
      c.fillRect(363, Y(-278), 28, 10);
      ell(c, 377, Y(-284), 10, 8, '#ffe14d');
      ell(c, 60, Y(-185), 90, 28, '#9b8a72');
      break;
    }
    case 2: {
      // snowy mountains
      for (const [x, h, col] of [
        [60, 120, '#9fc3e3'],
        [210, 150, '#b7d4ee'],
        [360, 130, '#9fc3e3'],
        [460, 100, '#b7d4ee'],
      ] as const) {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(x - 120, Y(-160));
        c.lineTo(x, Y(-160) - h);
        c.lineTo(x + 120, Y(-160));
        c.fill();
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.moveTo(x - 36, Y(-160) - h * 0.7);
        c.lineTo(x, Y(-160) - h);
        c.lineTo(x + 36, Y(-160) - h * 0.7);
        c.lineTo(x + 12, Y(-160) - h * 0.75);
        c.lineTo(x, Y(-160) - h * 0.68);
        c.lineTo(x - 14, Y(-160) - h * 0.76);
        c.fill();
      }
      // igloo
      ell(c, 400, Y(-170), 34, 24, '#ffffff');
      c.fillStyle = '#2a4a6a';
      c.beginPath();
      c.ellipse(400, Y(-160), 10, 12, 0, Math.PI, Math.PI * 2);
      c.fill();
      break;
    }
    case 3: {
      // sun and mesas
      ell(c, 330, Y(-240), 34, 34, 'rgba(255,240,180,0.9)');
      for (const [x, w, h] of [
        [40, 120, 70],
        [230, 90, 95],
        [400, 140, 60],
      ] as const) {
        c.fillStyle = '#b4602f';
        c.beginPath();
        c.moveTo(x - w / 2 - 15, Y(-160));
        c.lineTo(x - w / 2, Y(-160) - h);
        c.lineTo(x + w / 2, Y(-160) - h);
        c.lineTo(x + w / 2 + 15, Y(-160));
        c.fill();
        c.fillStyle = 'rgba(255,200,140,0.35)';
        c.fillRect(x - w / 2, Y(-160) - h, w, 6);
        c.fillStyle = 'rgba(90,30,10,0.25)';
        for (let k = 1; k < 4; k++) c.fillRect(x - w / 2 + 4, Y(-160) - h + k * (h / 4), w - 8, 2);
      }
      break;
    }
    case 4: {
      // temple pyramid between jungle trees
      c.fillStyle = '#3f8a4a';
      c.fillRect(0, Y(-210), 450, 60);
      for (let k = 0; k < 6; k++) {
        const w = 260 - k * 36;
        c.fillStyle = shade('#9a9878', -k * 0.04);
        c.fillRect(225 - w / 2, Y(-165) - (k + 1) * 18, w, 18);
        c.fillStyle = 'rgba(0,0,0,0.18)';
        c.fillRect(225 - w / 2, Y(-165) - (k + 1) * 18 + 15, w, 3);
      }
      c.fillStyle = '#3a2a1a';
      c.fillRect(213, Y(-165) - 120, 24, 22);
      ell(c, 225, Y(-165) - 128, 10, 6, '#ffd23f');
      for (let x = -20; x < 480; x += 30) {
        if (x > 80 && x < 370) continue;
        ell(c, x, Y(-200), 28, 40, r() < 0.5 ? '#1f6b2c' : '#2f8a3a');
      }
      break;
    }
    case 5: {
      // arena tiers, light rig and a big screen
      c.fillStyle = '#120c33';
      c.fillRect(0, Y(-250), 450, 100);
      c.fillStyle = '#1a1144';
      c.fillRect(135, Y(-280), 180, 64);
      c.strokeStyle = '#50f0ff';
      c.lineWidth = 2;
      c.strokeRect(135, Y(-280), 180, 64);
      c.fillStyle = '#ff4fd8';
      c.font = '900 22px ui-rounded, system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('KICK FLICK', 225, Y(-248));
      for (let x = 10; x < 450; x += 40) {
        ell(c, x, Y(-236), 4, 4, x % 80 === 10 ? '#50f0ff' : '#ff4fd8');
      }
      break;
    }
  }
  // the stand: steps behind the crowd rows
  const stand = world === 5 ? '#241a55' : world === 4 ? '#8d8a70' : world === 3 ? '#a0683a' : world === 1 ? '#8a6a44' : world === 2 ? '#d8e8f5' : '#9aa6b4';
  for (let i = 0; i < ROWS.length; i++) {
    const y = Y(ROWS[i]) - 16;
    c.fillStyle = shade(stand, -0.12 + i * 0.05);
    c.fillRect(0, y, 450, 22);
    c.fillStyle = shade(stand, 0.2);
    c.fillRect(0, y, 450, 2);
  }
  // front wall
  const wall = PALETTES[world].boardFace;
  c.fillStyle = wall;
  c.fillRect(0, Y(-62), 450, 18);
  c.fillStyle = PALETTES[world].boardTop;
  c.fillRect(0, Y(-62), 450, 3);
  c.fillStyle = 'rgba(0,0,0,0.25)';
  c.fillRect(0, Y(-44), 450, 4);
}

const SHIRTS = ['#e8303a', '#ffffff', '#ffd21f', '#3fb0ff', '#7ee04f', '#ff8a1f', '#ff4fd8', '#1d1d2b'];
const SKIN = ['#ffd9b8', '#f2c29b', '#d9a27a', '#b97a52', '#8d5a3a'];

function paintCrowd(c: CanvasRenderingContext2D, world: number, row: number, part: number): void {
  const r = rng(world * 1000 + row * 31 + part * 7 + 1);
  for (let x = 4; x < 150; x += 11 + r() * 4) {
    const shirt = SHIRTS[Math.floor(r() * SHIRTS.length)];
    const skin = SKIN[Math.floor(r() * SKIN.length)];
    const y = 22;
    c.fillStyle = shirt;
    c.beginPath();
    c.roundRect(x - 5, y - 10, 10, 12, 4);
    c.fill();
    ell(c, x, y - 14, 4.4, 4.6, skin);
    const hat = r();
    if (world === 2 && hat < 0.7) {
      c.fillStyle = SHIRTS[Math.floor(r() * 5)];
      c.beginPath();
      c.ellipse(x, y - 16, 4.6, 3.5, 0, Math.PI, Math.PI * 2);
      c.fill();
    } else if (world === 3 && hat < 0.4) {
      ell(c, x, y - 17, 7, 1.6, '#8a5a2a');
      c.fillStyle = '#8a5a2a';
      c.fillRect(x - 3, y - 22, 6, 5);
    } else if (world === 5 && hat < 0.5) {
      c.fillStyle = r() < 0.5 ? '#50f0ff' : '#ff4fd8';
      c.fillRect(x - 4, y - 15, 8, 2);
    } else {
      c.fillStyle = ['#2b1d14', '#c9892f', '#1a1a1a', '#7a2f1a'][Math.floor(r() * 4)];
      c.beginPath();
      c.ellipse(x, y - 17, 4.4, 2.6, 0, Math.PI, Math.PI * 2);
      c.fill();
    }
    if (r() < 0.12) {
      // a waving flag
      c.fillStyle = '#6b4a2a';
      c.fillRect(x + 4, y - 30, 1.4, 20);
      c.fillStyle = r() < 0.5 ? '#e8303a' : PALETTES[world].boardFace;
      c.fillRect(x + 5, y - 30, 10, 7);
    }
  }
}

/** Draws the backdrop for the camera; excite (0..1) makes the crowd jump. */
export function drawBackdrop(ctx: CanvasRenderingContext2D, world: number, camY: number, t: number, excite: number, withSky = true): void {
  if (camY > -40) return;
  drawSprite(ctx, `back${withSky ? '' : '3'}:${world}`, 450, BACK_H, 0, 0, 0, BACK_TOP - camY, (c) => paintBackdrop(c, world, withSky));
  for (let row = 0; row < ROWS.length; row++) {
    for (let part = 0; part < 3; part++) {
      const ph = row * 1.3 + part * 2.1;
      const calm = Math.sin(t * 2.2 + ph) * 1;
      const jump = Math.abs(Math.sin(t * 11 + ph)) * 7 * excite;
      const y = ROWS[row] - camY - 22 - calm - jump;
      drawSprite(ctx, `crowd:${world}:${row}:${part}`, 150, 34, 0, 0, part * 150, y, (c) => paintCrowd(c, world, row, part));
    }
    // the stand edge in front of each row hides the legs
    const stand = world === 5 ? '#241a55' : world === 4 ? '#8d8a70' : world === 3 ? '#a0683a' : world === 1 ? '#8a6a44' : world === 2 ? '#d8e8f5' : '#9aa6b4';
    ctx.fillStyle = shade(stand, -0.2 + row * 0.04);
    ctx.fillRect(0, ROWS[row] - camY + 4, 450, 4);
  }
  if (world === 5) {
    // sweeping light beams
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const a = Math.sin(t * 0.7 + i * 2) * 0.5;
      const x = 80 + i * 145;
      const y = BACK_TOP - camY + 40;
      const g = ctx.createLinearGradient(x, y, x + Math.sin(a) * 300, y + 300);
      g.addColorStop(0, i % 2 ? 'rgba(255,79,216,0.25)' : 'rgba(80,240,255,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - 4, y);
      ctx.lineTo(x + Math.sin(a) * 300 - 50, y + 300);
      ctx.lineTo(x + Math.sin(a) * 300 + 50, y + 300);
      ctx.lineTo(x + 4, y);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Light weather in screen space; no objects are kept. */
export function drawWeather(ctx: CanvasRenderingContext2D, world: number, t: number, camY: number, H: number): void {
  ctx.save();
  const scroll = -camY * 0.6;
  const wrapY = (y: number): number => ((y % (H + 40)) + H + 40) % (H + 40) - 20;
  switch (world) {
    case 0:
      for (let i = 0; i < 12; i++) {
        const x = (hash(i * 3) * 470 + t * (14 + hash(i) * 20)) % 470 - 10;
        const y = wrapY(hash(i * 5) * H + t * 22 + scroll);
        ctx.save();
        ctx.translate(x + Math.sin(t * 2 + i) * 10, y);
        ctx.rotate(t * 2 + i);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,220,90,0.85)' : 'rgba(120,200,80,0.8)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4, 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    case 1: {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 14; i++) {
        const x = (hash(i * 7) * 600 + t * 260) % 600 - 80;
        const y = wrapY(hash(i * 11) * H + scroll);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 30, y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(30,40,50,0.75)';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 3; i++) {
        const x = (hash(i + 40) * 500 + t * (30 + i * 8)) % 520 - 40;
        const y = 120 + i * 70 + Math.sin(t + i) * 10;
        const f = Math.sin(t * 7 + i) * 4;
        ctx.beginPath();
        ctx.moveTo(x - 9, y - f);
        ctx.quadraticCurveTo(x - 4, y - 4, x, y);
        ctx.quadraticCurveTo(x + 4, y - 4, x + 9, y - f);
        ctx.stroke();
      }
      break;
    }
    case 2:
      for (let i = 0; i < 46; i++) {
        const x = (hash(i * 3) * 470 + Math.sin(t * 0.8 + i) * 18 + t * 10) % 470;
        const y = wrapY(hash(i * 9) * H + t * (30 + hash(i) * 40) + scroll);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.arc(x, y, 1 + hash(i * 13) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 3:
      for (let i = 0; i < 26; i++) {
        const x = (hash(i * 3) * 500 + t * (60 + hash(i) * 60)) % 500 - 25;
        const y = wrapY(hash(i * 9) * H + Math.sin(t + i) * 8 + scroll);
        ctx.fillStyle = 'rgba(255,225,170,0.5)';
        ctx.beginPath();
        ctx.arc(x, y, 1.2 + hash(i) * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 4:
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 18; i++) {
        const x = hash(i * 3) * 450 + Math.sin(t * 0.7 + i * 2) * 20;
        const y = wrapY(hash(i * 9) * H + Math.cos(t * 0.5 + i) * 20 + scroll);
        const a = 0.4 + 0.4 * Math.sin(t * 3 + i * 1.7);
        const g = ctx.createRadialGradient(x, y, 0, x, y, 7);
        g.addColorStop(0, `rgba(230,255,120,${a})`);
        g.addColorStop(1, 'rgba(230,255,120,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 7, y - 7, 14, 14);
      }
      break;
    case 5:
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 24; i++) {
        const x = hash(i * 3) * 450;
        const y = wrapY(hash(i * 9) * H - t * (40 + hash(i) * 50) + scroll);
        ctx.fillStyle = i % 2 ? 'rgba(80,240,255,0.6)' : 'rgba(255,79,216,0.6)';
        ctx.fillRect(x, y, 2, 6);
      }
      break;
  }
  ctx.restore();
}

/** World y of the stand wall behind the goal in the camera view. */
export const STAND_Y = -80;

/**
 * The scenery and the stand with the crowd as a wall at the far end of the field, seen from the
 * camera (three copies side by side, so it is as wide as a stadium).
 */
export function drawBackdrop3D(ctx: CanvasRenderingContext2D, v: View, world: number, t: number, excite: number): void {
  const k = kAt(v, STAND_Y);
  const base = sy(v, STAND_Y, 0);
  for (const tile of [-1, 0, 1]) {
    const x = 225 + (tile * 450 - v.x) * k;
    if (x + 450 * k < -10 || x > 460) continue;
    ctx.save();
    ctx.translate(x, base);
    ctx.scale(k, k);
    drawBackdrop(ctx, world, -40, t + tile * 0.7, excite, false);
    ctx.restore();
  }
}
