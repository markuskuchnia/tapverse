/** The pets of Street Dash: data and drawing. A pet runs (or flies) along with the runner; looks only. */
import { rgba, shade } from '../../core/color';
import { drawCircle, drawGlow, fillRoundRect } from '../../core/ui';

export interface PetDef {
  id: string;
  /** German, short. */
  name: string;
  /** Silver coins; 0 for quest pets and for 'none'. */
  price: number;
  /** Quest id that unlocks it (then price is 0). */
  quest?: string;
  /** Flies/hovers instead of walking. */
  fly: boolean;
  /** Total height in world units including hover (for draw ordering); 1 unit ~ 1 m, the runner is 1.7 tall. */
  height: number;
}

export const PETS: PetDef[] = [
  { id: 'none', name: 'Kein Haustier', price: 0, fly: false, height: 0 },
  { id: 'puppy', name: 'Bello', price: 1200, fly: false, height: 0.56 },
  { id: 'kitten', name: 'Mimi', price: 2000, fly: false, height: 0.62 },
  { id: 'bird', name: 'Piepo', price: 3000, fly: true, height: 1.25 },
  {
    id: 'frog',
    name: 'Hüpfer',
    price: 0,
    quest: 'jumps-500',
    fly: false,
    height: 0.48,
  },
  { id: 'fox', name: 'Fino', price: 4500, fly: false, height: 0.68 },
  { id: 'raccoon', name: 'Rocco', price: 6000, fly: false, height: 0.58 },
  {
    id: 'piggy',
    name: 'Taler',
    price: 0,
    quest: 'coins-300',
    fly: true,
    height: 1.25,
  },
  { id: 'robodog', name: 'Bitzi', price: 8000, fly: false, height: 0.68 },
  { id: 'bat', name: 'Flatti', price: 10000, fly: true, height: 1.35 },
  {
    id: 'turtle',
    name: 'Kristalla',
    price: 0,
    quest: 'world-6',
    fly: false,
    height: 0.52,
  },
  { id: 'ghost', name: 'Buhu', price: 12500, fly: true, height: 1.32 },
  { id: 'dragon', name: 'Glut', price: 15000, fly: true, height: 1.4 },
  {
    id: 'ufo',
    name: 'Zorp',
    price: 0,
    quest: 'jetpack-20',
    fly: true,
    height: 1.3,
  },
  { id: 'unicorn', name: 'Sternchen', price: 18000, fly: false, height: 0.8 },
  {
    id: 'comet',
    name: 'Komet',
    price: 0,
    quest: 'endless',
    fly: true,
    height: 1.4,
  },
];

export function findPet(id: string): PetDef {
  return PETS.find((p) => p.id === id) ?? PETS[0];
}

export type PetPoseName = 'run' | 'jump' | 'roll' | 'idle';

export interface PetPose {
  /** 'back' in the game (camera behind), 'front' in shop/menus. */
  facing: 'back' | 'front';
  pose: PetPoseName;
  /** Run cycle in radians (grows with distance). */
  phase: number;
  /** Time in seconds for small animations (blink, flutter, glow). */
  t: number;
}

type Ctx = CanvasRenderingContext2D;

/** Everything a pet drawing needs, computed once per call. */
interface Motion {
  front: boolean;
  pose: PetPoseName;
  t: number;
  ph: number;
  /** sin(phase) while running, else 0. */
  a: number;
  /** Body bob, negative = up. */
  bob: number;
  /** Lift of the left and right leg, 0..1. */
  lift: [number, number];
  /** Tail swing, about -1..1. */
  wag: number;
  /** Wing beat, -1 (up) .. 1 (down). */
  flap: number;
  blink: boolean;
}

const TAU = Math.PI * 2;

function motion(p: PetPose, seed: number): Motion {
  const run = p.pose === 'run';
  const idle = p.pose === 'idle';
  const a = run ? Math.sin(p.phase) : 0;
  return {
    front: p.facing === 'front',
    pose: p.pose,
    t: p.t,
    ph: p.phase,
    a,
    bob: run ? -Math.abs(Math.cos(p.phase)) * 3.5 : idle ? Math.sin(p.t * 2.4) * 0.6 : 0,
    lift: run ? [Math.max(0, a), Math.max(0, -a)] : p.pose === 'jump' ? [1, 1] : [0, 0],
    wag: run ? Math.sin(p.phase * 2) * 0.55 : idle ? Math.sin(p.t * 6 + seed) * 0.6 : 0.25,
    flap: Math.sin(p.t * (run ? 17 : p.pose === 'jump' ? 24 : 10) + seed),
    blink: (p.t + seed * 1.37) % 3.6 < 0.14,
  };
}

/** (x, y) = point on the ground under the pet on screen; size = pixels per world unit. 'none' draws nothing. */
export function drawPet(ctx: Ctx, id: string, x: number, y: number, size: number, p: PetPose): void {
  const def = findPet(id);
  const draw = DRAWERS[def.id];
  if (!draw || !(size > 0)) return;
  const m = motion(p, PETS.indexOf(def));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  draw(ctx, m);
  ctx.restore();
}

// ---------------------------------------------------------------- helpers

function ell(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, rot = 0): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
  ctx.fill();
}

function limb(ctx: Ctx, color: string | CanvasGradient, width: number, pts: Array<[number, number]>): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

/** A rounded shape with a soft light from the upper left. */
function blob(ctx: Ctx, x: number, y: number, rx: number, ry: number, base: string, light = 0.28, dark = -0.25): void {
  const r = Math.max(1, Math.max(rx, ry));
  const g = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.45, r * 0.08, x, y, r * 1.12);
  g.addColorStop(0, shade(base, light));
  g.addColorStop(0.5, base);
  g.addColorStop(1, shade(base, dark));
  ell(ctx, x, y, rx, ry, g);
}

function arcStroke(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  a0: number,
  a1: number,
  color: string,
  width: number,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.1, r), a0, a1);
  ctx.stroke();
}

/** Soft ground shadow at the pet's feet. Skipped while jumping (the game lifts the pet). */
function shadow(ctx: Ctx, rx: number, m: Motion, fly = false): void {
  if (m.pose === 'jump') return;
  const a = fly ? 0.14 : 0.3;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(1, rx));
  g.addColorStop(0, `rgba(0,0,0,${a})`);
  g.addColorStop(0.6, `rgba(0,0,0,${a * 0.65})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.scale(1, 0.3);
  drawCircle(ctx, 0, 0, rx, g);
  ctx.restore();
}

/** Two cute eyes; a closed happy arc while blinking. */
function eyes(
  ctx: Ctx,
  x: number,
  y: number,
  gap: number,
  r: number,
  m: Motion,
  iris = '#2a1d17',
  pupil?: string,
): void {
  for (const s of [-1, 1]) {
    const cx = x + s * gap;
    if (m.blink) {
      arcStroke(ctx, cx, y + r * 0.2, r * 0.8, Math.PI + 0.45, TAU - 0.45, pupil ?? iris, r * 0.5);
      continue;
    }
    ell(ctx, cx, y, r * 0.86, r, iris);
    if (pupil) ell(ctx, cx, y + r * 0.05, r * 0.42, r * 0.8, pupil);
    drawCircle(ctx, cx - r * 0.3, y - r * 0.4, r * 0.38, '#ffffff');
    drawCircle(ctx, cx + r * 0.3, y + r * 0.38, r * 0.16, 'rgba(255,255,255,0.85)');
  }
}

function blush(ctx: Ctx, x: number, y: number, gap: number, r: number): void {
  ell(ctx, x - gap, y, r, r * 0.62, 'rgba(255,100,130,0.38)');
  ell(ctx, x + gap, y, r, r * 0.62, 'rgba(255,100,130,0.38)');
}

/** The little "w" mouth of cats and dogs. */
function mouthW(ctx: Ctx, x: number, y: number, w: number, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x - w * 0.5, y + w * 0.9, x, y);
  ctx.quadraticCurveTo(x + w * 0.5, y + w * 0.9, x + w, y);
  ctx.stroke();
}

function nose(ctx: Ctx, x: number, y: number, w: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - w, y - w * 0.45);
  ctx.quadraticCurveTo(x, y - w * 0.85, x + w, y - w * 0.45);
  ctx.quadraticCurveTo(x + w * 0.5, y + w * 0.55, x, y + w * 0.6);
  ctx.quadraticCurveTo(x - w * 0.5, y + w * 0.55, x - w, y - w * 0.45);
  ctx.fill();
  ell(ctx, x - w * 0.3, y - w * 0.3, w * 0.3, w * 0.18, 'rgba(255,255,255,0.55)');
}

/** A four pointed twinkle. */
function sparkle(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  if (r <= 0) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

/** Twinkling stars around a pet (positions fixed, size pulses). */
function twinkles(ctx: Ctx, m: Motion, pts: Array<[number, number]>, color: string, r: number): void {
  pts.forEach(([x, y], i) => {
    const k = Math.sin(m.t * 3.3 + i * 2.1);
    if (k > 0) sparkle(ctx, x, y, r * k, color);
  });
}

function pointyEar(
  ctx: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  tx: number,
  ty: number,
  fill: string,
  inner?: string,
): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(tx - (tx - x0) * 0.15, ty + 2, tx, ty);
  ctx.quadraticCurveTo(tx + (x1 - tx) * 0.2, ty + 2, x1, y1);
  ctx.closePath();
  ctx.fill();
  if (inner) {
    const cx = (x0 + x1 + tx) / 3;
    const cy = (y0 + y1 + ty) / 3;
    ctx.fillStyle = inner;
    ctx.beginPath();
    ctx.moveTo(x0 + (cx - x0) * 0.45, y0 + (cy - y0) * 0.3);
    ctx.lineTo(tx + (cx - tx) * 0.3, ty + (cy - ty) * 0.3);
    ctx.lineTo(x1 + (cx - x1) * 0.45, y1 + (cy - y1) * 0.3);
    ctx.closePath();
    ctx.fill();
  }
}

/** A bushy tail from (x0, y0) to (x1, y1), optionally with a light tip or dark rings. */
function bushTail(
  ctx: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w: number,
  fur: string,
  tip?: string,
  rings?: string,
): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
  const g = ctx.createLinearGradient(0, -w, 0, w);
  g.addColorStop(0, shade(fur, 0.22));
  g.addColorStop(1, shade(fur, -0.22));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -w * 0.3);
  ctx.bezierCurveTo(len * 0.3, -w * 1.15, len * 0.85, -w * 1.1, len, 0);
  ctx.bezierCurveTo(len * 0.85, w * 1.1, len * 0.3, w * 1.15, 0, w * 0.3);
  ctx.closePath();
  ctx.fill();
  if (tip || rings) {
    ctx.save();
    ctx.clip();
    if (rings) {
      ctx.fillStyle = rings;
      for (let i = 1; i < 4; i++) ctx.fillRect(len * (0.18 + i * 0.2), -w * 1.3, len * 0.09, w * 2.6);
    }
    if (tip) ell(ctx, len * 0.98, 0, len * 0.22, w * 1.2, tip);
    ctx.restore();
  }
  // fur strands
  ctx.strokeStyle = rgba('#ffffff', 0.25);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(len * 0.25, -w * 0.35);
  ctx.quadraticCurveTo(len * 0.55, -w * 0.6, len * 0.8, -w * 0.3);
  ctx.stroke();
  ctx.restore();
}

/** Paw seen from below: pad and toe beans (what you see of a kicking hind paw from behind). */
function pawPads(ctx: Ctx, x: number, y: number, r: number, paw: string, pad: string): void {
  ell(ctx, x, y, r, r * 0.85, paw);
  ell(ctx, x, y + r * 0.2, r * 0.5, r * 0.38, pad);
  for (const k of [-1, 0, 1]) drawCircle(ctx, x + k * r * 0.48, y - r * 0.42 + Math.abs(k) * r * 0.12, r * 0.2, pad);
}

/** Wings that beat: a feathered one. Points outward to the side s (-1 left, 1 right). */
function featherWing(
  ctx: Ctx,
  s: number,
  x: number,
  y: number,
  len: number,
  w: number,
  color: string,
  angle: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, 1);
  ctx.rotate(angle);
  const g = ctx.createLinearGradient(0, -w, 0, w);
  g.addColorStop(0, shade(color, 0.25));
  g.addColorStop(1, shade(color, -0.15));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -w * 0.5);
  ctx.quadraticCurveTo(len * 0.6, -w * 1.05, len, -w * 0.25);
  ctx.quadraticCurveTo(len * 0.98, w * 0.4, len * 0.74, w * 0.25);
  ctx.quadraticCurveTo(len * 0.66, w * 0.8, len * 0.46, w * 0.45);
  ctx.quadraticCurveTo(len * 0.34, w * 0.9, len * 0.16, w * 0.5);
  ctx.quadraticCurveTo(0, w * 0.6, 0, -w * 0.5);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffffff', 0.45);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(len * 0.12, -w * 0.35);
  ctx.quadraticCurveTo(len * 0.55, -w * 0.75, len * 0.88, -w * 0.25);
  ctx.stroke();
  ctx.restore();
}

/** A leathery wing (bat, dragon). */
function batWing(
  ctx: Ctx,
  s: number,
  x: number,
  y: number,
  len: number,
  angle: number,
  fill: string,
  bone: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, 1);
  ctx.rotate(angle);
  const jx = len * 0.42;
  const jy = -len * 0.42;
  const g = ctx.createLinearGradient(0, jy, len * 0.5, len * 0.2);
  g.addColorStop(0, shade(fill, 0.18));
  g.addColorStop(1, shade(fill, -0.2));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -3);
  ctx.lineTo(jx, jy);
  ctx.lineTo(len, -len * 0.16);
  ctx.quadraticCurveTo(len * 0.84, -len * 0.04, len * 0.74, len * 0.14);
  ctx.quadraticCurveTo(len * 0.6, len * 0.0, len * 0.45, len * 0.2);
  ctx.quadraticCurveTo(len * 0.28, len * 0.06, 0, len * 0.22);
  ctx.closePath();
  ctx.fill();
  limb(ctx, bone, 1.4, [
    [jx, jy],
    [len * 0.74, len * 0.14],
  ]);
  limb(ctx, bone, 1.4, [
    [jx, jy],
    [len * 0.45, len * 0.2],
  ]);
  limb(ctx, bone, 2.6, [
    [0, -3],
    [jx, jy],
    [len, -len * 0.16],
  ]);
  drawCircle(ctx, jx, jy, 1.8, shade(bone, 0.2));
  ctx.restore();
}

/** Curled-up pet: a spinning ball in its colors; decor draws extra marks in the rotating frame. */
function rollBall(
  ctx: Ctx,
  r: number,
  base: string,
  second: string,
  m: Motion,
  decor: (ctx: Ctx, r: number) => void,
): void {
  const spin = m.t * 11;
  const hop = Math.abs(Math.sin(m.t * 11)) * 1.5;
  ctx.save();
  ctx.translate(0, -r - hop);
  blob(ctx, 0, 0, r, r, base);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.clip();
  ctx.rotate(m.front ? spin : -spin);
  ell(ctx, 0, r * 0.62, r * 0.8, r * 0.5, second);
  decor(ctx, r);
  ctx.restore();
  // light on top (does not rotate)
  ell(ctx, -r * 0.35, -r * 0.45, r * 0.35, r * 0.2, 'rgba(255,255,255,0.35)', -0.5);
  // speed arcs
  for (let i = 0; i < 2; i++) {
    const a0 = (m.front ? 1 : -1) * m.t * 4 + i * Math.PI;
    arcStroke(ctx, 0, 0, r + 4, a0, a0 + 1.1, 'rgba(255,255,255,0.55)', 2);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- four-legged pets

interface Quad {
  fur: string;
  belly: string;
  paw: string;
  pad: string;
  /** Hooves instead of paws (a lifted hoof shows a horseshoe). */
  hoof?: boolean;
  headR: number;
  headY: number;
  bodyRx: number;
  bodyRy: number;
  bodyY: number;
  legX: number;
  legW: number;
  /** Ears: layer 'back' is drawn before the head, 'front' after it. */
  ears(ctx: Ctx, hy: number, m: Motion, layer: 'back' | 'front'): void;
  tail(ctx: Ctx, m: Motion): void;
  face(ctx: Ctx, hy: number, m: Motion): void;
  /** Front view: chest details (bib, collar). */
  chest?(ctx: Ctx, m: Motion): void;
  /** Back view: back of the head (markings, collar). */
  nape?(ctx: Ctx, hy: number, m: Motion): void;
  /** Back view: back of the body. */
  back?(ctx: Ctx, m: Motion): void;
  /** Extras over everything (sparkles). */
  over?(ctx: Ctx, hy: number, m: Motion): void;
  ball(ctx: Ctx, r: number): void;
}

function drawQuad(ctx: Ctx, q: Quad, m: Motion): void {
  shadow(ctx, q.bodyRx + 7, m);
  if (m.pose === 'roll') {
    rollBall(ctx, q.bodyRy + 5, q.fur, q.belly, m, (c, r) => q.ball(c, r));
    return;
  }
  const jump = m.pose === 'jump';
  const headBob = m.pose === 'run' ? Math.cos(m.ph * 2) * 1.3 : m.pose === 'idle' ? Math.sin(m.t * 2.4) * 0.7 : -2;
  ctx.save();
  ctx.translate(0, m.bob);
  if (m.front) {
    q.tail(ctx, m);
    // hind feet peek out behind the body
    for (const s of [-1, 1]) {
      const lift = m.lift[s < 0 ? 1 : 0];
      ell(
        ctx,
        s * (q.legX + 4),
        jump ? q.bodyY + q.bodyRy - 2 : -3 - lift * 3,
        q.legW * 0.62,
        3.6,
        shade(q.paw, -0.18),
      );
    }
    blob(ctx, 0, q.bodyY, q.bodyRx, q.bodyRy, q.fur);
    q.chest?.(ctx, m);
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      const lift = m.lift[i];
      const top = q.bodyY + 2;
      const foot = jump ? q.bodyY + q.bodyRy * 0.55 : -lift * 7;
      const g = ctx.createLinearGradient(s * q.legX - q.legW / 2, 0, s * q.legX + q.legW / 2, 0);
      g.addColorStop(0, shade(q.fur, 0.12));
      g.addColorStop(1, shade(q.fur, -0.18));
      fillRoundRect(ctx, s * q.legX - q.legW / 2, top, q.legW, foot - top, q.legW / 2, g);
      const pr = q.legW * 0.62 * (1 + lift * 0.15);
      ell(ctx, s * q.legX, foot - 1.6, pr, 3.4, q.paw);
      limb(ctx, rgba('#000000', 0.18), 0.8, [
        [s * q.legX - pr * 0.3, foot - 2.5],
        [s * q.legX - pr * 0.3, foot - 0.4],
      ]);
      limb(ctx, rgba('#000000', 0.18), 0.8, [
        [s * q.legX + pr * 0.3, foot - 2.5],
        [s * q.legX + pr * 0.3, foot - 0.4],
      ]);
    }
    const hy = q.headY + headBob;
    q.ears(ctx, hy, m, 'back');
    blob(ctx, 0, hy, q.headR * 1.04, q.headR * 0.94, q.fur);
    q.face(ctx, hy, m);
    q.ears(ctx, hy, m, 'front');
    q.over?.(ctx, hy, m);
  } else {
    // seen from behind: the head is further away and above the rump
    const hy = q.headY - 2 + headBob;
    q.ears(ctx, hy, m, 'back');
    blob(ctx, 0, hy, q.headR, q.headR * 0.9, q.fur, 0.18, -0.3);
    q.ears(ctx, hy, m, 'front');
    q.nape?.(ctx, hy, m);
    blob(ctx, 0, q.bodyY + 1, q.bodyRx, q.bodyRy, q.fur);
    q.back?.(ctx, m);
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      const lift = m.lift[i];
      const tx = s * (q.legX + 1.5);
      const ty = q.bodyY + q.bodyRy * 0.35;
      ell(ctx, tx, ty, q.legW * 0.85, q.bodyRy * 0.62, shade(q.fur, -0.06));
      const foot = jump ? 3 : -lift * 6;
      const fx = s * q.legX;
      limb(ctx, shade(q.fur, -0.08), q.legW, [
        [tx, ty],
        [fx, foot - 3],
      ]);
      if ((jump || lift > 0.35) && q.hoof) {
        const r = q.legW * 0.72 * (1 + lift * 0.2);
        ell(ctx, fx, foot - 3, r, r * 0.85, q.paw);
        arcStroke(ctx, fx, foot - 3.4, r * 0.55, 0.1, Math.PI - 0.1, q.pad, 1.6);
      } else if (jump || lift > 0.35) pawPads(ctx, fx, foot - 3, q.legW * 0.72 * (1 + lift * 0.2), q.paw, q.pad);
      else ell(ctx, fx, foot - 1.8, q.legW * 0.66, 3.2, q.paw);
    }
    q.tail(ctx, m);
    q.over?.(ctx, hy, m);
  }
  ctx.restore();
}

/** Floppy ears on the sides of the head; they fly up when jumping. */
function floppyEars(ctx: Ctx, hy: number, r: number, m: Motion, color: string): void {
  for (const s of [-1, 1]) {
    const flop =
      m.pose === 'jump' ? 1.9 : 0.28 + (m.a * s + 1) * 0.12 + (m.pose === 'idle' ? Math.sin(m.t * 2) * 0.05 : 0);
    ctx.save();
    ctx.translate(s * r * 0.8, hy - r * 0.5);
    ctx.rotate(-s * flop);
    const g = ctx.createLinearGradient(-r * 0.3, 0, r * 0.3, 0);
    g.addColorStop(0, shade(color, s < 0 ? 0.1 : -0.1));
    g.addColorStop(1, shade(color, s < 0 ? -0.1 : 0.1));
    ell(ctx, 0, r * 0.48, r * 0.32, r * 0.66, g);
    ctx.restore();
  }
}

// --- Bello, the puppy
const DOG_FUR = '#d48f4c';
const DOG_EAR = '#7c4626';
const DOG_CREAM = '#f8e7c9';
const DOG: Quad = {
  fur: DOG_FUR,
  belly: DOG_CREAM,
  paw: DOG_CREAM,
  pad: '#e8838f',
  headR: 14,
  headY: -39,
  bodyRx: 14,
  bodyRy: 12,
  bodyY: -19,
  legX: 6.5,
  legW: 7,
  ears(ctx, hy, m, layer) {
    if (layer === 'front') floppyEars(ctx, hy, 14, m, DOG_EAR);
  },
  tail(ctx, m) {
    const w = m.wag;
    if (m.front) {
      limb(ctx, shade(DOG_FUR, -0.1), 5, [
        [8, -20],
        [18 + w * 3, -27],
        [20 + w * 6, -36],
      ]);
      drawCircle(ctx, 20 + w * 6, -36, 3, DOG_CREAM);
    } else {
      ctx.strokeStyle = DOG_FUR;
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(2, -26);
      ctx.quadraticCurveTo(8 + w * 3, -31, 15 + w * 5, -37);
      ctx.stroke();
      drawCircle(ctx, 15 + w * 5, -37, 3.4, DOG_CREAM);
    }
  },
  face(ctx, hy, m) {
    ell(ctx, 5.5, hy - 3.5, 5.4, 4.8, shade(DOG_FUR, -0.25), 0.3);
    ell(ctx, 0, hy + 4.8, 7.8, 5.6, DOG_CREAM);
    eyes(ctx, 0, hy - 2.5, 5.8, 2.6, m);
    blush(ctx, 0, hy + 3.5, 9.5, 2.4);
    if (m.pose === 'run' || m.pose === 'jump') ell(ctx, 0.8, hy + 8.6, 2.2, 2.8, '#ff6f86');
    mouthW(ctx, 0, hy + 5.6, 2.8, '#5a3424', 1.1);
    nose(ctx, 0, hy + 2.6, 2.9, '#2b1d16');
  },
  chest(ctx) {
    ell(ctx, 0, -18, 8.5, 8, DOG_CREAM);
    fillRoundRect(ctx, -10, -31, 20, 4.2, 2.1, '#e53935');
    drawCircle(ctx, 0, -25.6, 2.7, '#ffcf3f');
    drawCircle(ctx, -0.8, -26.4, 0.9, '#fff6c8');
  },
  nape(ctx, hy) {
    fillRoundRect(ctx, -9.5, hy + 9, 19, 4.2, 2.1, '#e53935');
  },
  back(ctx) {
    ell(ctx, -5, -23, 5.5, 4.2, shade(DOG_FUR, -0.22), -0.3);
  },
  ball(ctx, r) {
    ell(ctx, -r * 0.62, -r * 0.5, 3.6, 7, DOG_EAR, -0.7);
    ell(ctx, r * 0.62, -r * 0.5, 3.6, 7, DOG_EAR, 0.7);
    ell(ctx, r * 0.2, -r * 0.1, 4, 3.4, shade(DOG_FUR, -0.25));
    fillRoundRect(ctx, -r, -2, r * 2, 3.5, 1.5, '#e53935');
  },
};

// --- Mimi, the kitten
const CAT_FUR = '#f2a24e';
const CAT_STRIPE = '#c26a22';
const CAT_WHITE = '#fff7ec';
const CAT: Quad = {
  fur: CAT_FUR,
  belly: CAT_WHITE,
  paw: CAT_WHITE,
  pad: '#ff9fb3',
  headR: 14.5,
  headY: -41,
  bodyRx: 12.5,
  bodyRy: 12,
  bodyY: -19,
  legX: 5.5,
  legW: 6.2,
  ears(ctx, hy, m, layer) {
    if (layer !== 'back') return;
    const tw = m.pose === 'idle' ? Math.max(0, Math.sin(m.t * 1.3) - 0.9) * 8 : 0;
    for (const s of [-1, 1]) {
      pointyEar(
        ctx,
        s * 4,
        hy - 11,
        s * 14.5,
        hy - 3,
        s * 12.5,
        hy - 21 + (s > 0 ? tw : 0),
        CAT_FUR,
        m.front ? '#ffb3c4' : shade(CAT_FUR, -0.12),
      );
    }
  },
  tail(ctx, m) {
    const w = m.wag;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (m.front) {
      ctx.moveTo(6, -14);
      ctx.bezierCurveTo(22, -14, 20 + w * 3, -32, 15 + w * 6, -42);
      ctx.quadraticCurveTo(12 + w * 6, -47, 9 + w * 5, -44);
    } else {
      ctx.moveTo(2, -24);
      ctx.bezierCurveTo(10, -30, 17 + w * 3, -36, 16 + w * 4, -46);
      ctx.quadraticCurveTo(15 + w * 4, -51, 11 + w * 4, -49);
    }
    ctx.strokeStyle = CAT_FUR;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.setLineDash([2.5, 4.5]);
    ctx.strokeStyle = CAT_STRIPE;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  },
  face(ctx, hy, m) {
    for (const x of [-4, 0, 4])
      limb(ctx, CAT_STRIPE, 1.6, [
        [x, hy - 13],
        [x * 0.8, hy - 9 + Math.abs(x) * 0.3],
      ]);
    ell(ctx, -3.4, hy + 5, 4.4, 3.6, CAT_WHITE);
    ell(ctx, 3.4, hy + 5, 4.4, 3.6, CAT_WHITE);
    eyes(ctx, 0, hy - 1.5, 6.2, 3, m, '#7fd85c', '#1c2414');
    blush(ctx, 0, hy + 3.5, 10, 2.3);
    ctx.strokeStyle = 'rgba(120,70,40,0.55)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(s * 7, hy + 4.5);
      ctx.lineTo(s * 17, hy + 2.8);
      ctx.moveTo(s * 7, hy + 5.8);
      ctx.lineTo(s * 17, hy + 6.8);
    }
    ctx.stroke();
    mouthW(ctx, 0, hy + 5, 2.4, '#6b3a22', 1);
    nose(ctx, 0, hy + 3.2, 2, '#ff7d98');
  },
  chest(ctx) {
    ell(ctx, 0, -17, 7.5, 8, CAT_WHITE);
    fillRoundRect(ctx, -9.5, -31, 19, 3.6, 1.8, '#3d7ff0');
    drawCircle(ctx, 0, -26, 2.8, '#ffd23f');
    limb(ctx, '#b58a12', 0.8, [
      [-1.8, -25.2],
      [1.8, -25.2],
    ]);
  },
  nape(ctx, hy) {
    for (const x of [-5, 0, 5])
      limb(ctx, CAT_STRIPE, 2, [
        [x, hy - 10],
        [x * 1.1, hy - 3],
      ]);
    fillRoundRect(ctx, -9, hy + 9, 18, 3.6, 1.8, '#3d7ff0');
  },
  back(ctx) {
    for (let i = 0; i < 3; i++) arcStroke(ctx, 0, -12 - i * 5.5, 9 - i, Math.PI + 0.6, TAU - 0.6, CAT_STRIPE, 2);
  },
  ball(ctx, r) {
    for (const s of [-1, 1]) pointyEar(ctx, s * 3, -r + 3, s * 11, -r + 7, s * 9, -r - 4, CAT_FUR, '#ffb3c4');
    for (let i = 0; i < 3; i++) arcStroke(ctx, 0, 0, r * 0.35 + i * 3.5, 3.6, 5.8, CAT_STRIPE, 1.8);
  },
};

// --- Fino, the fox with a bandana
const FOX_FUR = '#f2782b';
const FOX_WHITE = '#fff6ea';
const FOX_DARK = '#3b2b28';
const FOX_SCARF = '#22a57a';
const FOX: Quad = {
  fur: FOX_FUR,
  belly: FOX_WHITE,
  paw: FOX_DARK,
  pad: '#9a6a5e',
  headR: 13.5,
  headY: -42,
  bodyRx: 12.5,
  bodyRy: 11.5,
  bodyY: -20,
  legX: 5.5,
  legW: 5.6,
  ears(ctx, hy, m, layer) {
    if (layer !== 'back') return;
    const bounce = m.pose === 'run' ? Math.cos(m.ph * 2) * 1.2 : 0;
    for (const s of [-1, 1]) {
      pointyEar(
        ctx,
        s * 3,
        hy - 10,
        s * 13.5,
        hy - 2,
        s * 12,
        hy - 25 + bounce,
        FOX_FUR,
        m.front ? FOX_WHITE : shade(FOX_FUR, -0.12),
      );
      pointyEar(ctx, s * 10.8, hy - 19.5 + bounce, s * 12.9, hy - 18 + bounce, s * 12, hy - 25 + bounce, FOX_DARK);
    }
  },
  tail(ctx, m) {
    const w = m.wag;
    if (m.front) bushTail(ctx, 6, -16, 25 + w * 2, -38 + w * 3, 7, FOX_FUR, FOX_WHITE);
    else bushTail(ctx, 3, -20, 17 + w * 6, -46, 8.5, FOX_FUR, FOX_WHITE);
  },
  face(ctx, hy, m) {
    ctx.fillStyle = FOX_WHITE;
    ctx.beginPath();
    ctx.moveTo(-13.8, hy + 1);
    ctx.quadraticCurveTo(-7, hy - 2, -2, hy + 2.5);
    ctx.lineTo(2, hy + 2.5);
    ctx.quadraticCurveTo(7, hy - 2, 13.8, hy + 1);
    ctx.quadraticCurveTo(9, hy + 12.5, 0, hy + 12.5);
    ctx.quadraticCurveTo(-9, hy + 12.5, -13.8, hy + 1);
    ctx.fill();
    eyes(ctx, 0, hy - 2.5, 6, 2.7, m, '#3a2416');
    blush(ctx, 0, hy + 3.5, 9.5, 2.2);
    mouthW(ctx, 0, hy + 6.3, 2.2, '#5a3424', 1);
    nose(ctx, 0, hy + 4.2, 2.4, '#26191a');
  },
  chest(ctx) {
    ell(ctx, 0, -18, 7.5, 8, FOX_WHITE);
    // bandana with dots
    ctx.fillStyle = FOX_SCARF;
    ctx.beginPath();
    ctx.moveTo(-10, -31);
    ctx.lineTo(10, -31);
    ctx.lineTo(0, -19);
    ctx.closePath();
    ctx.fill();
    fillRoundRect(ctx, -10.5, -32.5, 21, 4, 2, shade(FOX_SCARF, -0.12));
    for (const [x, y] of [
      [-4, -28],
      [3.5, -28.5],
      [0, -24],
    ])
      drawCircle(ctx, x, y, 1, '#ffffff');
  },
  nape(ctx, hy) {
    fillRoundRect(ctx, -9.5, hy + 8.5, 19, 4, 2, shade(FOX_SCARF, -0.12));
    ell(ctx, -2.5, hy + 11, 3, 2, FOX_SCARF, -0.5);
    ell(ctx, 2.5, hy + 11, 3, 2, FOX_SCARF, 0.5);
    drawCircle(ctx, 0, hy + 10.5, 1.5, shade(FOX_SCARF, -0.2));
  },
  back(ctx) {
    ell(ctx, 0, -27, 4, 5, shade(FOX_FUR, -0.15));
  },
  ball(ctx, r) {
    for (const s of [-1, 1]) pointyEar(ctx, s * 3, -r + 3, s * 11, -r + 7, s * 9, -r - 5, FOX_FUR, FOX_DARK);
    ell(ctx, -r * 0.45, r * 0.1, r * 0.4, r * 0.3, FOX_WHITE, 0.6);
    fillRoundRect(ctx, -r, -3, r * 2, 3.5, 1.5, FOX_SCARF);
  },
};

// --- Rocco, the raccoon with a backpack
const RAC_FUR = '#8e95a3';
const RAC_LIGHT = '#eceef2';
const RAC_DARK = '#2d3038';
const RAC_PACK = '#ffb21e';
const RACCOON: Quad = {
  fur: RAC_FUR,
  belly: RAC_LIGHT,
  paw: RAC_DARK,
  pad: '#6f6670',
  headR: 14,
  headY: -40,
  bodyRx: 13.5,
  bodyRy: 12,
  bodyY: -19,
  legX: 6,
  legW: 6.5,
  ears(ctx, hy, m, layer) {
    if (layer !== 'back') return;
    for (const s of [-1, 1]) {
      drawCircle(ctx, s * 10.5, hy - 10, 5, m.front ? RAC_DARK : shade(RAC_FUR, -0.25));
      drawCircle(ctx, s * 10.5, hy - 9.5, 2.8, m.front ? RAC_LIGHT : shade(RAC_FUR, -0.1));
    }
  },
  tail(ctx, m) {
    const w = m.wag;
    if (m.front) bushTail(ctx, 6, -16, 25 + w * 2, -36 + w * 3, 6.2, RAC_FUR, RAC_DARK, RAC_DARK);
    else bushTail(ctx, 3, -20, 16 + w * 6, -44, 7, RAC_FUR, RAC_DARK, RAC_DARK);
  },
  face(ctx, hy, m) {
    ell(ctx, 0, hy + 3, 11.5, 8.5, RAC_LIGHT);
    // the bandit mask
    ctx.fillStyle = RAC_DARK;
    ctx.beginPath();
    ctx.ellipse(-6, hy - 1.5, 6.5, 4.4, 0.25, 0, TAU);
    ctx.ellipse(6, hy - 1.5, 6.5, 4.4, -0.25, 0, TAU);
    ctx.fill();
    fillRoundRect(ctx, -3, hy - 3.5, 6, 3, 1.5, RAC_DARK);
    ell(ctx, -6, hy - 7.5, 3.4, 1.2, RAC_LIGHT, 0.2);
    ell(ctx, 6, hy - 7.5, 3.4, 1.2, RAC_LIGHT, -0.2);
    for (const s of [-1, 1]) if (!m.blink) drawCircle(ctx, s * 5.8, hy - 1.5, 3.1, '#ffffff');
    eyes(ctx, 0, hy - 1.5, 5.8, 2.4, m, '#1a1418');
    if (m.blink) {
      // a dark eye closed on a dark mask needs a light line
      for (const s of [-1, 1]) arcStroke(ctx, s * 5.8, hy - 1, 2, Math.PI + 0.45, TAU - 0.45, '#cfd3db', 1.2);
    }
    blush(ctx, 0, hy + 4.5, 9.5, 2);
    mouthW(ctx, 0, hy + 6.8, 2.2, '#4a4048', 1);
    nose(ctx, 0, hy + 4.6, 2.5, '#1d1a1f');
  },
  chest(ctx) {
    ell(ctx, 0, -17.5, 8.5, 8, RAC_LIGHT);
    limb(ctx, shade(RAC_PACK, -0.25), 2.6, [
      [-8, -30],
      [-9, -14],
    ]);
    limb(ctx, shade(RAC_PACK, -0.25), 2.6, [
      [8, -30],
      [9, -14],
    ]);
  },
  nape(ctx, hy) {
    ell(ctx, 0, hy - 4, 3, 6, shade(RAC_FUR, -0.15));
  },
  back(ctx) {
    fillRoundRect(ctx, -9.5, -30, 19, 17, 5, RAC_PACK);
    fillRoundRect(ctx, -7, -21, 14, 7, 3, shade(RAC_PACK, -0.18));
    fillRoundRect(ctx, -6, -28.5, 12, 2.2, 1.1, shade(RAC_PACK, 0.3));
    drawCircle(ctx, 0, -17.5, 1.2, '#7a4b00');
  },
  ball(ctx, r) {
    fillRoundRect(ctx, -r * 0.8, -r * 0.35, r * 1.6, r * 0.3, 2, RAC_DARK);
    for (const s of [-1, 1]) drawCircle(ctx, s * r * 0.55, -r * 0.78, 3.4, RAC_DARK);
    for (let i = 0; i < 3; i++) arcStroke(ctx, 0, 0, r * 0.8, 0.4 + i * 0.5, 0.6 + i * 0.5, RAC_DARK, 3);
  },
};

// --- Sternchen, the unicorn foal
const UNI_FUR = '#fdf8ff';
const UNI_MANE = ['#ff86c8', '#ffc861', '#8ae69c', '#76c4ff', '#b394ff'];
const UNI_GOLD = '#ffcf45';
function unicornHorn(ctx: Ctx, x: number, y: number, h: number): void {
  const g = ctx.createLinearGradient(x - 3, 0, x + 3, 0);
  g.addColorStop(0, '#fff3b8');
  g.addColorStop(1, '#e8a91e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 3.4, y);
  ctx.lineTo(x, y - h);
  ctx.lineTo(x + 3.4, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c98a12';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let i = 1; i < 4; i++) {
    const k = i / 4;
    const w = 3.4 * (1 - k);
    ctx.moveTo(x - w, y - h * k + 1.2);
    ctx.lineTo(x + w, y - h * k - 0.8);
  }
  ctx.stroke();
}
function uniMane(ctx: Ctx, x: number, y: number, len: number, angle: number, sway: number, width: number): void {
  UNI_MANE.forEach((c, i) => {
    const k = i - 2;
    ctx.strokeStyle = c;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const sx = x + k * width * 0.8 * Math.cos(angle);
    const sy = y + k * width * 0.8 * Math.sin(angle);
    ctx.moveTo(sx, sy);
    const ex = sx + Math.cos(angle - Math.PI / 2) * len + sway * (1 + i * 0.2);
    const ey = sy + Math.sin(angle - Math.PI / 2) * len;
    ctx.quadraticCurveTo((sx + ex) / 2 + sway * 1.5, (sy + ey) / 2, ex, ey);
    ctx.stroke();
  });
}
const UNICORN: Quad = {
  fur: UNI_FUR,
  belly: '#f3e6ff',
  paw: UNI_GOLD,
  pad: '#b9821a',
  hoof: true,
  headR: 13,
  headY: -50,
  bodyRx: 13.5,
  bodyRy: 12,
  bodyY: -29,
  legX: 6,
  legW: 6.6,
  ears(ctx, hy, m, layer) {
    const sway = m.pose === 'run' ? Math.sin(m.ph) * 2 : Math.sin(m.t * 2) * 1;
    if (layer === 'back') {
      // mane behind the head
      if (m.front) {
        uniMane(ctx, -9, hy - 4, 16, Math.PI + 0.2, sway, 3);
        uniMane(ctx, 9, hy - 4, 16, Math.PI - 0.2, sway, 3);
      }
      for (const s of [-1, 1])
        pointyEar(ctx, s * 3.5, hy - 9, s * 11.5, hy - 5, s * 9.5, hy - 19, UNI_FUR, m.front ? '#ffc1df' : '#efe2f7');
      if (!m.front) unicornHorn(ctx, 0, hy - 9, 15);
      return;
    }
    if (m.front) {
      unicornHorn(ctx, 0, hy - 10, 16);
      // forelock
      UNI_MANE.slice(0, 3).forEach((c, i) =>
        ell(ctx, -5 + i * 4, hy - 10.5 + Math.abs(i - 1), 3.2, 4.4, c, 0.4 - i * 0.4),
      );
    } else {
      // mane down the back of the head and neck
      UNI_MANE.forEach((c, i) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const x = -4 + i * 2;
        ctx.moveTo(x, hy - 9);
        ctx.quadraticCurveTo(x + sway, hy + 2, x * 0.8 + sway * 1.5, hy + 13);
        ctx.stroke();
      });
    }
  },
  tail(ctx, m) {
    const w = m.wag * 6;
    if (m.front) {
      UNI_MANE.forEach((c, i) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(6, -32 + i * 2);
        ctx.quadraticCurveTo(22 + w * 0.5, -36 + i * 2.5, 20 + w, -18 + i * 3);
        ctx.stroke();
      });
    } else {
      UNI_MANE.forEach((c, i) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = 3.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const x = -5 + i * 2.5;
        ctx.moveTo(2 + x * 0.5, -34);
        ctx.quadraticCurveTo(10 + x + w, -30, 13 + x * 1.3 + w * 1.6, -14);
        ctx.stroke();
      });
    }
  },
  face(ctx, hy, m) {
    ell(ctx, 0, hy + 6, 8.5, 5.8, '#ffe1ef');
    drawCircle(ctx, -2.8, hy + 6.5, 1, '#e48aaf');
    drawCircle(ctx, 2.8, hy + 6.5, 1, '#e48aaf');
    eyes(ctx, 0, hy - 1, 6, 3.1, m, '#5a2d82');
    if (!m.blink) {
      for (const s of [-1, 1]) {
        limb(ctx, '#3a1d58', 1, [
          [s * 8.2, hy - 3],
          [s * 10.4, hy - 5],
        ]);
        limb(ctx, '#3a1d58', 1, [
          [s * 8.6, hy - 1.2],
          [s * 11, hy - 2.2],
        ]);
      }
    }
    blush(ctx, 0, hy + 3, 10, 2.4);
    arcStroke(ctx, 0, hy + 7.5, 2.4, 0.4, Math.PI - 0.4, '#b0577f', 1);
  },
  chest(ctx) {
    ell(ctx, 0, -27, 8, 7.5, '#f3e6ff');
    drawCircle(ctx, 0, -37, 2.4, '#ff86c8');
    sparkle(ctx, 0, -37, 2, '#ffffff');
  },
  back() {},
  over(ctx, hy, m) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    twinkles(
      ctx,
      m,
      [
        [-20, hy - 8],
        [19, hy - 16],
        [-17, -20],
        [22, -34],
        [-6, hy - 30],
      ],
      '#fff2a8',
      3.5,
    );
    ctx.restore();
  },
  ball(ctx, r) {
    unicornHorn(ctx, 0, -r + 3, 10);
    UNI_MANE.forEach((c, i) => arcStroke(ctx, 0, 0, r * 0.75 - i * 2, 3.4, 4.9, c, 2.2));
  },
};

// ---------------------------------------------------------------- Hüpfer, the sporty frog

const FROG = '#5ccb4a';
const FROG_BELLY = '#dff5a8';
const FROG_SPOT = '#3c9e36';
const FROG_BAND = '#ff4d5a';

function drawFrog(ctx: Ctx, m: Motion): void {
  shadow(ctx, 20, m);
  if (m.pose === 'roll') {
    rollBall(ctx, 15, FROG, FROG_BELLY, m, (c, r) => {
      drawCircle(c, -r * 0.45, -r * 0.7, 4.5, FROG);
      drawCircle(c, r * 0.45, -r * 0.7, 4.5, FROG);
      drawCircle(c, -r * 0.45, -r * 0.7, 2.5, '#ffffff');
      drawCircle(c, r * 0.45, -r * 0.7, 2.5, '#ffffff');
      drawCircle(c, r * 0.2, r * 0.1, 2.5, FROG_SPOT);
      fillRoundRect(c, -r, -r * 0.35, r * 2, 3, 1.5, FROG_BAND);
    });
    return;
  }
  // hopping: in the air for half of the cycle
  const air = m.pose === 'run' ? Math.max(0, Math.sin(m.ph)) : m.pose === 'jump' ? 1 : 0;
  const squash =
    m.pose === 'run' ? Math.max(0, -Math.sin(m.ph)) * 0.12 : m.pose === 'idle' ? Math.sin(m.t * 2.4) * 0.03 : -0.08;
  const up = air * 11;
  ctx.save();
  ctx.translate(0, -up);
  // hind legs: folded on the ground, stretched in the air
  for (const s of [-1, 1]) {
    const fx = s * (19 - air * 6);
    const fy = air * 9 - 1;
    limb(ctx, shade(FROG, -0.12), 6.5, [
      [s * 14, -6],
      [fx, fy - 2],
    ]);
    // webbed foot (sole shows from behind when stretched)
    ctx.save();
    ctx.translate(fx, fy);
    const sole = !m.front && air > 0.3;
    for (const k of [-1, 0, 1]) ell(ctx, k * 3.2, -1, 2.4, 2.6, sole ? '#f3c56b' : shade(FROG, -0.05), k * 0.4);
    ell(ctx, 0, -1.5, 4.5, 2.2, sole ? '#f3c56b' : shade(FROG, -0.05));
    ctx.restore();
    // big thigh over the leg
    ell(ctx, s * (13.5 - air * 2.5), -9 + air * 2, 8, 9 - air * 1.5, shade(FROG, -0.06), s * 0.45);
  }
  ctx.save();
  ctx.scale(1 + squash, 1 - squash);
  // body
  blob(ctx, 0, -14, 16, 12.5, FROG);
  if (m.front) {
    ell(ctx, 0, -10.5, 10.5, 8, FROG_BELLY);
    // front legs
    for (const s of [-1, 1]) {
      const fy = air * 4;
      limb(ctx, shade(FROG, -0.05), 4.2, [
        [s * 7, -10],
        [s * 8, fy - 2],
      ]);
      for (const k of [-1, 0, 1]) drawCircle(ctx, s * 8 + k * 2.2, fy - 1.2, 1.5, shade(FROG, 0.1));
    }
  } else {
    for (const [x, y, r] of [
      [-6, -18, 3],
      [5, -13, 2.4],
      [1, -22, 1.8],
      [-2, -9, 2],
    ])
      drawCircle(ctx, x, y, r, FROG_SPOT);
  }
  // head with the big eyes on top
  blob(ctx, 0, -24, 15.5, 10, FROG);
  if (m.front) {
    // sweatband over the top of the head, behind the eyes
    ctx.strokeStyle = FROG_BAND;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, -24, 14.6, 9.2, 0, Math.PI + 0.15, TAU - 0.15);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  for (const s of [-1, 1]) {
    blob(ctx, s * 8.5, -33, 6.6, 6.4, FROG);
    if (m.front) {
      if (m.blink) arcStroke(ctx, s * 8.5, -32.5, 3.4, Math.PI + 0.4, TAU - 0.4, '#1d2a14', 1.6);
      else {
        drawCircle(ctx, s * 8.5, -33, 4.6, '#ffffff');
        drawCircle(ctx, s * 8.5 + s * 0.6, -32.6, 2.8, '#1d2414');
        drawCircle(ctx, s * 8.5 - 0.6, -34.2, 1.1, '#ffffff');
      }
    }
  }
  if (m.front) {
    arcStroke(ctx, 0, -22.5, 7, 0.35, Math.PI - 0.35, '#2a6a22', 1.4);
    blush(ctx, 0, -20, 11, 2.6);
    drawCircle(ctx, -2, -24, 0.7, '#2a6a22');
    drawCircle(ctx, 2, -24, 0.7, '#2a6a22');
  } else {
    // band around the back of the head, knot with fluttering ribbon ends
    fillRoundRect(ctx, -15, -28.5, 30, 4, 2, FROG_BAND);
    fillRoundRect(ctx, -15, -27.2, 30, 1.2, 0.6, '#ffffff');
    const fl = Math.sin(m.t * 12) * 1.5 + air * 2.5;
    ctx.fillStyle = FROG_BAND;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -26.5);
      ctx.quadraticCurveTo(s * 6, -24 + fl * 0.5, s * (10 + fl), -19 + fl);
      ctx.lineTo(s * (7 + fl), -18 + fl);
      ctx.quadraticCurveTo(s * 4, -22, 0, -25);
      ctx.closePath();
      ctx.fill();
    }
    drawCircle(ctx, 0, -26.5, 2.4, shade(FROG_BAND, -0.15));
  }
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- Bitzi, the robot dog

const BOT_JOINT = '#5b6676';
const BOT_GLOW = '#2ee6ff';
const BOT_ACCENT = '#ff8a3d';

function drawRobodog(ctx: Ctx, m: Motion): void {
  shadow(ctx, 21, m);
  const pulse = 0.65 + Math.sin(m.t * 4) * 0.35;
  if (m.pose === 'roll') {
    rollBall(ctx, 16, '#cfd8e3', BOT_JOINT, m, (c, r) => {
      c.save();
      c.globalCompositeOperation = 'lighter';
      limb(c, BOT_GLOW, 2.5, [
        [-r, 0],
        [r, 0],
      ]);
      c.restore();
      arcStroke(c, 0, 0, r * 0.55, 0, TAU, BOT_JOINT, 1.2);
      fillRoundRect(c, -3, -r, 6, 5, 2, BOT_ACCENT);
    });
    return;
  }
  const jump = m.pose === 'jump';
  const headBob = m.pose === 'run' ? Math.cos(m.ph * 2) * 1.2 : -1.5;
  ctx.save();
  ctx.translate(0, m.bob);
  const bodyY = -22;
  const legs = (front: boolean) => {
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      const lift = m.lift[i];
      const hx = s * 7;
      const foot = jump ? (front ? -14 : 2) : -lift * (front ? 7 : 6);
      const kx = hx + s * 1.5;
      const ky = (bodyY + 4 + foot) / 2 - 1;
      limb(ctx, BOT_JOINT, 5.5, [
        [hx, bodyY + 4],
        [kx, ky],
      ]);
      limb(ctx, '#d3dce7', 6.5, [
        [kx, ky],
        [hx, foot - 3],
      ]);
      drawCircle(ctx, kx, ky, 3.2, BOT_JOINT);
      drawCircle(ctx, kx, ky, 1.1, BOT_GLOW);
      if (!front && (jump || lift > 0.35)) {
        ell(ctx, hx, foot - 3, 4.4, 3.6, '#2f3744');
        ell(ctx, hx, foot - 3, 2.6, 2, BOT_ACCENT);
      } else fillRoundRect(ctx, hx - 4.5, foot - 4.5, 9, 4.5, 2.2, '#2f3744');
    }
  };
  const body = () => {
    const g = ctx.createLinearGradient(-15, 0, 15, 0);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#b8c4d3');
    fillRoundRect(ctx, -14, bodyY - 10, 28, 19, 8, g);
    limb(ctx, 'rgba(90,102,118,0.35)', 0.8, [
      [-12, bodyY - 1],
      [12, bodyY - 1],
    ]);
  };
  const antenna = (hy: number) => {
    limb(ctx, BOT_JOINT, 1.4, [
      [5, hy - 10],
      [7 + m.wag * 1.5, hy - 19],
    ]);
    const on = Math.sin(m.t * 6) > 0;
    drawCircle(ctx, 7 + m.wag * 1.5, hy - 19.5, 2.2, on ? '#ff4d4d' : '#8a2b2b');
    if (on) drawGlow(ctx, 7 + m.wag * 1.5, hy - 19.5, 6, '#ff4d4d', 0.7);
  };
  const ears = (hy: number) => {
    for (const s of [-1, 1]) {
      const flap = m.pose === 'run' ? Math.sin(m.ph * 2 + s) * 0.08 : 0;
      ctx.save();
      ctx.translate(s * 10, hy - 8);
      ctx.rotate(s * (0.35 + flap));
      fillRoundRect(ctx, -2.8, -10, 5.6, 11, 2.5, '#d7dfe9');
      fillRoundRect(ctx, -2.8, -10, 5.6, 3.5, 1.7, BOT_ACCENT);
      ctx.restore();
    }
  };
  const tail = () => {
    const w = m.wag;
    const tx = m.front ? 13 + w * 6 : 10 + w * 4;
    const ty = m.front ? -40 : -37;
    limb(ctx, BOT_JOINT, 2, [
      [m.front ? 8 : 0, bodyY - 6],
      [tx, ty],
    ]);
    drawCircle(ctx, tx, ty, 2.4, BOT_GLOW);
    drawGlow(ctx, tx, ty, 6, BOT_GLOW, 0.6 * pulse);
  };

  if (m.front) {
    tail();
    body();
    // chest core
    drawCircle(ctx, 0, bodyY + 1, 4.2, '#24303d');
    drawCircle(ctx, 0, bodyY + 1, 2.8, BOT_GLOW);
    drawGlow(ctx, 0, bodyY + 1, 9, BOT_GLOW, 0.6 * pulse);
    legs(true);
    const hy = -44 + headBob;
    ears(hy);
    antenna(hy);
    const g = ctx.createLinearGradient(0, hy - 12, 0, hy + 11);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#bfcad8');
    fillRoundRect(ctx, -14.5, hy - 12, 29, 23, 9, g);
    fillRoundRect(ctx, -11.5, hy - 8.5, 23, 15, 6, '#152230');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (m.blink) {
      limb(ctx, BOT_GLOW, 2, [
        [-7.5, hy - 1],
        [-3.5, hy - 1],
      ]);
      limb(ctx, BOT_GLOW, 2, [
        [3.5, hy - 1],
        [7.5, hy - 1],
      ]);
    } else {
      fillRoundRect(ctx, -7.6, hy - 5, 4.4, 6.5, 2.2, BOT_GLOW);
      fillRoundRect(ctx, 3.2, hy - 5, 4.4, 6.5, 2.2, BOT_GLOW);
    }
    arcStroke(ctx, 0, hy + 1, 3, 0.5, Math.PI - 0.5, BOT_GLOW, 1.2);
    ctx.restore();
    ell(ctx, -6.5, hy - 6.5, 3, 1.2, 'rgba(255,255,255,0.22)', -0.2);
    // nose light and cheek LEDs
    drawCircle(ctx, -9.8, hy + 4.5, 1.1, BOT_ACCENT);
    drawCircle(ctx, 9.8, hy + 4.5, 1.1, BOT_ACCENT);
  } else {
    const hy = -46 + headBob;
    ears(hy);
    antenna(hy);
    const g = ctx.createLinearGradient(0, hy - 12, 0, hy + 11);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#b3bfcf');
    fillRoundRect(ctx, -14, hy - 11.5, 28, 22, 9, g);
    fillRoundRect(ctx, -2, hy - 11.5, 4, 22, 2, BOT_ACCENT);
    for (let i = 0; i < 3; i++) fillRoundRect(ctx, -10, hy - 3 + i * 3.2, 6, 1.4, 0.7, '#7d8a9b');
    body();
    // battery bar on the back
    fillRoundRect(ctx, -9, bodyY - 7, 18, 6, 2.5, '#152230');
    const n = Math.floor((m.t * 2) % 5);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++)
      if (i < n || n === 0) fillRoundRect(ctx, -7.5 + i * 4, bodyY - 5.8, 3, 3.6, 1, BOT_GLOW);
    ctx.restore();
    legs(false);
    // tiny thruster glow under the tail
    tail();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- Kristalla, the crystal turtle

const TUR_SKIN = '#8fd46e';
const TUR_SHELL = '#2c6c8c';
const CRYSTALS = ['#7ff4ff', '#c592ff', '#66f0c4', '#9fb8ff'];

function crystal(ctx: Ctx, x: number, y: number, w: number, h: number, tilt: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const g = ctx.createLinearGradient(-w, 0, w, 0);
  g.addColorStop(0, shade(color, 0.45));
  g.addColorStop(0.5, color);
  g.addColorStop(1, shade(color, -0.3));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-w, 0);
  ctx.lineTo(-w, -h * 0.65);
  ctx.lineTo(0, -h);
  ctx.lineTo(w, -h * 0.65);
  ctx.lineTo(w, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.6, -1);
  ctx.lineTo(-w * 0.6, -h * 0.62);
  ctx.lineTo(0, -h * 0.9);
  ctx.lineTo(-w * 0.1, -h * 0.55);
  ctx.lineTo(-w * 0.15, -1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function turtleShell(ctx: Ctx, m: Motion, cy: number): void {
  const pulse = 0.6 + Math.sin(m.t * 3) * 0.4;
  blob(ctx, 0, cy, 19, 13, TUR_SHELL, 0.3, -0.35);
  // rim
  ctx.strokeStyle = shade(TUR_SHELL, -0.35);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, cy + 2, 18, 10, 0, 0.15, Math.PI - 0.15);
  ctx.stroke();
  drawGlow(ctx, 0, cy - 8, 22, '#7ff4ff', 0.35 * pulse);
  const list: Array<[number, number, number, number, number, number]> = [
    [-11, cy - 4, 3.2, 10, -0.45, 2],
    [11, cy - 4, 3.2, 10, 0.45, 3],
    [-5, cy - 8, 3.8, 15, -0.18, 1],
    [5.5, cy - 8, 3.6, 13, 0.22, 0],
    [0, cy - 10, 4.4, 20, 0, 0],
  ];
  for (const [x, y, w, h, tilt, c] of list) crystal(ctx, x, y, w, h, tilt, CRYSTALS[c]);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  twinkles(
    ctx,
    m,
    [
      [-14, cy - 18],
      [12, cy - 22],
      [2, cy - 33],
    ],
    '#d8fbff',
    3.4,
  );
  ctx.restore();
}

function drawTurtle(ctx: Ctx, m: Motion): void {
  shadow(ctx, 22, m);
  if (m.pose === 'roll') {
    // pulled into the spinning shell
    rollBall(ctx, 16, TUR_SHELL, '#1e4f68', m, (c, r) => {
      crystal(c, 0, -r * 0.2, 3.5, r * 0.8, 0, CRYSTALS[0]);
      crystal(c, -r * 0.5, 0, 2.8, r * 0.6, -0.6, CRYSTALS[1]);
      crystal(c, r * 0.5, 0, 2.8, r * 0.6, 0.6, CRYSTALS[2]);
    });
    return;
  }
  const jump = m.pose === 'jump';
  const sway = m.pose === 'run' ? Math.sin(m.ph) * 0.05 : 0;
  ctx.save();
  ctx.translate(0, m.bob * 0.6);
  ctx.rotate(sway);
  const legs = (front: boolean) => {
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      const lift = m.lift[front ? i : 1 - i];
      const fy = jump ? 2 : -lift * 5;
      const x = s * (front ? 11 : 12);
      ell(ctx, x, fy - 4.5, 4.6, 5.5, shade(TUR_SKIN, front ? 0 : -0.1));
      for (const k of [-1, 0, 1]) drawCircle(ctx, x + k * 2, fy - 0.6, 1.1, shade(TUR_SKIN, 0.25));
    }
  };
  if (m.front) {
    legs(false);
    turtleShell(ctx, m, -17);
    legs(true);
    // head poking out
    const hb = m.pose === 'run' ? Math.cos(m.ph * 2) * 1 : Math.sin(m.t * 2) * 0.6;
    const hy = -14 + hb;
    blob(ctx, 0, hy, 10, 9, TUR_SKIN);
    eyes(ctx, 0, hy - 1.5, 4.4, 2.5, m, '#1e2a3a');
    blush(ctx, 0, hy + 2.6, 7, 1.8);
    arcStroke(ctx, 0, hy + 2.5, 2.6, 0.4, Math.PI - 0.4, '#2f6a22', 1.1);
    // crystal tiara
    crystal(ctx, 0, hy - 7.5, 1.6, 5, 0, CRYSTALS[1]);
  } else {
    // head peeks over the shell, far away
    blob(ctx, 0, -27, 6.5, 6, TUR_SKIN);
    legs(true);
    turtleShell(ctx, m, -16);
    legs(false);
    // little tail
    ell(ctx, m.wag * 1.5, -6, 2.4, 3.4, TUR_SKIN);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- flyers

/** Hover frame for flyers: bob, faint shadow, loop on 'roll'. body draws around (0, hy). */
function flyer(ctx: Ctx, m: Motion, hover: number, shadowR: number, k: number, body: (hy: number) => void): void {
  const bob = Math.sin(m.t * 3.1) * 2.5 + (m.pose === 'run' ? Math.sin(m.ph * 2) * 1.5 : 0);
  shadow(ctx, shadowR * k * (1 - bob * 0.02), m, true);
  const hy = -hover + bob;
  ctx.save();
  // drawn around (0, hy), scaled up by k
  ctx.translate(0, hy);
  ctx.scale(k, k);
  ctx.translate(0, -hy);
  if (m.pose === 'roll') {
    ctx.translate(0, hy);
    ctx.rotate((m.front ? 1 : -1) * m.t * 9);
    ctx.translate(0, -hy);
  } else if (m.pose === 'jump') {
    ctx.translate(0, hy);
    ctx.scale(0.94, 1.07);
    ctx.translate(0, -hy);
  }
  body(hy);
  ctx.restore();
}

function wingAngle(m: Motion): number {
  return m.pose === 'jump' ? -0.9 + m.flap * 0.25 : m.flap * 0.7 - 0.2;
}

// --- Piepo, the little bluebird
const BIRD = '#4aa6ff';
const BIRD_BELLY = '#fff1c4';
const BIRD_BEAK = '#ffa62b';
function drawBird(ctx: Ctx, m: Motion): void {
  flyer(ctx, m, 98, 11, 1.4, (hy) => {
    const ang = wingAngle(m);
    // dangling feet
    for (const s of [-1, 1]) {
      limb(ctx, BIRD_BEAK, 1.5, [
        [s * 3.5, hy + 10],
        [s * 4, hy + 16],
      ]);
      limb(ctx, BIRD_BEAK, 1.2, [
        [s * 2.5, hy + 17],
        [s * 4, hy + 16],
        [s * 5.5, hy + 17],
      ]);
    }
    if (m.front) {
      // tail peeks out below
      ell(ctx, 0, hy + 11, 4, 6, shade(BIRD, -0.2));
      for (const s of [-1, 1]) featherWing(ctx, s, s * 9, hy + 1, 15, 8, '#3a92f0', ang);
      blob(ctx, 0, hy, 13, 12.5, BIRD);
      ell(ctx, 0, hy + 4, 8.5, 7.5, BIRD_BELLY);
      // tuft
      for (const k of [-1, 0, 1]) ell(ctx, k * 2.5, hy - 13, 1.8, 4.5, shade(BIRD, k === 0 ? 0.1 : -0.1), k * 0.45);
      eyes(ctx, 0, hy - 3, 5, 2.4, m);
      blush(ctx, 0, hy + 1, 8.5, 2);
      ctx.fillStyle = BIRD_BEAK;
      ctx.beginPath();
      ctx.moveTo(-2.8, hy);
      ctx.lineTo(2.8, hy);
      ctx.lineTo(0, hy + 3.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shade(BIRD_BEAK, 0.3);
      ctx.beginPath();
      ctx.moveTo(-2.8, hy);
      ctx.lineTo(2.8, hy);
      ctx.lineTo(0, hy + 1.3);
      ctx.closePath();
      ctx.fill();
    } else {
      for (const k of [-1, 0, 1]) ell(ctx, k * 2.5, hy - 13, 1.8, 4.5, shade(BIRD, -0.1), k * 0.45);
      blob(ctx, 0, hy, 13, 12.5, BIRD);
      ell(ctx, 0, hy - 4, 7, 5, shade(BIRD, -0.12));
      for (const s of [-1, 1]) featherWing(ctx, s, s * 8, hy + 1, 15, 8, '#5cb2ff', ang);
      // tail fan towards the viewer
      for (const k of [-1, 0, 1]) ell(ctx, k * 3.4, hy + 13, 2.6, 6, shade(BIRD, k === 0 ? -0.25 : -0.15), k * 0.35);
    }
  });
}

// --- Taler, the flying golden piggy bank
const GOLD = '#ffc933';
function coin(ctx: Ctx, x: number, y: number, r: number, turn: number): void {
  const w = Math.max(0.15, Math.abs(Math.cos(turn)));
  ell(ctx, x, y, r * w, r, '#9aa7b5');
  ell(ctx, x, y, r * w * 0.8, r * 0.8, '#e6edf5');
  ell(ctx, x - r * w * 0.2, y - r * 0.25, r * w * 0.25, r * 0.3, '#ffffff');
}
function drawPiggy(ctx: Ctx, m: Motion): void {
  flyer(ctx, m, 100, 13, 1.3, (hy) => {
    const ang = wingAngle(m);
    // orbiting silver coins: behind or in front of the pig
    const orbit = (behind: boolean) => {
      for (let i = 0; i < 2; i++) {
        const a = m.t * 2.2 + i * Math.PI;
        const z = Math.sin(a);
        if (behind !== z < 0) continue;
        coin(ctx, Math.cos(a) * 25, hy - 4 + z * 4, 3.6 + z * 0.6, m.t * 5 + i);
      }
    };
    orbit(true);
    for (const s of [-1, 1]) featherWing(ctx, s, s * 12, hy - 5, 14, 7.5, '#ffffff', ang);
    // little legs
    for (const s of [-1, 1]) {
      fillRoundRect(ctx, s * 9 - 2.5, hy + 7, 5, 6, 2.5, shade(GOLD, -0.2));
      fillRoundRect(ctx, s * 4 - 2.5, hy + 8, 5, 6, 2.5, shade(GOLD, -0.1));
    }
    blob(ctx, 0, hy, 17, 13.5, GOLD, 0.45, -0.3);
    // ears
    for (const s of [-1, 1])
      pointyEar(
        ctx,
        s * 5,
        hy - 11,
        s * 13,
        hy - 7,
        s * 11,
        hy - 17,
        shade(GOLD, -0.05),
        m.front ? '#ff9db0' : undefined,
      );
    // shine
    ell(ctx, -7, hy - 7, 5, 2.2, 'rgba(255,255,255,0.6)', -0.4);
    if (m.front) {
      ell(ctx, 0, hy + 3, 6.5, 4.8, shade(GOLD, -0.12));
      ell(ctx, 0, hy + 2.6, 5.8, 4.1, '#ffd87a');
      ell(ctx, -2, hy + 2.8, 1.2, 1.7, '#b07a12');
      ell(ctx, 2, hy + 2.8, 1.2, 1.7, '#b07a12');
      eyes(ctx, 0, hy - 4, 7, 2.2, m, '#3a2508');
      blush(ctx, 0, hy + 1, 11.5, 2.4);
    } else {
      // coin slot and curly tail
      fillRoundRect(ctx, -5, hy - 12.5, 10, 2.4, 1.2, '#6e4a00');
      ctx.strokeStyle = shade(GOLD, -0.15);
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const a = i * 0.7 + m.t * 3;
        const r = 1 + i * 0.25;
        const x = Math.cos(a) * r;
        const y = hy + 2 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    orbit(false);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    twinkles(
      ctx,
      m,
      [
        [-15, hy - 14],
        [16, hy + 8],
        [9, hy - 18],
      ],
      '#fff6b0',
      3.5,
    );
    ctx.restore();
  });
}

// --- Flatti, the little bat
const BAT = '#5e4290';
const BAT_WING = '#3b2766';
function drawBat(ctx: Ctx, m: Motion): void {
  flyer(ctx, m, 106, 12, 1.25, (hy) => {
    const ang = m.pose === 'jump' ? -0.7 : m.flap * 0.55 - 0.05;
    for (const s of [-1, 1]) batWing(ctx, s, s * 8, hy - 1, 26, ang, m.front ? BAT_WING : '#4c3680', '#24163f');
    // feet
    for (const s of [-1, 1])
      limb(ctx, '#24163f', 1.6, [
        [s * 3, hy + 9],
        [s * 3.5, hy + 13],
      ]);
    // ears
    for (const s of [-1, 1])
      pointyEar(ctx, s * 2.5, hy - 8, s * 10.5, hy - 4, s * 9.5, hy - 20, BAT, m.front ? '#ff9ac2' : shade(BAT, -0.15));
    blob(ctx, 0, hy, 11.5, 11, BAT);
    // fluffy tuft
    for (const k of [-1, 0, 1]) ell(ctx, k * 2.2, hy - 10.5, 2, 3, shade(BAT, 0.15), k * 0.5);
    if (m.front) {
      ell(ctx, 0, hy + 4, 7, 6, '#8d70c2');
      eyes(ctx, 0, hy - 2, 4.6, 2.6, m, '#1a0f2a');
      blush(ctx, 0, hy + 1.5, 8, 2);
      arcStroke(ctx, 0, hy + 2, 2.6, 0.4, Math.PI - 0.4, '#24163f', 1.1);
      ctx.fillStyle = '#ffffff';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * 1.4 - 0.9, hy + 4.2);
        ctx.lineTo(s * 1.4 + 0.9, hy + 4.2);
        ctx.lineTo(s * 1.4, hy + 6.2);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ell(ctx, 0, hy + 2, 6, 6.5, shade(BAT, -0.12));
    }
  });
}

// --- Buhu, the friendly ghost
function drawGhost(ctx: Ctx, m: Motion): void {
  flyer(ctx, m, 108, 12, 1.3, (hy) => {
    const pulse = 0.6 + Math.sin(m.t * 2.5) * 0.4;
    // wisps orbit around
    const wisps = () => {
      for (let i = 0; i < 2; i++) {
        const a = m.t * 1.8 + i * Math.PI;
        const x = Math.cos(a) * 25;
        const y = hy + 4 + Math.sin(a * 2) * 7;
        drawGlow(ctx, x, y, 8, '#7fd8ff', 0.9);
        ctx.fillStyle = 'rgba(190,240,255,0.95)';
        ctx.beginPath();
        ctx.moveTo(x, y - 5.5);
        ctx.quadraticCurveTo(x + 3, y - 1, x + 2.6, y + 1.2);
        ctx.arc(x, y + 1.2, 2.6, 0, Math.PI);
        ctx.quadraticCurveTo(x - 3, y - 1, x, y - 5.5);
        ctx.fill();
      }
    };
    wisps();
    drawGlow(ctx, 0, hy + 2, 28, '#a6e9ff', 0.4 * pulse);
    // sheet body with a wavy hem
    const g = ctx.createRadialGradient(-5, hy - 8, 2, 0, hy, 26);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.7, '#eef3ff');
    g.addColorStop(1, '#c9d6f2');
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.94;
    ctx.beginPath();
    ctx.arc(0, hy - 2, 14, Math.PI, 0);
    ctx.lineTo(14, hy + 12);
    const n = 4;
    for (let i = 0; i < n; i++) {
      const x0 = 14 - (i * 28) / n;
      const x1 = 14 - ((i + 1) * 28) / n;
      const wave = Math.sin(m.t * 6 + i * 1.7) * 2;
      ctx.quadraticCurveTo((x0 + x1) / 2, hy + 19 + wave, x1, hy + 12);
    }
    ctx.closePath();
    ctx.fill();
    // arms
    for (const s of [-1, 1]) {
      const wave = Math.sin(m.t * 4 + s) * 0.3 + (m.pose === 'jump' ? -0.9 : 0);
      ctx.save();
      ctx.translate(s * 13, hy + 1);
      ctx.rotate(s * (0.5 + wave));
      ell(ctx, s * 3, 0, 4.5, 3, '#eef3ff');
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (m.front) {
      if (m.blink) {
        for (const s of [-1, 1]) arcStroke(ctx, s * 5, hy - 2, 2.4, Math.PI + 0.4, TAU - 0.4, '#2a2f4a', 1.6);
      } else {
        for (const s of [-1, 1]) {
          ell(ctx, s * 5, hy - 2.5, 2.6, 3.6, '#2a2f4a');
          drawCircle(ctx, s * 5 - 0.8, hy - 3.8, 1, '#ffffff');
        }
      }
      ell(ctx, 0, hy + 4, 2, 2.4, '#2a2f4a');
      ell(ctx, 0, hy + 4.8, 1.2, 1.1, '#ff7f9c');
      blush(ctx, 0, hy + 1.5, 9, 2.2);
    } else {
      ell(ctx, -5, hy - 8, 4, 2, 'rgba(255,255,255,0.7)', -0.5);
    }
  });
}

// --- Glut, the mini dragon
const DRA = '#ff5b3d';
const DRA_BELLY = '#ffd77e';
const DRA_WING = '#ff9a3a';
function drawDragon(ctx: Ctx, m: Motion): void {
  flyer(ctx, m, 104, 13, 1.3, (hy) => {
    const ang = m.pose === 'jump' ? -0.8 : m.flap * 0.5 - 0.1;
    const w = m.wag;
    const by = hy + 7;
    const tailPath = () => {
      ctx.strokeStyle = DRA;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (m.front) {
        ctx.moveTo(5, by + 6);
        ctx.quadraticCurveTo(18 + w * 3, by + 12, 21 + w * 5, by - 2);
      } else {
        ctx.moveTo(0, by + 6);
        ctx.quadraticCurveTo(w * 8, by + 16, w * 12 + 3, by + 22);
      }
      ctx.stroke();
      const tx = m.front ? 21 + w * 5 : w * 12 + 3;
      const ty = m.front ? by - 2 : by + 22;
      ctx.fillStyle = DRA_BELLY;
      ctx.beginPath();
      ctx.moveTo(tx, ty - 5);
      ctx.lineTo(tx + 4, ty + 1);
      ctx.lineTo(tx, ty + 3);
      ctx.lineTo(tx - 4, ty + 1);
      ctx.closePath();
      ctx.fill();
    };
    if (m.front) tailPath();
    for (const s of [-1, 1]) batWing(ctx, s, s * 7, by - 5, 23, ang, m.front ? DRA_WING : '#ffab55', '#c0341f');
    // legs
    for (const s of [-1, 1]) {
      ell(ctx, s * 6, by + 9, 3.6, 4.2, shade(DRA, -0.1));
      for (const k of [-1, 0, 1]) drawCircle(ctx, s * 6 + k * 1.6, by + 12.5, 0.9, '#fff1c9');
    }
    blob(ctx, 0, by, 11, 10.5, DRA);
    if (m.front) {
      ell(ctx, 0, by + 2, 6.5, 7, DRA_BELLY);
      for (let i = 0; i < 3; i++)
        limb(ctx, shade(DRA_BELLY, -0.15), 0.9, [
          [-4, by - 1 + i * 3],
          [4, by - 1 + i * 3],
        ]);
      // arms
      for (const s of [-1, 1]) ell(ctx, s * 8, by + 1, 2.4, 3.6, shade(DRA, -0.08), s * -0.5);
    }
    // head
    const hb = hy - 7;
    const horns = () => {
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#fff1c9';
        ctx.beginPath();
        ctx.moveTo(s * 4, hb - 9);
        ctx.quadraticCurveTo(s * 7, hb - 18, s * 11, hb - 19);
        ctx.quadraticCurveTo(s * 8, hb - 13, s * 8.5, hb - 7);
        ctx.closePath();
        ctx.fill();
        // ear fins
        ctx.fillStyle = DRA_WING;
        ctx.beginPath();
        ctx.moveTo(s * 10, hb - 3);
        ctx.lineTo(s * 17, hb - 7);
        ctx.lineTo(s * 11.5, hb + 2);
        ctx.closePath();
        ctx.fill();
      }
    };
    horns();
    blob(ctx, 0, hb, 12.5, 11, DRA);
    if (m.front) {
      ell(ctx, 0, hb + 5, 7.5, 4.8, shade(DRA, 0.18));
      drawCircle(ctx, -2.2, hb + 4, 0.8, '#8c1f10');
      drawCircle(ctx, 2.2, hb + 4, 0.8, '#8c1f10');
      eyes(ctx, 0, hb - 2, 5.4, 2.9, m, '#ffb52e', '#2a1206');
      blush(ctx, 0, hb + 3.5, 9, 2);
      arcStroke(ctx, 0, hb + 5.5, 3, 0.4, Math.PI - 0.4, '#8c1f10', 1.1);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(1.2, hb + 8.1);
      ctx.lineTo(2.8, hb + 7.9);
      ctx.lineTo(2, hb + 9.8);
      ctx.closePath();
      ctx.fill();
    } else {
      // back ridge spikes and the tail towards the viewer
      ctx.fillStyle = DRA_BELLY;
      for (let i = 0; i < 4; i++) {
        const y = hb - 6 + i * 6;
        ctx.beginPath();
        ctx.moveTo(-2.2, y + 2);
        ctx.lineTo(0, y - 2.5);
        ctx.lineTo(2.2, y + 2);
        ctx.closePath();
        ctx.fill();
      }
      tailPath();
    }
    // embers rising
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const k = (m.t * 0.8 + i * 0.25) % 1;
      const x = Math.sin(i * 2.3 + m.t * 2) * 12;
      const y = hy + 16 - k * 40;
      const r = 1.8 * (1 - k);
      drawCircle(ctx, x, y, r, i % 2 ? '#ffb02e' : '#ff6a2a');
    }
    ctx.restore();
  });
}

// --- Zorp, the tiny alien in a saucer
function drawUfo(ctx: Ctx, m: Motion): void {
  flyer(ctx, m, 104, 15, 1.25, (hy) => {
    ctx.save();
    ctx.translate(0, hy);
    ctx.rotate(Math.sin(m.t * 2.2) * 0.08 + (m.pose === 'run' ? Math.sin(m.ph) * 0.05 : 0));
    // tractor beam
    const flick = m.pose === 'roll' ? 0 : 0.5 + Math.sin(m.t * 13) * 0.12;
    const g = ctx.createLinearGradient(0, 4, 0, -hy * 0.6);
    g.addColorStop(0, `rgba(140,255,170,${0.32 * flick})`);
    g.addColorStop(1, 'rgba(140,255,170,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-6, 5);
    ctx.lineTo(6, 5);
    ctx.lineTo(14, -hy * 0.6);
    ctx.lineTo(-14, -hy * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // glass dome with the alien
    const dome = ctx.createRadialGradient(-4, -12, 1, 0, -5, 15);
    dome.addColorStop(0, 'rgba(220,250,255,0.4)');
    dome.addColorStop(1, 'rgba(110,200,255,0.3)');
    ctx.fillStyle = 'rgba(30,60,90,0.55)';
    ctx.beginPath();
    ctx.arc(0, -3, 13.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    // alien
    const ab = Math.sin(m.t * 5) * 0.6;
    const ay = -9 + ab;
    for (const s of [-1, 1]) {
      limb(ctx, '#5fd35a', 1.1, [
        [s * 2.5, ay - 5],
        [s * 6, ay - 7.5],
      ]);
      drawCircle(ctx, s * 6.3, ay - 7.8, 1.6, Math.sin(m.t * 5 + s) > 0 ? '#fff36b' : '#ff7ad9');
    }
    // body and waving arm
    ell(ctx, 0, ay + 7, 4.5, 4, '#5fd35a');
    if (m.front) {
      const wave = Math.sin(m.t * 7) * 0.5;
      limb(ctx, '#74e06c', 2, [
        [4, ay + 6],
        [9 + wave * 2, ay - 1],
      ]);
      drawCircle(ctx, 9 + wave * 2, ay - 1.5, 1.5, '#74e06c');
    }
    blob(ctx, 0, ay, 7.2, 6.6, '#74e06c');
    if (m.front) {
      if (m.blink) {
        for (const s of [-1, 1]) arcStroke(ctx, s * 2.9, ay, 1.9, Math.PI + 0.4, TAU - 0.4, '#13261a', 1.3);
      } else {
        for (const s of [-1, 1]) {
          ell(ctx, s * 3, ay - 0.5, 2.3, 3.1, '#13261a', s * -0.4);
          drawCircle(ctx, s * 3 - 0.6, ay - 1.7, 0.9, '#ffffff');
        }
      }
      arcStroke(ctx, 0, ay + 3, 1.7, 0.4, Math.PI - 0.4, '#13261a', 1);
      blush(ctx, 0, ay + 2.5, 5, 1.3);
    }
    ctx.fillStyle = dome;
    ctx.beginPath();
    ctx.arc(0, -3, 13.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ell(ctx, -6.5, -10, 2.2, 4.4, 'rgba(255,255,255,0.65)', 0.5);
    // saucer
    const sg = ctx.createLinearGradient(0, -4, 0, 6);
    sg.addColorStop(0, '#f4f7fb');
    sg.addColorStop(0.5, '#aab6c6');
    sg.addColorStop(1, '#5c6878');
    ell(ctx, 0, 0, 23, 6.5, sg);
    ell(ctx, 0, 4, 11, 4, '#4a5566');
    ell(ctx, 0, 5, 6, 2, '#8cffaa');
    limb(ctx, 'rgba(255,255,255,0.6)', 1, [
      [-17, -2.5],
      [12, -3.2],
    ]);
    // blinking lights around the rim
    const cols = ['#ff4d6d', '#ffd23f', '#3fd2ff', '#8cff7a'];
    for (let i = 0; i < 7; i++) {
      const x = -18 + i * 6;
      const on = Math.floor(m.t * 6 + i) % 4;
      const c = cols[on];
      drawCircle(ctx, x, 1.6 - Math.abs(x) * 0.05, 1.6, c);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const i0 = Math.floor(m.t * 6) % 7;
    drawCircle(ctx, -18 + i0 * 6, 1.6 - Math.abs(-18 + i0 * 6) * 0.05, 3, 'rgba(255,255,255,0.45)');
    ctx.restore();
    ctx.restore();
  });
}

// --- Komet, the star creature
function starPath(ctx: Ctx, x: number, y: number, r: number, inner: number, rot: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * inner;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
function drawComet(ctx: Ctx, m: Motion): void {
  flyer(ctx, m, 110, 13, 1.2, (hy) => {
    const rot = Math.sin(m.t * 1.6) * 0.15;
    // flowing trail
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const trail = ['#5fd0ff', '#ff6fd8', '#ffd84a'];
    trail.forEach((c, i) => {
      const k = i - 1;
      const g = ctx.createLinearGradient(0, hy, 0, hy + 46);
      g.addColorStop(0, rgba(c, 0.85));
      g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      const sw = Math.sin(m.t * 5 + i * 2) * 5;
      const dir = m.front ? 1 : -1;
      ctx.moveTo(k * 6 - 4, hy + 4);
      ctx.quadraticCurveTo(k * 10 + sw * dir, hy + 24, k * 14 + sw * 1.6, hy + 46);
      ctx.quadraticCurveTo(k * 10 + sw * dir + 4, hy + 22, k * 6 + 4, hy + 4);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
    drawGlow(ctx, 0, hy, 34, '#ffe27a', 0.55 + Math.sin(m.t * 3) * 0.15);
    // orbiting mini stars
    const orbit = (behind: boolean) => {
      for (let i = 0; i < 3; i++) {
        const a = m.t * 2 + (i * TAU) / 3;
        const z = Math.sin(a);
        if (behind !== z < 0) continue;
        const x = Math.cos(a) * 24;
        const y = hy + z * 7 - 2;
        ctx.fillStyle = ['#bff4ff', '#ffd1f4', '#fff6b8'][i];
        starPath(ctx, x, y, 3.4 + z * 0.8, 0.45, m.t * 3);
        ctx.fill();
      }
    };
    orbit(true);
    const g = ctx.createRadialGradient(-4, hy - 6, 1, 0, hy, 20);
    g.addColorStop(0, '#fffde8');
    g.addColorStop(0.55, '#ffe55c');
    g.addColorStop(1, '#ffa928');
    ctx.fillStyle = g;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ffd23a';
    ctx.lineWidth = 4;
    starPath(ctx, 0, hy, 18, 0.52, rot);
    ctx.stroke();
    ctx.fill();
    if (m.front) {
      eyes(ctx, 0, hy - 1, 4.5, 2.6, m, '#5a3200');
      blush(ctx, 0, hy + 3, 7.5, 2.2);
      arcStroke(ctx, 0, hy + 2.6, 2.4, 0.3, Math.PI - 0.3, '#8a4a00', 1.2);
    } else {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      starPath(ctx, 0, hy, 8, 0.5, rot);
      ctx.fillStyle = 'rgba(255,255,220,0.5)';
      ctx.fill();
      ctx.restore();
    }
    ell(ctx, -5, hy - 7, 3, 1.6, 'rgba(255,255,255,0.7)', -0.6);
    orbit(false);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    twinkles(
      ctx,
      m,
      [
        [-22, hy - 18],
        [20, hy - 20],
        [-16, hy + 16],
        [24, hy + 10],
      ],
      '#ffffff',
      3.5,
    );
    ctx.restore();
  });
}

const DRAWERS: Record<string, ((ctx: Ctx, m: Motion) => void) | undefined> = {
  puppy: (c, m) => drawQuad(c, DOG, m),
  kitten: (c, m) => drawQuad(c, CAT, m),
  bird: drawBird,
  frog: drawFrog,
  fox: (c, m) => drawQuad(c, FOX, m),
  raccoon: (c, m) => drawQuad(c, RACCOON, m),
  piggy: drawPiggy,
  robodog: drawRobodog,
  bat: drawBat,
  turtle: drawTurtle,
  ghost: drawGhost,
  dragon: drawDragon,
  ufo: drawUfo,
  unicorn: (c, m) => drawQuad(c, UNICORN, m),
  comet: drawComet,
};
