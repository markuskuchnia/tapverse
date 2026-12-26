/** The chasing drones of Street Dash: data and drawing of all drone skins. Looks only, never changes the rules. */
import { mix, rgba, shade } from '../../core/color';
import { drawCircle, drawGlow, fillRoundRect, roundRect } from '../../core/ui';

export interface DroneDef {
  id: string;
  /** German, short. */
  name: string;
  /** Silver coins; 0 for 'classic' and quest drones. */
  price: number;
  /** Quest id that unlocks it (then price is 0). */
  quest?: string;
}

export const DRONES: DroneDef[] = [
  { id: 'classic', name: 'Wachi', price: 0 },
  { id: 'patrol', name: 'Streife', price: 1000 },
  { id: 'bug', name: 'Käfi', price: 1800 },
  { id: 'telly', name: 'Flimmi', price: 2600 },
  { id: 'pumpkin', name: 'Kürbi', price: 0, quest: 'rolls-300' },
  { id: 'shark', name: 'Haifi', price: 3600 },
  { id: 'owl', name: 'Uhu', price: 5000 },
  { id: 'ghost', name: 'Buhu', price: 0, quest: 'world-4' },
  { id: 'racer', name: 'Turbo', price: 6500 },
  { id: 'stealth', name: 'Phantom', price: 8000 },
  { id: 'cloud', name: 'Wolki', price: 0, quest: 'shield-10' },
  { id: 'gold', name: 'Goldi', price: 10000 },
  { id: 'knight', name: 'Ritter', price: 13000 },
  { id: 'ufo', name: 'Ufo', price: 0, quest: 'score-50000' },
  { id: 'crystal', name: 'Kristall', price: 16000 },
  { id: 'dragon', name: 'Drako', price: 0, quest: 'world-10' },
];

export function findDrone(id: string): DroneDef {
  return DRONES.find((d) => d.id === id) ?? DRONES[0];
}

export interface DroneDrawOpts {
  /** 'back' in the game (we see its rear), 'front' in shop and menus (we see its face). */
  facing: 'back' | 'front';
  /** Seconds, for rotor blur, blinking and bobbing. */
  t: number;
  /** After a stumble: siren flashing, eye and rear lights red. */
  alert: boolean;
  /** 0..1, claws reaching down and closing. */
  grab: number;
  /** Bank angle in radians when it moves sideways. */
  tilt: number;
  /** 0..1 forward lean when chasing fast. */
  pitch: number;
}

// ---------------------------------------------------------------- frame state and small helpers

interface Frame {
  t: number;
  alert: boolean;
  grab: number;
  pitch: number;
  front: boolean;
  /** -1..1, where the eye looks. */
  look: number;
  /** 0..1, eyelid closed. */
  blink: number;
  /** Siren phase: true = red lit, false = blue lit. */
  flash: boolean;
}

type Ctx = CanvasRenderingContext2D;
type Paint = (ctx: Ctx, f: Frame) => void;

const TAU = Math.PI * 2;
const ALERT_RED = '#ff2a2a';

function ell(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU);
}

function poly(ctx: Ctx, pts: number[]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
}

function lin(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

function rad(ctx: Ctx, x: number, y: number, r: number, stops: [number, string][], fx = x, fy = y): CanvasGradient {
  const g = ctx.createRadialGradient(fx, fy, 0, x, y, r);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

function line(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, color: string, w: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function bolt(ctx: Ctx, x: number, y: number, r: number): void {
  drawCircle(ctx, x, y, r, '#5d6472');
  drawCircle(ctx, x - r * 0.25, y - r * 0.25, r * 0.5, '#c9ced8');
}

/** Yellow/black warning stripes inside a box. */
function hazard(ctx: Ctx, x: number, y: number, w: number, h: number, a: string, b: string): void {
  ctx.save();
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.clip();
  ctx.fillStyle = b;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = a;
  for (let i = -1; i < w / h + 1; i++) {
    const sx = x + i * h * 1.6;
    poly(ctx, [sx, y + h, sx + h * 0.8, y + h, sx + h * 1.6, y, sx + h * 0.8, y]);
    ctx.fill();
  }
  ctx.restore();
}

/** A rear thruster vent with grill and a soft glow. */
function vent(ctx: Ctx, f: Frame, x: number, y: number, r: number, glow: string): void {
  const flick = 0.85 + Math.sin(f.t * 23 + x) * 0.08 + Math.sin(f.t * 37 + y) * 0.07;
  drawCircle(ctx, x, y, r, rad(ctx, x, y, r, [[0.7, '#3a3f4c'], [1, '#1b1e25']]));
  drawCircle(ctx, x, y, r * 0.78, '#0b0d12');
  drawCircle(ctx, x, y, r * 0.66, rad(ctx, x, y, r * 0.66, [[0, rgba(glow, 0.95 * flick)], [0.6, rgba(glow, 0.45 * flick)], [1, rgba(glow, 0)]]));
  drawGlow(ctx, x, y, r * 1.7 * flick, rgba(glow, 0.45));
  ctx.strokeStyle = 'rgba(20,22,28,0.85)';
  ctx.lineWidth = Math.max(1, r * 0.13);
  for (let i = -1; i <= 1; i++) {
    const yy = y + i * r * 0.36;
    const hw = Math.sqrt(Math.max(0, (r * 0.78) ** 2 - (i * r * 0.36) ** 2));
    ctx.beginPath();
    ctx.moveTo(x - hw, yy);
    ctx.lineTo(x + hw, yy);
    ctx.stroke();
  }
  drawCircle(ctx, x, y, r * 0.2, '#4a505e');
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = Math.max(0.8, r * 0.1);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.92, Math.PI * 1.1, Math.PI * 1.7);
  ctx.stroke();
}

/** A rear light. Red and stronger when alert. */
function rearLight(ctx: Ctx, f: Frame, x: number, y: number, w: number, h: number, color: string): void {
  const c = f.alert ? ALERT_RED : color;
  const on = f.alert ? Math.sin(f.t * 14) > -0.2 : true;
  fillRoundRect(ctx, x - 1.2, y - 1.2, w + 2.4, h + 2.4, Math.min(w, h) / 2 + 1, '#15171d');
  fillRoundRect(ctx, x, y, w, h, Math.min(w, h) / 2, on ? lin(ctx, x, y, x, y + h, [[0, shade(c, 0.45)], [1, c]]) : shade(c, -0.6));
  if (on) drawGlow(ctx, x + w / 2, y + h / 2, Math.max(w, h) * (f.alert ? 1.8 : 1.1), rgba(c, f.alert ? 0.75 : 0.4));
  fillRoundRect(ctx, x + w * 0.15, y + h * 0.12, w * 0.7, Math.max(1, h * 0.22), 1, 'rgba(255,255,255,0.45)');
}

/** A row of small blinking status LEDs. */
function leds(ctx: Ctx, f: Frame, x: number, y: number, dx: number, dy: number, colors: string[]): void {
  colors.forEach((c, i) => {
    const on = Math.sin(f.t * (3 + i * 1.7) + i * 2.1) > -0.3;
    const col = f.alert ? (i % 2 === 0 ? ALERT_RED : '#ffb020') : c;
    drawCircle(ctx, x + dx * i, y + dy * i, 2.6, '#14161c');
    drawCircle(ctx, x + dx * i, y + dy * i, 1.8, on ? col : shade(col, -0.65));
    if (on) drawGlow(ctx, x + dx * i, y + dy * i, 6, rgba(col, 0.5));
  });
}

function sparkle(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number): void {
  if (alpha <= 0.02 || r <= 0.2) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
  ctx.restore();
}

function antenna(ctx: Ctx, f: Frame, x0: number, y0: number, x1: number, y1: number, tip: string): void {
  ctx.lineCap = 'round';
  line(ctx, x0, y0, x1, y1, '#2b2f3a', 2.6);
  line(ctx, x0 - 0.6, y0, x1 - 0.6, y1, 'rgba(255,255,255,0.25)', 0.8);
  drawCircle(ctx, x0, y0, 3.2, '#2b2f3a');
  const on = Math.sin(f.t * 4 + x0) > 0 || f.alert;
  const c = f.alert ? ALERT_RED : tip;
  drawCircle(ctx, x1, y1, 3.4, on ? c : shade(c, -0.55));
  if (on) drawGlow(ctx, x1, y1, f.alert ? 14 : 9, rgba(c, 0.6));
  drawCircle(ctx, x1 - 1, y1 - 1.2, 1, 'rgba(255,255,255,0.8)');
}

interface EyeOpts {
  /** Color of the eyelid when blinking (usually the body color). */
  lid: string;
  /** Color of the metal ring around the lens. */
  ring?: string;
  /** Slit pupil (dragon). */
  slit?: boolean;
  /** Without the outer housing (eye sits on a screen or in a carved hole). */
  bare?: boolean;
}

/** The camera eye: housing, lens rings, glowing iris, pupil and reflections. */
function eye(ctx: Ctx, f: Frame, x: number, y: number, r: number, iris: string, o: EyeOpts): void {
  const c = f.alert ? ALERT_RED : iris;
  if (!o.bare) {
    const ring = o.ring ?? '#3a3f4c';
    drawCircle(ctx, x, y, r * 1.3, lin(ctx, x, y - r * 1.3, x, y + r * 1.3, [[0, shade(ring, 0.35)], [1, shade(ring, -0.45)]]));
    drawCircle(ctx, x, y, r * 1.14, '#101217');
  }
  drawCircle(ctx, x, y, r, rad(ctx, x, y, r, [[0, shade(c, -0.55)], [0.75, '#120c10'], [1, '#050608']]));
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = Math.max(0.7, r * 0.06);
  for (const k of [0.84, 0.64]) {
    ctx.beginPath();
    ctx.arc(x, y, r * k, 0, TAU);
    ctx.stroke();
  }
  const lx = x + f.look * r * 0.28;
  const ly = y + Math.sin(f.t * 0.9) * r * 0.08;
  drawGlow(ctx, lx, ly, r * (f.alert ? 2.1 : 1.5), rgba(c, f.alert ? 0.85 : 0.55));
  drawCircle(ctx, lx, ly, r * 0.5, rad(ctx, lx, ly, r * 0.5, [[0, shade(c, 0.55)], [0.55, c], [1, shade(c, -0.25)]]));
  if (o.slit) {
    ell(ctx, lx, ly, r * 0.12, r * 0.42);
    ctx.fillStyle = '#120808';
    ctx.fill();
  } else {
    drawCircle(ctx, lx, ly, r * 0.2, '#16080a');
    drawCircle(ctx, lx, ly, r * 0.08, 'rgba(255,255,255,0.6)');
  }
  // reflections
  ell(ctx, x - r * 0.38, y - r * 0.42, r * 0.28, r * 0.17, -0.6);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fill();
  drawCircle(ctx, x + r * 0.42, y + r * 0.36, r * 0.08, 'rgba(255,255,255,0.55)');
  if (f.blink > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r * 1.02, 0, TAU);
    ctx.clip();
    ctx.fillStyle = o.lid;
    ctx.fillRect(x - r * 1.1, y - r * 1.1, r * 2.2, r * 2.2 * f.blink);
    ctx.strokeStyle = shade(o.lid, -0.4);
    ctx.lineWidth = Math.max(1, r * 0.1);
    ctx.beginPath();
    ctx.moveTo(x - r, y - r * 1.1 + r * 2.2 * f.blink);
    ctx.lineTo(x + r, y - r * 1.1 + r * 2.2 * f.blink);
    ctx.stroke();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- shared parts: rotors, arms, claws, siren

interface Skin {
  arm: string;
  motor: string;
  blade: string;
  /** One blade color per rotor (order: far left, far right, near left, near right). */
  blades?: string[];
  /** Ducted fans: ring color. */
  duct?: string;
  ductGlow?: string;
  /** false: no rotors (the skin draws its own lift). */
  rotors: boolean;
  rotorR: number;
  /** Near pair: hub x, hub y, arm root x, arm root y. */
  near: [number, number, number, number];
  far: [number, number, number, number];
  claw: string;
  clawTip: string;
  clawY: number;
  talon?: boolean;
  /** Siren dome position, or null. */
  siren: [number, number] | null;
  /** Two side lamps (red left, blue right), or null. */
  lamps: [number, number] | null;
  /** Searchlight cone when alert. */
  beam: boolean;
  alpha?: (f: Frame) => number;
  under?: Paint;
  body: Paint;
  over?: Paint;
}

function arm(ctx: Ctx, sk: Skin, x0: number, y0: number, x1: number, y1: number, s: number): void {
  ctx.lineCap = 'round';
  line(ctx, x0, y0 + 1.8 * s, x1, y1 + 1.8 * s, shade(sk.arm, -0.45), 10 * s);
  line(ctx, x0, y0, x1, y1, sk.arm, 8 * s);
  line(ctx, x0, y0 - 2.4 * s, x1, y1 - 2.4 * s, 'rgba(255,255,255,0.28)', 1.8 * s);
  // cable along the arm
  ctx.strokeStyle = 'rgba(15,15,20,0.55)';
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.moveTo(x0, y0 + 3 * s);
  ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 5 * s, x1, y1 + 3 * s);
  ctx.stroke();
  drawCircle(ctx, x0, y0, 6.5 * s, shade(sk.arm, -0.25));
  drawCircle(ctx, x0, y0, 4.5 * s, shade(sk.arm, 0.1));
  bolt(ctx, x0, y0, 2.2 * s);
  bolt(ctx, x0 + (x1 - x0) * 0.55, y0 + (y1 - y0) * 0.55, 1.6 * s);
}

function rotor(ctx: Ctx, sk: Skin, f: Frame, x: number, y: number, r: number, side: number, near: boolean, idx: number): void {
  const blade = sk.blades ? sk.blades[idx] : sk.blade;
  const mw = r * 0.3;
  const mh = r * 0.34;
  // motor can
  fillRoundRect(ctx, x - mw / 2, y - 4, mw, mh, mw * 0.28, lin(ctx, x - mw / 2, 0, x + mw / 2, 0, [
    [0, shade(sk.motor, -0.35)],
    [0.38, shade(sk.motor, 0.4)],
    [1, shade(sk.motor, -0.5)],
  ]));
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  for (const k of [0.35, 0.6]) {
    ctx.beginPath();
    ctx.moveTo(x - mw / 2 + 1, y - 4 + mh * k);
    ctx.lineTo(x + mw / 2 - 1, y - 4 + mh * k);
    ctx.stroke();
  }
  if (near) {
    // navigation light under the motor
    const c = f.alert ? ALERT_RED : f.front ? (side < 0 ? '#ff4040' : '#40ff7a') : '#ff3b30';
    const on = f.alert ? f.flash === side < 0 : Math.sin(f.t * 5 + side * 1.3) > -0.4;
    drawCircle(ctx, x, y - 4 + mh + 1.5, 2.6, '#14161c');
    drawCircle(ctx, x, y - 4 + mh + 1.5, 1.9, on ? c : shade(c, -0.6));
    if (on) drawGlow(ctx, x, y - 4 + mh + 1.5, f.alert ? 16 : 9, rgba(c, 0.6));
  }
  const dy = y - 6;
  const ry = r * 0.21;
  if (sk.duct) {
    ctx.lineWidth = r * 0.12;
    ctx.strokeStyle = shade(sk.duct, -0.25);
    ctx.beginPath();
    ctx.ellipse(x, dy, r * 1.06, ry * 1.15, 0, Math.PI, TAU);
    ctx.stroke();
  }
  // blur disc
  ell(ctx, x, dy, r, ry);
  ctx.fillStyle = rgba(blade, 0.14);
  ctx.fill();
  ell(ctx, x, dy, r * 0.62, ry * 0.62);
  ctx.fillStyle = rgba(blade, 0.1);
  ctx.fill();
  // spinning blades with a motion trail
  const a0 = f.t * (near ? 43 : 39) * (idx % 2 === 0 ? 1 : -1) + idx * 1.7;
  ctx.lineCap = 'round';
  const alphas = [0.6, 0.32, 0.17, 0.08];
  for (let k = 0; k < 4; k++) {
    const a = a0 - k * 0.3 * (idx % 2 === 0 ? 1 : -1);
    const cx = Math.cos(a) * r * 0.94;
    const cy = Math.sin(a) * ry * 0.94;
    ctx.strokeStyle = rgba(blade, alphas[k]);
    ctx.lineWidth = r * (k === 0 ? 0.1 : 0.13);
    ctx.beginPath();
    ctx.moveTo(x - cx, dy - cy);
    ctx.lineTo(x + cx, dy + cy);
    ctx.stroke();
  }
  ell(ctx, x, dy, r, ry);
  ctx.strokeStyle = rgba(blade, 0.35);
  ctx.lineWidth = 1;
  ctx.stroke();
  if (sk.duct) {
    ctx.lineWidth = r * 0.12;
    ctx.strokeStyle = lin(ctx, x, dy, x, dy + ry * 1.3, [[0, sk.duct], [1, shade(sk.duct, -0.4)]]);
    ctx.beginPath();
    ctx.ellipse(x, dy, r * 1.06, ry * 1.15, 0, 0, Math.PI);
    ctx.stroke();
    if (sk.ductGlow) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = Math.max(1, r * 0.05);
      ctx.strokeStyle = rgba(sk.ductGlow, 0.85);
      ctx.beginPath();
      ctx.ellipse(x, dy + ry * 0.3, r * 1.06, ry * 1.15, 0, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.lineWidth = Math.max(0.8, r * 0.035);
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.ellipse(x, dy - 1, r * 1.06, ry * 1.15, 0, 0.3, Math.PI - 0.3);
      ctx.stroke();
    }
  }
  drawCircle(ctx, x, dy, r * 0.11, shade(sk.motor, 0.2));
  drawCircle(ctx, x - r * 0.03, dy - r * 0.03, r * 0.04, 'rgba(255,255,255,0.7)');
}

function rotorPair(ctx: Ctx, sk: Skin, f: Frame, near: boolean): void {
  if (!sk.rotors) return;
  const s = near ? 1 : 0.8;
  const [hx, hy, ax, ay] = near ? sk.near : sk.far;
  const dy = (near ? (f.front ? 6 : -10) : f.front ? -6 : 4) * f.pitch;
  for (const side of [-1, 1]) {
    const x = side * hx;
    const y = hy + dy;
    arm(ctx, sk, side * ax, ay + dy * 0.3, x, y + 6 * s, s);
    rotor(ctx, sk, f, x, y, sk.rotorR * s, side, near, (near ? 2 : 0) + (side < 0 ? 0 : 1));
  }
}

function claws(ctx: Ctx, sk: Skin, f: Frame): void {
  const g = Math.max(0, Math.min(1, f.grab));
  const open = 1 - g;
  const reach = g * 18 + (f.front ? 0 : f.pitch * 4);
  const y0 = sk.clawY;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const dark = shade(sk.claw, -0.4);
  for (const side of [-1, 1]) {
    const sx = side * 13;
    const ex = side * (25 - g * 6);
    const ey = y0 + 13 + reach * 0.4;
    const wx = side * (17 - g * 7);
    const wy = y0 + 27 + reach;
    fillRoundRect(ctx, sx - 6, y0 - 5, 12, 9, 3, dark);
    line(ctx, sx, y0, ex, ey, dark, 7);
    line(ctx, sx, y0, ex, ey, sk.claw, 5);
    line(ctx, ex, ey, wx, wy, dark, 6);
    line(ctx, ex, ey, wx, wy, sk.claw, 4);
    // hydraulic piston
    line(ctx, sx - side * 3, y0 + 3, (ex + wx) / 2 - side * 2, (ey + wy) / 2, 'rgba(220,225,235,0.55)', 1.4);
    drawCircle(ctx, ex, ey, 3.6, dark);
    bolt(ctx, ex, ey, 1.8);
    if (sk.talon) {
      for (let k = 0; k < 3; k++) {
        const spread = (k - 1) * (0.5 + open * 0.5);
        const tx = wx + side * (spread * 9 - g * 4) - side * k * 1.5;
        const ty = wy + 12 - Math.abs(k - 1) * 2;
        ctx.strokeStyle = sk.clawTip;
        ctx.lineWidth = 3.6 - Math.abs(k - 1) * 0.8;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(tx + side * 6 * open, ty - 4, tx - side * 3, ty + 2);
        ctx.stroke();
      }
    } else {
      const inX = side * (5 + open * 11);
      const outX = side * (22 + open * 9 - g * 9);
      const ty = wy + 15;
      for (const [tx, w] of [[outX, 4.5], [inX, 4]] as [number, number][]) {
        ctx.strokeStyle = dark;
        ctx.lineWidth = w + 2;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo((wx + tx) / 2 + side * 5 * (tx === outX ? 1 : -0.6), (wy + ty) / 2, tx, ty);
        ctx.stroke();
        ctx.strokeStyle = sk.clawTip;
        ctx.lineWidth = w;
        ctx.stroke();
      }
    }
    drawCircle(ctx, wx, wy, 3.2, dark);
    bolt(ctx, wx, wy, 1.6);
  }
}

function siren(ctx: Ctx, f: Frame, x: number, y: number): void {
  fillRoundRect(ctx, x - 12, y - 1, 24, 7, 3, lin(ctx, 0, y - 1, 0, y + 6, [[0, '#4a505e'], [1, '#1e2128']]));
  const red = f.flash;
  const k = f.alert ? 1 : 0.55;
  drawCircle(ctx, x - 5.5, y - 2, 5.5, red ? mix('#6a1414', '#ff3b30', k) : '#5a1414');
  drawCircle(ctx, x + 5.5, y - 2, 5.5, !red ? mix('#123060', '#2f8bff', k) : '#102850');
  drawCircle(ctx, x - 7, y - 4, 1.8, 'rgba(255,255,255,0.7)');
  drawCircle(ctx, x + 4, y - 4, 1.8, 'rgba(255,255,255,0.7)');
  if (f.alert) drawGlow(ctx, red ? x - 5.5 : x + 5.5, y - 2, 36, red ? 'rgba(255,59,48,0.85)' : 'rgba(47,139,255,0.85)');
  else drawGlow(ctx, red ? x - 5.5 : x + 5.5, y - 2, 12, red ? 'rgba(255,59,48,0.4)' : 'rgba(47,139,255,0.4)');
}

function sideLamps(ctx: Ctx, f: Frame, x: number, y: number): void {
  for (const side of [-1, 1]) {
    const red = side < 0;
    const lit = f.alert ? f.flash === red : false;
    const c = red ? '#ff3b30' : '#2f8bff';
    fillRoundRect(ctx, side * x - 5, y - 4, 10, 8, 3, '#1e2128');
    drawCircle(ctx, side * x, y, 3.4, lit ? c : shade(c, -0.55));
    if (lit) drawGlow(ctx, side * x, y, 30, rgba(c, 0.85));
  }
}

function alertBeam(ctx: Ctx, f: Frame, y: number): void {
  const sway = Math.sin(f.t * 2) * 40;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, y, 0, y + 240);
  g.addColorStop(0, 'rgba(255,60,60,0.24)');
  g.addColorStop(1, 'rgba(255,60,60,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-9, y);
  ctx.lineTo(9, y);
  ctx.lineTo(sway + 60, y + 240);
  ctx.lineTo(sway - 60, y + 240);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Small searchlight housing under the body (front view). */
function searchlight(ctx: Ctx, f: Frame, x: number, y: number, color = '#fff4c8'): void {
  const c = f.alert ? ALERT_RED : color;
  fillRoundRect(ctx, x - 9, y - 4, 18, 8, 4, '#23262e');
  ell(ctx, x, y + 1, 6, 3.2);
  ctx.fillStyle = rad(ctx, x, y + 1, 6, [[0, '#ffffff'], [0.5, c], [1, shade(c, -0.4)]]);
  ctx.fill();
  drawGlow(ctx, x, y + 2, f.alert ? 22 : 12, rgba(c, 0.5));
}

function battery(ctx: Ctx, f: Frame, x: number, y: number, w: number, h: number, case_: string): void {
  fillRoundRect(ctx, x, y, w, h, 5, lin(ctx, 0, y, 0, y + h, [[0, shade(case_, 0.2)], [1, shade(case_, -0.3)]]));
  fillRoundRect(ctx, x + 3, y + 3, w - 6, h - 9, 3, '#0d0f13');
  const bars = 5;
  const lit = f.alert ? (Math.sin(f.t * 10) > 0 ? 2 : 1) : 4 + (Math.sin(f.t * 1.3) > 0.6 ? 1 : 0);
  const bw = (w - 10) / bars;
  for (let i = 0; i < bars; i++) {
    const c = f.alert ? ALERT_RED : i < 2 ? '#7dff6a' : i < 4 ? '#c6ff4d' : '#ffe14d';
    fillRoundRect(ctx, x + 5 + i * bw, y + 5, bw - 1.6, h - 13, 1.2, i < lit ? c : 'rgba(255,255,255,0.08)');
  }
  // latches
  fillRoundRect(ctx, x + 4, y + h - 5, 6, 3, 1, '#9aa1ad');
  fillRoundRect(ctx, x + w - 10, y + h - 5, 6, 3, 1, '#9aa1ad');
  fillRoundRect(ctx, x + w / 2 - 5, y - 2.5, 10, 3, 1, shade(case_, -0.2));
}

function panelLine(ctx: Ctx, color = 'rgba(0,0,0,0.25)', w = 1.4): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

function shine(ctx: Ctx, x: number, y: number, rx: number, ry: number, a = 0.35, rot = 0): void {
  ell(ctx, x, y, rx, ry, rot);
  ctx.fillStyle = `rgba(255,255,255,${a})`;
  ctx.fill();
}

// ---------------------------------------------------------------- 0 classic "Wachi"

const classicBody: Paint = (ctx, f) => {
  ell(ctx, 0, -4, 52, 34);
  ctx.fillStyle = lin(ctx, 0, -38, 0, 30, [[0, '#ffc266'], [0.45, '#ff8f1f'], [1, '#b8560a']]);
  ctx.fill();
  panelLine(ctx, 'rgba(110,45,0,0.6)', 2);
  shine(ctx, -12, -27, 24, 5.5, 0.38);
  // seams and hatch
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 22, -37);
    ctx.quadraticCurveTo(side * 40, -16, side * 36, 9);
    panelLine(ctx, 'rgba(120,50,0,0.4)', 1.5);
    bolt(ctx, side * 30, -28, 1.6);
  }
  fillRoundRect(ctx, -46, 8, 92, 22, 11, lin(ctx, 0, 8, 0, 30, [[0, '#454b59'], [1, '#1c1f26']]));
  hazard(ctx, -38, 13, 76, 11, '#ffd02e', '#1c1f26');
  bolt(ctx, -42, 19, 2);
  bolt(ctx, 42, 19, 2);
  if (f.front) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) line(ctx, side * 37, -16 + i * 6, side * 46, -14 + i * 6, 'rgba(90,35,0,0.55)', 2.4);
    }
    eye(ctx, f, 0, -7, 17, '#ff8a3d', { lid: '#ff9a30' });
    leds(ctx, f, -31, -27, 4.5, 3, ['#7dff6a', '#ffd23d', '#3dd2ff']);
    searchlight(ctx, f, 0, 32);
  } else {
    battery(ctx, f, -20, -31, 40, 22, '#2b2f3a');
    ctx.beginPath();
    ctx.ellipse(0, -20, 30, 16, 0, Math.PI * 1.05, Math.PI * 1.95);
    panelLine(ctx, 'rgba(120,50,0,0.35)', 1.4);
    vent(ctx, f, -24, 0, 8, '#ff9a3d');
    vent(ctx, f, 24, 0, 8, '#ff9a3d');
    rearLight(ctx, f, -47, 12, 8, 13, '#ff3b30');
    rearLight(ctx, f, 39, 12, 8, 13, '#ff3b30');
    fillRoundRect(ctx, -9, -6, 18, 9, 2, '#f4f4f4');
    ctx.fillStyle = '#c4600c';
    ctx.font = '900 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('W-1', 0, -1.3);
  }
  antenna(ctx, f, -30, -30, -37, -50, '#ffd02e');
  antenna(ctx, f, 26, -32, 30, -45, '#7dff6a');
};

// ---------------------------------------------------------------- 1 patrol "Streife"

const patrolBody: Paint = (ctx, f) => {
  ctx.save();
  roundRect(ctx, -46, -28, 92, 56, 16);
  ctx.fillStyle = lin(ctx, 0, -28, 0, 28, [[0, '#ffffff'], [0.5, '#d8e0ea'], [0.5, '#1f3c88'], [1, '#0f2252']]);
  ctx.fill();
  ctx.clip();
  // checker band
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#1f3c88' : '#ffffff';
      ctx.fillRect(-48 + i * 8, -2 + j * 5, 8, 5);
    }
  }
  shine(ctx, -14, -24, 28, 4, 0.6);
  ctx.restore();
  roundRect(ctx, -46, -28, 92, 56, 16);
  panelLine(ctx, '#0c1a40', 2);
  // light bar
  fillRoundRect(ctx, -34, -39, 68, 12, 5, lin(ctx, 0, -39, 0, -27, [[0, '#4a505e'], [1, '#1b1e25']]));
  const fast = f.alert ? 14 : 3;
  for (let i = 0; i < 4; i++) {
    const red = i < 2;
    const lit = Math.sin(f.t * fast + (red ? 0 : Math.PI) + (i % 2) * 0.8) > 0;
    const c = red ? '#ff3b30' : '#2f8bff';
    const x = -31 + i * 15.5 + (i >= 2 ? 2 : 0);
    fillRoundRect(ctx, x, -37.5, 13, 8, 3, lit ? lin(ctx, 0, -37, 0, -29, [[0, shade(c, 0.5)], [1, c]]) : shade(c, -0.55));
    if (lit) drawGlow(ctx, x + 6.5, -33, f.alert ? 38 : 14, rgba(c, f.alert ? 0.85 : 0.45));
  }
  fillRoundRect(ctx, -3, -37.5, 6, 8, 2, '#e8eef8');
  if (f.front) {
    roundRect(ctx, -32, -22, 64, 19, 8);
    ctx.fillStyle = lin(ctx, 0, -22, 0, -3, [[0, '#2a3a5a'], [1, '#0b1222']]);
    ctx.fill();
    ctx.save();
    ctx.clip();
    poly(ctx, [-20, -22, -10, -22, -24, -3, -34, -3]);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.restore();
    eye(ctx, f, 0, -12.5, 8, '#4fc3ff', { lid: '#2a3a5a', ring: '#9fb0c8' });
    // bumper with headlights
    fillRoundRect(ctx, -40, 12, 80, 10, 5, '#2b2f3a');
    for (const side of [-1, 1]) {
      drawCircle(ctx, side * 31, 17, 4, '#fffbe6');
      drawGlow(ctx, side * 31, 17, 12, 'rgba(255,250,220,0.5)');
      for (let i = 0; i < 3; i++) line(ctx, side * (6 + i * 5), 14, side * (6 + i * 5), 20, '#14161c', 2);
    }
    // badge star
    ctx.fillStyle = '#ffd23d';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? 6 : 2.6;
      ctx.lineTo(Math.cos(a) * rr, 8 + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    searchlight(ctx, f, 0, 30, '#eaf6ff');
  } else {
    roundRect(ctx, -28, -22, 56, 15, 6);
    ctx.fillStyle = lin(ctx, 0, -22, 0, -7, [[0, '#2a3a5a'], [1, '#0b1222']]);
    ctx.fill();
    for (let i = 0; i < 6; i++) line(ctx, -20 + i * 8, -19, -20 + i * 8, -10, 'rgba(120,160,220,0.35)', 2);
    rearLight(ctx, f, -44, 6, 9, 15, '#ff3b30');
    rearLight(ctx, f, 35, 6, 9, 15, '#ff3b30');
    fillRoundRect(ctx, -34, 8, 6, 6, 2, '#ffb020');
    fillRoundRect(ctx, 28, 8, 6, 6, 2, '#ffb020');
    fillRoundRect(ctx, -13, 13, 26, 10, 2, '#f4f6fa');
    ctx.fillStyle = '#0f2252';
    ctx.font = '900 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('110', 0, 18.3);
    vent(ctx, f, -21, 18, 5.5, '#4fc3ff');
    vent(ctx, f, 21, 18, 5.5, '#4fc3ff');
  }
};

// ---------------------------------------------------------------- 2 ladybug "Käfi"

const BUG_SPOTS: [number, number, number][] = [
  [-30, -14, 8],
  [29, -16, 7.5],
  [-13, -30, 6],
  [14, -30, 5.5],
  [-36, 8, 5.5],
  [36, 6, 6],
  [-16, 4, 7],
  [17, 2, 6.5],
];

const bugBody: Paint = (ctx, f) => {
  if (!f.front) {
    ell(ctx, 0, 24, 34, 9);
    ctx.fillStyle = '#16161a';
    ctx.fill();
  }
  ell(ctx, 0, -5, 50, 37);
  ctx.fillStyle = rad(ctx, -12, -22, 70, [[0, '#ff7a66'], [0.45, '#e8261c'], [1, '#7c0c0c']], -16, -26);
  ctx.fill();
  panelLine(ctx, '#4a0606', 2);
  ctx.save();
  ell(ctx, 0, -5, 50, 37);
  ctx.clip();
  for (const [sx, sy, r] of BUG_SPOTS) {
    if (f.front && sy > -2 && Math.abs(sx) < 30) continue;
    ell(ctx, sx, sy, r, r * 0.85);
    ctx.fillStyle = '#17141a';
    ctx.fill();
    shine(ctx, sx - r * 0.3, sy - r * 0.35, r * 0.35, r * 0.18, 0.25);
  }
  if (!f.front) {
    line(ctx, 0, -42, 0, 32, '#17141a', 3);
    poly(ctx, [-6, 32, 6, 32, 0, 22]);
    ctx.fillStyle = '#17141a';
    ctx.fill();
  }
  ctx.restore();
  shine(ctx, -18, -28, 18, 7, 0.4, -0.3);
  shine(ctx, 22, -30, 6, 3, 0.25, 0.3);
  if (f.front) {
    // head
    ell(ctx, 0, 12, 31, 19);
    ctx.fillStyle = lin(ctx, 0, -7, 0, 31, [[0, '#33313a'], [1, '#0c0b0f']]);
    ctx.fill();
    ell(ctx, -21, 6, 7, 5, -0.4);
    ctx.fillStyle = '#f4f0e8';
    ctx.fill();
    ell(ctx, 21, 6, 7, 5, 0.4);
    ctx.fill();
    shine(ctx, -6, 0, 12, 3, 0.18);
    eye(ctx, f, 0, 12, 11, '#7dff6a', { lid: '#1a191f', ring: '#4a4a55' });
    // smile
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 18, 14, 0.3, Math.PI - 0.3);
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#17141a';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 9, -4);
      ctx.quadraticCurveTo(side * 12, -30, side * 24 + Math.sin(f.t * 3 + side) * 2, -46);
      ctx.stroke();
      const tx = side * 24 + Math.sin(f.t * 3 + side) * 2;
      drawCircle(ctx, tx, -46, 4.2, '#17141a');
      drawCircle(ctx, tx - 1.2, -47.4, 1.4, 'rgba(255,255,255,0.6)');
    }
  } else {
    vent(ctx, f, -18, 25, 6, '#ff6a4a');
    vent(ctx, f, 18, 25, 6, '#ff6a4a');
    rearLight(ctx, f, -4, 26, 8, 5, '#ff3b30');
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#17141a';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 8, -38);
      ctx.quadraticCurveTo(side * 12, -50, side * 22, -54);
      ctx.stroke();
      drawCircle(ctx, side * 22, -54, 3.4, '#17141a');
    }
  }
};

// ---------------------------------------------------------------- 3 retro TV "Flimmi"

const tellyBody: Paint = (ctx, f) => {
  // antennas behind the casing
  for (const [ex, ey] of [[-30, -60], [24, -64]] as [number, number][]) {
    const wob = Math.sin(f.t * 2.4 + ex) * 2;
    line(ctx, 0, -34, ex + wob, ey, '#3a3f4c', 2.4);
    line(ctx, -0.6, -34, ex + wob - 0.6, ey, 'rgba(255,255,255,0.4)', 0.8);
    drawCircle(ctx, ex + wob, ey, 3.4, f.alert ? ALERT_RED : '#e8eef8');
  }
  ell(ctx, 0, -33, 10, 5);
  ctx.fillStyle = '#2b2f3a';
  ctx.fill();
  roundRect(ctx, -48, -32, 96, 62, 13);
  ctx.fillStyle = lin(ctx, 0, -32, 0, 30, [[0, '#6fe0d4'], [0.55, '#33a99f'], [1, '#1d6f69']]);
  ctx.fill();
  panelLine(ctx, '#11433f', 2);
  shine(ctx, -18, -28, 26, 3, 0.45);
  // wood trim at the bottom
  fillRoundRect(ctx, -46, 22, 92, 7, 4, lin(ctx, 0, 22, 0, 29, [[0, '#b77b45'], [1, '#6e4320']]));
  for (let i = 0; i < 6; i++) line(ctx, -40 + i * 15, 24, -34 + i * 15, 27, 'rgba(60,30,10,0.35)', 1);
  if (f.front) {
    roundRect(ctx, -42, -26, 60, 46, 12);
    ctx.fillStyle = '#f3e6c8';
    ctx.fill();
    roundRect(ctx, -38, -22, 52, 38, 10);
    ctx.fillStyle = rad(ctx, -12, -3, 36, [[0, f.alert ? '#3a1010' : '#1f4a3c'], [1, '#07130f']]);
    ctx.fill();
    ctx.save();
    roundRect(ctx, -38, -22, 52, 38, 10);
    ctx.clip();
    eye(ctx, f, -12, -3, 12, '#5affd2', { lid: '#0e231c', bare: true });
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = -22; y < 16; y += 3) ctx.fillRect(-38, y, 52, 1.2);
    // drifting refresh band and a little static
    const band = ((f.t * 30) % 50) - 24;
    ctx.fillStyle = 'rgba(180,255,230,0.07)';
    ctx.fillRect(-38, band, 52, 6);
    const seed = Math.floor(f.t * 14);
    for (let i = 0; i < 7; i++) {
      const h = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
      const r = h - Math.floor(h);
      ctx.fillStyle = `rgba(220,255,240,${0.12 + r * 0.15})`;
      ctx.fillRect(-38 + r * 48, -22 + ((r * 977) % 38), 3 + r * 5, 1);
    }
    ctx.restore();
    shine(ctx, -26, -16, 9, 4, 0.3, -0.5);
    // knobs and speaker
    for (const [ky, a] of [[-14, f.t * 0.5], [2, -0.8]] as [number, number][]) {
      drawCircle(ctx, 32, ky, 7, '#2b2f3a');
      drawCircle(ctx, 32, ky, 5.6, lin(ctx, 0, ky - 6, 0, ky + 6, [[0, '#fff3dc'], [1, '#c8b48a']]));
      line(ctx, 32, ky, 32 + Math.cos(a) * 4.5, ky + Math.sin(a) * 4.5, '#5a3f20', 1.6);
    }
    for (let i = 0; i < 4; i++) line(ctx, 24, 10 + i * 3, 40, 10 + i * 3, 'rgba(10,40,36,0.6)', 1.6);
    drawCircle(ctx, 40, -24, 1.8, f.alert && f.flash ? ALERT_RED : '#ff5252');
  } else {
    roundRect(ctx, -38, -25, 76, 44, 8);
    ctx.fillStyle = lin(ctx, 0, -25, 0, 19, [[0, '#2f9188'], [1, '#1a5e58']]);
    ctx.fill();
    panelLine(ctx, '#0f3d39', 1.6);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) fillRoundRect(ctx, -30 + c * 12.5, -19 + r * 6, 9, 2.6, 1.3, '#0d2d2a');
    }
    fillRoundRect(ctx, -30, 6, 26, 10, 2, '#f3e6c8');
    for (let i = 0; i < 3; i++) line(ctx, -27, 8.5 + i * 2.6, -9 - i * 3, 8.5 + i * 2.6, 'rgba(80,60,30,0.55)', 0.9);
    for (const [bx, by] of [[-34, -21], [34, -21], [-34, 15], [34, 15]] as [number, number][]) bolt(ctx, bx, by, 1.8);
    vent(ctx, f, 14, 9, 7, '#5affd2');
    rearLight(ctx, f, -46, -14, 5, 12, '#ff3b30');
    rearLight(ctx, f, 41, -14, 5, 12, '#ff3b30');
    // power cable
    ctx.strokeStyle = '#1b1e25';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(28, 28);
    ctx.bezierCurveTo(34, 40, 22 + Math.sin(f.t * 3) * 3, 44, 30, 54);
    ctx.stroke();
    fillRoundRect(ctx, 26, 52, 9, 7, 2, '#2b2f3a');
    line(ctx, 28, 59, 28, 62, '#c9ced8', 1.4);
    line(ctx, 33, 59, 33, 62, '#c9ced8', 1.4);
  }
  // little feet
  for (const side of [-1, 1]) fillRoundRect(ctx, side * 34 - 5, 28, 10, 5, 2, '#2b2f3a');
};

// ---------------------------------------------------------------- 4 pumpkin "Kürbi"

function pumpkinShape(ctx: Ctx, f: Frame): void {
  const lobes: [number, number, number, number][] = [
    [-31, 0, 21, 30],
    [31, 0, 21, 30],
    [-16, -2, 23, 33],
    [16, -2, 23, 33],
    [0, -3, 22, 35],
  ];
  lobes.forEach(([x, y, rx, ry], i) => {
    ell(ctx, x, y, rx, ry);
    const light = i === 4 ? 0.12 : i >= 2 ? 0 : -0.12;
    ctx.fillStyle = rad(ctx, x - rx * 0.3, y - ry * 0.4, ry * 1.3, [
      [0, shade('#ffa53a', light + 0.15)],
      [0.6, shade('#ee7412', light)],
      [1, shade('#a8460a', light)],
    ]);
    ctx.fill();
    panelLine(ctx, 'rgba(110,40,0,0.5)', 1.4);
  });
  shine(ctx, -6, -28, 8, 4, 0.35);
  shine(ctx, -24, -20, 5, 7, 0.2);
  // stem, leaf and curly vine
  ctx.fillStyle = lin(ctx, -4, -48, 6, -34, [[0, '#8bc34a'], [1, '#4a6b1e']]);
  ctx.beginPath();
  ctx.moveTo(-5, -34);
  ctx.quadraticCurveTo(-6, -46, 2, -52);
  ctx.lineTo(7, -48);
  ctx.quadraticCurveTo(2, -44, 5, -34);
  ctx.closePath();
  ctx.fill();
  const sway = Math.sin(f.t * 2) * 0.12;
  ctx.save();
  ctx.translate(6, -38);
  ctx.rotate(-0.4 + sway);
  ell(ctx, 12, 0, 12, 5.5);
  ctx.fillStyle = lin(ctx, 0, -5, 0, 5, [[0, '#9be05a'], [1, '#3f7a1c']]);
  ctx.fill();
  line(ctx, 1, 0, 22, 0, 'rgba(30,70,10,0.6)', 1);
  ctx.restore();
  ctx.strokeStyle = '#5d8a2a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-4, -40);
  ctx.bezierCurveTo(-18, -44, -18, -54, -10, -54);
  ctx.bezierCurveTo(-4, -54, -6, -48, -11, -49);
  ctx.stroke();
}

const pumpkinBody: Paint = (ctx, f) => {
  pumpkinShape(ctx, f);
  const flick = 0.75 + Math.sin(f.t * 17) * 0.1 + Math.sin(f.t * 7.3) * 0.12;
  const fire = f.alert ? '#ff3a1a' : '#ffb020';
  if (f.front) {
    // carved grin
    const mouth = (): void => {
      ctx.beginPath();
      ctx.moveTo(-30, 6);
      ctx.quadraticCurveTo(0, 16, 30, 6);
      ctx.lineTo(26, 13);
      ctx.lineTo(19, 15);
      ctx.lineTo(16, 20);
      ctx.lineTo(9, 18);
      ctx.lineTo(4, 25);
      ctx.lineTo(-3, 22);
      ctx.lineTo(-9, 25);
      ctx.lineTo(-13, 19);
      ctx.lineTo(-20, 20);
      ctx.lineTo(-23, 14);
      ctx.closePath();
    };
    mouth();
    ctx.fillStyle = '#4a1a00';
    ctx.fill();
    ctx.save();
    ctx.translate(0, -1.5);
    ctx.scale(0.92, 0.85);
    mouth();
    ctx.fillStyle = lin(ctx, 0, 6, 0, 24, [[0, '#fff3a0'], [0.5, fire], [1, shade(fire, -0.3)]]);
    ctx.globalAlpha = 0.65 + flick * 0.35;
    ctx.fill();
    ctx.restore();
    // carved eye hole with the camera eye glowing inside
    drawCircle(ctx, 0, -11, 16, '#4a1a00');
    drawCircle(ctx, 0, -11, 14, rad(ctx, 0, -11, 14, [[0, '#fff3a0'], [0.6, fire], [1, '#7a2a00']]));
    eye(ctx, f, 0, -11, 10, f.alert ? ALERT_RED : '#ffe14d', { lid: '#ee7412', bare: true });
    // triangle brows
    for (const side of [-1, 1]) {
      poly(ctx, [side * 18, -24, side * 30, -16, side * 20, -15]);
      ctx.fillStyle = '#4a1a00';
      ctx.fill();
      poly(ctx, [side * 19.5, -22, side * 27, -17, side * 21, -16.5]);
      ctx.fillStyle = rgba(fire, 0.8 * flick);
      ctx.fill();
    }
    drawGlow(ctx, 0, 0, 60 * flick, rgba(fire, 0.35));
  } else {
    // round lid seam with light leaking out
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(fire, 0.7 * flick);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -6, 17, 0.2, 1.2);
    ctx.moveTo(17 * Math.cos(1.7), -6 + 17 * Math.sin(1.7));
    ctx.arc(0, -6, 17, 1.7, 3.6);
    ctx.moveTo(17 * Math.cos(4), -6 + 17 * Math.sin(4));
    ctx.arc(0, -6, 17, 4, 5.8);
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(0, -6, 17, 0, TAU);
    panelLine(ctx, 'rgba(80,25,0,0.5)', 1);
    drawGlow(ctx, 0, -6, 34 * flick, rgba(fire, 0.25));
    vent(ctx, f, -24, 16, 7, fire);
    vent(ctx, f, 24, 16, 7, fire);
    rearLight(ctx, f, -5, 22, 10, 5, '#ff3b30');
  }
};

// ---------------------------------------------------------------- 5 shark "Haifi"

const sharkBody: Paint = (ctx, f) => {
  // dorsal fin
  poly(ctx, [-8, -30, -1, -64, 9, -30]);
  ctx.fillStyle = lin(ctx, -8, 0, 9, 0, [[0, '#5a7fa6'], [0.5, '#7ea3c8'], [1, '#3e5f84']]);
  ctx.fill();
  panelLine(ctx, '#2a4466', 1.5);
  if (!f.front) {
    // tail fin swishing below
    const sw = Math.sin(f.t * 4.5) * 7;
    ctx.beginPath();
    ctx.moveTo(-5, 16);
    ctx.quadraticCurveTo(-3 + sw * 0.5, 34, -9 + sw, 56);
    ctx.quadraticCurveTo(sw * 0.8, 44, 9 + sw, 56);
    ctx.quadraticCurveTo(3 + sw * 0.5, 34, 5, 16);
    ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, 16, 0, 56, [[0, '#4a6d92'], [1, '#2e4b6c']]);
    ctx.fill();
    panelLine(ctx, '#21374f', 1.4);
  }
  // pectoral fins
  for (const side of [-1, 1]) {
    poly(ctx, [side * 38, 2, side * 72, 22, side * 64, 26, side * 34, 14]);
    ctx.fillStyle = lin(ctx, 0, 0, 0, 26, [[0, '#6f93b8'], [1, '#34557a']]);
    ctx.fill();
    panelLine(ctx, '#2a4466', 1.4);
  }
  ell(ctx, 0, -2, 50, 33);
  ctx.fillStyle = lin(ctx, 0, -35, 0, 31, [[0, '#86aed4'], [0.5, '#5a80a8'], [1, '#3a5a80']]);
  ctx.fill();
  ctx.save();
  ell(ctx, 0, -2, 50, 33);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(-52, f.front ? 0 : 12);
  ctx.quadraticCurveTo(-26, f.front ? 8 : 16, 0, f.front ? 4 : 14);
  ctx.quadraticCurveTo(26, f.front ? 8 : 16, 52, f.front ? 0 : 12);
  ctx.lineTo(52, 34);
  ctx.lineTo(-52, 34);
  ctx.closePath();
  ctx.fillStyle = lin(ctx, 0, 0, 0, 32, [[0, '#f4f8fb'], [1, '#c4cfd8']]);
  ctx.fill();
  ctx.restore();
  ell(ctx, 0, -2, 50, 33);
  panelLine(ctx, '#21374f', 2);
  shine(ctx, -14, -25, 22, 5, 0.35);
  if (f.front) {
    // grin with teeth
    ctx.beginPath();
    ctx.moveTo(-28, 12);
    ctx.quadraticCurveTo(0, 30, 28, 12);
    ctx.quadraticCurveTo(0, 20, -28, 12);
    ctx.fillStyle = '#5a1020';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 9; i++) {
      const tx = -24 + i * 6;
      const ty = 12 + 6 * (1 - (tx / 28) ** 2) * 0.9;
      poly(ctx, [tx - 2.6, ty - 0.5, tx + 2.6, ty - 0.5, tx, ty + 4]);
      ctx.fill();
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(side * (33 + i * 4), -10);
        ctx.quadraticCurveTo(side * (36 + i * 4), -2, side * (33 + i * 4), 6);
        panelLine(ctx, 'rgba(20,40,70,0.55)', 1.6);
      }
    }
    eye(ctx, f, 0, -12, 13, '#3de0ff', { lid: '#6f93b8', ring: '#2e4b6c' });
    leds(ctx, f, -24, -24, 5, -1, ['#3de0ff', '#3de0ff']);
    searchlight(ctx, f, 0, 30, '#d8f4ff');
  } else {
    ctx.beginPath();
    ctx.moveTo(0, -35);
    ctx.lineTo(0, 10);
    panelLine(ctx, 'rgba(20,40,70,0.35)', 1.4);
    vent(ctx, f, -22, -4, 8, '#3de0ff');
    vent(ctx, f, 22, -4, 8, '#3de0ff');
    rearLight(ctx, f, -42, 8, 7, 10, '#ff3b30');
    rearLight(ctx, f, 35, 8, 7, 10, '#ff3b30');
    leds(ctx, f, -6, -24, 6, 0, ['#3de0ff', '#7dff6a', '#3de0ff']);
  }
};

// ---------------------------------------------------------------- 6 robot owl "Uhu"

function feathers(ctx: Ctx, x0: number, y0: number, cols: number, rows: number, dx: number, dy: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = x0 + c * dx + (r % 2) * dx * 0.5;
      const y = y0 + r * dy;
      ctx.beginPath();
      ctx.arc(x, y, dx * 0.45, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  }
}

const owlBody: Paint = (ctx, f) => {
  // ear tufts
  for (const side of [-1, 1]) {
    const w = Math.sin(f.t * 3 + side) * 1.5;
    poly(ctx, [side * 18, -32, side * (40 + w), -58, side * 38, -26]);
    ctx.fillStyle = lin(ctx, 0, -58, 0, -26, [[0, '#3e2412'], [1, '#7a4f2c']]);
    ctx.fill();
    poly(ctx, [side * 26, -32, side * (38 + w), -52, side * 35, -30]);
    ctx.fillStyle = '#b8875a';
    ctx.fill();
  }
  ell(ctx, 0, -2, 46, 38);
  ctx.fillStyle = rad(ctx, -10, -18, 62, [[0, '#b8845a'], [0.6, '#7a4f2c'], [1, '#432812']], -14, -22);
  ctx.fill();
  panelLine(ctx, '#2e1a0a', 2);
  if (f.front) {
    ell(ctx, 0, 16, 28, 18);
    ctx.fillStyle = lin(ctx, 0, 0, 0, 34, [[0, '#f0dcb8'], [1, '#c8a878']]);
    ctx.fill();
    feathers(ctx, -20, 8, 5, 3, 10, 6.5, 'rgba(120,80,40,0.6)');
    // wing edges
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 34, -18);
      ctx.quadraticCurveTo(side * 48, 6, side * 30, 30);
      panelLine(ctx, 'rgba(40,20,5,0.6)', 2.5);
      for (let i = 0; i < 3; i++) line(ctx, side * (40 - i * 2), -4 + i * 9, side * (34 - i * 2), 2 + i * 9, 'rgba(40,20,5,0.4)', 1.4);
    }
    // facial discs
    for (const side of [-1, 1]) {
      drawCircle(ctx, side * 16, -9, 17, rad(ctx, side * 16, -9, 17, [[0, '#fff0d6'], [0.75, '#e8cfa8'], [1, '#b8875a']]));
      ctx.strokeStyle = 'rgba(140,95,55,0.5)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        line(ctx, side * 16 + Math.cos(a) * 13, -9 + Math.sin(a) * 13, side * 16 + Math.cos(a) * 16.5, -9 + Math.sin(a) * 16.5, 'rgba(140,95,55,0.5)', 1);
      }
      eye(ctx, f, side * 16, -9, 8.5, '#ffb300', { lid: '#7a4f2c', ring: '#5a3a20' });
      // brows
      ctx.lineCap = 'round';
      line(ctx, side * 4, -24, side * 28, -27, '#3e2412', 3.2);
    }
    poly(ctx, [-5, -2, 5, -2, 0, 9]);
    ctx.fillStyle = lin(ctx, 0, -2, 0, 9, [[0, '#ffc23d'], [1, '#c77a10']]);
    ctx.fill();
    shine(ctx, -1.5, 0, 1.6, 1.2, 0.7);
  } else {
    feathers(ctx, -30, -26, 7, 6, 10, 7.5, 'rgba(200,150,100,0.45)');
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 12, -30);
      ctx.quadraticCurveTo(side * 50, -10, side * 26, 34);
      ctx.quadraticCurveTo(side * 22, 0, side * 12, -30);
      ctx.fillStyle = lin(ctx, 0, -30, 0, 34, [[0, '#6a4224'], [1, '#3a2210']]);
      ctx.fill();
      for (let i = 0; i < 4; i++) line(ctx, side * (24 + i * 2), -4 + i * 8, side * (20 + i), 4 + i * 8, 'rgba(230,190,140,0.5)', 1.6);
    }
    for (let i = -1; i <= 1; i++) {
      ell(ctx, i * 7, 36, 4.5, 9, i * 0.3);
      ctx.fillStyle = i === 0 ? '#6a4224' : '#4e2f16';
      ctx.fill();
    }
    vent(ctx, f, -11, 24, 5.5, '#ffb300');
    vent(ctx, f, 11, 24, 5.5, '#ffb300');
    rearLight(ctx, f, -31, 20, 5, 7, '#ff3b30');
    rearLight(ctx, f, 26, 20, 5, 7, '#ff3b30');
  }
};

// ---------------------------------------------------------------- 7 ghost "Buhu"

function ghostShape(ctx: Ctx, f: Frame): void {
  ctx.beginPath();
  ctx.arc(0, -8, 42, Math.PI, TAU);
  ctx.lineTo(44, 22);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const x0 = 44 - (i * 88) / n;
    const x1 = 44 - ((i + 1) * 88) / n;
    const wob = Math.sin(f.t * 5 + i * 1.4) * 4;
    ctx.quadraticCurveTo((x0 + x1) / 2, 38 + wob, x1, 22 + Math.sin(f.t * 5 + i) * 2);
  }
  ctx.lineTo(-42, -8);
  ctx.closePath();
}

const ghostWisps: Paint = (ctx, f) => {
  for (let i = 0; i < 6; i++) {
    const p = (f.t * 0.6 + i / 6) % 1;
    const x = Math.sin(i * 2.3 + f.t) * 26;
    const y = 26 + p * 50;
    drawCircle(ctx, x, y, 6 * (1 - p) + 1, `rgba(220,230,255,${0.35 * (1 - p)})`);
  }
  // will-o-wisps behind the body
  ghostOrbs(ctx, f, false);
};

function ghostOrbs(ctx: Ctx, f: Frame, near: boolean): void {
  for (let i = 0; i < 3; i++) {
    const a = f.t * 1.6 + (i * TAU) / 3;
    if (Math.sin(a) > 0 !== near) continue;
    const x = Math.cos(a) * 66;
    const y = -6 + Math.sin(a) * 14 + Math.sin(f.t * 3 + i) * 4;
    const c = f.alert ? '#ff5a5a' : i === 1 ? '#b48cff' : '#6ae4ff';
    drawGlow(ctx, x, y, 16, rgba(c, 0.8));
    drawCircle(ctx, x, y, 3.2, '#ffffff');
  }
}

const ghostBody: Paint = (ctx, f) => {
  ghostShape(ctx, f);
  ctx.fillStyle = lin(ctx, 0, -50, 0, 40, [[0, 'rgba(255,255,255,0.95)'], [0.6, 'rgba(226,224,255,0.88)'], [1, 'rgba(190,190,240,0.55)']]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,150,220,0.7)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  drawGlow(ctx, 0, -4, 46, f.alert ? 'rgba(255,60,60,0.3)' : 'rgba(110,220,255,0.18)');
  shine(ctx, -18, -36, 13, 6, 0.6, -0.4);
  if (f.front) {
    ell(ctx, 0, -10, 15, 18);
    ctx.fillStyle = '#2a2050';
    ctx.fill();
    eye(ctx, f, 0, -10, 11, '#6ae4ff', { lid: '#e8e6ff', bare: true });
    ell(ctx, 0, 14, 4.5, 6);
    ctx.fillStyle = '#2a2050';
    ctx.fill();
    for (const side of [-1, 1]) {
      ell(ctx, side * 22, 4, 6, 3.5);
      ctx.fillStyle = 'rgba(255,140,190,0.35)';
      ctx.fill();
    }
    // little ghost arms waving
    for (const side of [-1, 1]) {
      const w = Math.sin(f.t * 3 + side) * 4;
      ctx.beginPath();
      ctx.moveTo(side * 40, -2);
      ctx.quadraticCurveTo(side * 54, -6 + w, side * 56, -16 + w);
      ctx.quadraticCurveTo(side * 50, 4, side * 40, 10);
      ctx.fillStyle = 'rgba(236,234,255,0.85)';
      ctx.fill();
    }
  } else {
    for (const x of [-22, -6, 10, 26]) {
      ctx.beginPath();
      ctx.moveTo(x, -30 + Math.abs(x) * 0.3);
      ctx.quadraticCurveTo(x + 5, 0, x - 2, 28);
      panelLine(ctx, 'rgba(140,140,210,0.35)', 2);
    }
    const p = 0.5 + Math.sin(f.t * 4) * 0.5;
    drawGlow(ctx, 0, -2, 16 + p * 6, f.alert ? 'rgba(255,60,60,0.4)' : 'rgba(110,220,255,0.2)');
    for (const side of [-1, 1]) rearLight(ctx, f, side * 30 - 2.5, 12, 5, 7, '#b48cff');
  }
};

// ---------------------------------------------------------------- 8 neon racer "Turbo"

const RACER_PTS = [-36, -24, 36, -24, 52, 4, 44, 22, -44, 22, -52, 4];

function neonStroke(ctx: Ctx, color: string, w: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(color, 0.3);
  ctx.lineWidth = w * 3;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.restore();
}

const racerBody: Paint = (ctx, f) => {
  const cyan = f.alert ? '#ff3b6b' : '#2ef4ff';
  const pink = '#ff2fa8';
  if (!f.front) {
    // spoiler
    for (const side of [-1, 1]) fillRoundRect(ctx, side * 24 - 3, -40, 6, 18, 2, '#20222b');
    fillRoundRect(ctx, -50, -46, 100, 9, 4, lin(ctx, 0, -46, 0, -37, [[0, '#3a3d4a'], [1, '#0c0d14']]));
    roundRect(ctx, -50, -46, 100, 9, 4);
    neonStroke(ctx, pink, 1.4);
    for (const side of [-1, 1]) fillRoundRect(ctx, side * 50 - 3, -50, 6, 16, 2, '#14151c');
  }
  poly(ctx, RACER_PTS);
  ctx.fillStyle = lin(ctx, 0, -24, 0, 22, [[0, '#3a3d4a'], [0.35, '#1a1c26'], [1, '#07080c']]);
  ctx.fill();
  ctx.save();
  poly(ctx, RACER_PTS);
  ctx.clip();
  for (const side of [-1, 1]) {
    poly(ctx, [side * 33, -24, side * 37, -24, side * 51, 22, side * 47, 22]);
    ctx.fillStyle = pink;
    ctx.fill();
    poly(ctx, [side * 27, -24, side * 29, -24, side * 43, 22, side * 41, 22]);
    ctx.fill();
  }
  shine(ctx, -10, -21, 30, 3, 0.3);
  ctx.restore();
  poly(ctx, RACER_PTS);
  neonStroke(ctx, cyan, 1.6);
  if (f.front) {
    poly(ctx, [-28, -18, 28, -18, 22, -1, -22, -1]);
    ctx.fillStyle = lin(ctx, 0, -18, 0, -1, [[0, '#1c3a4a'], [1, '#04080c']]);
    ctx.fill();
    ctx.save();
    poly(ctx, [-28, -18, 28, -18, 22, -1, -22, -1]);
    ctx.clip();
    poly(ctx, [6, -18, 14, -18, 4, -1, -4, -1]);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.restore();
    eye(ctx, f, 0, -9.5, 7.5, cyan, { lid: '#1a1c26', ring: '#ff2fa8' });
    for (const side of [-1, 1]) {
      poly(ctx, [side * 30, 3, side * 44, 3, side * 42, 8, side * 30, 8]);
      ctx.fillStyle = cyan;
      ctx.fill();
      drawGlow(ctx, side * 37, 5.5, 14, rgba(cyan, 0.5));
      // intakes
      poly(ctx, [side * 8, 10, side * 24, 10, side * 22, 18, side * 8, 18]);
      ctx.fillStyle = '#050608';
      ctx.fill();
      for (let i = 0; i < 3; i++) line(ctx, side * (11 + i * 4.5), 11, side * (11 + i * 4.5), 17, '#2a2d3a', 1.2);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 900 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('07', 0, 14);
    line(ctx, -40, 21, 40, 21, pink, 2);
  } else {
    // tail light strip
    fillRoundRect(ctx, -40, -6, 80, 5, 2.5, f.alert ? ALERT_RED : pink);
    drawGlow(ctx, -20, -3.5, 22, rgba(f.alert ? ALERT_RED : pink, 0.55));
    drawGlow(ctx, 20, -3.5, 22, rgba(f.alert ? ALERT_RED : pink, 0.55));
    // exhausts with flames
    for (const side of [-1, 1]) {
      const x = side * 18;
      drawCircle(ctx, x, 10, 8.5, lin(ctx, x - 8, 0, x + 8, 0, [[0, '#6a6f7c'], [0.4, '#e0e4ea'], [1, '#4a4f5c']]));
      drawCircle(ctx, x, 10, 6.4, '#050608');
      const fl = 0.75 + Math.sin(f.t * 31 + side) * 0.15 + Math.sin(f.t * 53) * 0.1;
      drawGlow(ctx, x, 10, 18 * fl, 'rgba(80,160,255,0.85)');
      drawCircle(ctx, x, 10, 4.6 * fl, rad(ctx, x, 10, 5, [[0, '#ffffff'], [0.5, '#9fd8ff'], [1, 'rgba(60,120,255,0)']]));
    }
    // diffuser
    for (let i = -3; i <= 3; i++) line(ctx, i * 5, 16, i * 6, 22, '#2a2d3a', 1.6);
    ctx.fillStyle = cyan;
    ctx.font = 'italic 900 7px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TURBO', 0, -15);
  }
};

// ---------------------------------------------------------------- 9 stealth "Phantom"

const STEALTH_PTS: [number, number][] = [
  [0, -30],
  [30, -24],
  [56, -4],
  [36, 10],
  [16, 24],
  [0, 18],
  [-16, 24],
  [-36, 10],
  [-56, -4],
  [-30, -24],
];

const stealthBody: Paint = (ctx, f) => {
  const c = f.alert ? '#ff3b30' : '#39ff88';
  if (!f.front) {
    for (const side of [-1, 1]) {
      poly(ctx, [side * 10, -20, side * 30, -50, side * 36, -48, side * 22, -18]);
      ctx.fillStyle = lin(ctx, 0, -50, 0, -18, [[0, '#4a505a'], [1, '#262a31']]);
      ctx.fill();
      panelLine(ctx, 'rgba(255,255,255,0.12)', 1);
    }
  }
  const cx = 0;
  const cy = -4;
  for (let i = 0; i < STEALTH_PTS.length; i++) {
    const [ax, ay] = STEALTH_PTS[i];
    const [bx, by] = STEALTH_PTS[(i + 1) % STEALTH_PTS.length];
    const nx = (ax + bx) / 2;
    const ny = (ay + by) / 2;
    const light = (-ny / 30) * 0.5 + (-nx / 60) * 0.25;
    poly(ctx, [cx, cy, ax, ay, bx, by]);
    ctx.fillStyle = shade('#3a3f48', Math.max(-0.6, Math.min(0.35, light * 0.5)));
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  poly(ctx, STEALTH_PTS.flat());
  panelLine(ctx, '#121418', 2);
  if (f.front) {
    const vis = [-28, -12, 0, -2, 28, -12, 28, -7, 0, 4, -28, -7];
    poly(ctx, vis);
    ctx.fillStyle = '#050607';
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const scan = Math.sin(f.t * 2.2) * 22;
    ctx.strokeStyle = rgba(c, 0.8);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-26, -9);
    ctx.lineTo(0, 1);
    ctx.lineTo(26, -9);
    ctx.stroke();
    ctx.restore();
    drawGlow(ctx, scan, -8 + Math.abs(scan) * -0.35 + 9, 14, rgba(c, 0.6));
    eye(ctx, f, 0, -1, 5, c, { lid: '#3a3f48', ring: '#2a2e35' });
    for (const side of [-1, 1]) {
      poly(ctx, [side * 14, 8, side * 30, 6, side * 26, 14, side * 14, 16]);
      ctx.fillStyle = '#0b0c0f';
      ctx.fill();
      drawCircle(ctx, side * 44, -4, 1.6, f.alert && f.flash === side < 0 ? ALERT_RED : '#5a2020');
    }
  } else {
    // one wide flat nozzle with vanes
    poly(ctx, [-26, 8, 26, 8, 22, 17, -22, 17]);
    ctx.fillStyle = '#121418';
    ctx.fill();
    fillRoundRect(ctx, -21, 10.5, 42, 4, 2, lin(ctx, 0, 10.5, 0, 14.5, [[0, '#ffc070'], [1, '#c04010']]));
    const heat = 0.8 + Math.sin(f.t * 19) * 0.1;
    drawGlow(ctx, -10, 12.5, 16 * heat, 'rgba(255,120,40,0.35)');
    drawGlow(ctx, 10, 12.5, 16 * heat, 'rgba(255,120,40,0.35)');
    for (let i = -3; i <= 3; i++) line(ctx, i * 6, 9.5, i * 5.4, 16, '#1c1f25', 1.4);
    // panel slits
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 8, -24);
      ctx.lineTo(side * 34, -4);
      panelLine(ctx, 'rgba(255,255,255,0.1)', 1);
    }
    for (const side of [-1, 1]) rearLight(ctx, f, side * 46 - 2, -6, 4, 3, '#8a1010');
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(0, -6);
    panelLine(ctx, 'rgba(255,255,255,0.1)', 1);
  }
};

// ---------------------------------------------------------------- 10 cloud "Wolki"

const CLOUD_PUFFS: [number, number, number][] = [
  [-36, 10, 15],
  [36, 10, 15],
  [-30, -2, 20],
  [30, -4, 20],
  [-12, -16, 24],
  [12, -20, 25],
  [0, 6, 28],
];
const RAINBOW = ['#ff5a5a', '#ffa53a', '#ffe14d', '#6bff7a', '#4fc3ff', '#9b6bff'];

const cloudUnder: Paint = (ctx, f) => {
  ctx.save();
  ctx.globalAlpha = f.alert ? 0.25 : 0.7;
  if (f.front) {
    for (let i = 0; i < RAINBOW.length; i++) {
      ctx.strokeStyle = RAINBOW[i];
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 6, 64 - i * 5, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < RAINBOW.length; i++) {
      const x = -15 + i * 6;
      const wave = Math.sin(f.t * 4 + i * 0.3) * 3;
      ctx.fillStyle = lin(ctx, 0, 14, 0, 80, [[0, rgba(RAINBOW[i], 0.9)], [1, rgba(RAINBOW[i], 0)]]);
      ctx.beginPath();
      ctx.moveTo(x, 14);
      ctx.lineTo(x + 6, 14);
      ctx.lineTo(x * 2.2 + 13 + wave, 80);
      ctx.lineTo(x * 2.2 + wave, 80);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
};

const cloudBody: Paint = (ctx, f) => {
  const storm = f.alert;
  for (const [x, y, r] of CLOUD_PUFFS) drawCircle(ctx, x, y + 4, r, storm ? '#3a3f4c' : '#a8bcd8');
  for (const [x, y, r] of CLOUD_PUFFS) {
    drawCircle(ctx, x, y, r, rad(ctx, x - r * 0.3, y - r * 0.4, r * 1.3, storm
      ? [[0, '#8a93a6'], [1, '#4a5162']]
      : [[0, '#ffffff'], [0.7, '#eef4ff'], [1, '#c8d8f0']]));
  }
  if (f.front) {
    eye(ctx, f, 0, -4, 12, '#4fc3ff', { lid: storm ? '#6a7386' : '#f4f8ff', ring: storm ? '#3a3f4c' : '#b8c8e0' });
    for (const side of [-1, 1]) {
      ell(ctx, side * 24, 8, 6.5, 4);
      ctx.fillStyle = storm ? 'rgba(255,80,80,0.35)' : 'rgba(255,130,170,0.5)';
      ctx.fill();
    }
    ctx.strokeStyle = storm ? '#2a2d36' : '#5a6a8a';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (storm) ctx.arc(0, 22, 6, Math.PI + 0.5, TAU - 0.5);
    else ctx.arc(0, 12, 6, 0.4, Math.PI - 0.4);
    ctx.stroke();
  } else {
    rearLight(ctx, f, -46, 8, 5, 8, '#ff6b8a');
    rearLight(ctx, f, 41, 8, 5, 8, '#ff6b8a');
    shine(ctx, 6, -30, 10, 4, 0.5);
  }
};

const cloudOver: Paint = (ctx, f) => {
  for (let i = 0; i < 5; i++) {
    const a = i * 1.9 + 0.4;
    const tw = Math.sin(f.t * 3 + i * 2.2);
    sparkle(ctx, Math.cos(a) * 58, -10 + Math.sin(a) * 30, 5 + tw * 2, i % 2 ? '#fff7b0' : '#ffffff', tw);
  }
  if (f.alert) {
    // thunder cloud: lightning and rain
    const on = Math.sin(f.t * 9) > 0.2;
    if (on) {
      const x = Math.sin(Math.floor(f.t * 3) * 7.1) * 14;
      poly(ctx, [x - 4, 20, x + 6, 20, x + 1, 34, x + 9, 34, x - 6, 62, x - 1, 40, x - 8, 40]);
      ctx.fillStyle = '#ffe14d';
      ctx.fill();
      drawGlow(ctx, x, 40, 34, 'rgba(255,240,120,0.6)');
    }
    for (let i = 0; i < 7; i++) {
      const p = (f.t * 1.8 + i / 7) % 1;
      line(ctx, -30 + i * 10, 24 + p * 40, -32 + i * 10, 30 + p * 40, `rgba(170,200,255,${0.7 * (1 - p)})`, 1.5);
    }
  }
};

// ---------------------------------------------------------------- 11 golden VIP "Goldi"

const GOLD: [number, string][] = [
  [0, '#fff6c2'],
  [0.25, '#ffd94a'],
  [0.6, '#d4a017'],
  [1, '#7a5806'],
];

function crown(ctx: Ctx, f: Frame, y: number): void {
  const pts = [-20, y, -22, y - 16, -12, y - 8, -6, y - 20, 0, y - 10, 6, y - 20, 12, y - 8, 22, y - 16, 20, y];
  poly(ctx, pts);
  ctx.fillStyle = lin(ctx, 0, y - 20, 0, y, GOLD);
  ctx.fill();
  panelLine(ctx, '#7a5806', 1.4);
  fillRoundRect(ctx, -21, y - 4, 42, 6, 2, lin(ctx, 0, y - 4, 0, y + 2, [[0, '#ffe680'], [1, '#a87c0c']]));
  const gems: [number, number, string][] = [
    [-22, y - 16, '#ff3b6b'],
    [-6, y - 20, '#3dd2ff'],
    [6, y - 20, '#3dd2ff'],
    [22, y - 16, '#ff3b6b'],
  ];
  for (const [gx, gy, c] of gems) {
    drawCircle(ctx, gx, gy, 2.6, '#fff6c2');
    drawCircle(ctx, gx, gy, 1.9, c);
  }
  // the center gem is the siren
  const c = f.alert ? (f.flash ? '#ff3b30' : '#2f8bff') : '#7dff6a';
  drawCircle(ctx, 0, y - 1, 4, '#7a5806');
  drawCircle(ctx, 0, y - 1, 3.2, c);
  drawCircle(ctx, -1, y - 2.2, 1, 'rgba(255,255,255,0.85)');
  drawGlow(ctx, 0, y - 1, f.alert ? 36 : 10, rgba(c, f.alert ? 0.9 : 0.5));
}

const goldBody: Paint = (ctx, f) => {
  ell(ctx, 0, -4, 52, 34);
  ctx.fillStyle = lin(ctx, 0, -38, 0, 30, GOLD);
  ctx.fill();
  panelLine(ctx, '#6a4a04', 2);
  // polished reflections
  ctx.save();
  ell(ctx, 0, -4, 52, 34);
  ctx.clip();
  const sweep = ((f.t * 0.5) % 1.6) * 140 - 90;
  poly(ctx, [sweep, -40, sweep + 16, -40, sweep - 14, 32, sweep - 30, 32]);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fill();
  ctx.restore();
  shine(ctx, -14, -27, 22, 5, 0.55);
  // filigree
  for (const side of [-1, 1]) {
    ctx.strokeStyle = 'rgba(120,80,0,0.6)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(side * 24, -30);
    ctx.bezierCurveTo(side * 44, -26, side * 46, -6, side * 34, -4);
    ctx.bezierCurveTo(side * 28, -4, side * 30, -12, side * 35, -11);
    ctx.stroke();
  }
  fillRoundRect(ctx, -46, 9, 92, 19, 9, lin(ctx, 0, 9, 0, 28, [[0, '#8a3ac8'], [1, '#3a0a6a']]));
  for (let i = 0; i < 8; i++) {
    const x = -38 + i * 10.9;
    drawCircle(ctx, x, 18.5, 2.6, lin(ctx, 0, 16, 0, 21, [[0, '#fff6c2'], [1, '#a87c0c']]));
  }
  if (f.front) {
    eye(ctx, f, 0, -7, 16, '#ff4fd8', { lid: '#ffd94a', ring: '#d4a017' });
    for (const side of [-1, 1]) {
      drawCircle(ctx, side * 34, -14, 3.6, '#fff6c2');
      drawCircle(ctx, side * 34, -14, 2.6, side < 0 ? '#3dd2ff' : '#7dff6a');
    }
    searchlight(ctx, f, 0, 30, '#fff3b0');
  } else {
    fillRoundRect(ctx, -17, -25, 34, 15, 4, lin(ctx, 0, -25, 0, -10, [[0, '#5a1a8a'], [1, '#2a0650']]));
    roundRect(ctx, -17, -25, 34, 15, 4);
    panelLine(ctx, '#ffd94a', 1.4);
    ctx.fillStyle = '#ffd94a';
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VIP', 0, -17);
    vent(ctx, f, -25, -1, 8, '#ffd94a');
    vent(ctx, f, 25, -1, 8, '#ffd94a');
    rearLight(ctx, f, -47, 12, 7, 11, '#ff3bd0');
    rearLight(ctx, f, 40, 12, 7, 11, '#ff3bd0');
  }
  crown(ctx, f, -34);
};

const goldOver: Paint = (ctx, f) => {
  const spots: [number, number][] = [[-44, -26], [40, -34], [48, 6], [-30, 20], [10, -40], [-52, 0]];
  spots.forEach(([x, y], i) => {
    const tw = Math.sin(f.t * 2.6 + i * 1.7);
    sparkle(ctx, x, y, 5 + tw * 2.5, '#fff6c2', tw * 1.2);
  });
};

// ---------------------------------------------------------------- 12 knight "Ritter"

function helmetShape(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(-42, -6);
  ctx.arc(0, -6, 42, Math.PI, TAU);
  ctx.lineTo(42, 14);
  ctx.quadraticCurveTo(46, 26, 38, 28);
  ctx.lineTo(-38, 28);
  ctx.quadraticCurveTo(-46, 26, -42, 14);
  ctx.closePath();
}

function plume(ctx: Ctx, f: Frame): void {
  const c = f.alert ? '#ff2a2a' : '#e8263a';
  for (let i = 0; i < 4; i++) {
    const w = Math.sin(f.t * 3 + i * 0.7) * 3;
    ctx.save();
    ctx.translate(0, -48);
    ctx.rotate((f.front ? -0.5 + i * 0.33 : -0.35 + i * 0.23) + w * 0.02);
    ell(ctx, 0, -14, 6.5 - Math.abs(i - 1.5), 16);
    ctx.fillStyle = lin(ctx, 0, -30, 0, 0, [[0, shade(c, 0.35)], [1, shade(c, -0.35)]]);
    ctx.fill();
    line(ctx, 0, -2, 0, -26, 'rgba(90,0,10,0.45)', 1);
    ctx.restore();
  }
  fillRoundRect(ctx, -6, -52, 12, 8, 2, lin(ctx, 0, -52, 0, -44, GOLD));
}

const knightBody: Paint = (ctx, f) => {
  plume(ctx, f);
  helmetShape(ctx);
  ctx.fillStyle = lin(ctx, -42, 0, 42, 0, [[0, '#5c6670'], [0.25, '#e6ecf2'], [0.45, '#aab4be'], [0.8, '#7c8792'], [1, '#4a525c']]);
  ctx.fill();
  panelLine(ctx, '#2a3038', 2);
  // crest ridge
  fillRoundRect(ctx, -3, -48, 6, f.front ? 34 : 70, 3, lin(ctx, -3, 0, 3, 0, [[0, '#f4f8fb'], [1, '#6c7681']]));
  // rim and rivets
  fillRoundRect(ctx, -40, 22, 80, 7, 3, lin(ctx, 0, 22, 0, 29, [[0, '#c9a227'], [1, '#7a5806']]));
  for (let i = 0; i < 9; i++) bolt(ctx, -34 + i * 8.5, 25.5, 1.5);
  if (f.front) {
    // visor
    ctx.beginPath();
    ctx.moveTo(-34, -16);
    ctx.quadraticCurveTo(0, -24, 34, -16);
    ctx.lineTo(32, 16);
    ctx.quadraticCurveTo(0, 22, -32, 16);
    ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, -22, 0, 20, [[0, '#d8e0e8'], [1, '#6c7681']]);
    ctx.fill();
    panelLine(ctx, '#2a3038', 1.6);
    // eye slit with the glowing eye behind it
    roundRect(ctx, -26, -9, 52, 8, 3);
    ctx.fillStyle = '#05070a';
    ctx.fill();
    ctx.save();
    roundRect(ctx, -26, -9, 52, 8, 3);
    ctx.clip();
    const c = f.alert ? ALERT_RED : '#5ad1ff';
    const lx = f.look * 14;
    drawGlow(ctx, lx, -5, 20, rgba(c, 0.9));
    drawCircle(ctx, lx, -5, 4, '#ffffff');
    ctx.restore();
    line(ctx, 0, -1, 0, 14, '#2a3038', 2);
    for (const side of [-1, 1]) {
      for (let r = 0; r < 3; r++) {
        for (let c2 = 0; c2 < 3; c2++) drawCircle(ctx, side * (8 + c2 * 6), 4 + r * 4, 1.3, '#14161c');
      }
      bolt(ctx, side * 36, -2, 2.6);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const y = -2 + i * 8;
      ctx.beginPath();
      ctx.moveTo(-40, y);
      ctx.quadraticCurveTo(0, y + 6, 40, y);
      panelLine(ctx, 'rgba(20,24,30,0.55)', 2);
      ctx.beginPath();
      ctx.moveTo(-40, y + 1.5);
      ctx.quadraticCurveTo(0, y + 7.5, 40, y + 1.5);
      panelLine(ctx, 'rgba(255,255,255,0.3)', 1);
    }
    // shield emblem
    ctx.beginPath();
    ctx.moveTo(-9, -26);
    ctx.lineTo(9, -26);
    ctx.lineTo(9, -16);
    ctx.quadraticCurveTo(9, -8, 0, -4);
    ctx.quadraticCurveTo(-9, -8, -9, -16);
    ctx.closePath();
    ctx.fillStyle = '#c8202e';
    ctx.fill();
    panelLine(ctx, '#ffd94a', 1.4);
    poly(ctx, [-6, -20, 0, -14, 6, -20, 6, -16, 0, -10, -6, -16]);
    ctx.fillStyle = '#ffd94a';
    ctx.fill();
    vent(ctx, f, -26, -12, 6.5, '#5ad1ff');
    vent(ctx, f, 26, -12, 6.5, '#5ad1ff');
    rearLight(ctx, f, -40, 8, 5, 9, '#ff3b30');
    rearLight(ctx, f, 35, 8, 5, 9, '#ff3b30');
  }
};

// ---------------------------------------------------------------- 13 saucer "Ufo"

function ufoOrbs(ctx: Ctx, f: Frame, near: boolean): void {
  for (let i = 0; i < 4; i++) {
    const a = f.t * 2.2 + (i * TAU) / 4;
    if (Math.sin(a) > 0 !== near) continue;
    const x = Math.cos(a) * 76;
    const y = 2 + Math.sin(a) * 15;
    const s = near ? 1 : 0.75;
    const c = f.alert ? (i % 2 ? '#ff3b30' : '#2f8bff') : ['#7dff6a', '#3dd2ff', '#ff4fd8', '#ffe14d'][i];
    drawGlow(ctx, x, y, 18 * s, rgba(c, 0.75));
    drawCircle(ctx, x, y, 5 * s, rad(ctx, x - 1.5, y - 1.5, 5 * s, [[0, '#ffffff'], [0.5, c], [1, shade(c, -0.4)]]));
  }
}

const ufoUnder: Paint = (ctx, f) => {
  const beam = Math.max(f.grab, f.alert ? 0.35 : 0.12);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, 14, 0, 110);
  g.addColorStop(0, `rgba(125,255,140,${0.45 * beam + 0.05})`);
  g.addColorStop(1, 'rgba(125,255,140,0)');
  ctx.fillStyle = g;
  poly(ctx, [-18, 14, 18, 14, 48, 110, -48, 110]);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const p = (f.t * 0.9 + i / 3) % 1;
    ell(ctx, 0, 16 + p * 80, 18 + p * 28, 3 + p * 5);
    ctx.strokeStyle = `rgba(160,255,170,${(1 - p) * 0.6 * beam + 0.04})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
  ufoOrbs(ctx, f, false);
};

const ufoBody: Paint = (ctx, f) => {
  // dome (back part of the glass)
  ctx.beginPath();
  ctx.ellipse(0, -8, 27, 30, 0, Math.PI, TAU);
  ctx.closePath();
  ctx.fillStyle = 'rgba(120,220,255,0.25)';
  ctx.fill();
  // pilot head inside
  drawCircle(ctx, 0, -21, 13, lin(ctx, 0, -34, 0, -8, [[0, '#a8b4c0'], [1, '#4a5360']]));
  if (f.front) {
    eye(ctx, f, 0, -22, 8, '#7dff6a', { lid: '#8a96a2', ring: '#5c6670' });
  } else {
    leds(ctx, f, -6, -22, 6, 0, ['#7dff6a', '#ff4fd8', '#3dd2ff']);
    antenna(ctx, f, 6, -30, 10, -36, '#7dff6a');
  }
  // underside
  ell(ctx, 0, 9, 46, 11);
  ctx.fillStyle = lin(ctx, 0, 0, 0, 20, [[0, '#6a7480'], [1, '#2a3038']]);
  ctx.fill();
  ell(ctx, 0, 11, 24, 5);
  ctx.strokeStyle = f.alert ? ALERT_RED : '#7dff6a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  drawGlow(ctx, 0, 12, 30, f.alert ? 'rgba(255,50,50,0.5)' : 'rgba(125,255,140,0.45)');
  // disc
  ell(ctx, 0, 0, 62, 15);
  ctx.fillStyle = lin(ctx, -62, 0, 62, 0, [[0, '#6c7884'], [0.3, '#f4f8fb'], [0.55, '#b8c4d0'], [1, '#5c6670']]);
  ctx.fill();
  panelLine(ctx, '#2a3038', 1.8);
  ell(ctx, 0, -3, 44, 9);
  ctx.fillStyle = lin(ctx, 0, -12, 0, 6, [[0, '#ffffff'], [1, '#98a4b0']]);
  ctx.fill();
  panelLine(ctx, 'rgba(40,50,60,0.4)', 1);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 44, -3 + Math.sin(a) * 9);
    ctx.lineTo(Math.cos(a) * 62, Math.sin(a) * 15);
    panelLine(ctx, 'rgba(40,50,60,0.3)', 1);
  }
  // rim lights running around
  const n = 12;
  const step = Math.floor(f.t * 10);
  for (let i = 0; i < n; i++) {
    const a = 0.12 + (i / (n - 1)) * (Math.PI - 0.24);
    const x = Math.cos(a) * 56;
    const y = 2 + Math.sin(a) * 11;
    const on = (i + step) % 3 === 0;
    const c = f.alert ? ((i + step) % 2 ? '#ff3b30' : '#2f8bff') : ['#7dff6a', '#3dd2ff', '#ffe14d'][(i + step) % 3];
    drawCircle(ctx, x, y, 2.4, on || f.alert ? c : shade(c, -0.55));
    if (on || f.alert) drawGlow(ctx, x, y, f.alert ? 14 : 8, rgba(c, 0.6));
  }
  // dome glass (front part)
  ctx.beginPath();
  ctx.ellipse(0, -8, 27, 30, 0, Math.PI, TAU);
  ctx.closePath();
  ctx.fillStyle = lin(ctx, -27, -38, 27, -8, [[0, 'rgba(200,245,255,0.45)'], [0.5, 'rgba(120,220,255,0.15)'], [1, 'rgba(80,160,220,0.35)']]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,250,255,0.7)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(-10, -26, 6, 11, 0.5, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fill();
  ctx.restore();
  if (f.front) antenna(ctx, f, 0, -38, 0, -48, '#7dff6a');
};

const ufoOver: Paint = (ctx, f) => ufoOrbs(ctx, f, true);

// ---------------------------------------------------------------- 14 crystal "Kristall"

function crystalColor(f: Frame, k: number): string {
  const p = 0.5 + Math.sin(f.t * 0.8 + k) * 0.5;
  return f.alert ? mix('#ff6a8a', '#b02040', k * 0.5) : mix('#6ff0ff', '#b48cff', p);
}

function crystalShard(ctx: Ctx, x: number, y: number, s: number, rot: number, c: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  poly(ctx, [0, -9 * s, 5 * s, 0, 0, 9 * s, -5 * s, 0]);
  ctx.fillStyle = c;
  ctx.fill();
  poly(ctx, [0, -9 * s, 5 * s, 0, 0, 0]);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fill();
  ctx.restore();
}

function crystalShards(ctx: Ctx, f: Frame, near: boolean): void {
  for (let i = 0; i < 3; i++) {
    const a = f.t * 1.3 + (i * TAU) / 3;
    if (Math.sin(a) > 0 !== near) continue;
    const x = Math.cos(a) * 64;
    const y = -4 + Math.sin(a) * 16 + Math.sin(f.t * 2 + i) * 5;
    const c = crystalColor(f, i * 2);
    drawGlow(ctx, x, y, 16, rgba(f.alert ? '#ff4a6a' : '#9ff4ff', 0.5));
    crystalShard(ctx, x, y, near ? 1 : 0.75, f.t * 2 + i, c);
  }
}

const crystalUnder: Paint = (ctx, f) => crystalShards(ctx, f, false);

const crystalBody: Paint = (ctx, f) => {
  const facets: [number[], number][] = [
    [[-22, -36, 22, -36, 10, -16, -10, -16], 0.45],
    [[-22, -36, -10, -16, -48, -14], 0.25],
    [[22, -36, 48, -14, 10, -16], -0.05],
    [[-48, -14, -10, -16, -18, -8, -52, -8], 0.15],
    [[-10, -16, 10, -16, 18, -8, -18, -8], 0.3],
    [[10, -16, 48, -14, 52, -8, 18, -8], -0.15],
    [[-52, -8, -18, -8, 0, 36], -0.05],
    [[-18, -8, 18, -8, 0, 36], 0.12],
    [[18, -8, 52, -8, 0, 36], -0.35],
  ];
  facets.forEach(([pts, l], i) => {
    poly(ctx, pts);
    ctx.fillStyle = crystalColor(f, i * 0.4);
    ctx.fill();
    ctx.fillStyle = l > 0 ? `rgba(255,255,255,${l * 0.75})` : `rgba(30,0,80,${-l * 1.3})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });
  const pulse = 0.6 + Math.sin(f.t * 3) * 0.25;
  const core = f.alert ? 'rgba(255,60,90,0.8)' : 'rgba(150,250,255,0.8)';
  drawGlow(ctx, 0, -6, (f.front ? 40 : 30) * pulse, core);
  if (f.front) {
    eye(ctx, f, 0, -5, 10, '#4fe8ff', { lid: '#9ff4ff', bare: true });
  } else {
    for (const side of [-1, 1]) {
      vent(ctx, f, side * 22, -1, 5, f.alert ? '#ff4a6a' : '#b48cff');
      rearLight(ctx, f, side * 40 - 3, -12, 6, 3, '#ff3bd0');
    }
    drawCircle(ctx, 0, 4, 5, rad(ctx, 0, 4, 5, [[0, '#ffffff'], [1, 'rgba(160,250,255,0)']]));
  }
  // glints
  for (let i = 0; i < 3; i++) {
    const tw = Math.sin(f.t * 3.3 + i * 2.4);
    const pos: [number, number][] = [[-14, -30], [30, -12], [-6, 14]];
    sparkle(ctx, pos[i][0], pos[i][1], 4 + tw * 2, '#ffffff', tw);
  }
};

const crystalOver: Paint = (ctx, f) => crystalShards(ctx, f, true);

// ---------------------------------------------------------------- 15 dragon "Drako"

function wing(ctx: Ctx, f: Frame, side: number): void {
  const flap = Math.sin(f.t * 5.5) * 0.28 + (f.alert ? 0.1 : 0);
  ctx.save();
  ctx.translate(side * 28, -14);
  ctx.rotate(side * flap);
  const tip = [side * 74, -40];
  const pts: [number, number][] = [
    [side * 36, 4],
    [side * 56, 10],
    [side * 70, 4],
  ];
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(side * 30, -34);
  ctx.lineTo(tip[0], tip[1]);
  for (const [x, y] of pts) ctx.quadraticCurveTo((x + tip[0]) / 2 - side * 4, (y + tip[1]) / 2 + 12, x, y);
  ctx.quadraticCurveTo(side * 18, 12, 0, 14);
  ctx.closePath();
  ctx.fillStyle = lin(ctx, 0, -40, 0, 14, [[0, '#ff7a3a'], [1, '#9a1a10']]);
  ctx.globalAlpha = 0.95;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineCap = 'round';
  line(ctx, 0, 0, side * 30, -34, '#1f5a26', 4);
  line(ctx, side * 30, -34, tip[0], tip[1], '#1f5a26', 3);
  for (const [x, y] of pts) line(ctx, side * 30, -34, x, y, '#2e6b2e', 2);
  poly(ctx, [side * 30, -34, side * 26, -44, side * 34, -36]);
  ctx.fillStyle = '#f3e3b0';
  ctx.fill();
  ctx.restore();
}

const dragonUnder: Paint = (ctx, f) => {
  wing(ctx, f, -1);
  wing(ctx, f, 1);
  if (!f.front) {
    // tail swinging below, towards us
    const sw = Math.sin(f.t * 3) * 14;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2e8b3e';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.quadraticCurveTo(sw * 0.3, 44, sw, 66);
    ctx.stroke();
    ctx.strokeStyle = '#a8e06a';
    ctx.lineWidth = 3;
    ctx.stroke();
    poly(ctx, [sw - 8, 64, sw + 8, 64, sw, 80]);
    ctx.fillStyle = '#c8202e';
    ctx.fill();
  }
};

function scales(ctx: Ctx, x0: number, y0: number, cols: number, rows: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = x0 + c * 8 + (r % 2) * 4;
      const y = y0 + r * 6;
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    }
  }
}

const dragonBody: Paint = (ctx, f) => {
  // horns
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 14, -30);
    ctx.quadraticCurveTo(side * 30, -44, side * 46, -62);
    ctx.quadraticCurveTo(side * 34, -40, side * 26, -26);
    ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, -62, 0, -26, [[0, '#fff6d8'], [1, '#b89a50']]);
    ctx.fill();
    panelLine(ctx, '#7a6020', 1.2);
    for (let i = 1; i < 4; i++) {
      const k = i / 4;
      line(ctx, side * (14 + 32 * k), -30 - 30 * k, side * (26 + 16 * k), -26 - 30 * k, 'rgba(120,90,30,0.5)', 1);
    }
  }
  // ear frills
  for (const side of [-1, 1]) {
    const w = Math.sin(f.t * 4 + side) * 2;
    poly(ctx, [side * 36, -16, side * (62 + w), -26, side * 52, -12, side * (64 + w), -6, side * 50, 0, side * 38, 2]);
    ctx.fillStyle = lin(ctx, 0, -26, 0, 2, [[0, '#ff7a3a'], [1, '#a8201a']]);
    ctx.fill();
    panelLine(ctx, '#5a1010', 1.2);
  }
  ell(ctx, 0, -6, 40, 30);
  ctx.fillStyle = rad(ctx, -8, -22, 52, [[0, '#7ae86a'], [0.55, '#2e8b3e'], [1, '#143f1c']], -12, -26);
  ctx.fill();
  panelLine(ctx, '#0e2a12', 2);
  ctx.save();
  ell(ctx, 0, -6, 40, 30);
  ctx.clip();
  scales(ctx, -36, -30, 10, 8, 'rgba(10,50,20,0.45)');
  ctx.restore();
  shine(ctx, -12, -28, 14, 4, 0.3);
  const fire = f.alert ? '#ff4a1a' : '#ffb020';
  if (f.front) {
    // brows and eyes
    for (const side of [-1, 1]) {
      eye(ctx, f, side * 17, -12, 8.5, '#ffcc00', { lid: '#2e8b3e', ring: '#1f5a26', slit: true });
      poly(ctx, [side * 4, -22, side * 30, -26, side * 28, -20, side * 8, -17]);
      ctx.fillStyle = '#1a4a20';
      ctx.fill();
    }
    // muzzle
    ell(ctx, 0, 14, 27, 15);
    ctx.fillStyle = lin(ctx, 0, 0, 0, 30, [[0, '#c8ec8a'], [1, '#7aa84a']]);
    ctx.fill();
    panelLine(ctx, '#3a5a1a', 1.5);
    for (let i = 0; i < 3; i++) line(ctx, -14, 10 + i * 5, 14, 10 + i * 5, 'rgba(70,100,30,0.35)', 1);
    for (const side of [-1, 1]) {
      ell(ctx, side * 8, 6, 3.4, 2.2, side * 0.4);
      ctx.fillStyle = '#1a2a0a';
      ctx.fill();
      if (!f.alert) {
        for (let i = 0; i < 2; i++) {
          const p = (f.t * 0.7 + i * 0.5 + (side > 0 ? 0.25 : 0)) % 1;
          drawCircle(ctx, side * (8 + p * 10), 2 - p * 22, 2 + p * 4, `rgba(200,200,210,${0.4 * (1 - p)})`);
        }
      }
    }
    // mouth with fangs
    ctx.beginPath();
    ctx.moveTo(-22, 20);
    ctx.quadraticCurveTo(0, f.alert ? 34 : 26, 22, 20);
    ctx.quadraticCurveTo(0, 23, -22, 20);
    ctx.fillStyle = f.alert ? fire : '#5a1010';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (const side of [-1, 1]) {
      poly(ctx, [side * 16, 21, side * 12, 21, side * 14, 27]);
      ctx.fill();
      poly(ctx, [side * 7, 22.5, side * 4, 22.5, side * 5.5, 26.5]);
      ctx.fill();
    }
    if (f.alert) {
      const fl = 0.8 + Math.sin(f.t * 29) * 0.2;
      drawGlow(ctx, 0, 34, 40 * fl, 'rgba(255,120,30,0.8)');
      drawGlow(ctx, 0, 50, 30 * fl, 'rgba(255,60,20,0.6)');
    }
  } else {
    // spine spikes
    for (let i = 0; i < 6; i++) {
      const y = -34 + i * 10;
      const s = 7 - i * 0.6;
      poly(ctx, [-s * 0.6, y + s, 0, y - s, s * 0.6, y + s]);
      ctx.fillStyle = i % 2 ? '#c8202e' : '#e8463a';
      ctx.fill();
    }
    vent(ctx, f, -22, 6, 7.5, fire);
    vent(ctx, f, 22, 6, 7.5, fire);
    rearLight(ctx, f, -36, -8, 5, 8, '#ff3b30');
    rearLight(ctx, f, 31, -8, 5, 8, '#ff3b30');
  }
};

const dragonOver: Paint = (ctx, f) => {
  for (let i = 0; i < 6; i++) {
    const p = (f.t * 0.5 + i / 6) % 1;
    const x = Math.sin(i * 3.7 + f.t * 1.3) * 46;
    const y = 20 - p * 80;
    const a = Math.sin(p * Math.PI) * (f.alert ? 1 : 0.7);
    drawCircle(ctx, x, y, 1.8, `rgba(255,${150 + i * 15},60,${a})`);
    if (i % 2 === 0) drawGlow(ctx, x, y, 6, `rgba(255,140,40,${a * 0.6})`);
  }
};

// ---------------------------------------------------------------- skin table

const NEAR: [number, number, number, number] = [68, -22, 36, -6];
const FAR: [number, number, number, number] = [55, -40, 30, -20];

function skin(s: Partial<Skin> & Pick<Skin, 'arm' | 'motor' | 'blade' | 'claw' | 'clawTip' | 'body'>): Skin {
  return {
    rotors: true,
    rotorR: 31,
    near: NEAR,
    far: FAR,
    clawY: 28,
    siren: [0, -40],
    lamps: null,
    beam: true,
    ...s,
  };
}

const SKINS: Record<string, Skin> = {
  classic: skin({ arm: '#2b2f3a', motor: '#3a3f4c', blade: '#e6f0ff', claw: '#4a505e', clawTip: '#6a7180', body: classicBody }),
  patrol: skin({ arm: '#1b2440', motor: '#2b2f3a', blade: '#e8eef8', claw: '#30343e', clawTip: '#c8d0dc', body: patrolBody, siren: null, clawY: 26 }),
  bug: skin({ arm: '#1e1d24', motor: '#2b2a33', blade: '#ffe6e0', claw: '#1e1d24', clawTip: '#3a3842', body: bugBody, siren: [0, -44], clawY: 30 }),
  telly: skin({ arm: '#4a3a2a', motor: '#2b2f3a', blade: '#f3e6c8', claw: '#3a3f4c', clawTip: '#c8b48a', body: tellyBody, siren: null, lamps: [44, -26], clawY: 32 }),
  pumpkin: skin({ arm: '#3d5a1e', motor: '#2a2f22', blade: '#ffd9a0', claw: '#2f4a18', clawTip: '#6a8a2a', body: pumpkinBody, siren: null, lamps: [44, -18], clawY: 30 }),
  shark: skin({ arm: '#3b4f66', motor: '#2e3a4a', blade: '#d8ecff', claw: '#3b4f66', clawTip: '#c4cfd8', body: sharkBody, siren: [-22, -34], clawY: 29 }),
  owl: skin({ arm: '#5a3a22', motor: '#3a2a1a', blade: '#f4e6d0', claw: '#5a3a22', clawTip: '#e0a020', talon: true, body: owlBody, siren: [0, -42], clawY: 32 }),
  ghost: skin({
    arm: '#b8c4e8',
    motor: '#8a98c8',
    blade: '#c8f4ff',
    claw: '#c8d0f0',
    clawTip: '#e8ecff',
    body: ghostBody,
    under: ghostWisps,
    over: (ctx, f) => ghostOrbs(ctx, f, true),
    siren: [0, -52],
    clawY: 30,
    alpha: (f) => 0.82 + Math.sin(f.t * 2.7) * 0.1,
  }),
  racer: skin({
    arm: '#20222b',
    motor: '#2a2d3a',
    blade: '#7ff6ff',
    duct: '#3a3e4c',
    ductGlow: '#2ef4ff',
    claw: '#2a2d3a',
    clawTip: '#ff2fa8',
    body: racerBody,
    siren: null,
    lamps: [48, -10],
    rotorR: 27,
    near: [68, -18, 40, -4],
    far: [54, -36, 28, -18],
    clawY: 24,
  }),
  stealth: skin({
    arm: '#2c3038',
    motor: '#2c3038',
    blade: '#9aa4b0',
    duct: '#4a505a',
    claw: '#2a2e35',
    clawTip: '#4a505a',
    body: stealthBody,
    siren: null,
    lamps: [24, -22],
    near: [72, -18, 42, -4],
    far: [57, -36, 30, -16],
    clawY: 22,
  }),
  cloud: skin({
    arm: '#e8f0ff',
    motor: '#c0cce0',
    blade: '#ffffff',
    blades: ['#ff6b8a', '#ffd93d', '#6bff95', '#6bc5ff'],
    claw: '#dfe8f8',
    clawTip: '#a8c0e8',
    body: cloudBody,
    under: cloudUnder,
    over: cloudOver,
    siren: [0, -48],
    clawY: 30,
  }),
  gold: skin({ arm: '#c9a227', motor: '#8a6508', blade: '#fff2b0', claw: '#d4a017', clawTip: '#fff2a8', body: goldBody, over: goldOver, siren: null }),
  knight: skin({ arm: '#6c7681', motor: '#3a4048', blade: '#eef4fa', claw: '#9aa6b2', clawTip: '#d8e0e8', body: knightBody, siren: null, lamps: [44, 6], clawY: 30 }),
  ufo: skin({
    arm: '#5c6670',
    motor: '#5c6670',
    blade: '#ffffff',
    rotors: false,
    claw: '#8a96a2',
    clawTip: '#c8d2dc',
    body: ufoBody,
    under: ufoUnder,
    over: ufoOver,
    siren: null,
    beam: false,
    clawY: 16,
  }),
  crystal: skin({
    arm: '#6a8eb8',
    motor: '#4a6a9a',
    blade: '#d0f4ff',
    blades: ['#9ff4ff', '#d0b4ff', '#d0b4ff', '#9ff4ff'],
    claw: '#7ac8e8',
    clawTip: '#e0faff',
    body: crystalBody,
    under: crystalUnder,
    over: crystalOver,
    siren: [0, -42],
    clawY: 24,
    alpha: () => 0.95,
  }),
  dragon: skin({
    arm: '#2e6b2e',
    motor: '#1a3a1a',
    blade: '#ffd27a',
    claw: '#2e6b2e',
    clawTip: '#f3e3b0',
    talon: true,
    body: dragonBody,
    under: dragonUnder,
    over: dragonOver,
    siren: [0, -40],
    clawY: 26,
    far: [58, -44, 30, -22],
  }),
};

// ---------------------------------------------------------------- drawing entry point

/** The parts are drawn a bit larger than one world unit; this brings the whole drone to about 1.5 units width. */
const SCALE = 0.78;

/** (x, y) = body center on screen; size = pixels per world unit (100 local units = 1 world unit). */
export function drawDrone(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, size: number, o: DroneDrawOpts): void {
  if (!(size > 0)) return;
  const sk = SKINS[findDrone(id).id] ?? SKINS.classic;
  const t = o.t;
  const ph = (t * 0.29 + 0.13) % 1;
  const f: Frame = {
    t,
    alert: o.alert,
    grab: Math.max(0, Math.min(1, o.grab)),
    pitch: Math.max(0, Math.min(1, o.pitch)),
    front: o.facing === 'front',
    look: o.alert ? Math.sin(t * 6) * 0.8 : Math.sin(t * 1.7) * 0.6 + Math.sin(t * 0.43) * 0.3,
    blink: ph < 0.04 ? Math.sin((ph / 0.04) * Math.PI) : 0,
    flash: Math.sin(t * (o.alert ? 14 : 5)) > 0,
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale((size / 100) * SCALE, (size / 100) * SCALE);
  ctx.rotate(o.tilt + Math.sin(t * 2.3) * 0.04);
  ctx.translate(0, Math.sin(t * 2.6) * 3);
  if (sk.alpha) ctx.globalAlpha *= sk.alpha(f);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (f.alert && sk.beam) alertBeam(ctx, f, sk.clawY);
  sk.under?.(ctx, f);
  rotorPair(ctx, sk, f, false);
  claws(ctx, sk, f);
  sk.body(ctx, f);
  if (sk.siren) siren(ctx, f, sk.siren[0], sk.siren[1]);
  if (sk.lamps) sideLamps(ctx, f, sk.lamps[0], sk.lamps[1]);
  rotorPair(ctx, sk, f, true);
  sk.over?.(ctx, f);
  ctx.restore();
}
