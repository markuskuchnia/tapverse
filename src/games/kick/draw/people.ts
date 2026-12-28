/**
 * The red defenders, the bosses and the goalkeeper, drawn in code with realistic proportions:
 * tapered limbs, shaded kits with folds and numbers, faces and hair. Seen from the camera behind
 * the ball, in front, back or side view. Each pose frame is cached as a sprite (see cache.ts),
 * painted at the resolution it is shown at.
 */
import { shade } from '../../../core/color';
import { hash } from '../../../core/math';
import { drawSprite } from './cache';

export type Pose = 'idle' | 'walk' | 'run' | 'alert' | 'windup' | 'slide' | 'lying' | 'down' | 'recover' | 'cheer';
export type Facing = 'front' | 'back' | 'side';
export type KeeperPose = 'ready' | 'step' | 'crouch' | 'dive' | 'hold' | 'beaten' | 'cheer';

/** Height of a defender in world px (feet to top of the head). */
export const FIGURE_H = 58;

export interface Look {
  id: string;
  skin: string;
  hair: string;
  hairStyle: number;
  shirt: string;
  shirtLight: string;
  shirtDark: string;
  trim: string;
  shorts: string;
  shortsDark: string;
  socks: string;
  band: string;
  boots: string;
  number: string;
  numberColor: string;
  /** Long sleeves and gloves. */
  keeper: boolean;
  /** World of the gear (headband, beanie ...) or -1 for none. */
  gear: number;
  boss: boolean;
  world: number;
}

const SKINS = ['#f6d2b4', '#eabf98', '#d29c72', '#b07650', '#7e4f33', '#f9dcc4'];
const HAIRS = ['#2b1d14', '#5a3a22', '#b8792a', '#141414', '#e0b960', '#6e2a16', '#3b2a20'];

/** The look of a figure; seed picks skin, hair and number. */
export function lookFor(world: number, seed: number, kind: 'def' | 'boss' | 'keeper'): Look {
  const v = Math.floor(hash(seed * 1.7 + world * 3.1) * 8);
  const skin = SKINS[Math.floor(hash(v * 5.3 + world) * SKINS.length)];
  const hair = HAIRS[Math.floor(hash(v * 2.9 + world * 7) * HAIRS.length)];
  const hairStyle = Math.floor(hash(v * 4.1 + world * 2) * 7);
  if (kind === 'keeper') {
    return {
      id: `k${world}`,
      skin: SKINS[(world + 2) % SKINS.length],
      hair: HAIRS[(world + 3) % HAIRS.length],
      hairStyle: world % 3,
      shirt: '#ffcf1f',
      shirtLight: '#ffe877',
      shirtDark: '#c79200',
      trim: '#1d1d2b',
      shorts: '#22232f',
      shortsDark: '#111118',
      socks: '#ffcf1f',
      band: '#1d1d2b',
      boots: '#16161c',
      number: '1',
      numberColor: '#1d1d2b',
      keeper: true,
      gear: -1,
      boss: false,
      world,
    };
  }
  if (kind === 'boss') {
    return {
      id: `b${world}`,
      skin: SKINS[[1, 0, 5, 2, 3, 4][world]],
      hair: HAIRS[[0, 6, 4, 1, 3, 3][world]],
      hairStyle: [0, 4, 2, 0, 6, 5][world],
      shirt: '#9c0c18',
      shirtLight: '#d2303a',
      shirtDark: '#5a040b',
      trim: '#ffd23f',
      shorts: '#1b1b24',
      shortsDark: '#0b0b10',
      socks: '#9c0c18',
      band: '#ffd23f',
      boots: '#ffd23f',
      number: '10',
      numberColor: '#ffd23f',
      keeper: false,
      gear: -1,
      boss: true,
      world,
    };
  }
  return {
    id: `d${world}-${v}`,
    skin,
    hair,
    hairStyle,
    shirt: '#dc2430',
    shirtLight: '#ff5a5e',
    shirtDark: '#8f0e18',
    trim: '#ffffff',
    shorts: '#f3f4f7',
    shortsDark: '#c4c8d4',
    socks: '#dc2430',
    band: '#ffffff',
    boots: v % 3 === 0 ? '#1c1c24' : v % 3 === 1 ? '#2a2a3a' : '#f2f2f2',
    number: String([2, 3, 4, 5, 6, 7, 8, 9][v]),
    numberColor: '#ffffff',
    keeper: false,
    gear: world,
    boss: false,
    world,
  };
}

// ---------------------------------------------------------------- shape helpers

/** shade() that also takes rgb(...) colors (results of an earlier shade). */
function sh(c: string, a: number): string {
  if (c[0] !== '#') {
    const m = c.match(/\d+/g) ?? ['0', '0', '0'];
    c = '#' + m.slice(0, 3).map((v) => Number(v).toString(16).padStart(2, '0')).join('');
  }
  return shade(c, a);
}

/** A thin line across a limb at point b (cuffs, sock tops). */
function band(c: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, w: number, color: string, lw: number): void {
  const dx = bx - ax;
  const dy = by - ay;
  const l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * (w / 2);
  const ny = (dx / l) * (w / 2);
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.lineCap = 'butt';
  c.beginPath();
  c.moveTo(bx + nx, by + ny);
  c.lineTo(bx - nx, by - ny);
  c.stroke();
}

function ell(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, rot = 0): void {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, Math.max(0.05, rx), Math.max(0.05, ry), rot, 0, Math.PI * 2);
  c.fill();
}

/** A tapered limb with round ends from a to b. */
function limb(c: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, wa: number, wb: number, fill: string): void {
  const dx = bx - ax;
  const dy = by - ay;
  const l = Math.hypot(dx, dy) || 0.001;
  const nx = -dy / l;
  const ny = dx / l;
  const an = Math.atan2(ny, nx);
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(ax + (nx * wa) / 2, ay + (ny * wa) / 2);
  c.lineTo(bx + (nx * wb) / 2, by + (ny * wb) / 2);
  c.arc(bx, by, wb / 2, an, an - Math.PI, true);
  c.lineTo(ax - (nx * wa) / 2, ay - (ny * wa) / 2);
  c.arc(ax, ay, wa / 2, an + Math.PI, an, true);
  c.closePath();
  c.fill();
}

interface P {
  x: number;
  y: number;
}

const pt = (x: number, y: number): P => ({ x, y });

/** Joint positions of an upright figure. */
interface Rig {
  facing: Facing;
  /** Vertical body offset (bob, crouch). */
  dy: number;
  /** Torso lean (side view, radians, + = forward). */
  lean: number;
  /** Hip, knee, foot per leg; [far/left, near/right]. */
  legs: Array<{ hip: P; knee: P; foot: P; lift: number }>;
  /** Shoulder, elbow, hand per arm. */
  arms: Array<{ sh: P; el: P; hand: P }>;
  mouth: 'smile' | 'open' | 'tense' | 'dizzy' | 'grin';
  brows: number;
}

const HIP_Y = -27;
const SH_Y = -45.5;
const HEAD_Y = -53.2;

/** Front or back view rig for a walk/run phase (0..1), with stance and arm options. */
function frontRig(facing: Facing, phase: number, o: { run?: number; crouch?: number; armsOut?: number; armsUp?: number; spread?: number }): Rig {
  const run = o.run ?? 0;
  const crouch = o.crouch ?? 0;
  const out = o.armsOut ?? 0;
  const up = o.armsUp ?? 0;
  const spread = o.spread ?? 0;
  const a = phase * Math.PI * 2;
  const bob = run > 0 ? -Math.abs(Math.sin(a)) * 1.6 * run : 0;
  const dy = bob + crouch * 6;
  const legs = [-1, 1].map((s) => {
    const p = a + (s < 0 ? 0 : Math.PI);
    const lift = run > 0 ? Math.max(0, Math.sin(p)) * run : 0;
    const hipX = s * 3.5;
    const footX = s * (4 + spread * 4) - s * lift * 1.2;
    const footY = -lift * 9;
    const kneeY = HIP_Y + dy + (11 - crouch * 4) - lift * 7;
    const kneeX = s * (3.9 + crouch * 2.6 + spread * 2);
    return { hip: pt(hipX, HIP_Y + dy), knee: pt(kneeX, kneeY), foot: pt(footX, footY), lift };
  });
  const arms = [-1, 1].map((s) => {
    const p = a + (s < 0 ? Math.PI : 0);
    const swing = run > 0 ? Math.sin(p) * run : 0;
    const sh = pt(s * 8.3, SH_Y + dy + 1);
    if (up > 0) {
      const el = pt(s * (11 + up * 1), sh.y - 8 * up);
      return { sh, el, hand: pt(s * (12 + up * 1.5), sh.y - 16 * up) };
    }
    const el = pt(s * (10 + out * 5 + Math.abs(swing) * 1.2), sh.y + 9 - out * 3 - swing * 1.5);
    const hand = pt(s * (10.6 + out * 9 + Math.abs(swing) * 0.5), sh.y + 17 - out * 5 - swing * 5 - (run > 0 ? 2 : 0));
    return { sh, el, hand };
  });
  return { facing, dy, lean: 0, legs, arms, mouth: run > 0.6 ? 'tense' : 'smile', brows: 0 };
}

/** Side view rig (facing right) for a walk/run phase. */
function sideRig(phase: number, run: number, crouch = 0): Rig {
  const a = phase * Math.PI * 2;
  const stride = 0.35 + run * 0.35;
  const bob = -Math.abs(Math.sin(a)) * (0.6 + run * 1.2);
  const dy = bob + crouch * 6;
  const thigh = 11;
  const shin = 13.2;
  const legs = [0, 1].map((i) => {
    const p = a + (i === 0 ? Math.PI : 0);
    const th = Math.sin(p) * stride;
    const bend = Math.max(0, -Math.cos(p)) * (0.5 + run * 1.0) + crouch * 0.6;
    const hip = pt(0.5, HIP_Y + dy);
    const knee = pt(hip.x + Math.sin(th) * thigh, hip.y + Math.cos(th) * thigh);
    const sa = th - bend;
    const foot = pt(knee.x + Math.sin(sa) * shin, Math.min(0, knee.y + Math.cos(sa) * shin));
    return { hip, knee, foot, lift: -foot.y };
  });
  const arms = [0, 1].map((i) => {
    const p = a + (i === 0 ? 0 : Math.PI);
    const sw = Math.sin(p) * (0.35 + run * 0.55);
    const sh = pt(0.8, SH_Y + dy + 1);
    const el = pt(sh.x + Math.sin(sw) * 9, sh.y + Math.cos(sw) * 9);
    const fa = sw + 0.4 + run * 0.9;
    return { sh, el, hand: pt(el.x + Math.sin(fa) * 8, el.y + Math.cos(fa) * 8) };
  });
  return { facing: 'side', dy, lean: 0.06 + run * 0.16, legs, arms, mouth: run > 0.6 ? 'tense' : 'smile', brows: 0 };
}

// ---------------------------------------------------------------- body parts

function drawBoot(c: CanvasRenderingContext2D, look: Look, x: number, y: number, side: boolean, dir: number): void {
  if (side) {
    c.fillStyle = look.boots;
    c.beginPath();
    c.moveTo(x - 2.4 * dir, y - 3.4);
    c.quadraticCurveTo(x + 4.6 * dir, y - 3.2, x + 5.2 * dir, y - 0.8);
    c.lineTo(x + 5 * dir, y);
    c.lineTo(x - 2.6 * dir, y);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.25)';
    c.fillRect(Math.min(x - 2.4 * dir, x + 5 * dir), y - 0.9, 7.4, 0.9);
    return;
  }
  ell(c, x, y - 1.6, 2.5, 2.1, look.boots);
  ell(c, x - 0.6, y - 2.4, 1, 0.6, 'rgba(255,255,255,0.35)');
}

/** One leg: thigh in shorts colour (covered by the shorts later), skin knee, sock, boot. */
function drawLeg(c: CanvasRenderingContext2D, look: Look, l: Rig['legs'][number], side: boolean, far: boolean, dir: number): void {
  const dim = far ? -0.12 : 0;
  const skin = sh(look.skin, dim - 0.02);
  limb(c, l.hip.x, l.hip.y, l.knee.x, l.knee.y, 5.6, 4.4, skin);
  // shin with sock up to below the knee
  const kx = l.knee.x + (l.foot.x - l.knee.x) * 0.22;
  const ky = l.knee.y + (l.foot.y - l.knee.y) * 0.22;
  limb(c, l.knee.x, l.knee.y, kx, ky, 4.3, 4.2, skin);
  limb(c, kx, ky, l.foot.x, l.foot.y - 2, 4.3, 3, sh(look.socks, dim));
  // sock top stripe
  const bx = kx + (l.foot.x - kx) * 0.1;
  const by = ky + (l.foot.y - ky) * 0.1;
  band(c, kx, ky, bx, by, 4.3, sh(look.band, dim), 0.9);
  // shin highlight
  c.strokeStyle = 'rgba(255,255,255,0.18)';
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(kx - 1, ky + 2);
  c.lineTo(l.foot.x - 0.8, l.foot.y - 4);
  c.stroke();
  drawBoot(c, look, l.foot.x, l.foot.y, side, dir);
}

function drawShorts(c: CanvasRenderingContext2D, look: Look, r: Rig): void {
  const y = HIP_Y + r.dy;
  const [la, lb] = r.legs;
  if (r.facing === 'side') {
    c.fillStyle = look.shorts;
    c.beginPath();
    c.moveTo(-4.2, y - 4.5);
    c.lineTo(5, y - 4.5);
    c.lineTo(Math.max(la.knee.x, lb.knee.x) * 0.55 + 3.5, y + 5.5);
    c.lineTo(Math.min(la.knee.x, lb.knee.x) * 0.55 - 3.5, y + 5.5);
    c.closePath();
    c.fill();
    c.fillStyle = look.shortsDark;
    c.fillRect(-4.2, y - 4.5, 9.2, 1.4);
    return;
  }
  const g = c.createLinearGradient(-7, 0, 7, 0);
  g.addColorStop(0, look.shortsDark);
  g.addColorStop(0.4, look.shorts);
  g.addColorStop(1, look.shortsDark);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-6.6, y - 4.5);
  c.lineTo(6.6, y - 4.5);
  c.lineTo(lb.knee.x * 0.45 + 4.2, y + 5.6);
  c.lineTo(0.8, y + 5);
  c.lineTo(0, y + 1.5);
  c.lineTo(-0.8, y + 5);
  c.lineTo(la.knee.x * 0.45 - 4.2, y + 5.6);
  c.closePath();
  c.fill();
  // side stripes
  c.strokeStyle = look.boss ? look.trim : look.shirt;
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(-6.4, y - 3.5);
  c.lineTo(la.knee.x * 0.45 - 3.9, y + 5);
  c.moveTo(6.4, y - 3.5);
  c.lineTo(lb.knee.x * 0.45 + 3.9, y + 5);
  c.stroke();
}

function drawTorso(c: CanvasRenderingContext2D, look: Look, r: Rig): void {
  const y0 = SH_Y + r.dy;
  const y1 = HIP_Y + r.dy - 3.5;
  if (r.facing === 'side') {
    c.save();
    c.translate(0.5, y1);
    c.rotate(r.lean);
    const g = c.createLinearGradient(-5, 0, 5, 0);
    g.addColorStop(0, look.shirtDark);
    g.addColorStop(0.55, look.shirt);
    g.addColorStop(1, look.shirtLight);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-4.4, 1);
    c.quadraticCurveTo(-5.6, (y0 - y1) * 0.5, -3.6, y0 - y1 - 0.5);
    c.quadraticCurveTo(0, y0 - y1 - 2.2, 4, y0 - y1 - 0.3);
    c.quadraticCurveTo(6, (y0 - y1) * 0.45, 4.6, 1);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.18)';
    c.lineWidth = 0.6;
    c.beginPath();
    c.moveTo(-1.5, -2);
    c.quadraticCurveTo(0.8, -6, 0, -10);
    c.stroke();
    if (look.keeper || look.boss) {
      c.fillStyle = look.trim;
      c.fillRect(-4.4, -0.5, 9, 1.4);
    }
    c.restore();
    return;
  }
  const g = c.createLinearGradient(-9, 0, 9, 0);
  g.addColorStop(0, look.shirtDark);
  g.addColorStop(0.35, look.shirtLight);
  g.addColorStop(0.62, look.shirt);
  g.addColorStop(1, look.shirtDark);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-6.4, y1 + 1.5);
  c.quadraticCurveTo(-7.4, (y0 + y1) / 2, -8.6, y0 + 1.6);
  c.quadraticCurveTo(-8.4, y0 - 0.2, -5.6, y0 - 0.8);
  c.lineTo(5.6, y0 - 0.8);
  c.quadraticCurveTo(8.4, y0 - 0.2, 8.6, y0 + 1.6);
  c.quadraticCurveTo(7.4, (y0 + y1) / 2, 6.4, y1 + 1.5);
  c.closePath();
  c.fill();
  // folds
  c.strokeStyle = 'rgba(0,0,0,0.16)';
  c.lineWidth = 0.6;
  c.beginPath();
  c.moveTo(-4.5, y1);
  c.quadraticCurveTo(-3, y1 - 4, -4.6, y1 - 7.5);
  c.moveTo(3.8, y1 + 0.5);
  c.quadraticCurveTo(5, y1 - 3, 3.4, y1 - 6);
  c.moveTo(-1, y0 + 9);
  c.quadraticCurveTo(1.5, y0 + 10.5, 3.5, y0 + 9.4);
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.18)';
  c.beginPath();
  c.moveTo(-3.5, y0 + 2.5);
  c.quadraticCurveTo(-2, y0 + 6, -3, y0 + 10);
  c.stroke();
  // hem
  c.fillStyle = sh(look.shirtDark, -0.05);
  c.beginPath();
  c.moveTo(-6.5, y1 + 0.4);
  c.quadraticCurveTo(0, y1 + 2.4, 6.5, y1 + 0.4);
  c.lineTo(6.4, y1 + 1.6);
  c.quadraticCurveTo(0, y1 + 3.4, -6.4, y1 + 1.6);
  c.fill();
  if (r.facing === 'front') {
    // V collar
    c.fillStyle = look.trim;
    c.beginPath();
    c.moveTo(-2.8, y0 - 0.8);
    c.lineTo(0, y0 + 3.2);
    c.lineTo(2.8, y0 - 0.8);
    c.lineTo(1.7, y0 - 0.8);
    c.lineTo(0, y0 + 1.6);
    c.lineTo(-1.7, y0 - 0.8);
    c.closePath();
    c.fill();
    // badge and small number
    ell(c, -3.6, y0 + 4.6, 1.2, 1.4, look.boss ? look.trim : '#ffffff');
    c.fillStyle = look.numberColor;
    c.font = '900 4px ui-rounded, system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(look.number, 3.6, y0 + 5);
    if (look.boss) {
      // captain band look: gold sash
      c.strokeStyle = 'rgba(255,210,63,0.85)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(-6, y0 + 1);
      c.lineTo(6.4, y1);
      c.stroke();
    }
  } else {
    // collar and big number on the back
    c.fillStyle = look.trim;
    c.beginPath();
    c.ellipse(0, y0 - 0.6, 3, 1.1, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = look.numberColor;
    c.font = '900 9px ui-rounded, system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.strokeStyle = 'rgba(0,0,0,0.25)';
    c.lineWidth = 0.6;
    c.strokeText(look.number, 0, (y0 + y1) / 2 + 0.6);
    c.fillText(look.number, 0, (y0 + y1) / 2 + 0.6);
  }
}

function drawArm(c: CanvasRenderingContext2D, look: Look, a: Rig['arms'][number], far: boolean): void {
  const dim = far ? -0.12 : 0;
  const sleeve = sh(look.shirt, dim - 0.04);
  const skin = sh(look.skin, dim);
  if (look.keeper) {
    limb(c, a.sh.x, a.sh.y, a.el.x, a.el.y, 4.4, 3.6, sleeve);
    limb(c, a.el.x, a.el.y, a.hand.x, a.hand.y, 3.6, 3.1, sleeve);
    // big gloves
    ell(c, a.hand.x, a.hand.y + 0.4, 2.6, 2.9, '#f6f8fb');
    ell(c, a.hand.x, a.hand.y + 1.6, 2.2, 1, '#38c46a');
    return;
  }
  const mx = a.sh.x + (a.el.x - a.sh.x) * 0.55;
  const my = a.sh.y + (a.el.y - a.sh.y) * 0.55;
  limb(c, a.sh.x, a.sh.y, a.el.x, a.el.y, 3.8, 3.2, skin);
  limb(c, a.el.x, a.el.y, a.hand.x, a.hand.y, 3.2, 2.6, skin);
  limb(c, a.sh.x, a.sh.y, mx, my, 4.3, 4.1, sleeve);
  band(c, a.sh.x, a.sh.y, mx + (mx - a.sh.x) * 0.02, my + (my - a.sh.y) * 0.02, 4.1, sh(look.trim === '#ffffff' ? '#ffffff' : look.trim, dim), 0.8);
  ell(c, a.hand.x, a.hand.y + 0.3, 1.55, 1.75, sh(look.skin, dim - 0.04));
}

function drawHair(c: CanvasRenderingContext2D, look: Look, cy: number, facing: Facing): void {
  const h = look.hair;
  const dark = sh(h, -0.25);
  const back = facing === 'back';
  switch (look.hairStyle) {
    case 1: // buzz cut
      c.fillStyle = h;
      c.beginPath();
      c.ellipse(0, cy - 1.1, 5.25, 4.9, 0, Math.PI * 1.02, Math.PI * 1.98);
      c.fill();
      if (back) ell(c, 0, cy + 0.2, 5.1, 4.6, sh(h, 0.05));
      break;
    case 2: // curls
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + (i / 8) * Math.PI;
        ell(c, Math.cos(a) * 5, cy - 1 + Math.sin(a) * 4.8, 2.2, 2.1, i % 2 ? h : dark);
      }
      ell(c, 0, cy - 3.4, 4.6, 2.6, h);
      if (back) for (let i = 0; i < 6; i++) ell(c, -4 + i * 1.6, cy + 1.5 + (i % 2), 2, 2, i % 2 ? h : dark);
      break;
    case 3: // spikes
      c.fillStyle = h;
      c.beginPath();
      c.moveTo(-5.4, cy - 0.5);
      for (let i = 0; i <= 6; i++) {
        const x = -5 + i * 1.66;
        c.lineTo(x - 0.8, cy - 4 - (i % 2 ? 0 : 0.5));
        c.lineTo(x, cy - 7.4 - (i === 3 ? 1 : 0));
      }
      c.lineTo(5.4, cy - 0.5);
      c.quadraticCurveTo(0, cy - 4, -5.4, cy - 0.5);
      c.fill();
      if (back) ell(c, 0, cy - 0.5, 5.2, 4.2, h);
      break;
    case 4: // longer, side parting
      c.fillStyle = h;
      c.beginPath();
      c.moveTo(-5.8, cy + 3);
      c.quadraticCurveTo(-6.6, cy - 6.8, 0, cy - 6.2);
      c.quadraticCurveTo(6.4, cy - 6.4, 5.8, cy + 2);
      c.quadraticCurveTo(4, cy - 3.2, -1.5, cy - 3.8);
      c.quadraticCurveTo(-4.5, cy - 2.6, -4.6, cy + 3);
      c.closePath();
      c.fill();
      if (back) ell(c, 0, cy + 0.6, 5.6, 5, h);
      break;
    case 5: // bald with a shine
      ell(c, -1.6, cy - 3.6, 1.6, 0.9, 'rgba(255,255,255,0.35)');
      break;
    case 6: // bun / short ponytail
      c.fillStyle = h;
      c.beginPath();
      c.ellipse(0, cy - 1.2, 5.4, 5, 0, Math.PI * 1.0, Math.PI * 2);
      c.fill();
      ell(c, 0, cy - 6.4, 2.4, 2.2, dark);
      if (back) ell(c, 0, cy, 5.2, 4.6, h);
      break;
    default: // short classic
      c.fillStyle = h;
      c.beginPath();
      c.moveTo(-5.4, cy + 0.6);
      c.quadraticCurveTo(-5.9, cy - 6.4, 0.5, cy - 6);
      c.quadraticCurveTo(6, cy - 5.8, 5.4, cy + 0.4);
      c.quadraticCurveTo(3.4, cy - 3, -0.5, cy - 2.9);
      c.quadraticCurveTo(-3.8, cy - 2.6, -5.4, cy + 0.6);
      c.fill();
      if (back) ell(c, 0, cy - 0.2, 5.3, 4.8, h);
  }
  void dark;
}

function drawFace(c: CanvasRenderingContext2D, look: Look, cy: number, r: Rig): void {
  const ey = cy + 0.4;
  if (r.mouth === 'dizzy') {
    c.strokeStyle = '#2a1a14';
    c.lineWidth = 0.6;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 2 - 0.8, ey - 0.8);
      c.lineTo(s * 2 + 0.8, ey + 0.8);
      c.moveTo(s * 2 + 0.8, ey - 0.8);
      c.lineTo(s * 2 - 0.8, ey + 0.8);
      c.stroke();
    }
  } else {
    for (const s of [-1, 1]) {
      ell(c, s * 1.95, ey, 1.15, 0.95, '#ffffff');
      ell(c, s * 1.95 + 0.1, ey + 0.08, 0.66, 0.72, '#3a2618');
      ell(c, s * 1.95 + 0.35, ey - 0.25, 0.22, 0.22, '#ffffff');
    }
  }
  // brows
  c.strokeStyle = sh(look.hair, -0.1);
  c.lineWidth = 0.65;
  c.lineCap = 'round';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * 1.1, ey - 1.5 - r.brows * 0.6 * s * -1 + (r.brows > 0 ? 0.4 : 0));
    c.lineTo(s * 3, ey - 1.7 + r.brows * 0.4);
    c.stroke();
  }
  // nose and cheeks
  c.strokeStyle = sh(look.skin, -0.22);
  c.lineWidth = 0.5;
  c.beginPath();
  c.moveTo(0.2, ey + 0.6);
  c.quadraticCurveTo(0.9, ey + 2.1, -0.1, ey + 2.3);
  c.stroke();
  ell(c, -3.1, ey + 2, 0.9, 0.55, 'rgba(255,110,110,0.22)');
  ell(c, 3.1, ey + 2, 0.9, 0.55, 'rgba(255,110,110,0.22)');
  // mouth
  c.strokeStyle = '#6a2a22';
  c.fillStyle = '#5a1a18';
  c.lineWidth = 0.6;
  const my = ey + 3.4;
  c.beginPath();
  switch (r.mouth) {
    case 'open':
      c.ellipse(0, my + 0.2, 1.3, 1.1, 0, 0, Math.PI * 2);
      c.fill();
      break;
    case 'grin':
      c.moveTo(-1.8, my - 0.4);
      c.quadraticCurveTo(0, my + 1.9, 1.8, my - 0.4);
      c.closePath();
      c.fill();
      break;
    case 'tense':
      c.moveTo(-1.3, my + 0.2);
      c.lineTo(1.3, my);
      c.stroke();
      break;
    case 'dizzy':
      c.moveTo(-1.4, my);
      c.quadraticCurveTo(-0.5, my - 0.8, 0, my);
      c.quadraticCurveTo(0.6, my + 0.8, 1.4, my);
      c.stroke();
      break;
    default:
      c.moveTo(-1.4, my - 0.2);
      c.quadraticCurveTo(0, my + 1, 1.4, my - 0.2);
      c.stroke();
  }
}

function drawGear(c: CanvasRenderingContext2D, look: Look, cy: number, facing: Facing): void {
  const back = facing === 'back';
  switch (look.gear) {
    case 1: // bandana
      c.fillStyle = '#1f3a8a';
      c.beginPath();
      c.moveTo(-5.6, cy - 1.6);
      c.quadraticCurveTo(0, cy - 4.4, 5.6, cy - 1.6);
      c.lineTo(5.5, cy - 3.2);
      c.quadraticCurveTo(0, cy - 6, -5.5, cy - 3.2);
      c.fill();
      if (back) {
        c.beginPath();
        c.moveTo(0, cy - 2.4);
        c.lineTo(2.8, cy + 3);
        c.lineTo(0.6, cy + 2.4);
        c.lineTo(-2, cy + 3.4);
        c.closePath();
        c.fill();
      }
      break;
    case 2: // beanie with bobble
      c.fillStyle = '#f4f6fa';
      c.beginPath();
      c.ellipse(0, cy - 2.2, 5.7, 4.9, 0, Math.PI, Math.PI * 2);
      c.fill();
      c.fillStyle = '#dc2430';
      c.beginPath();
      c.roundRect(-5.9, cy - 2.6, 11.8, 2.3, 1);
      c.fill();
      ell(c, 0, cy - 7.4, 1.9, 1.9, '#dc2430');
      break;
    case 3: // sun headscarf
      c.fillStyle = '#f2e2c4';
      c.beginPath();
      c.ellipse(0, cy - 2, 5.8, 4.6, 0, Math.PI * 1.05, Math.PI * 1.95);
      c.fill();
      c.fillStyle = '#d7c39d';
      c.fillRect(-5.6, cy - 2.4, 11.2, 1.2);
      break;
    case 4: // leaf headband
      c.fillStyle = '#2f8a3a';
      c.fillRect(-5.6, cy - 2.6, 11.2, 1.4);
      for (let i = 0; i < 3; i++) ell(c, -3 + i * 3, cy - 4.4, 1.1, 2.3, '#4fbf55', -0.5 + i * 0.5);
      break;
    case 5: // glowing visor
      if (!back) {
        c.fillStyle = 'rgba(80,240,255,0.92)';
        c.beginPath();
        c.roundRect(-4.6, cy - 0.6, 9.2, 2.2, 1);
        c.fill();
        c.fillStyle = 'rgba(255,255,255,0.75)';
        c.fillRect(-3.4, cy - 0.2, 2.6, 0.6);
      } else {
        c.fillStyle = '#30d8ff';
        c.fillRect(-5.4, cy - 0.2, 10.8, 1);
      }
      break;
    default:
      break;
  }
}

function drawBossGear(c: CanvasRenderingContext2D, look: Look, cy: number, facing: Facing): void {
  const back = facing === 'back';
  switch (look.world) {
    case 0: {
      // golden crown
      const g = c.createLinearGradient(0, cy - 12, 0, cy - 4);
      g.addColorStop(0, '#fff1a0');
      g.addColorStop(1, '#d99a12');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-4.8, cy - 3.6);
      c.lineTo(-5.4, cy - 10);
      c.lineTo(-2.6, cy - 6.8);
      c.lineTo(0, cy - 11.6);
      c.lineTo(2.6, cy - 6.8);
      c.lineTo(5.4, cy - 10);
      c.lineTo(4.8, cy - 3.6);
      c.closePath();
      c.fill();
      ell(c, 0, cy - 5.6, 0.9, 0.9, '#ff3a5a');
      ell(c, -3.2, cy - 5, 0.6, 0.6, '#3ac0ff');
      ell(c, 3.2, cy - 5, 0.6, 0.6, '#3ac0ff');
      break;
    }
    case 1: {
      // captain hat, beard and eye patch
      c.fillStyle = '#1d1d2b';
      c.beginPath();
      c.moveTo(-8.4, cy - 2.4);
      c.quadraticCurveTo(0, cy - 13, 8.4, cy - 2.4);
      c.quadraticCurveTo(0, cy - 5, -8.4, cy - 2.4);
      c.fill();
      ell(c, 0, cy - 6.4, 1.4, 1.4, '#f4f4f4');
      if (!back) {
        c.fillStyle = '#4a2a14';
        c.beginPath();
        c.moveTo(-4.4, cy + 1.8);
        c.quadraticCurveTo(-4.6, cy + 7.6, 0, cy + 8);
        c.quadraticCurveTo(4.6, cy + 7.6, 4.4, cy + 1.8);
        c.quadraticCurveTo(0, cy + 4.6, -4.4, cy + 1.8);
        c.fill();
        ell(c, 1.95, cy + 0.4, 1.5, 1.3, '#141418');
        c.strokeStyle = '#141418';
        c.lineWidth = 0.5;
        c.beginPath();
        c.moveTo(-5, cy - 2);
        c.lineTo(5.2, cy + 0.2);
        c.stroke();
      }
      break;
    }
    case 2: {
      // horned fur hat
      c.fillStyle = '#eef6fc';
      c.beginPath();
      c.ellipse(0, cy - 2.4, 6.2, 5, 0, Math.PI, Math.PI * 2);
      c.fill();
      for (let i = 0; i < 7; i++) ell(c, -5.4 + i * 1.8, cy - 2.4, 1.3, 1.1, '#d6e8f6');
      for (const k of [-1, 1]) {
        c.fillStyle = '#9edaf3';
        c.beginPath();
        c.moveTo(k * 4.2, cy - 5);
        c.quadraticCurveTo(k * 9.6, cy - 7, k * 8.6, cy - 13.4);
        c.lineTo(k * 6.4, cy - 6);
        c.closePath();
        c.fill();
      }
      break;
    }
    case 3: {
      // cowboy hat
      c.fillStyle = '#7a4a1e';
      c.beginPath();
      c.ellipse(0, cy - 3, 9.6, 2.2, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#8f5a26';
      c.beginPath();
      c.moveTo(-4.6, cy - 3);
      c.quadraticCurveTo(-5.2, cy - 10.4, -1.2, cy - 9.4);
      c.quadraticCurveTo(0, cy - 8.4, 1.2, cy - 9.4);
      c.quadraticCurveTo(5.2, cy - 10.4, 4.6, cy - 3);
      c.closePath();
      c.fill();
      c.fillStyle = '#3a2410';
      c.fillRect(-4.6, cy - 4.8, 9.2, 1.4);
      break;
    }
    case 4: {
      // feather crown and painted mask
      const cols = ['#ff4a3a', '#ffd23f', '#3fd16b', '#3fa8ff', '#ff4a3a'];
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.32;
        ell(c, Math.cos(a) * 8, cy - 4 + Math.sin(a) * 8, 1.5, 4.6, cols[i], a + Math.PI / 2);
      }
      c.fillStyle = '#c99a2e';
      c.fillRect(-5.8, cy - 3.6, 11.6, 1.8);
      if (!back) {
        c.fillStyle = 'rgba(255,255,255,0.85)';
        c.fillRect(-4.2, cy + 1.6, 1.6, 0.7);
        c.fillRect(2.6, cy + 1.6, 1.6, 0.7);
      }
      break;
    }
    case 5: {
      // robot helmet with visor
      const g = c.createLinearGradient(-6, 0, 6, 0);
      g.addColorStop(0, '#6a7080');
      g.addColorStop(0.5, '#e4e8f0');
      g.addColorStop(1, '#5a6070');
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(0, cy - 0.8, 6.3, 6.6, 0, Math.PI * 0.92, Math.PI * 2.08);
      c.fill();
      if (!back) {
        c.fillStyle = '#ff3a6a';
        c.beginPath();
        c.roundRect(-4.6, cy - 0.6, 9.2, 2.4, 1.2);
        c.fill();
        c.fillStyle = 'rgba(255,255,255,0.8)';
        c.fillRect(-3.4, cy - 0.2, 2.4, 0.6);
      }
      c.fillStyle = '#c0c6d2';
      c.fillRect(-0.5, cy - 10.6, 1, 3.6);
      ell(c, 0, cy - 10.8, 1.1, 1.1, '#ff3a6a');
      break;
    }
  }
}

function drawHead(c: CanvasRenderingContext2D, look: Look, r: Rig, tilt = 0): void {
  const cy = HEAD_Y + r.dy;
  c.save();
  if (tilt) {
    c.translate(0, cy + 4);
    c.rotate(tilt);
    c.translate(0, -cy - 4);
  }
  // neck
  limb(c, 0, cy + 4, 0, cy + 7.2, 3.4, 3.6, sh(look.skin, -0.12));
  if (r.facing === 'side') {
    const g = c.createRadialGradient(1, cy - 1.5, 1, 0, cy, 6);
    g.addColorStop(0, sh(look.skin, 0.08));
    g.addColorStop(1, sh(look.skin, -0.1));
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(0, cy, 5, 5.4, 0, 0, Math.PI * 2);
    c.fill();
    // nose and chin
    ell(c, 5, cy + 0.9, 0.9, 1.1, look.skin);
    ell(c, 3.6, cy + 3.6, 1.6, 1.3, look.skin);
    ell(c, -0.6, cy + 0.4, 1.1, 1.5, sh(look.skin, -0.12));
    ell(c, 2.9, cy - 0.1, 0.65, 0.75, '#3a2618');
    c.strokeStyle = '#6a2a22';
    c.lineWidth = 0.5;
    c.beginPath();
    c.moveTo(3.3, cy + 3);
    c.lineTo(4.6, cy + 2.8);
    c.stroke();
    // hair: the cap on top and the back half of the head
    c.save();
    c.beginPath();
    c.rect(-8, cy - 12, 9.6, 20);
    c.rect(-8, cy - 12, 16, 9.4);
    c.clip();
    c.translate(-0.6, 0);
    drawHair(c, look, cy, 'back');
    c.restore();
    ell(c, 0.2, cy + 0.8, 1.1, 1.5, sh(look.skin, -0.1));
    if (look.boss) drawBossGear(c, look, cy, 'side');
    else drawGear(c, look, cy, 'side');
    c.restore();
    return;
  }
  // ears
  ell(c, -5.1, cy + 0.6, 1.1, 1.6, sh(look.skin, -0.08));
  ell(c, 5.1, cy + 0.6, 1.1, 1.6, sh(look.skin, -0.08));
  const g = c.createRadialGradient(-1.5, cy - 2, 1, 0, cy, 6.4);
  g.addColorStop(0, sh(look.skin, 0.1));
  g.addColorStop(1, sh(look.skin, -0.1));
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, cy - 5.6);
  c.bezierCurveTo(4, cy - 5.6, 5.2, cy - 2.4, 5, cy + 0.8);
  c.bezierCurveTo(4.8, cy + 4, 2.4, cy + 6, 0, cy + 6);
  c.bezierCurveTo(-2.4, cy + 6, -4.8, cy + 4, -5, cy + 0.8);
  c.bezierCurveTo(-5.2, cy - 2.4, -4, cy - 5.6, 0, cy - 5.6);
  c.fill();
  if (r.facing === 'front') drawFace(c, look, cy, r);
  drawHair(c, look, cy, r.facing);
  if (look.boss) drawBossGear(c, look, cy, r.facing);
  else drawGear(c, look, cy, r.facing);
  c.restore();
}

/** Paints an upright figure from its rig. Local units, feet at (0, 0). */
function paintUpright(c: CanvasRenderingContext2D, look: Look, r: Rig, tilt = 0): void {
  c.lineJoin = 'round';
  if (r.facing === 'side') {
    const [farLeg, nearLeg] = r.legs;
    const [farArm, nearArm] = r.arms;
    drawArm(c, look, farArm, true);
    drawLeg(c, look, farLeg, true, true, 1);
    drawShorts(c, look, r);
    drawLeg(c, look, nearLeg, true, false, 1);
    drawTorso(c, look, r);
    c.save();
    c.translate(0.5, HIP_Y + r.dy - 3.5);
    c.rotate(r.lean * 0.6);
    c.translate(-0.5, -(HIP_Y + r.dy - 3.5));
    drawHead(c, look, r, tilt);
    c.restore();
    drawArm(c, look, nearArm, false);
    return;
  }
  for (const l of r.legs) drawLeg(c, look, l, false, false, 1);
  drawShorts(c, look, r);
  drawTorso(c, look, r);
  for (const a of r.arms) drawArm(c, look, a, false);
  drawHead(c, look, r, tilt);
}

/** Sitting on the ground facing the camera, legs towards us (fallen or getting up). */
function paintSitting(c: CanvasRenderingContext2D, look: Look, dizzy: boolean): void {
  const dy = 20;
  const r: Rig = {
    facing: 'front',
    dy,
    lean: 0,
    legs: [-1, 1].map((s) => ({ hip: pt(s * 3.5, HIP_Y + dy), knee: pt(s * 8.5, -13), foot: pt(s * 9.5, 0), lift: 0 })),
    arms: [-1, 1].map((s) => ({ sh: pt(s * 8.3, SH_Y + dy + 1), el: pt(s * 11.5, SH_Y + dy + 8), hand: pt(s * 13, -2) })),
    mouth: dizzy ? 'dizzy' : 'open',
    brows: 1,
  };
  for (const a of r.arms) drawArm(c, look, a, true);
  drawShorts(c, look, r);
  drawTorso(c, look, r);
  // knees up, boots in front, seen from the front
  for (const sd of [-1, 1]) {
    const hipX = sd * 3.5;
    const hipY = HIP_Y + dy + 2;
    const kneeX = sd * 8.5;
    const kneeY = -13;
    const footX = sd * 9.5;
    const footY = -1.5;
    limb(c, hipX, hipY, kneeX, kneeY, 5.6, 4.6, sh(look.skin, -0.05));
    limb(c, kneeX, kneeY, footX, footY - 1, 4.4, 3.4, look.socks);
    band(c, kneeX, kneeY, kneeX + (footX - kneeX) * 0.15, kneeY + (footY - kneeY) * 0.15, 4.3, look.band, 0.9);
    ell(c, footX + sd * 0.6, footY, 3, 2.2, look.boots);
    ell(c, footX + sd * 0.2, footY - 0.9, 1.3, 0.6, 'rgba(255,255,255,0.3)');
  }
  drawHead(c, look, r, dizzy ? 0.18 : 0);
}

/** Lying on the back, seen from the side (after a slide or a fall), facing right. */
function paintLying(c: CanvasRenderingContext2D, look: Look): void {
  c.save();
  c.translate(0, -3);
  c.rotate(-Math.PI / 2);
  const r = sideRig(0.25, 0, 0);
  r.lean = 0;
  r.legs[0].knee = pt(-3, -16);
  r.legs[0].foot = pt(-2, -2);
  r.legs[1].knee = pt(2, -16);
  r.legs[1].foot = pt(1, 0);
  r.arms[0].el = pt(-5, -38);
  r.arms[0].hand = pt(-8, -32);
  r.arms[1].el = pt(5, -50);
  r.arms[1].hand = pt(6, -58);
  r.mouth = 'dizzy';
  paintUpright(c, look, r);
  c.restore();
}

/** A sliding tackle, seen from the side, facing right: one leg stretched forward on the ground. */
function paintSlide(c: CanvasRenderingContext2D, look: Look): void {
  c.save();
  c.translate(-4, -3);
  c.rotate(-1.05);
  const r = sideRig(0, 0, 0);
  r.lean = -0.2;
  r.legs[0].knee = pt(5, -18);
  r.legs[0].foot = pt(13, -9);
  r.legs[1].knee = pt(9, -26);
  r.legs[1].foot = pt(21, -26);
  r.arms[0].el = pt(-6, -38);
  r.arms[0].hand = pt(-11, -32);
  r.arms[1].el = pt(5, -50);
  r.arms[1].hand = pt(9, -56);
  r.mouth = 'tense';
  paintUpright(c, look, r);
  c.restore();
  // grass flying up
  c.fillStyle = 'rgba(120,200,80,0.8)';
  for (let i = 0; i < 6; i++) ell(c, 24 + i * 2.5, -2 - (i % 3) * 2.4, 1, 0.6, c.fillStyle as string, i);
}

// ---------------------------------------------------------------- public drawing

export interface FigureOpts {
  /** Screen position of the feet. */
  x: number;
  y: number;
  /** Screen px per world px (perspective scale times size). */
  scale: number;
  look: Look;
  pose: Pose;
  facing: Facing;
  /** Facing left (mirror the side view). */
  mirror: boolean;
  /** Walk/run phase 0..1. */
  phase: number;
  /** Seconds in the pose and scene time. */
  st: number;
  t: number;
  alpha?: number;
}

/** Sprite frame for a pose: walk/run cycles in 8 steps, the rest by time. */
function frameOf(o: FigureOpts): number {
  switch (o.pose) {
    case 'walk':
    case 'run':
      return Math.floor(((o.phase % 1) + 1) * 8) % 8;
    case 'idle':
    case 'alert':
      return Math.floor(o.t * 1.6 + o.look.id.length) % 2;
    case 'cheer':
      return Math.floor(o.t * 7) % 4;
    case 'down':
      return o.st < 0.1 ? 0 : o.st < 0.2 ? 1 : o.st < 0.3 ? 2 : 3;
    case 'recover':
      return o.st < 0.15 ? 0 : o.st < 0.3 ? 1 : 2;
    default:
      return 0;
  }
}

function paintPose(c: CanvasRenderingContext2D, look: Look, pose: Pose, facing: Facing, f: number): void {
  const side = facing === 'side';
  switch (pose) {
    case 'walk':
      paintUpright(c, look, side ? sideRig(f / 8, 0.15) : frontRig(facing, f / 8, { run: 0.35 }));
      return;
    case 'run':
      paintUpright(c, look, side ? sideRig(f / 8, 1) : frontRig(facing, f / 8, { run: 1 }));
      return;
    case 'alert': {
      const r = frontRig(facing === 'side' ? 'front' : facing, 0, { crouch: 0.45 + f * 0.05, armsOut: 0.8, spread: 0.5 });
      r.mouth = 'open';
      r.brows = 1;
      paintUpright(c, look, r);
      return;
    }
    case 'windup': {
      const r = frontRig(facing === 'side' ? 'front' : facing, 0, { crouch: 0.9, armsOut: 1, spread: 0.8 });
      r.mouth = 'tense';
      r.brows = 1;
      paintUpright(c, look, r);
      return;
    }
    case 'slide':
      paintSlide(c, look);
      return;
    case 'lying':
      paintLying(c, look);
      return;
    case 'down': {
      if (f >= 2) {
        paintSitting(c, look, true);
        return;
      }
      // stumbling: legs crossed, body tipping over
      const r = frontRig('front', 0, { armsOut: 1.2 });
      r.legs[0].foot = pt(3, 0);
      r.legs[0].knee = pt(1, -15);
      r.legs[1].foot = pt(-3, -2);
      r.legs[1].knee = pt(-1, -15);
      r.mouth = 'open';
      r.brows = 1;
      c.save();
      c.rotate(f === 0 ? 0.25 : 0.6);
      paintUpright(c, look, r);
      c.restore();
      return;
    }
    case 'recover':
      if (f === 0) paintSitting(c, look, false);
      else paintUpright(c, look, frontRig('front', 0, { crouch: f === 1 ? 1.4 : 0.4, armsOut: 0.6 }));
      return;
    case 'cheer': {
      const r = frontRig(facing === 'side' ? 'front' : facing, 0, { armsUp: 1, crouch: f % 2 ? 0.25 : 0 });
      r.dy -= f % 2 ? 0 : 3;
      r.mouth = 'grin';
      paintUpright(c, look, r);
      return;
    }
    default: {
      const r = frontRig(facing, 0, {});
      r.dy += f ? 0.35 : 0;
      paintUpright(c, look, r);
    }
  }
}

/** Box of the cached sprite for a pose: width, height and the feet anchor. */
function boxOf(pose: Pose, f: number): [number, number, number, number] {
  if (pose === 'slide' || pose === 'lying') return [140, 70, 70, 62];
  if (pose === 'down' && f < 2) return [100, 92, 50, 84];
  return [64, 92, 32, 84];
}

/** Draws a defender, boss or keeper body. */
export function drawFigure(ctx: CanvasRenderingContext2D, o: FigureOpts): void {
  const f = frameOf(o);
  const facing = o.pose === 'slide' || o.pose === 'lying' ? 'side' : o.facing;
  const [w, h, ax, ay] = boxOf(o.pose, f);
  ctx.save();
  if (o.alpha !== undefined && o.alpha < 1) ctx.globalAlpha *= o.alpha;
  ctx.translate(o.x, o.y);
  ctx.scale(o.mirror ? -o.scale : o.scale, o.scale);
  drawSprite(ctx, `fig:${o.look.id}:${o.pose}:${facing}:${f}`, w, h, ax, ay, 0, 0, (c) => {
    c.translate(ax, ay);
    paintPose(c, o.look, o.pose, facing, f);
  });
  ctx.restore();
}

/** Draws the goalkeeper; dir = dive direction (-1 left, 1 right). */
export function drawKeeperFigure(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, look: Look, pose: KeeperPose, dir: number, t: number, st: number): void {
  ctx.save();
  ctx.translate(x, y);
  switch (pose) {
    case 'dive': {
      const k = Math.min(1, st / 0.18);
      ctx.translate(dir * k * 10 * scale, -k * 6 * scale);
      ctx.rotate(dir * k * 1.25);
      ctx.scale(scale, scale);
      drawSprite(ctx, `kp:${look.id}:dive`, 64, 92, 32, 84, 0, 0, (c) => {
        c.translate(32, 84);
        const r = frontRig('front', 0, { armsUp: 1.15, spread: 0.6 });
        r.legs[1].foot = pt(7, -6);
        r.legs[1].knee = pt(6, -18);
        r.mouth = 'tense';
        paintUpright(c, look, r);
      });
      break;
    }
    case 'beaten':
      ctx.scale(scale, scale);
      drawSprite(ctx, `kp:${look.id}:beaten`, 64, 92, 32, 84, 0, 0, (c) => {
        c.translate(32, 84);
        paintSitting(c, look, false);
      });
      break;
    default: {
      const frame = pose === 'step' ? Math.floor(t * 8) % 2 : pose === 'cheer' ? Math.floor(t * 7) % 2 : 0;
      ctx.scale(scale, scale);
      drawSprite(ctx, `kp:${look.id}:${pose}:${frame}`, 64, 92, 32, 84, 0, 0, (c) => {
        c.translate(32, 84);
        let r: Rig;
        if (pose === 'crouch') r = frontRig('front', 0, { crouch: 1, armsOut: 1.1, spread: 0.9 });
        else if (pose === 'cheer') r = frontRig('front', 0, { armsUp: 1, crouch: frame ? 0.3 : 0 });
        else if (pose === 'hold') {
          r = frontRig('front', 0, { crouch: 0.2 });
          for (const [i, a] of r.arms.entries()) {
            const s = i === 0 ? -1 : 1;
            a.el = pt(s * 9, SH_Y + 6);
            a.hand = pt(s * 3, SH_Y + 7);
          }
        } else {
          r = frontRig('front', pose === 'step' ? 0.25 + frame * 0.5 : 0, { crouch: 0.5, armsOut: 0.7, spread: pose === 'step' ? 0.4 + frame * 0.6 : 0.5 });
        }
        r.mouth = pose === 'cheer' ? 'grin' : 'tense';
        paintUpright(c, look, r);
      });
    }
  }
  ctx.restore();
}

/** Little stars circling a dazed head (screen space). */
export function drawDizzy(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, t: number): void {
  for (let i = 0; i < 3; i++) {
    const a = t * 4 + (i * Math.PI * 2) / 3;
    const px = x + Math.cos(a) * 9 * s;
    const py = y + Math.sin(a) * 3 * s;
    ctx.fillStyle = i === 1 ? '#ffffff' : '#ffe14d';
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = (k % 2 ? 1.1 : 2.6) * s;
      const b = (k / 10) * Math.PI * 2 - Math.PI / 2;
      if (k === 0) ctx.moveTo(px + Math.cos(b) * r, py + Math.sin(b) * r);
      else ctx.lineTo(px + Math.cos(b) * r, py + Math.sin(b) * r);
    }
    ctx.closePath();
    ctx.fill();
  }
}
