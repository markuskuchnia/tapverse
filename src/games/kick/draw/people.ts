/** The red defenders, the bosses and the goalkeeper: chunky, cute and drawn in code. */
import { shade } from '../../../core/color';
import { hash } from '../../../core/math';

const SKINS = ['#ffd9b8', '#f2c29b', '#d9a27a', '#b97a52', '#8d5a3a', '#ffe2c6'];
const HAIRS = ['#2b1d14', '#5a3a22', '#c9892f', '#1a1a1a', '#e8c26a', '#7a2f1a'];

export type Pose = 'idle' | 'walk' | 'run' | 'alert' | 'windup' | 'slide' | 'lying' | 'down' | 'recover' | 'cheer';

export interface FigureOpts {
  /** Ground position on screen. */
  x: number;
  y: number;
  /** Size factor (1 = normal defender). */
  s: number;
  face: number;
  pose: Pose;
  /** Walk phase (distance walked). */
  walk: number;
  t: number;
  /** Seconds in the current pose. */
  st: number;
  /** Look seed (skin, hair, style). */
  seed: number;
  world: number;
  boss: boolean;
  /** Slide direction (x part). */
  lx?: number;
}

function ell(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient): void {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  c.fill();
}

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient): void {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

interface Kit {
  shirt: string;
  shirtDark: string;
  shorts: string;
  socks: string;
  number: string;
}

const RED: Kit = { shirt: '#e8303a', shirtDark: '#a8121e', shorts: '#ffffff', socks: '#e8303a', number: '#ffffff' };
const KEEPER: Kit = { shirt: '#ffd21f', shirtDark: '#c99a00', shorts: '#1d1d2b', socks: '#ffd21f', number: '#1d1d2b' };

/** Draws one upright figure, feet at (0, 0), in local units (about 44 high). */
function body(c: CanvasRenderingContext2D, o: FigureOpts, kit: Kit, keeper: boolean): void {
  const fx = Math.cos(o.face);
  const fy = Math.sin(o.face);
  const back = fy < -0.45;
  const side = Math.abs(fx) > 0.75 && !back ? Math.sign(fx) : 0;
  const moving = o.pose === 'walk' || o.pose === 'run';
  const phase = o.walk * (o.pose === 'run' ? 0.16 : 0.13);
  const swing = moving ? Math.sin(phase) : 0;
  const crouch = o.pose === 'windup' || o.pose === 'recover' ? 4 : 0;
  const bob = moving ? Math.abs(Math.sin(phase)) * 2 : Math.sin(o.t * 3 + o.seed) * 0.6;
  const skin = SKINS[Math.floor(hash(o.seed * 3.1) * SKINS.length)];
  const hair = HAIRS[Math.floor(hash(o.seed * 5.7) * HAIRS.length)];

  // legs
  for (const k of [-1, 1]) {
    const lx = k * 4.5 + side * 1;
    const lift = moving ? Math.max(0, swing * k) * 4 : 0;
    const step = moving ? swing * k * 3 : 0;
    rr(c, lx - 2.6, -12 + crouch * 0.5 - lift, 5.2, 9, 2, kit.socks);
    c.fillStyle = '#ffffff';
    c.fillRect(lx - 2.6, -7 + crouch * 0.5 - lift, 5.2, 1.4);
    ell(c, lx + side * 1.5 + step * 0.3, -2.2 - lift, 3.8, 2.4, '#1d1d24');
    ell(c, lx + side * 1.5 + step * 0.3 - 1, -3 - lift, 1.4, 0.8, 'rgba(255,255,255,0.4)');
  }
  c.save();
  c.translate(0, -bob + crouch);
  // shorts
  rr(c, -8, -17, 16, 7, 3, kit.shorts);
  // torso
  const g = c.createLinearGradient(-10, 0, 10, 0);
  g.addColorStop(0, kit.shirtDark);
  g.addColorStop(0.35, kit.shirt);
  g.addColorStop(1, kit.shirtDark);
  rr(c, -10, -31, 20, 16, 6, g);
  // arms
  const armUp = o.pose === 'alert' || o.pose === 'cheer' || keeper;
  for (const k of [-1, 1]) {
    const a = armUp ? -0.9 - (o.pose === 'cheer' ? Math.sin(o.t * 14) * 0.3 : 0) : moving ? -swing * k * 0.7 : 0.15;
    c.save();
    c.translate(k * 10, -28);
    c.rotate(k * (keeper ? 1.1 : 0.25) + (armUp ? -k * 0.4 : 0) + a * k * 0.6);
    rr(c, -2.5, 0, 5, 10, 2.5, kit.shirt);
    ell(c, 0, 11, keeper ? 3.6 : 2.6, keeper ? 3.6 : 2.6, keeper ? '#ffffff' : skin);
    c.restore();
  }
  // number
  if (!side) {
    c.fillStyle = kit.number;
    c.font = '900 8px ui-rounded, system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const n = keeper ? 1 : 2 + Math.floor(hash(o.seed * 9.3) * 9);
    c.fillText(String(n), 0, back ? -23 : -22);
  } else {
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.fillRect(-side * 2 - 1, -30, 2, 14);
  }
  // head
  const hy = -40;
  ell(c, 0, hy + 1, 10.5, 10, shade(skin, -0.2));
  ell(c, 0, hy, 10, 9.6, skin);
  const style = Math.floor(hash(o.seed * 7.7) * 5);
  if (back) {
    ell(c, 0, hy - 1, 10.2, 9.2, hair);
  } else {
    // hair on top
    c.fillStyle = hair;
    c.beginPath();
    if (style === 0) {
      // spikes
      c.moveTo(-10, hy - 2);
      for (let i = 0; i <= 5; i++) c.lineTo(-10 + i * 4, hy - 10 - (i % 2) * 4);
      c.lineTo(10, hy - 2);
      c.closePath();
    } else if (style === 1) {
      c.ellipse(0, hy - 5, 10.4, 6, 0, Math.PI, Math.PI * 2);
    } else if (style === 2) {
      // mohawk
      c.ellipse(0, hy - 9, 2.8, 6, 0, 0, Math.PI * 2);
    } else if (style === 3) {
      c.ellipse(0, hy - 5, 10.6, 6.5, 0, Math.PI * 1.05, Math.PI * 1.95);
      c.rect(-10.4, hy - 6, 3, 6);
      c.rect(7.4, hy - 6, 3, 6);
    } else {
      c.ellipse(-2, hy - 6, 9, 5, -0.3, Math.PI, Math.PI * 2);
    }
    c.fill();
    // face
    const ex = fx * 3 + side * 1.5;
    const ey = Math.max(-1, fy) * 1.5;
    const angry = !keeper;
    for (const k of [-1, 1]) {
      if (side && k === -side) continue;
      const x = k * 3.6 + ex;
      ell(c, x, hy + 1 + ey, 2.6, 3, '#ffffff');
      ell(c, x + fx * 0.9, hy + 1.5 + ey, 1.4, 1.7, '#1d1d24');
      if (angry) {
        c.strokeStyle = shade(hair, -0.2);
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(x - 2.6 * k, hy - 3.6 + ey);
        c.lineTo(x + 2.2 * k, hy - 2 + ey);
        c.stroke();
      }
    }
    // mouth
    c.strokeStyle = '#7a2a1a';
    c.lineWidth = 1.3;
    c.beginPath();
    if (o.pose === 'alert' || o.pose === 'windup') c.ellipse(ex, hy + 6 + ey, 1.8, 1.4, 0, 0, Math.PI * 2);
    else if (keeper) c.arc(ex, hy + 4.5 + ey, 2.4, 0.3, Math.PI - 0.3);
    else {
      c.moveTo(ex - 2.5, hy + 6.5 + ey);
      c.lineTo(ex + 2.5, hy + 5.5 + ey);
    }
    c.stroke();
    // cheeks
    ell(c, -6 + ex, hy + 4 + ey, 1.8, 1.1, 'rgba(255,90,90,0.35)');
    ell(c, 6 + ex, hy + 4 + ey, 1.8, 1.1, 'rgba(255,90,90,0.35)');
  }
  if (keeper) {
    // cap
    c.fillStyle = '#1d1d2b';
    c.beginPath();
    c.ellipse(0, hy - 6, 10.5, 5.5, 0, Math.PI, Math.PI * 2);
    c.fill();
    if (!back) rr(c, -6 + fx * 4, hy - 7, 12, 3, 1.5, '#1d1d2b');
  } else if (o.boss) {
    bossGear(c, o, hy, back);
  } else {
    worldGear(c, o.world, hy, back, o.seed);
  }
  c.restore();
}

/** Small accessory of the normal defenders of each world. */
function worldGear(c: CanvasRenderingContext2D, world: number, hy: number, back: boolean, seed: number): void {
  switch (world) {
    case 1: // bandana
      rr(c, -10.5, hy - 7, 21, 4, 2, '#1f3a8a');
      if (back) {
        c.fillStyle = '#1f3a8a';
        c.beginPath();
        c.moveTo(2, hy - 4);
        c.lineTo(7, hy + 3);
        c.lineTo(9, hy - 3);
        c.fill();
      }
      break;
    case 2: // beanie with pompom
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.ellipse(0, hy - 4, 10.8, 7.5, 0, Math.PI, Math.PI * 2);
      c.fill();
      rr(c, -11, hy - 5, 22, 3.5, 1.5, '#e8303a');
      ell(c, 0, hy - 12, 3, 3, '#e8303a');
      break;
    case 3: // headscarf against the sun
      rr(c, -10.5, hy - 8, 21, 5, 2, '#f2e2c4');
      break;
    case 4: // leaf headband
      rr(c, -10.5, hy - 6, 21, 2.5, 1, '#2f8a3a');
      for (let i = 0; i < 3; i++) {
        c.fillStyle = '#4fbf55';
        c.beginPath();
        c.ellipse(-5 + i * 5, hy - 9, 1.8, 4, -0.5 + i * 0.5, 0, Math.PI * 2);
        c.fill();
      }
      break;
    case 5: // glowing visor
      if (!back) {
        rr(c, -9, hy - 2, 18, 4.2, 2, 'rgba(80,240,255,0.9)');
        c.fillStyle = 'rgba(255,255,255,0.7)';
        c.fillRect(-6, hy - 1.4, 5, 1);
      }
      break;
    default:
      if (hash(seed * 2.3) < 0.4) rr(c, -10.5, hy - 6, 21, 3, 1.5, '#ffffff');
  }
}

/** Headwear and gear of the six bosses. */
function bossGear(c: CanvasRenderingContext2D, o: FigureOpts, hy: number, back: boolean): void {
  switch (o.world) {
    case 0: {
      // crown and captain band
      c.fillStyle = '#ffd23f';
      c.beginPath();
      c.moveTo(-8, hy - 7);
      c.lineTo(-9, hy - 16);
      c.lineTo(-4.5, hy - 11);
      c.lineTo(0, hy - 18);
      c.lineTo(4.5, hy - 11);
      c.lineTo(9, hy - 16);
      c.lineTo(8, hy - 7);
      c.closePath();
      c.fill();
      ell(c, 0, hy - 12, 1.6, 1.6, '#ff3a5a');
      rr(c, -12, -27, 4, 6, 1, '#ffd23f');
      break;
    }
    case 1: {
      // captain hat, eye patch, beard
      c.fillStyle = '#1d1d2b';
      c.beginPath();
      c.moveTo(-15, hy - 5);
      c.quadraticCurveTo(0, hy - 22, 15, hy - 5);
      c.quadraticCurveTo(0, hy - 10, -15, hy - 5);
      c.fill();
      ell(c, 0, hy - 11, 2.5, 2.5, '#ffffff');
      if (!back) {
        c.fillStyle = '#4a2a14';
        c.beginPath();
        c.ellipse(0, hy + 7, 8, 5, 0, 0, Math.PI);
        c.fill();
        ell(c, 3.6, hy + 1, 3, 3, '#1d1d24');
        c.strokeStyle = '#1d1d24';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-10, hy - 4);
        c.lineTo(8, hy);
        c.stroke();
      }
      break;
    }
    case 2: {
      // fur hat with horns, ice shoulder pads
      c.fillStyle = '#e9f3fb';
      c.beginPath();
      c.ellipse(0, hy - 5, 11.5, 7, 0, Math.PI, Math.PI * 2);
      c.fill();
      for (const k of [-1, 1]) {
        c.fillStyle = '#9edaf3';
        c.beginPath();
        c.moveTo(k * 8, hy - 8);
        c.quadraticCurveTo(k * 16, hy - 12, k * 14, hy - 22);
        c.lineTo(k * 11, hy - 10);
        c.closePath();
        c.fill();
        ell(c, k * 11, -29, 6, 4, '#bfefff');
      }
      if (!back) {
        c.fillStyle = 'rgba(230,248,255,0.95)';
        c.beginPath();
        c.ellipse(0, hy + 8, 7, 5, 0, 0, Math.PI);
        c.fill();
      }
      break;
    }
    case 3: {
      // cowboy hat, mustache, sheriff star
      c.fillStyle = '#8a5a2a';
      ell(c, 0, hy - 6, 17, 4, '#7a4a20');
      rr(c, -8, hy - 16, 16, 11, 4, '#8a5a2a');
      c.fillStyle = '#5e3616';
      c.fillRect(-8, hy - 8, 16, 2.5);
      if (!back) {
        c.fillStyle = '#3d2410';
        c.beginPath();
        c.ellipse(-2.5, hy + 4.5, 3.5, 1.6, 0.3, 0, Math.PI * 2);
        c.ellipse(2.5, hy + 4.5, 3.5, 1.6, -0.3, 0, Math.PI * 2);
        c.fill();
        // star on the shirt
        c.fillStyle = '#ffd23f';
        c.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const r = i % 2 === 0 ? 4 : 1.8;
          c.lineTo(-5 + Math.cos(a) * r, -26 + Math.sin(a) * r);
        }
        c.fill();
      }
      break;
    }
    case 4: {
      // feather crown and mask
      const cols = ['#ff4d4d', '#ffd23f', '#4fbf55', '#3fb0ff', '#ff8a1f'];
      for (let i = 0; i < 5; i++) {
        c.save();
        c.translate(0, hy - 6);
        c.rotate(-0.8 + i * 0.4);
        c.fillStyle = cols[i];
        c.beginPath();
        c.ellipse(0, -10, 2.6, 8, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      rr(c, -11, hy - 8, 22, 4, 2, '#ffd23f');
      if (!back) {
        c.fillStyle = 'rgba(255,210,63,0.85)';
        c.beginPath();
        c.moveTo(-9, hy - 3);
        c.lineTo(9, hy - 3);
        c.lineTo(6, hy + 4);
        c.lineTo(-6, hy + 4);
        c.closePath();
        c.fill();
        ell(c, -3.6, hy + 0.5, 2, 1.6, '#1d1d24');
        ell(c, 3.6, hy + 0.5, 2, 1.6, '#1d1d24');
      }
      break;
    }
    case 5: {
      // robot helmet with visor and antenna
      rr(c, -11, hy - 11, 22, 18, 6, '#c9d3e0');
      rr(c, -11, hy - 11, 22, 5, 3, '#e9eef5');
      if (!back) {
        rr(c, -9, hy - 4, 18, 6, 3, '#1d1d2b');
        const k = 0.5 + 0.5 * Math.sin(o.t * 6);
        rr(c, -8 + k * 10, hy - 3, 6, 4, 2, '#ff3a6a');
      }
      c.strokeStyle = '#8a96a8';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(0, hy - 11);
      c.lineTo(0, hy - 19);
      c.stroke();
      ell(c, 0, hy - 20, 2.4, 2.4, Math.sin(o.t * 8) > 0 ? '#ff3a6a' : '#50f0ff');
      break;
    }
  }
}

function shadow(c: CanvasRenderingContext2D, x: number, y: number, s: number, w = 1): void {
  ell(c, x, y, 13 * s * w, 5 * s, 'rgba(0,0,0,0.28)');
}

function stars(c: CanvasRenderingContext2D, x: number, y: number, t: number, s: number): void {
  for (let i = 0; i < 3; i++) {
    const a = t * 4 + (i * Math.PI * 2) / 3;
    const sx = x + Math.cos(a) * 11 * s;
    const sy = y + Math.sin(a) * 4 * s;
    c.fillStyle = '#ffe14d';
    c.beginPath();
    for (let k = 0; k < 10; k++) {
      const aa = -Math.PI / 2 + (k * Math.PI) / 5;
      const r = (k % 2 === 0 ? 3.6 : 1.5) * s;
      c.lineTo(sx + Math.cos(aa) * r, sy + Math.sin(aa) * r);
    }
    c.closePath();
    c.fill();
  }
}

/** A defender (or boss) in any pose. */
export function drawDefender(c: CanvasRenderingContext2D, o: FigureOpts): void {
  const s = o.s;
  if (o.pose === 'slide' || o.pose === 'lying' || o.pose === 'down') {
    const dir = o.pose === 'down' ? (hash(o.seed) < 0.5 ? -1 : 1) : (o.lx ?? 1) >= 0 ? 1 : -1;
    const fall = o.pose === 'down' ? Math.min(1, o.st / 0.35) : 1;
    shadow(c, o.x, o.y, s, 1 + fall * 0.8);
    c.save();
    c.translate(o.x, o.y);
    c.scale(s, s);
    if (o.pose === 'down') {
      // stumbles and lands on his back, legs up
      const lift = Math.sin(fall * Math.PI) * 10;
      c.translate(0, -lift);
      c.rotate(-dir * fall * 1.45);
      body(c, { ...o, pose: 'idle', face: Math.PI / 2 }, RED, false);
    } else {
      c.rotate(dir * 1.25);
      body(c, { ...o, pose: 'idle', face: dir > 0 ? 0 : Math.PI }, RED, false);
    }
    c.restore();
    if (o.pose === 'down' && o.st > 0.3) stars(c, o.x - dir * 30 * s, o.y - 12 * s, o.t, s);
    return;
  }
  shadow(c, o.x, o.y, s);
  c.save();
  c.translate(o.x, o.y);
  c.scale(s, s);
  if (o.pose === 'run') c.rotate(Math.cos(o.face) * 0.12);
  body(c, o, RED, false);
  c.restore();
  if (o.pose === 'alert' && o.st < 0.7) {
    const pop = Math.min(1, o.st / 0.12);
    const y = o.y - 62 * s - pop * 4;
    c.save();
    c.translate(o.x, y);
    c.scale(pop, pop);
    rr(c, -7, -11, 14, 20, 6, '#ffffff');
    c.fillStyle = '#e8303a';
    c.font = '900 16px ui-rounded, system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('!', 0, 0);
    c.restore();
  }
}

/** The goalkeeper: track = ready stance, dive = flying sideways, hold = ball in his arms. */
export function drawKeeper(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  state: string,
  dir: number,
  st: number,
  t: number,
  vx: number,
): void {
  const o: FigureOpts = { x, y, s: 1.05, face: Math.PI / 2, pose: Math.abs(vx) > 20 ? 'walk' : 'idle', walk: x * 1.2, t, st, seed: 41, world: 0, boss: false };
  if (state === 'dive') {
    const k = Math.min(1, st / 0.15);
    shadow(c, x, y, 1.1, 1.6);
    c.save();
    c.translate(x, y - Math.sin(Math.min(1, st / 0.4) * Math.PI) * 8);
    c.scale(1.05, 1.05);
    c.rotate(dir * 1.3 * k);
    body(c, o, KEEPER, true);
    c.restore();
    return;
  }
  if (state === 'beaten') {
    shadow(c, x, y, 1.1);
    c.save();
    c.translate(x, y + 4);
    c.scale(1.05, 0.92);
    body(c, { ...o, pose: 'idle' }, KEEPER, true);
    c.restore();
    return;
  }
  shadow(c, x, y, 1.1);
  c.save();
  c.translate(x, y);
  c.scale(1.05, 1.05);
  body(c, o, KEEPER, true);
  c.restore();
}
