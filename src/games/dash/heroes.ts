/**
 * The hero runners of Street Dash (the expensive ones from 20.000 coins): own outfits, helmets,
 * armour, capes, tails, wings, auras and effects. Looks only, never changes the rules.
 * Everything is drawn in the runner box (feet at 0, head top at -100, head center at -88).
 * The more expensive, the more spectacular: tier 1 has an outfit and a small effect, tier 2 animated
 * parts and a special roll, tier 3 wings, a pulsing aura and particles everywhere, tier 4 (Papafrita,
 * 1.000.000) even more.
 */
import { rgba, shade } from '../../core/color';
import { hash } from '../../core/math';
import { drawCircle, drawGlow, fillRoundRect, roundRect } from '../../core/ui';
import type { Pose } from './runners';

/** What a hero part needs to know about the pose. */
export interface HeroFrame {
  front: boolean;
  pose: Pose;
  t: number;
  phase: number;
  /** Arms and legs swing (0 = standing still, 1 = running). */
  run: number;
  /** In the air (jump, jetpack, pogo stick): wings spread wide. */
  air: boolean;
}

type Part = (ctx: CanvasRenderingContext2D, f: HeroFrame) => void;

export interface HeroLook {
  /**
   * 1 = outfit and a small effect, 2 = animated parts and a special roll, 3 = wings, aura, particles,
   * 4 = the most expensive one: even more of everything (and more particles in the scene).
   */
  tier: 1 | 2 | 3 | 4;
  /** Main glow color (trail, roll sparks). */
  glow: string;
  /** Colors of the particles that fly off while running and rolling. */
  trail: readonly string[];
  /** Shape of the trail particles. */
  trailShape: 'spark' | 'circle' | 'square';
  /** Glow behind everything. */
  aura?: Part;
  /** Things on the back: capes, wings, tails, tanks (behind the body from the front, over the back from behind). */
  rear?: Part;
  /** Over the torso. */
  torso?: Part;
  /** Over the shoulders and arms (shoulder pads). */
  armor?: Part;
  /** Over the head: helmets, masks, crowns. */
  head?: Part;
  /** In front of everything: sparkles, orbiting things. */
  fx?: Part;
  /** Over the rolling ball. */
  roll?: Part;
}

// ---------------------------------------------------------------- body anchors

const HY = -88;
const HR = 14;
const TAU = Math.PI * 2;

function hsl(h: number, s = 100, l = 65, a = 1): string {
  return `hsla(${Math.round(((h % 360) + 360) % 360)},${s}%,${l}%,${a})`;
}

function additive(ctx: CanvasRenderingContext2D, draw: () => void): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  draw();
  ctx.restore();
}

function poly(ctx: CanvasRenderingContext2D, pts: ReadonlyArray<readonly [number, number]>, fill: string | CanvasGradient): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
}

function line(ctx: CanvasRenderingContext2D, color: string, width: number, pts: ReadonlyArray<readonly [number, number]>): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

/** A leaf / feather shape from (x, y) in direction angle. */
function leaf(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, len: number, width: number, fill: string | CanvasGradient): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -width, len, 0);
  ctx.quadraticCurveTo(len * 0.45, width, 0, 0);
  ctx.fill();
  ctx.restore();
}

/** A five-pointed star. */
function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, rot = 0): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

/** A four-pointed twinkle. */
function twinkle(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x, y, x + s, y);
  ctx.quadraticCurveTo(x, y, x, y + s);
  ctx.quadraticCurveTo(x, y, x - s, y);
  ctx.quadraticCurveTo(x, y, x, y - s);
  ctx.fill();
}

/** Small things rising around the body (deterministic, so the previews show them too). */
function rising(
  f: HeroFrame,
  n: number,
  seed: number,
  speed: number,
  width: number,
  draw: (x: number, y: number, k: number, i: number) => void,
): void {
  for (let i = 0; i < n; i++) {
    const k = (f.t * speed + hash(seed + i * 7.3)) % 1;
    const x = (hash(seed + i * 3.1) - 0.5) * width + Math.sin(f.t * 2 + i) * 4;
    const y = -8 - k * 96;
    draw(x, y, k, i);
  }
}

/** Pulsing round glow behind the body. */
function auraGlow(ctx: CanvasRenderingContext2D, f: HeroFrame, inner: string, outer: string, size: number, pulse: number): void {
  const cy = f.pose === 'roll' ? -24 : f.pose === 'fly' ? -30 : -52;
  const r = (f.pose === 'roll' ? size * 0.6 : size) * (1 + Math.sin(f.t * 4) * pulse);
  const g = ctx.createRadialGradient(0, cy, r * 0.12, 0, cy, r);
  g.addColorStop(0, inner);
  g.addColorStop(0.55, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  additive(ctx, () => {
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, cy, r * 0.82, r, 0, 0, TAU);
    ctx.fill();
  });
}

/** Light rays turning around the body. */
function auraRays(ctx: CanvasRenderingContext2D, f: HeroFrame, n: number, r0: number, r1: number, speed: number, color: (i: number) => string): void {
  const cy = f.pose === 'roll' ? -24 : f.pose === 'fly' ? -30 : -52;
  const s = f.pose === 'roll' ? 0.6 : 1;
  additive(ctx, () => {
    for (let i = 0; i < n; i++) {
      const a = f.t * speed + (i / n) * TAU;
      const len = r1 * s * (0.75 + 0.25 * Math.sin(f.t * 3 + i * 1.7));
      const w = 0.06 + 0.03 * Math.sin(f.t * 2 + i);
      const g = ctx.createLinearGradient(0, cy, Math.cos(a) * len, cy + Math.sin(a) * len);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.3, color(i));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - w) * r0 * s, cy + Math.sin(a - w) * r0 * s);
      ctx.lineTo(Math.cos(a) * len, cy + Math.sin(a) * len);
      ctx.lineTo(Math.cos(a + w) * r0 * s, cy + Math.sin(a + w) * r0 * s);
      ctx.closePath();
      ctx.fill();
    }
  });
}

/** Rings that grow out of the body and fade (radiation). */
function auraWaves(ctx: CanvasRenderingContext2D, f: HeroFrame, n: number, size: number, color: (k: number) => string): void {
  const cy = f.pose === 'roll' ? -24 : f.pose === 'fly' ? -30 : -52;
  const s = f.pose === 'roll' ? 0.6 : 1;
  additive(ctx, () => {
    for (let i = 0; i < n; i++) {
      const k = (f.t * 0.7 + i / n) % 1;
      ctx.strokeStyle = color(k);
      ctx.globalAlpha = (1 - k) * 0.8;
      ctx.lineWidth = 3 * (1 - k) + 0.8;
      // broken rings, so it never looks like the protective bubble
      ctx.setLineDash([7, 9]);
      ctx.lineDashOffset = -f.t * 30;
      ctx.beginPath();
      ctx.ellipse(0, cy, (20 + k * size) * 0.85 * s, (20 + k * size) * s, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  });
}

/** Wing flap angle: slow while running, wide in the air. */
function flapOf(f: HeroFrame, speed: number, amount: number): number {
  return Math.sin(f.t * speed) * amount * (f.air ? 1.6 : 1) + (f.air ? -0.25 : 0.05);
}

/** Where the wings sit: shoulder blades (lower and wider from behind). */
function wingRoot(f: HeroFrame): [number, number] {
  return f.front ? [7, -68] : [6, -70];
}

interface FeatherWingStyle {
  span: number;
  feathers: number;
  /** Fill of feather i (0..feathers-1: long flight feathers, then the short cover feathers). */
  fill: (i: number, side: number) => string | CanvasGradient;
  /** Color of the wing arm along the top edge. */
  arm: string;
  edge?: string;
  glow?: string;
  width?: number;
  /** Turns the whole wing downwards (radians), for a second, lower pair. */
  tilt?: number;
}

/** Point on the wing arm (0 = shoulder blade, 1 = wing tip). */
function wingArm(span: number, k: number): [number, number] {
  // shoulder -> wrist (up and out) -> tip (further out, a little lower)
  if (k < 0.45) {
    const q = k / 0.45;
    return [span * 0.42 * q, -span * 0.5 * q];
  }
  const q = (k - 0.45) / 0.55;
  return [span * (0.42 + 0.56 * q), -span * (0.5 - 0.1 * q)];
}

/**
 * A feathered wing on both sides: an arm going up and out from the shoulder blade, long flight
 * feathers hanging from it (longest at the tip), short cover feathers over their roots.
 */
function featherWings(ctx: CanvasRenderingContext2D, f: HeroFrame, flap: number, st: FeatherWingStyle): void {
  const [rx, ry] = wingRoot(f);
  const n = st.feathers;
  const w = st.width ?? 5;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * rx, ry);
    ctx.rotate(side * (flap + (st.tilt ?? 0)));
    ctx.scale(side, 1);
    if (st.glow) drawGlow(ctx, st.span * 0.5, -st.span * 0.15, st.span * 0.8, st.glow);
    // flight feathers
    for (let i = 0; i < n; i++) {
      const k = 0.08 + (i / (n - 1)) * 0.92;
      const [x, y] = wingArm(st.span, k);
      const angle = 1.85 - 1.45 * k;
      const len = st.span * (0.34 + 0.5 * k);
      leaf(ctx, x, y, angle, len, w * (0.8 + 0.4 * k), st.fill(i, side));
    }
    // cover feathers
    for (let i = 0; i < n; i++) {
      const k = (i / (n - 1)) * 0.85;
      const [x, y] = wingArm(st.span, k);
      leaf(ctx, x, y, 1.7 - 1.3 * k, st.span * (0.2 + 0.16 * k), w * 1.15, st.fill(n + i, side));
    }
    // the arm along the top edge
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= 8; i++) pts.push(wingArm(st.span, i / 8));
    line(ctx, st.arm, w * 0.9, pts);
    if (st.edge) line(ctx, st.edge, 1.2, pts);
    ctx.restore();
  }
}

/** A cape from the shoulders, waving in the wind. */
function cape(
  ctx: CanvasRenderingContext2D,
  f: HeroFrame,
  o: { top: string; bottom: string; trim: string; length: number; width: number; stars?: string; inner?: string },
): void {
  const w = Math.sin(f.t * 6 + f.phase * 0.5);
  const w2 = Math.sin(f.t * 7.3 + 1);
  const bottom = -80 + o.length;
  const hw = o.width;
  const g = ctx.createLinearGradient(0, -82, 0, bottom);
  g.addColorStop(0, o.top);
  g.addColorStop(1, o.bottom);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-15, -81);
  ctx.lineTo(15, -81);
  ctx.quadraticCurveTo(hw + 4 + w * 3, (-81 + bottom) / 2, hw + w * 6, bottom + w2 * 3);
  const steps = 5;
  for (let i = 1; i <= steps; i++) {
    const x = hw + w * 6 - ((2 * hw) * i) / steps;
    const y = bottom + Math.sin(f.t * 8 + i * 1.3) * 3 + (i % 2 === 0 ? 0 : 4);
    ctx.lineTo(x, y);
  }
  ctx.quadraticCurveTo(-hw - 4 + w * 3, (-81 + bottom) / 2, -15, -81);
  ctx.closePath();
  ctx.fill();
  if (o.stars) {
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 18; i++) {
      const x = (hash(i * 1.7) - 0.5) * hw * 2;
      const y = -78 + hash(i * 2.9 + 1) * o.length;
      const tw = 0.5 + 0.5 * Math.sin(f.t * 3 + i * 2.1);
      drawCircle(ctx, x + w * 2 * ((y + 80) / o.length), y, 0.8 + tw * 1.1, rgba(o.stars, 0.4 + tw * 0.6));
    }
    if (o.inner) drawGlow(ctx, w * 4, -80 + o.length * 0.55, hw * 0.9, o.inner);
    ctx.restore();
  }
  ctx.strokeStyle = o.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  fillRoundRect(ctx, -16, -83, 32, 5, 2.5, o.trim);
}

/** A segmented tail from the hips, swinging from side to side. */
function tail(
  ctx: CanvasRenderingContext2D,
  f: HeroFrame,
  o: { color: string; belly: string; spikes?: string; length: number; tip?: string; width: number },
): void {
  const n = 9;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const sway = Math.sin(f.t * 5 + f.phase * 0.5 - k * 2.2) * 16 * k;
    // from behind the tail hangs down towards us and curls sideways; from the front it shows beside the legs
    const x = (f.front ? 14 + k * o.length * 0.5 : sway) + (f.front ? sway * 0.6 : 0);
    const y = -46 + k * (f.front ? 30 : 44) - Math.sin(k * Math.PI) * (f.front ? 12 : 2);
    pts.push([x, y]);
  }
  for (let i = 0; i < n; i++) {
    const k = i / n;
    const wdt = o.width * (1 - k * 0.75);
    line(ctx, o.color, wdt, [pts[i], pts[i + 1]]);
    if (o.spikes && i % 2 === 0) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const nx = -(y1 - y0);
      const ny = x1 - x0;
      const l = Math.hypot(nx, ny) || 1;
      const s = wdt * 0.9;
      poly(ctx, [
        [x0, y0],
        [x0 + (nx / l) * s + (x1 - x0) * 0.2, y0 + (ny / l) * s + (y1 - y0) * 0.2],
        [x1, y1],
      ], o.spikes);
    }
  }
  line(ctx, o.belly, o.width * 0.3, pts.slice(0, n));
  if (o.tip) {
    const [x, y] = pts[n];
    const [px, py] = pts[n - 1];
    const a = Math.atan2(y - py, x - px);
    leaf(ctx, x - Math.cos(a) * 2, y - Math.sin(a) * 2, a, 12, 5, o.tip);
  }
}

/** Glowing eyes (front only). */
function glowEyes(ctx: CanvasRenderingContext2D, f: HeroFrame, color: string, y = HY + 1, gap = 5, size = 2.6): void {
  if (!f.front) return;
  additive(ctx, () => {
    for (const side of [-1, 1]) {
      drawGlow(ctx, side * gap, y, size * 3.5, rgba(color, 0.8));
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(side * gap, y, size * 1.1, size * 0.7, 0, 0, TAU);
      ctx.fill();
      drawCircle(ctx, side * gap, y, size * 0.4, '#ffffff');
    }
  });
}

/** An energy ring around the rolling ball. */
function rollRing(ctx: CanvasRenderingContext2D, f: HeroFrame, color: string, r: number, width: number, tilt = 0.35): void {
  const spin = f.t * 9;
  additive(ctx, () => {
    drawGlow(ctx, 0, -24, r * 1.25, rgba(color, 0.35));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(0, -24, r, r * tilt, 0, spin % TAU, (spin % TAU) + Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = width * 0.35;
    ctx.stroke();
  });
}

/** Sparks spraying off the ball, drawn as short streaks (the scene adds real particles on top). */
function rollSparks(ctx: CanvasRenderingContext2D, f: HeroFrame, n: number, colors: readonly string[]): void {
  additive(ctx, () => {
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const k = (f.t * 2.4 + hash(i * 5.7)) % 1;
      const a = Math.PI * (0.15 + 0.7 * hash(i * 2.3)) ;
      const d = 18 + k * 40;
      const x = Math.cos(a) * d * (hash(i) < 0.5 ? -1 : 1);
      const y = -6 + Math.sin(a) * d * 0.35 - k * 6;
      ctx.strokeStyle = colors[i % colors.length];
      ctx.globalAlpha = 1 - k;
      ctx.lineWidth = 2.2 * (1 - k) + 0.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x * 0.82, y - 2);
      ctx.stroke();
    }
  });
}

// ---------------------------------------------------------------- 1. Blitz-Bea: courier with a lightning helmet

const bea: HeroLook = {
  tier: 1,
  glow: '#ffee58',
  trail: ['#ffee58', '#ffffff', '#4fc3f7'],
  trailShape: 'spark',
  torso: (ctx, f) => {
    // a blue lightning bolt across the racing suit
    poly(ctx, [
      [-15, -76],
      [-2, -76],
      [-7, -64],
      [8, -64],
      [-6, -46],
      [-3, -59],
      [-15, -59],
    ], '#1565c0');
    additive(ctx, () => line(ctx, 'rgba(255,238,88,0.7)', 1.2, [[-14, -75], [-3, -75], [-8, -63], [7, -63]]));
    if (!f.front) fillRoundRect(ctx, -12, -80, 24, 5, 2.5, '#0d47a1');
  },
  armor: (ctx) => {
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#1e88e5';
      ctx.beginPath();
      ctx.ellipse(side * 16, -75, 7, 5, side * 0.3, 0, TAU);
      ctx.fill();
      drawCircle(ctx, side * 17, -76, 2, '#fff59d');
    }
  },
  head: (ctx, f) => {
    // an aero helmet with a fin and a lightning stripe
    const g = ctx.createLinearGradient(-16, HY - 16, 16, HY + 8);
    g.addColorStop(0, '#e3f2fd');
    g.addColorStop(1, '#90a4ae');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, HY - 1, HR + 3, Math.PI * 0.92, Math.PI * 2.08);
    ctx.quadraticCurveTo(HR + 4, HY + 9, HR - 2, HY + 9);
    ctx.lineTo(-HR + 2, HY + 9);
    ctx.quadraticCurveTo(-HR - 4, HY + 9, -HR - 3, HY + 2);
    ctx.closePath();
    ctx.fill();
    // fin
    poly(ctx, [
      [-3, HY - HR - 2],
      [0, HY - HR - 14],
      [6, HY - HR - 12],
      [4, HY - HR + 1],
    ], '#fdd835');
    // stripe with a bolt
    poly(ctx, [
      [-3, HY - HR - 3],
      [3, HY - HR - 3],
      [1, HY - 6],
      [5, HY - 6],
      [-2, HY + 6],
      [0, HY - 2],
      [-4, HY - 2],
    ], '#1e88e5');
    if (f.front) {
      const vg = ctx.createLinearGradient(0, HY - 6, 0, HY + 5);
      vg.addColorStop(0, '#0d2b4a');
      vg.addColorStop(1, '#26c6da');
      fillRoundRect(ctx, -HR, HY - 5, HR * 2, 9, 4.5, vg);
      additive(ctx, () => fillRoundRect(ctx, -HR + 3, HY - 4, 7, 2, 1, 'rgba(255,255,255,0.7)'));
    } else {
      // ponytail sticking out of the helmet
      const sway = Math.sin(f.phase) * 4;
      ctx.fillStyle = '#fff176';
      ctx.beginPath();
      ctx.moveTo(-4, HY + 7);
      ctx.quadraticCurveTo(-5 + sway, HY + 18, sway * 1.6, HY + 24);
      ctx.quadraticCurveTo(5 + sway, HY + 18, 4, HY + 7);
      ctx.fill();
    }
  },
  fx: (ctx, f) => {
    // small lightning crackles at the feet
    additive(ctx, () => {
      for (let i = 0; i < 2; i++) {
        if (Math.sin(f.t * 17 + i * 3) < 0.2) continue;
        const side = i === 0 ? -1 : 1;
        const x0 = side * 10;
        const pts: Array<[number, number]> = [];
        for (let k = 0; k < 5; k++) pts.push([x0 + side * k * 4 + (hash(Math.floor(f.t * 20) + k + i * 9) - 0.5) * 6, -4 - k * 7]);
        line(ctx, 'rgba(255,245,157,0.9)', 1.6, pts);
      }
    });
  },
  roll: (ctx, f) => rollRing(ctx, f, '#ffee58', 30, 3),
};

// ---------------------------------------------------------------- 2. Korallen-Kai: reef diver

const kai: HeroLook = {
  tier: 1,
  glow: '#4df0d0',
  trail: ['rgba(180,250,255,0.85)', 'rgba(120,230,255,0.7)'],
  trailShape: 'circle',
  rear: (ctx, f) => {
    // air tank on the back
    if (f.front) return;
    const g = ctx.createLinearGradient(-9, 0, 9, 0);
    g.addColorStop(0, '#ffd54f');
    g.addColorStop(0.5, '#fff59d');
    g.addColorStop(1, '#f9a825');
    fillRoundRect(ctx, -9, -80, 18, 32, 8, g);
    fillRoundRect(ctx, -4, -85, 8, 6, 2, '#90a4ae');
    drawCircle(ctx, 0, -86, 3, '#ff7043');
    line(ctx, '#37474f', 2.5, [[-9, -70], [9, -70]]);
    line(ctx, '#37474f', 2.5, [[-9, -56], [9, -56]]);
  },
  torso: (ctx, f) => {
    // fish-scale pattern and a coral belt
    ctx.strokeStyle = 'rgba(128,255,234,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let row = 0; row < 3; row++) {
      for (let c = 0; c < 4; c++) {
        const x = -11 + c * 7 + (row % 2) * 3.5;
        const y = -72 + row * 8;
        ctx.moveTo(x + 3.5, y);
        ctx.arc(x, y, 3.5, 0, Math.PI);
      }
    }
    ctx.stroke();
    fillRoundRect(ctx, -15.5, -49, 31, 5, 2.5, '#ff7f6e');
    if (f.front) {
      line(ctx, '#37474f', 3, [[-10, -79], [-11, -54]]);
      line(ctx, '#37474f', 3, [[10, -79], [11, -54]]);
    }
  },
  head: (ctx, f) => {
    // coral branches in the hair
    for (const side of [-1, 1]) {
      line(ctx, '#ff6f61', 2.4, [
        [side * 8, HY - 11],
        [side * 12, HY - 19],
        [side * 15, HY - 23],
      ]);
      line(ctx, '#ff6f61', 2, [
        [side * 12, HY - 19],
        [side * 9, HY - 25],
      ]);
      drawCircle(ctx, side * 15, HY - 23, 1.8, '#ffab91');
      drawCircle(ctx, side * 9, HY - 25, 1.6, '#ffab91');
    }
    if (f.front) {
      // big diving mask
      fillRoundRect(ctx, -HR - 1, HY - 7, 2 * HR + 2, 13, 6, '#ff7043');
      const g = ctx.createLinearGradient(-10, HY - 6, 10, HY + 5);
      g.addColorStop(0, 'rgba(178,235,242,0.85)');
      g.addColorStop(1, 'rgba(0,151,167,0.75)');
      fillRoundRect(ctx, -HR + 1, HY - 5, 2 * HR - 2, 9, 4.5, g);
      drawCircle(ctx, -5, HY, 1.7, '#1a1a2e');
      drawCircle(ctx, 5, HY, 1.7, '#1a1a2e');
      additive(ctx, () => fillRoundRect(ctx, -10, HY - 4, 6, 1.8, 0.9, 'rgba(255,255,255,0.8)'));
    } else {
      fillRoundRect(ctx, -HR - 1, HY - 4, 2 * HR + 2, 5, 2.5, '#ff7043');
    }
    // snorkel
    line(ctx, '#ff7043', 4, [
      [HR, HY + 2],
      [HR + 4, HY - 6],
      [HR + 4, HY - 22],
    ]);
    fillRoundRect(ctx, HR + 1, HY - 26, 6, 6, 2, '#26c6da');
  },
  fx: (ctx, f) => {
    rising(f, 6, 11, 0.45, 50, (x, y, k) => {
      ctx.strokeStyle = `rgba(200,250,255,${(1 - k) * 0.8})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + k * 3, 0, TAU);
      ctx.stroke();
    });
  },
  roll: (ctx, f) => {
    rollRing(ctx, f, '#4df0d0', 30, 3, 0.5);
    rising({ ...f, t: f.t * 2 }, 5, 4, 0.8, 50, (x, _y, k) => {
      ctx.strokeStyle = `rgba(200,250,255,${1 - k})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, -10 - k * 30, 2 + k * 3, 0, TAU);
      ctx.stroke();
    });
  },
};

// ---------------------------------------------------------------- 3. Sandsturm-Sami: desert wanderer

const sami: HeroLook = {
  tier: 1,
  glow: '#ffb74d',
  trail: ['rgba(224,192,144,0.75)', 'rgba(200,160,110,0.6)', 'rgba(255,213,150,0.7)'],
  trailShape: 'circle',
  rear: (ctx, f) => {
    // long scarf blowing behind
    const w = Math.sin(f.t * 8);
    const g = ctx.createLinearGradient(0, -80, 40, -40);
    g.addColorStop(0, '#ff7043');
    g.addColorStop(1, '#bf360c');
    ctx.fillStyle = g;
    ctx.beginPath();
    const dir = f.front ? -1 : 1;
    ctx.moveTo(dir * 4, -82);
    ctx.bezierCurveTo(dir * 18, -78 + w * 4, dir * 30, -70 - w * 6, dir * 46, -64 + w * 8);
    ctx.lineTo(dir * 44, -58 + w * 8);
    ctx.bezierCurveTo(dir * 28, -62 - w * 5, dir * 16, -70 + w * 3, dir * 2, -74);
    ctx.closePath();
    ctx.fill();
    // fringe at the end
    line(ctx, '#ffab91', 1.2, [[dir * 46, -64 + w * 8], [dir * 50, -61 + w * 9]]);
    line(ctx, '#ffab91', 1.2, [[dir * 45, -60 + w * 8], [dir * 49, -56 + w * 9]]);
  },
  torso: (ctx, f) => {
    // a poncho over the shoulders with a fringe
    const sway = Math.sin(f.phase) * 2;
    const g = ctx.createLinearGradient(0, -82, 0, -50);
    g.addColorStop(0, '#d7b98e');
    g.addColorStop(1, '#a1835a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, -82);
    ctx.lineTo(12, -82);
    ctx.lineTo(23 + sway, -58);
    ctx.lineTo(-23 + sway, -58);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6d4c2f';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = -21; x <= 21; x += 3.5) {
      ctx.moveTo(x + sway, -58);
      ctx.lineTo(x + sway + 0.5, -54);
    }
    ctx.stroke();
    // woven stripes
    line(ctx, '#e65100', 2, [[-18 + sway, -64], [18 + sway, -64]]);
    line(ctx, '#3e2723', 1.2, [[-16 + sway, -67], [16 + sway, -67]]);
    if (f.front) drawCircle(ctx, 0, -79, 2.6, '#ffd54f');
  },
  head: (ctx, f) => {
    // head wrap
    const c = '#e8d3a8';
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(0, HY - 1, HR + 2.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(HR + 2, HY + 2);
    ctx.lineTo(-HR - 2, HY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = shade(c, -0.22);
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, HY + 4 + i * 2, HR + 1, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
    // goggles on the forehead
    for (const side of [-1, 1]) {
      drawCircle(ctx, side * 6, HY - 9, 4.2, '#5d4037');
      drawCircle(ctx, side * 6, HY - 9, 3, f.front ? '#ffb300' : '#795548');
      if (f.front) drawCircle(ctx, side * 6 - 1, HY - 10, 1, '#fff8e1');
    }
    line(ctx, '#5d4037', 1.6, [[-HR - 2, HY - 9], [HR + 2, HY - 9]]);
    if (f.front) {
      // face cloth up to the eyes
      ctx.fillStyle = '#c9a66b';
      ctx.beginPath();
      ctx.moveTo(-HR, HY + 2);
      ctx.quadraticCurveTo(0, HY - 1, HR, HY + 2);
      ctx.lineTo(HR - 2, HY + 12);
      ctx.quadraticCurveTo(0, HY + 17, -HR + 2, HY + 12);
      ctx.closePath();
      ctx.fill();
      line(ctx, '#a1835a', 1, [[-8, HY + 6], [8, HY + 6]]);
    } else {
      // knot with two hanging ends
      const w = Math.sin(f.t * 9) * 3;
      drawCircle(ctx, 0, HY + 4, 4, shade(c, -0.1));
      line(ctx, shade(c, -0.15), 3.5, [[0, HY + 5], [-3 + w, HY + 14], [-5 + w * 1.5, HY + 20]]);
      line(ctx, shade(c, -0.15), 3.5, [[1, HY + 5], [4 - w, HY + 13], [6 - w * 1.5, HY + 19]]);
    }
  },
  fx: (ctx, f) => {
    // swirling sand at the feet
    for (let i = 0; i < 10; i++) {
      const a = f.t * 3 + i * 0.63;
      const x = Math.cos(a) * (18 + (i % 3) * 5);
      const y = -6 + Math.sin(a) * 4 - (i % 4) * 3;
      drawCircle(ctx, x, y, 1.1, `rgba(230,200,150,${0.4 + 0.4 * Math.sin(a * 2)})`);
    }
  },
  roll: (ctx, f) => {
    // a little sand storm around the ball
    for (let i = 0; i < 16; i++) {
      const a = f.t * 7 + i * 0.4;
      drawCircle(ctx, Math.cos(a) * (28 + (i % 3) * 4), -24 + Math.sin(a) * 12, 1.4, `rgba(230,200,150,${0.5 + 0.3 * Math.sin(i)})`);
    }
  },
};

// ---------------------------------------------------------------- 4. Frostbyte: ice robot

function iceCrystal(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, angle: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const g = ctx.createLinearGradient(0, 0, 0, -h);
  g.addColorStop(0, 'rgba(128,222,234,0.95)');
  g.addColorStop(1, 'rgba(230,252,255,0.95)');
  poly(ctx, [
    [-h * 0.22, 0],
    [-h * 0.18, -h * 0.7],
    [0, -h],
    [h * 0.18, -h * 0.7],
    [h * 0.22, 0],
  ], g);
  line(ctx, 'rgba(255,255,255,0.9)', 0.8, [[0, -h * 0.95], [-h * 0.05, -h * 0.1]]);
  ctx.restore();
}

const frostbyte: HeroLook = {
  tier: 2,
  glow: '#80e8ff',
  trail: ['#e0f7ff', '#80e8ff', '#ffffff'],
  trailShape: 'spark',
  aura: (ctx, f) => auraGlow(ctx, f, 'rgba(128,232,255,0.35)', 'rgba(64,196,255,0.12)', 62, 0.05),
  rear: (ctx, f) => {
    if (f.front) return;
    // reactor pack on the back
    fillRoundRect(ctx, -11, -80, 22, 26, 5, '#90a4ae');
    fillRoundRect(ctx, -9, -78, 18, 22, 4, '#cfd8dc');
    const pulse = 0.6 + 0.4 * Math.sin(f.t * 5);
    additive(ctx, () => {
      for (let i = 0; i < 3; i++) fillRoundRect(ctx, -7, -75 + i * 6, 14, 2.4, 1.2, `rgba(128,232,255,${pulse})`);
      drawGlow(ctx, 0, -67, 16, `rgba(128,232,255,${0.4 * pulse})`);
    });
  },
  torso: (ctx, f) => {
    // armour plates and seams
    fillRoundRect(ctx, -16, -79, 32, 8, 3, '#eceff1');
    line(ctx, '#78909c', 1, [[-15, -62], [15, -62]]);
    line(ctx, '#78909c', 1, [[-13, -52], [13, -52]]);
    if (f.front) {
      // glowing core in the chest
      const pulse = 0.7 + 0.3 * Math.sin(f.t * 6);
      drawCircle(ctx, 0, -66, 7, '#37474f');
      additive(ctx, () => {
        drawGlow(ctx, 0, -66, 16 * pulse, 'rgba(128,232,255,0.7)');
        drawCircle(ctx, 0, -66, 5, `rgba(178,245,255,${pulse})`);
        drawCircle(ctx, 0, -66, 2.2, '#ffffff');
      });
    }
  },
  armor: (ctx) => {
    for (const side of [-1, 1]) {
      fillRoundRect(ctx, side * 16 - 7, -80, 14, 10, 4, '#b0bec5');
      fillRoundRect(ctx, side * 16 - 6, -80, 12, 4, 2, '#eceff1');
      iceCrystal(ctx, side * 17, -79, 11, side * 0.5);
      iceCrystal(ctx, side * 13, -79, 7, side * 0.15);
    }
  },
  head: (ctx, f) => {
    // boxy chrome head
    const g = ctx.createLinearGradient(-16, HY - 16, 16, HY + 14);
    g.addColorStop(0, '#f5f9fc');
    g.addColorStop(0.5, '#b0c4d4');
    g.addColorStop(1, '#78909c');
    fillRoundRect(ctx, -HR - 3, HY - HR - 2, 2 * HR + 6, 2 * HR + 4, 7, g);
    fillRoundRect(ctx, -HR - 5, HY - 3, 4, 9, 2, '#546e7a');
    fillRoundRect(ctx, HR + 1, HY - 3, 4, 9, 2, '#546e7a');
    // ice crystal crown
    iceCrystal(ctx, -7, HY - HR - 1, 9, -0.35);
    iceCrystal(ctx, 0, HY - HR - 1, 14, 0);
    iceCrystal(ctx, 7, HY - HR - 1, 9, 0.35);
    if (f.front) {
      fillRoundRect(ctx, -HR, HY - 5, 2 * HR, 10, 5, '#0b1620');
      const scan = Math.sin(f.t * 2.6) * (HR - 6);
      additive(ctx, () => {
        drawGlow(ctx, scan, HY, 14, 'rgba(128,232,255,0.8)');
        fillRoundRect(ctx, scan - 6, HY - 2.5, 12, 5, 2.5, '#9ff3ff');
        fillRoundRect(ctx, scan - 2, HY - 1, 4, 2, 1, '#ffffff');
      });
      fillRoundRect(ctx, -6, HY + 8, 12, 2.5, 1.2, '#546e7a');
    } else {
      // cooling vents with a glow
      const pulse = 0.5 + 0.5 * Math.sin(f.t * 4);
      for (let i = 0; i < 4; i++) fillRoundRect(ctx, -9, HY - 6 + i * 4, 18, 2, 1, '#455a64');
      additive(ctx, () => drawGlow(ctx, 0, HY, 14, `rgba(128,232,255,${0.3 * pulse})`));
    }
  },
  fx: (ctx, f) => {
    rising(f, 6, 3, 0.35, 60, (x, y, k) => twinkle(ctx, x, y, 2.6 * Math.sin(k * Math.PI) + 0.4, 'rgba(225,250,255,0.9)'));
  },
  roll: (ctx, f) => {
    // ice shards circling the ball
    rollRing(ctx, f, '#80e8ff', 32, 2.5);
    for (let i = 0; i < 6; i++) {
      const a = f.t * 6 + (i * TAU) / 6;
      iceCrystal(ctx, Math.cos(a) * 33, -24 + Math.sin(a) * 12, 9, a + Math.PI / 2);
    }
  },
};

// ---------------------------------------------------------------- 5. Magma-Mo: lava golem

function lavaCracks(ctx: CanvasRenderingContext2D, f: HeroFrame, pts: ReadonlyArray<ReadonlyArray<readonly [number, number]>>): void {
  const pulse = 0.65 + 0.35 * Math.sin(f.t * 5);
  additive(ctx, () => {
    for (const p of pts) {
      line(ctx, `rgba(255,120,20,${0.5 * pulse})`, 4.5, p);
      line(ctx, `rgba(255,214,90,${pulse})`, 1.6, p);
    }
  });
}

const magma: HeroLook = {
  tier: 2,
  glow: '#ff7a1a',
  trail: ['#ff9100', '#ffd54f', '#ff3d00'],
  trailShape: 'spark',
  aura: (ctx, f) => auraGlow(ctx, f, 'rgba(255,120,20,0.4)', 'rgba(255,60,0,0.14)', 64, 0.07),
  torso: (ctx, f) => {
    lavaCracks(ctx, f, [
      [[-10, -78], [-5, -68], [-9, -58], [-4, -48]],
      [[9, -77], [4, -66], [10, -56]],
      [[-5, -68], [4, -66]],
    ]);
    if (f.front) {
      additive(ctx, () => {
        drawGlow(ctx, 0, -62, 12 + Math.sin(f.t * 5) * 2, 'rgba(255,170,40,0.8)');
      });
    }
  },
  armor: (ctx, f) => {
    // boulder shoulders
    for (const side of [-1, 1]) {
      poly(ctx, [
        [side * 9, -82],
        [side * 18, -86],
        [side * 26, -80],
        [side * 27, -70],
        [side * 18, -66],
        [side * 10, -70],
      ], '#3e2723');
      poly(ctx, [
        [side * 12, -81],
        [side * 18, -84],
        [side * 23, -80],
        [side * 18, -77],
      ], '#5d4037');
      lavaCracks(ctx, f, [[[side * 14, -78], [side * 19, -74], [side * 24, -76]]]);
    }
  },
  head: (ctx, f) => {
    // rock head, obsidian horns
    poly(ctx, [
      [-HR - 2, HY + 4],
      [-HR - 3, HY - 6],
      [-9, HY - HR - 3],
      [2, HY - HR - 4],
      [HR + 1, HY - 9],
      [HR + 3, HY + 3],
      [8, HY + 12],
      [-8, HY + 12],
    ], '#4e342e');
    poly(ctx, [
      [-9, HY - HR - 2],
      [2, HY - HR - 3],
      [8, HY - 10],
      [-4, HY - 8],
    ], '#6d4c41');
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#1a1214';
      ctx.beginPath();
      ctx.moveTo(side * 7, HY - HR + 1);
      ctx.quadraticCurveTo(side * 22, HY - HR - 2, side * 20, HY - HR - 18);
      ctx.quadraticCurveTo(side * 16, HY - HR - 6, side * 2, HY - HR + 2);
      ctx.closePath();
      ctx.fill();
      additive(ctx, () => line(ctx, 'rgba(255,120,30,0.6)', 1.2, [[side * 9, HY - HR], [side * 18, HY - HR - 5], [side * 20, HY - HR - 15]]));
    }
    lavaCracks(ctx, f, f.front ? [[[-3, HY - 14], [0, HY - 9], [-2, HY - 6]]] : [[[-6, HY - 10], [-1, HY - 3], [-4, HY + 6]], [[6, HY - 8], [3, HY + 2]]]);
    if (f.front) {
      ctx.fillStyle = '#1a1214';
      ctx.fillRect(-10, HY - 2, 20, 6);
      glowEyes(ctx, f, '#ffb300', HY + 1, 5, 2.4);
      // a glowing mouth
      additive(ctx, () => fillRoundRect(ctx, -5, HY + 7, 10, 2.4, 1.2, 'rgba(255,140,30,0.9)'));
    }
  },
  fx: (ctx, f) => {
    rising(f, 7, 5, 0.6, 46, (x, y, k) => {
      drawCircle(ctx, x, y, 1.6 * (1 - k) + 0.4, `rgba(255,${150 + Math.round(80 * (1 - k))},40,${1 - k})`);
    });
    // a lava drip falling from the hands
    const k = (f.t * 1.4) % 1;
    drawCircle(ctx, 20, -48 + k * 46, 1.8 * (1 - k * 0.5), `rgba(255,140,20,${1 - k})`);
  },
  roll: (ctx, f) => {
    // a ring of flames around the ball
    additive(ctx, () => {
      drawGlow(ctx, 0, -24, 46, 'rgba(255,110,20,0.45)');
      for (let i = 0; i < 12; i++) {
        const a = f.t * 8 + (i * TAU) / 12;
        const flick = 10 + Math.sin(f.t * 20 + i * 2) * 4;
        leaf(ctx, Math.cos(a) * 24, -24 + Math.sin(a) * 24, a, flick, 4, i % 2 === 0 ? 'rgba(255,145,0,0.9)' : 'rgba(255,214,79,0.9)');
      }
    });
  },
};

// ---------------------------------------------------------------- 6. Nebula: cosmic mage

const nebula: HeroLook = {
  tier: 2,
  glow: '#c48bff',
  trail: ['#c48bff', '#ea80fc', '#8c9eff', '#ffffff'],
  trailShape: 'spark',
  aura: (ctx, f) => auraGlow(ctx, f, 'rgba(180,120,255,0.38)', 'rgba(120,60,255,0.14)', 68, 0.06),
  rear: (ctx, f) =>
    cape(ctx, f, { top: '#2a1660', bottom: '#0b0620', trim: '#b388ff', length: f.front ? 78 : 74, width: f.front ? 26 : 22, stars: '#e1d4ff', inner: 'rgba(234,128,252,0.35)' }),
  torso: (ctx, f) => {
    if (!f.front) return;
    additive(ctx, () => {
      const p = 0.7 + 0.3 * Math.sin(f.t * 3);
      drawGlow(ctx, 0, -64, 12, `rgba(200,150,255,${0.7 * p})`);
      star(ctx, 0, -64, 6, `rgba(234,200,255,${p})`, f.t * 0.6);
    });
    line(ctx, '#b388ff', 1.5, [[-15, -50], [15, -50]]);
  },
  head: (ctx, f) => {
    // a deep hood; the face lies in the dark, only the eyes shine
    ctx.fillStyle = '#2a1660';
    ctx.beginPath();
    ctx.arc(0, HY, HR + 4, Math.PI * 0.9, Math.PI * 2.1);
    ctx.quadraticCurveTo(HR + 6, HY + 12, HR - 1, HY + 12);
    ctx.lineTo(-HR + 1, HY + 12);
    ctx.quadraticCurveTo(-HR - 6, HY + 12, -HR - 4, HY + 4);
    ctx.closePath();
    ctx.fill();
    // the hood's tip falls back
    ctx.beginPath();
    ctx.moveTo(-6, HY - HR - 3);
    ctx.quadraticCurveTo(6, HY - HR - 12, 16 + Math.sin(f.t * 3) * 2, HY - HR - 6);
    ctx.quadraticCurveTo(10, HY - HR - 2, 6, HY - HR - 2);
    ctx.fill();
    ctx.strokeStyle = '#b388ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, HY + 2, HR - 1, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    if (f.front) {
      drawCircle(ctx, 0, HY + 3, HR - 3, '#0b0620');
      glowEyes(ctx, f, '#ea80fc', HY + 2, 5, 2.3);
    }
    // three little stars circling over the head
    additive(ctx, () => {
      for (let i = 0; i < 3; i++) {
        const a = f.t * 2 + (i * TAU) / 3;
        const x = Math.cos(a) * 15;
        const y = HY - HR - 10 + Math.sin(a) * 4;
        drawGlow(ctx, x, y, 7, 'rgba(234,128,252,0.6)');
        star(ctx, x, y, 3.2, '#fff3ff', a);
      }
    });
  },
  fx: (ctx, f) => {
    additive(ctx, () => {
      rising(f, 7, 21, 0.3, 64, (x, y, k) => twinkle(ctx, x, y, 3 * Math.sin(k * Math.PI) + 0.3, k < 0.5 ? '#f3e5ff' : '#ea80fc'));
      // a small moon orbiting
      const a = f.t * 1.6;
      const x = Math.cos(a) * 32;
      const y = -54 + Math.sin(a) * 10;
      drawGlow(ctx, x, y, 9, 'rgba(200,170,255,0.5)');
      drawCircle(ctx, x, y, 3.4, '#e1d4ff');
    });
  },
  roll: (ctx, f) => {
    // a galaxy swirl around the ball
    additive(ctx, () => {
      drawGlow(ctx, 0, -24, 44, 'rgba(160,100,255,0.4)');
      for (let arm = 0; arm < 3; arm++) {
        for (let i = 0; i < 9; i++) {
          const k = i / 9;
          const a = f.t * 6 + arm * (TAU / 3) + k * 2.6;
          const r = 14 + k * 22;
          drawCircle(ctx, Math.cos(a) * r, -24 + Math.sin(a) * r * 0.55, 2.4 * (1 - k) + 0.6, arm === 0 ? '#ea80fc' : arm === 1 ? '#b388ff' : '#ffffff');
        }
      }
    });
  },
};

// ---------------------------------------------------------------- 7. Phönix-Pia: fire bird

function flameFill(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, 'rgba(255,245,157,0.95)');
  g.addColorStop(0.4, 'rgba(255,152,0,0.9)');
  g.addColorStop(1, 'rgba(221,44,0,0.15)');
  return g;
}

const pia: HeroLook = {
  tier: 2,
  glow: '#ff8a3d',
  trail: ['#ffd54f', '#ff9100', '#ff3d00'],
  trailShape: 'spark',
  aura: (ctx, f) => auraGlow(ctx, f, 'rgba(255,150,40,0.42)', 'rgba(255,60,0,0.16)', 70, 0.08),
  rear: (ctx, f) => {
    // flame wings and tail feathers
    const flap = flapOf(f, 6, 0.22);
    featherWings(ctx, f, flap, {
      span: 42,
      feathers: 7,
      width: 5,
      arm: '#ffb300',
      edge: 'rgba(255,245,157,0.9)',
      fill: (i) => {
        if (i >= 7) return '#ffca28';
        const flick = Math.round(Math.sin(f.t * 18 + i * 1.9) * 30);
        return i % 2 === 0 ? `rgb(255,${110 + flick},0)` : `rgb(244,${70 + flick},20)`;
      },
      glow: 'rgba(255,120,0,0.35)',
    });
    additive(ctx, () => {
      for (let i = -1; i <= 1; i++) {
        const sway = Math.sin(f.t * 6 + i) * 6;
        const x0 = i * 5;
        const y0 = -46;
        leaf(ctx, x0, y0, Math.PI / 2 + i * 0.35 + sway * 0.02, 34 - Math.abs(i) * 6, 5, flameFill(ctx, x0, y0, x0 + sway, y0 + 34));
      }
    });
  },
  torso: (ctx, f) => {
    // golden feather armour
    ctx.fillStyle = '#ffc400';
    for (let row = 0; row < 3; row++) {
      for (let c = -1; c <= 1; c++) {
        const x = c * 8 + (row % 2) * 4 - 2;
        const y = -76 + row * 7;
        ctx.beginPath();
        ctx.moveTo(x - 3.5, y);
        ctx.quadraticCurveTo(x, y + 8, x + 3.5, y);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (!f.front) line(ctx, '#ffe082', 1.5, [[0, -78], [0, -48]]);
  },
  armor: (ctx) => {
    for (const side of [-1, 1]) leaf(ctx, side * 12, -78, side > 0 ? -0.2 : Math.PI + 0.2, 14, 4, '#ffc400');
  },
  head: (ctx, f) => {
    // big flame crest
    additive(ctx, () => {
      for (let i = 0; i < 6; i++) {
        const x = -12 + i * 4.8;
        const h = 18 + Math.sin(f.t * 15 + i * 1.5) * 5 + (i === 2 || i === 3 ? 6 : 0);
        ctx.fillStyle = flameFill(ctx, x, HY - HR + 4, x, HY - HR - h);
        ctx.beginPath();
        ctx.moveTo(x - 5, HY - HR + 6);
        ctx.quadraticCurveTo(x - 3, HY - HR - h * 0.6, x + Math.sin(f.t * 9 + i) * 3, HY - HR - h);
        ctx.quadraticCurveTo(x + 3, HY - HR - h * 0.5, x + 5, HY - HR + 6);
        ctx.fill();
      }
    });
    if (f.front) {
      // golden bird mask with a beak
      poly(ctx, [
        [-HR - 2, HY - 5],
        [0, HY - 9],
        [HR + 2, HY - 5],
        [HR - 1, HY + 3],
        [3, HY + 2],
        [0, HY + 9],
        [-3, HY + 2],
        [-HR + 1, HY + 3],
      ], '#ffb300');
      poly(ctx, [
        [-3, HY + 1],
        [3, HY + 1],
        [0, HY + 9],
      ], '#ff6f00');
      glowEyes(ctx, f, '#fff59d', HY - 1, 6, 2);
    } else {
      fillRoundRect(ctx, -HR - 1, HY - 5, 2 * HR + 2, 4, 2, '#ffb300');
    }
  },
  fx: (ctx, f) => {
    additive(ctx, () =>
      rising(f, 8, 9, 0.7, 54, (x, y, k) => drawCircle(ctx, x, y, 1.8 * (1 - k) + 0.4, `rgba(255,${120 + Math.round(120 * (1 - k))},20,${1 - k})`)),
    );
  },
  roll: (ctx, f) => {
    // a spinning fire bird around the ball
    additive(ctx, () => {
      drawGlow(ctx, 0, -24, 48, 'rgba(255,120,20,0.5)');
      for (let i = 0; i < 2; i++) {
        const a0 = f.t * 9 + i * Math.PI;
        for (let k = 0; k < 10; k++) {
          const a = a0 - k * 0.22;
          leaf(ctx, Math.cos(a) * 30, -24 + Math.sin(a) * 14, a + Math.PI / 2, 12 - k, 4 - k * 0.3, `rgba(255,${200 - k * 14},40,${1 - k / 10})`);
        }
      }
    });
  },
};

// ---------------------------------------------------------------- 8. Jade-Drache: dragon knight

function batWings(ctx: CanvasRenderingContext2D, f: HeroFrame, flap: number, span: number, membrane: string, bone: string): void {
  const [rx, ry] = wingRoot(f);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * rx, ry);
    ctx.rotate(side * flap);
    const s = side;
    const wrist: [number, number] = [s * span * 0.42, -span * 0.48];
    const tips: Array<[number, number]> = [
      [s * span * 1.0, -span * 0.32],
      [s * span * 0.92, span * 0.05],
      [s * span * 0.66, span * 0.32],
    ];
    const g = ctx.createLinearGradient(0, 0, s * span, 0);
    g.addColorStop(0, membrane);
    g.addColorStop(1, rgba('#b9f6ca', 0.55));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(wrist[0], wrist[1]);
    ctx.lineTo(tips[0][0], tips[0][1]);
    ctx.quadraticCurveTo(s * span * 0.75, -span * 0.1, tips[1][0], tips[1][1]);
    ctx.quadraticCurveTo(s * span * 0.62, span * 0.12, tips[2][0], tips[2][1]);
    ctx.quadraticCurveTo(s * span * 0.3, span * 0.2, 0, span * 0.16);
    ctx.closePath();
    ctx.fill();
    line(ctx, bone, 3, [[0, 0], wrist]);
    for (const tp of tips) line(ctx, bone, 1.8, [wrist, tp]);
    drawCircle(ctx, wrist[0], wrist[1], 2.6, bone);
    poly(ctx, [
      [wrist[0], wrist[1] - 1],
      [wrist[0] + s * 2, wrist[1] - 8],
      [wrist[0] + s * 4, wrist[1]],
    ], bone);
    ctx.restore();
  }
}

function scales(ctx: CanvasRenderingContext2D, color: string, x0: number, y0: number, cols: number, rows: number, r: number): void {
  ctx.fillStyle = color;
  for (let row = 0; row < rows; row++) {
    for (let c = 0; c < cols; c++) {
      const x = x0 + c * r * 2 + (row % 2) * r;
      const y = y0 + row * r * 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI);
      ctx.fill();
    }
  }
}

const jade: HeroLook = {
  tier: 2,
  glow: '#6dff8f',
  trail: ['#69f0ae', '#b9f6ca', '#ffd54f'],
  trailShape: 'spark',
  aura: (ctx, f) => auraGlow(ctx, f, 'rgba(105,240,174,0.4)', 'rgba(0,200,83,0.14)', 72, 0.07),
  rear: (ctx, f) => {
    batWings(ctx, f, flapOf(f, 5, 0.2), 44, 'rgba(27,94,32,0.92)', '#ffd54f');
    if (!f.front) tail(ctx, f, { color: '#2e7d32', belly: '#ffd54f', spikes: '#ffd54f', length: 46, width: 9, tip: '#ffca28' });
    else tail(ctx, f, { color: '#2e7d32', belly: '#ffd54f', spikes: '#ffd54f', length: 46, width: 8, tip: '#ffca28' });
  },
  torso: (ctx, f) => {
    scales(ctx, 'rgba(67,160,71,0.9)', -13, -76, 7, 5, 2.4);
    if (f.front) {
      poly(ctx, [
        [0, -74],
        [7, -66],
        [0, -56],
        [-7, -66],
      ], '#ffd54f');
      additive(ctx, () => drawGlow(ctx, 0, -66, 9, 'rgba(255,230,120,0.6)'));
    } else {
      // spikes along the spine
      for (let i = 0; i < 5; i++) poly(ctx, [[-3, -50 - i * 6], [0, -57 - i * 6], [3, -50 - i * 6]], '#ffd54f');
    }
  },
  armor: (ctx) => {
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#1b5e20';
      ctx.beginPath();
      ctx.ellipse(side * 17, -75, 9, 6, side * 0.35, 0, TAU);
      ctx.fill();
      for (let i = 0; i < 3; i++) poly(ctx, [[side * (12 + i * 4), -79], [side * (14 + i * 4), -87 + i], [side * (16 + i * 4), -79]], '#ffd54f');
    }
  },
  head: (ctx, f) => {
    // dragon helmet: snout, horns, spines
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.arc(0, HY - 1, HR + 3, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(HR + 2, HY + 6);
    ctx.lineTo(-HR - 2, HY + 6);
    ctx.closePath();
    ctx.fill();
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.moveTo(side * 9, HY - HR + 2);
      ctx.quadraticCurveTo(side * 20, HY - HR - 2, side * 24, HY - HR - 16);
      ctx.quadraticCurveTo(side * 16, HY - HR - 6, side * 5, HY - HR + 1);
      ctx.closePath();
      ctx.fill();
      // little side fins
      poly(ctx, [[side * HR, HY - 2], [side * (HR + 9), HY - 6], [side * (HR + 2), HY + 4]], '#43a047');
    }
    if (f.front) {
      // snout with nostrils over the face
      ctx.fillStyle = '#388e3c';
      ctx.beginPath();
      ctx.moveTo(-HR + 1, HY - 6);
      ctx.quadraticCurveTo(0, HY - 10, HR - 1, HY - 6);
      ctx.lineTo(8, HY + 1);
      ctx.lineTo(-8, HY + 1);
      ctx.closePath();
      ctx.fill();
      drawCircle(ctx, -3, HY - 3, 1, '#1b3d1f');
      drawCircle(ctx, 3, HY - 3, 1, '#1b3d1f');
      glowEyes(ctx, f, '#ffea00', HY - 1, 7, 2);
    } else {
      for (let i = 0; i < 4; i++) poly(ctx, [[-2.5, HY - HR + i * 6], [0, HY - HR - 5 + i * 6], [2.5, HY - HR + i * 6]], '#ffd54f');
    }
  },
  fx: (ctx, f) => {
    additive(ctx, () =>
      rising(f, 6, 17, 0.55, 54, (x, y, k) => drawCircle(ctx, x, y, 2 * (1 - k) + 0.4, `rgba(105,240,174,${(1 - k) * 0.9})`)),
    );
  },
  roll: (ctx, f) => {
    // a green dragon of fire circles the ball
    additive(ctx, () => {
      drawGlow(ctx, 0, -24, 46, 'rgba(105,240,174,0.45)');
      for (let k = 0; k < 14; k++) {
        const a = f.t * 8 - k * 0.3;
        const r = 30 - k * 0.6;
        drawCircle(ctx, Math.cos(a) * r, -24 + Math.sin(a) * r * 0.5, 5 - k * 0.3, k === 0 ? '#ffea00' : `rgba(105,240,174,${1 - k / 14})`);
      }
    });
  },
};

// ---------------------------------------------------------------- 9. Prisma: crystal angel

function crystalWings(ctx: CanvasRenderingContext2D, f: HeroFrame, flap: number, span: number): void {
  const [rx, ry] = wingRoot(f);
  const angles = [-1.0, -0.62, -0.25, 0.12, 0.45];
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * rx, ry);
    ctx.rotate(side * flap);
    angles.forEach((a0, i) => {
      const a = side > 0 ? a0 : Math.PI - a0;
      const len = span * (1 - Math.abs(i - 1.2) * 0.16);
      const w = 6 + (i === 1 ? 2 : 0);
      const hue = f.t * 90 + i * 50 + (side > 0 ? 0 : 30);
      ctx.save();
      ctx.rotate(a);
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, hsl(hue, 100, 80, 0.85));
      g.addColorStop(0.6, hsl(hue + 60, 100, 70, 0.6));
      g.addColorStop(1, hsl(hue + 120, 100, 75, 0.3));
      poly(ctx, [
        [0, 0],
        [len * 0.35, -w],
        [len, 0],
        [len * 0.35, w * 0.7],
      ], g);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len * 0.35, -w);
      ctx.lineTo(len, 0);
      ctx.moveTo(len * 0.35, -w);
      ctx.lineTo(len * 0.35, w * 0.7);
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }
}

const prisma: HeroLook = {
  tier: 3,
  glow: '#ff7cf2',
  trail: ['#ff4fd8', '#80ffea', '#fff176', '#82b1ff', '#ffffff'],
  trailShape: 'spark',
  aura: (ctx, f) => {
    const h = f.t * 60;
    auraGlow(ctx, f, hsl(h, 100, 75, 0.45), hsl(h + 120, 100, 60, 0.18), 84, 0.08);
    auraRays(ctx, f, 10, 18, 78, 0.6, (i) => hsl(h + i * 36, 100, 70, 0.35));
  },
  rear: (ctx, f) => crystalWings(ctx, f, flapOf(f, 4, 0.16), 50),
  torso: (ctx, f) => {
    // faceted crystal armour in shifting colors
    const facets: Array<[number, number, number, number, number, number]> = [
      [-16, -78, 0, -78, -8, -64],
      [0, -78, 16, -78, 8, -64],
      [-8, -64, 8, -64, 0, -78],
      [-15, -64, -1, -64, -8, -48],
      [1, -64, 15, -64, 8, -48],
      [-8, -48, 8, -48, 0, -64],
    ];
    facets.forEach(([x0, y0, x1, y1, x2, y2], i) => {
      poly(ctx, [[x0, y0], [x1, y1], [x2, y2]], hsl(f.t * 80 + i * 55, 90, 78, 0.75));
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 0.8;
    for (const [x0, y0, x1, y1, x2, y2] of facets) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.stroke();
    }
    if (f.front) additive(ctx, () => drawGlow(ctx, 0, -64, 12, hsl(f.t * 120, 100, 80, 0.8)));
  },
  armor: (ctx, f) => {
    for (const side of [-1, 1]) {
      poly(ctx, [[side * 10, -80], [side * 22, -84], [side * 25, -74], [side * 15, -70]], hsl(f.t * 70 + side * 60, 90, 80, 0.85));
      line(ctx, 'rgba(255,255,255,0.9)', 0.8, [[side * 10, -80], [side * 22, -84], [side * 25, -74]]);
    }
  },
  head: (ctx, f) => {
    // crystal tiara
    const spikes = [-9, -4.5, 0, 4.5, 9];
    spikes.forEach((x, i) => {
      const h = i === 2 ? 15 : i % 2 === 1 ? 10 : 7;
      poly(ctx, [[x - 2.6, HY - HR + 3], [x, HY - HR - h], [x + 2.6, HY - HR + 3]], hsl(f.t * 90 + i * 40, 100, 80, 0.95));
    });
    // a halo of prism shards turning around the head
    additive(ctx, () => {
      drawGlow(ctx, 0, HY - HR - 8, 22, hsl(f.t * 60, 100, 75, 0.5));
      for (let i = 0; i < 7; i++) {
        const a = f.t * 1.8 + (i * TAU) / 7;
        const x = Math.cos(a) * 16;
        const y = HY - HR - 8 + Math.sin(a) * 4.5;
        const s = 2.6 + Math.sin(a) * 0.8;
        poly(ctx, [[x, y - s * 1.6], [x + s, y], [x, y + s * 1.6], [x - s, y]], hsl(f.t * 100 + i * 51, 100, 75, 0.95));
      }
    });
    glowEyes(ctx, f, '#80ffea', HY + 1, 5, 2);
  },
  fx: (ctx, f) => {
    additive(ctx, () =>
      rising(f, 10, 31, 0.5, 72, (x, y, k, i) => twinkle(ctx, x, y, 3.4 * Math.sin(k * Math.PI) + 0.4, hsl(f.t * 120 + i * 36, 100, 75, 1 - k * 0.5))),
    );
  },
  roll: (ctx, f) => {
    // rainbow energy ring and flying prism shards
    additive(ctx, () => {
      drawGlow(ctx, 0, -24, 52, hsl(f.t * 120, 100, 70, 0.45));
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = hsl(f.t * 200 + i * 120, 100, 70, 0.95);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, -24, 32 + i * 4, (32 + i * 4) * 0.38, i * 0.5 + f.t * 2, 0, TAU);
        ctx.stroke();
      }
    });
    rollSparks(ctx, f, 12, ['#ff4fd8', '#80ffea', '#fff176', '#ffffff']);
  },
};

// ---------------------------------------------------------------- 10. Kosmo-Kaiser: cosmic emperor

const kosmo: HeroLook = {
  tier: 3,
  glow: '#ffd54a',
  trail: ['#ffd54a', '#fff3b0', '#b388ff', '#ffffff'],
  trailShape: 'spark',
  aura: (ctx, f) => {
    auraGlow(ctx, f, 'rgba(255,215,64,0.45)', 'rgba(160,90,255,0.2)', 92, 0.08);
    auraRays(ctx, f, 10, 22, 84, 0.45, (i) => (i % 2 === 0 ? 'rgba(255,215,64,0.26)' : 'rgba(190,140,255,0.22)'));
  },
  rear: (ctx, f) => {
    // golden wings of light behind a cape of the galaxy
    const flap = flapOf(f, 3.6, 0.15);
    featherWings(ctx, f, flap, {
      span: 60,
      feathers: 9,
      width: 6,
      arm: '#ffc928',
      edge: '#fff8d0',
      fill: (i) => (i < 9 ? (i % 2 === 0 ? '#ffd54a' : '#f5b81c') : i % 2 === 0 ? '#fff3b0' : '#ffe27a'),
      glow: 'rgba(255,200,60,0.35)',
    });
    // light running along the feathers
    additive(ctx, () => {
      const k = (f.t * 0.8) % 1;
      for (const side of [-1, 1]) {
        const [x, y] = wingArm(60, k);
        const [rx, ry] = wingRoot(f);
        drawGlow(ctx, side * (rx + x), ry + y, 12, 'rgba(255,255,220,0.7)');
      }
    });
    cape(ctx, f, { top: '#3b1d7a', bottom: '#0a0620', trim: '#ffd54a', length: f.front ? 80 : 76, width: f.front ? 27 : 24, stars: '#fff8e1', inner: 'rgba(255,120,220,0.35)' });
  },
  torso: (ctx, f) => {
    // golden chest plate with a star
    const g = ctx.createLinearGradient(-16, -80, 16, -48);
    g.addColorStop(0, '#fff3b0');
    g.addColorStop(0.5, '#ffc928');
    g.addColorStop(1, '#b8860b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-15, -79);
    ctx.lineTo(15, -79);
    ctx.lineTo(13, -58);
    ctx.lineTo(0, -50);
    ctx.lineTo(-13, -58);
    ctx.closePath();
    ctx.fill();
    line(ctx, '#7a5a00', 1, [[0, -78], [0, -52]]);
    if (f.front) {
      additive(ctx, () => {
        drawGlow(ctx, 0, -66, 14, 'rgba(180,120,255,0.8)');
        star(ctx, 0, -66, 7, '#e9d8ff', f.t * 0.8);
      });
    }
    fillRoundRect(ctx, -15.5, -49, 31, 5, 2.5, '#ffc928');
  },
  armor: (ctx) => {
    // big golden pauldrons with spikes
    for (const side of [-1, 1]) {
      const g = ctx.createLinearGradient(side * 8, -86, side * 28, -68);
      g.addColorStop(0, '#fff3b0');
      g.addColorStop(1, '#b8860b');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(side * 18, -76, 11, 7.5, side * 0.3, 0, TAU);
      ctx.fill();
      for (let i = 0; i < 3; i++) poly(ctx, [[side * (11 + i * 5), -81], [side * (13 + i * 6), -92 + i * 2], [side * (16 + i * 5), -80]], '#ffd54a');
      drawCircle(ctx, side * 19, -76, 2.4, '#b388ff');
    }
  },
  head: (ctx, f) => {
    // a tall star crown with floating jewels
    const g = ctx.createLinearGradient(0, HY - HR - 20, 0, HY - HR + 4);
    g.addColorStop(0, '#fff8d0');
    g.addColorStop(1, '#d4a017');
    poly(ctx, [
      [-13, HY - HR + 4],
      [-15, HY - HR - 10],
      [-8, HY - HR - 3],
      [-5, HY - HR - 16],
      [0, HY - HR - 5],
      [5, HY - HR - 16],
      [8, HY - HR - 3],
      [15, HY - HR - 10],
      [13, HY - HR + 4],
    ], g);
    fillRoundRect(ctx, -13, HY - HR + 1, 26, 4, 2, '#b8860b');
    drawCircle(ctx, 0, HY - HR + 3, 2, '#e53935');
    drawCircle(ctx, -7, HY - HR + 3, 1.5, '#7c4dff');
    drawCircle(ctx, 7, HY - HR + 3, 1.5, '#7c4dff');
    additive(ctx, () => {
      const bob = Math.sin(f.t * 3) * 2;
      drawGlow(ctx, 0, HY - HR - 24 + bob, 14, 'rgba(255,230,120,0.8)');
      star(ctx, 0, HY - HR - 24 + bob, 6, '#fffbe0', f.t);
      for (const side of [-1, 1]) {
        drawGlow(ctx, side * 13, HY - HR - 17 - bob, 7, 'rgba(200,150,255,0.7)');
        star(ctx, side * 13, HY - HR - 17 - bob, 3, '#f3e5ff', -f.t);
      }
    });
    glowEyes(ctx, f, '#ffd54a', HY + 1, 5, 2.2);
  },
  fx: (ctx, f) => {
    additive(ctx, () => {
      rising(f, 10, 41, 0.45, 76, (x, y, k, i) => twinkle(ctx, x, y, 3.6 * Math.sin(k * Math.PI) + 0.4, i % 3 === 0 ? '#e9d8ff' : '#fff3b0'));
      // a ringed planet orbiting the emperor
      const a = f.t * 1.3;
      const x = Math.cos(a) * 40;
      const y = -54 + Math.sin(a) * 12;
      const behind = Math.sin(a) < 0;
      ctx.globalAlpha = behind ? 0.55 : 1;
      drawGlow(ctx, x, y, 12, 'rgba(180,120,255,0.6)');
      drawCircle(ctx, x, y, 4.6, '#9575cd');
      ctx.strokeStyle = '#ffd54a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(x, y, 8, 2.4, -0.3, 0, TAU);
      ctx.stroke();
    });
  },
  roll: (ctx, f) => {
    // a golden energy ring, a second violet one and sparks
    additive(ctx, () => {
      drawGlow(ctx, 0, -24, 58, 'rgba(255,210,60,0.5)');
      ctx.strokeStyle = '#ffd54a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, -24, 36, 13, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = '#b388ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -24, 13, 36, f.t * 4, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = f.t * 7 + (i * TAU) / 4;
        star(ctx, Math.cos(a) * 36, -24 + Math.sin(a) * 13, 4, '#fffbe0', a);
      }
    });
    rollSparks(ctx, f, 16, ['#ffd54a', '#fff3b0', '#b388ff', '#ffffff']);
  },
};

// ---------------------------------------------------------------- 11. Stella: the little star (cheapest hero)

const stella: HeroLook = {
  tier: 1,
  glow: '#7df9ff',
  trail: ['#7df9ff', '#ff9ef0', '#ffffff'],
  trailShape: 'spark',
  aura: (ctx, f) => {
    // only a small soft shimmer
    auraGlow(ctx, f, 'rgba(125,249,255,0.18)', 'rgba(255,120,230,0.08)', 54, 0.05);
  },
  torso: (ctx, f) => {
    // a night-blue suit with a few dots of stars and a pink star on the chest
    for (let i = 0; i < 5; i++) drawCircle(ctx, (hash(i * 4.1) - 0.5) * 24, -74 + hash(i * 2.3) * 24, 0.8, 'rgba(255,255,255,0.7)');
    line(ctx, 'rgba(125,249,255,0.75)', 1.4, [[-14, -50], [14, -50]]);
    if (f.front) {
      star(ctx, 0, -64, 6, '#ff7ce6', 0);
      additive(ctx, () => drawGlow(ctx, 0, -64, 9, 'rgba(255,124,230,0.35)'));
    } else {
      fillRoundRect(ctx, -12, -80, 24, 5, 2.5, '#2a1470');
    }
  },
  armor: (ctx) => {
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#4a2bb8';
      ctx.beginPath();
      ctx.ellipse(side * 16, -75, 6.5, 4.5, side * 0.3, 0, TAU);
      ctx.fill();
    }
  },
  head: (ctx, f) => {
    // pink hair with a bun and a star clip
    ctx.fillStyle = '#ff6fd8';
    ctx.beginPath();
    ctx.arc(0, HY - 1, HR + 1.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(4, HY - 7, -HR - 1.5, HY);
    ctx.fill();
    drawCircle(ctx, 0, HY - HR - 3, 6, '#ff6fd8');
    if (!f.front) {
      ctx.fillStyle = '#e957c2';
      ctx.beginPath();
      ctx.arc(0, HY, HR, Math.PI * 0.9, Math.PI * 2.1);
      ctx.lineTo(HR - 2, HY + 9);
      ctx.lineTo(-HR + 2, HY + 9);
      ctx.closePath();
      ctx.fill();
    }
    star(ctx, 9, HY - HR + 1, 4, '#fff59d', f.t * 0.6);
  },
  fx: (ctx, f) => {
    // two little twinkles
    additive(ctx, () => {
      for (let i = 0; i < 2; i++) {
        const k = (f.t * 0.6 + i * 0.5) % 1;
        twinkle(ctx, (i === 0 ? -1 : 1) * (20 + k * 6), -40 - k * 50, 3 * Math.sin(k * Math.PI) + 0.3, 'rgba(200,250,255,0.9)');
      }
    });
  },
  roll: (ctx, f) => rollRing(ctx, f, '#7df9ff', 28, 2.5),
};

// ---------------------------------------------------------------- 12. Papafrita: the orange with the sixpack

const PEEL = '#ff8c1a';
const PEEL_LIGHT = '#ffb547';
const PEEL_DARK = '#d96200';
const GOLD = '#ffd54a';

/** Dimples of the orange peel inside an ellipse (deterministic). */
function peelDots(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, n: number, seed: number): void {
  for (let i = 0; i < n; i++) {
    const a = hash(seed + i * 1.37) * TAU;
    const d = Math.sqrt(hash(seed + i * 2.71));
    const x = cx + Math.cos(a) * rx * d * 0.92;
    const y = cy + Math.sin(a) * ry * d * 0.92;
    drawCircle(ctx, x, y, 0.75, 'rgba(160,60,0,0.35)');
    drawCircle(ctx, x - 0.4, y - 0.4, 0.4, 'rgba(255,230,170,0.45)');
  }
}

/** A round orange slice (cross-section): rind, white pith, juicy segments. */
function orangeSlice(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, squash = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, squash);
  ctx.rotate(rot);
  drawCircle(ctx, 0, 0, r, PEEL);
  drawCircle(ctx, 0, 0, r * 0.86, '#fff3dc');
  const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 0.8);
  g.addColorStop(0, '#fff1a8');
  g.addColorStop(1, '#ffa726');
  drawCircle(ctx, 0, 0, r * 0.78, g);
  ctx.strokeStyle = 'rgba(255,250,235,0.95)';
  ctx.lineWidth = Math.max(0.6, r * 0.08);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
  }
  ctx.stroke();
  drawCircle(ctx, 0, 0, r * 0.12, '#fffbe8');
  ctx.restore();
}

/** Half an orange slice as one feather of the citrus wings (flat side towards the root). */
function halfSlice(ctx: CanvasRenderingContext2D, r: number, alpha: number): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = PEEL;
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3dc';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.86, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.fill();
  const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 0.8);
  g.addColorStop(0, '#fff6c0');
  g.addColorStop(1, '#ffa000');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,250,235,0.95)';
  ctx.lineWidth = Math.max(0.6, r * 0.07);
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 4;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
  }
  ctx.stroke();
  ctx.restore();
}

/** Wings made of half orange slices, fanned out from the shoulder blades. */
function citrusWings(ctx: CanvasRenderingContext2D, f: HeroFrame, flap: number, span: number, tilt: number, alpha: number): void {
  const [rx, ry] = wingRoot(f);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * rx, ry);
    ctx.rotate(side * (flap + tilt));
    ctx.scale(side, 1);
    additive(ctx, () => drawGlow(ctx, span * 0.55, -span * 0.25, span * 0.85, 'rgba(255,150,30,0.35)'));
    for (let i = 0; i < 4; i++) {
      const k = i / 3;
      const a = -1.05 + k * 1.05; // from up and out to straight out
      const d = span * (0.32 + 0.38 * k);
      ctx.save();
      ctx.translate(Math.cos(a) * d * 0.55, Math.sin(a) * d * 0.55);
      ctx.rotate(a);
      halfSlice(ctx, span * (0.36 - 0.05 * k), alpha);
      ctx.restore();
    }
    ctx.restore();
  }
}

/** A juice drop (a small tear shape) pointing in direction a. */
function juiceDrop(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(r * 2.2, 0);
  ctx.quadraticCurveTo(r * 0.4, -r * 1.1, 0, -r);
  ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, true);
  ctx.quadraticCurveTo(r * 0.4, r * 1.1, r * 2.2, 0);
  ctx.fill();
  ctx.restore();
}

/** The muscular bare torso: V-shape, pecs and a huge sixpack from the front, a broad back from behind. */
function muscleTorso(ctx: CanvasRenderingContext2D, f: HeroFrame): void {
  const g = ctx.createLinearGradient(-22, -80, 22, -44);
  g.addColorStop(0, PEEL_LIGHT);
  g.addColorStop(0.55, PEEL);
  g.addColorStop(1, PEEL_DARK);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-22, -80);
  ctx.quadraticCurveTo(0, -85, 22, -80);
  ctx.quadraticCurveTo(24, -70, 19, -62);
  ctx.quadraticCurveTo(14, -54, 14, -45);
  ctx.quadraticCurveTo(0, -41, -14, -45);
  ctx.quadraticCurveTo(-14, -54, -19, -62);
  ctx.quadraticCurveTo(-24, -70, -22, -80);
  ctx.closePath();
  ctx.fill();
  const shade = 'rgba(150,50,0,0.55)';
  const light = 'rgba(255,236,190,0.6)';
  if (f.front) {
    // pecs
    for (const side of [-1, 1]) {
      ctx.fillStyle = 'rgba(255,190,90,0.55)';
      ctx.beginPath();
      ctx.ellipse(side * 9.5, -72.5, 10, 5.5, side * 0.12, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = shade;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(side * 9.5, -72.5, 10, 5.5, side * 0.12, 0.1 * TAU, 0.45 * TAU);
      ctx.stroke();
      drawCircle(ctx, side * 13, -74, 2, light);
    }
    // the huge sixpack: big rounded blocks with a dark groove around them, a light top and a dark bottom
    fillRoundRect(ctx, -9.6, -67.6, 19.2, 18.4, 4, 'rgba(140,45,0,0.6)');
    const rows = [-64.4, -58.6, -52.8];
    for (const y of rows) {
      for (const side of [-1, 1]) {
        const w = 8;
        const h = 5.2;
        const x = side * (w / 2 + 0.8);
        const bg = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
        bg.addColorStop(0, '#ffd28a');
        bg.addColorStop(0.55, '#ff9f2e');
        bg.addColorStop(1, '#d86400');
        fillRoundRect(ctx, x - w / 2, y - h / 2, w, h, 2.4, bg);
        fillRoundRect(ctx, x - w / 2 + 1.2, y - h / 2 + 0.7, w - 3.4, 1.4, 0.7, 'rgba(255,248,220,0.85)');
      }
    }
    // obliques
    for (const side of [-1, 1]) line(ctx, shade, 1.3, [[side * 11, -66], [side * 13.5, -58], [side * 12, -50]]);
    // golden chain with an orange-slice pendant
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([2.4, 1.2]);
    ctx.beginPath();
    ctx.moveTo(-9, -80);
    ctx.quadraticCurveTo(0, -66, 9, -80);
    ctx.stroke();
    ctx.setLineDash([]);
    additive(ctx, () => drawGlow(ctx, 0, -69, 8, 'rgba(255,213,74,0.5)'));
    drawCircle(ctx, 0, -69, 4.6, GOLD);
    orangeSlice(ctx, 0, -69, 3.6, f.t * 0.8);
  } else {
    // a broad back: shoulder blades, the spine and wide lats
    for (const side of [-1, 1]) {
      ctx.fillStyle = 'rgba(255,190,90,0.45)';
      ctx.beginPath();
      ctx.ellipse(side * 9, -72, 8, 6.5, side * 0.3, 0, TAU);
      ctx.fill();
      line(ctx, shade, 1.3, [[side * 3, -77], [side * 13, -66], [side * 11, -52]]);
      line(ctx, light, 1, [[side * 16, -75], [side * 18, -66]]);
    }
    line(ctx, shade, 1.5, [[0, -79], [0, -46]]);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([2.4, 1.2]);
    ctx.beginPath();
    ctx.moveTo(-9, -80);
    ctx.quadraticCurveTo(0, -77, 9, -80);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  peelDots(ctx, 0, -63, 17, 15, 26, 77);
  // green shorts with a golden belt and a "PF" buckle
  const sg = ctx.createLinearGradient(0, -48, 0, -33);
  sg.addColorStop(0, '#2e9d3a');
  sg.addColorStop(1, '#1b5e20');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(-16, -48);
  ctx.lineTo(16, -48);
  ctx.lineTo(18, -34);
  ctx.lineTo(2, -33);
  ctx.lineTo(0, -38);
  ctx.lineTo(-2, -33);
  ctx.lineTo(-18, -34);
  ctx.closePath();
  ctx.fill();
  line(ctx, GOLD, 1.2, [[17, -44], [18.5, -35]]);
  line(ctx, GOLD, 1.2, [[-17, -44], [-18.5, -35]]);
  fillRoundRect(ctx, -16.5, -50, 33, 4.5, 2, GOLD);
  if (f.front) {
    fillRoundRect(ctx, -5, -51.5, 10, 7, 2, '#fff3b0');
    ctx.fillStyle = PEEL_DARK;
    ctx.font = '900 5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PF', 0, -47.8);
  }
}

const papafrita: HeroLook = {
  tier: 4,
  glow: '#ff9a1f',
  trail: ['#ff9a1f', '#ffd54a', '#fff3b0', '#ff6d00', '#ffffff'],
  trailShape: 'spark',
  aura: (ctx, f) => {
    // a strong orange aura: glow, turning rays, waves and a slowly turning sun of orange segments
    auraGlow(ctx, f, 'rgba(255,170,40,0.55)', 'rgba(255,90,0,0.26)', 118, 0.1);
    auraRays(ctx, f, 14, 24, 112, 0.5, (i) => (i % 2 === 0 ? 'rgba(255,170,40,0.3)' : 'rgba(255,230,120,0.24)'));
    auraRays(ctx, f, 7, 20, 80, -0.85, () => 'rgba(255,110,0,0.26)');
    auraWaves(ctx, f, 3, 84, (k) => (k < 0.5 ? '#ffb347' : '#ff7a00'));
  },
  rear: (ctx, f) => {
    // two pairs of wings made of orange slices
    citrusWings(ctx, f, flapOf({ ...f, t: f.t + 0.5 }, 3.4, 0.2) * 0.8, 46, 0.95, 0.85);
    citrusWings(ctx, f, flapOf(f, 3.4, 0.2), 64, 0, 0.95);
    // juice streaming out of two little jets between the wings
    additive(ctx, () => {
      for (const side of [-1, 1]) {
        const x = side * 6;
        const y = -58;
        for (let i = 0; i < 5; i++) {
          const k = (f.t * 3 + i / 5) % 1;
          drawCircle(ctx, x + side * k * 4 + Math.sin(f.t * 9 + i) * 1.5, y + k * 30, 2.6 * (1 - k) + 0.6, `rgba(255,${170 + Math.round(60 * k)},40,${0.85 * (1 - k)})`);
        }
      }
    });
  },
  torso: (ctx, f) => muscleTorso(ctx, f),
  armor: (ctx, f) => {
    // huge round shoulders with a shine
    for (const side of [-1, 1]) {
      const g = ctx.createRadialGradient(side * 17, -79, 1, side * 19, -76, 10);
      g.addColorStop(0, '#ffd08a');
      g.addColorStop(0.6, PEEL);
      g.addColorStop(1, PEEL_DARK);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(side * 19.5, -76, 9, 7.5, side * 0.35, 0, TAU);
      ctx.fill();
      drawCircle(ctx, side * 17.5, -79, 2, 'rgba(255,245,210,0.8)');
      peelDots(ctx, side * 19.5, -76, 7, 6, 5, 11 + side);
    }
    if (f.front) {
      // two little sparkles on the shoulders
      additive(ctx, () => {
        for (const side of [-1, 1]) twinkle(ctx, side * 22, -83, 2.5 + Math.sin(f.t * 5 + side) * 1, 'rgba(255,255,220,0.9)');
      });
    }
  },
  head: (ctx, f) => {
    // the head is a big orange: peel with dimples, a highlight, stem and a swaying leaf
    const cx = 0;
    const cy = HY - 3;
    const r = HR + 4;
    const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#ffc066');
    g.addColorStop(0.6, PEEL);
    g.addColorStop(1, PEEL_DARK);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.96, 0, 0, TAU);
    ctx.fill();
    peelDots(ctx, cx, cy, r, r * 0.95, 30, 5);
    ctx.fillStyle = 'rgba(255,250,230,0.5)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.42, cy - r * 0.48, r * 0.22, r * 0.12, -0.6, 0, TAU);
    ctx.fill();
    // stem and leaf
    const sway = Math.sin(f.t * 4 + f.phase * 0.3) * 0.25;
    fillRoundRect(ctx, -1.6, cy - r - 4, 3.2, 6, 1.5, '#6d4c41');
    leaf(ctx, 1, cy - r - 2, -0.5 + sway, 15, 5, '#43a047');
    line(ctx, 'rgba(200,255,200,0.6)', 0.8, [[2, cy - r - 2.5], [12, cy - r - 8 + sway * 6]]);
    leaf(ctx, -1, cy - r - 1, Math.PI + 0.6 - sway, 9, 3.4, '#2e7d32');
    if (f.front) {
      // cool sunglasses with a golden frame and a running shine
      for (const side of [-1, 1]) {
        fillRoundRect(ctx, side * 7.5 - 6, cy - 3, 12, 7.5, 3.2, '#14100c');
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 1.1;
        roundRect(ctx, side * 7.5 - 6, cy - 3, 12, 7.5, 3.2);
        ctx.stroke();
      }
      line(ctx, GOLD, 1.3, [[-1.5, cy - 1], [1.5, cy - 1]]);
      const k = (f.t * 0.7) % 1;
      additive(ctx, () => {
        for (const side of [-1, 1]) {
          const sx = side * 7.5 - 5 + k * 10;
          line(ctx, 'rgba(255,255,255,0.55)', 1.3, [[sx, cy - 2.5], [sx - 2.5, cy + 4]]);
        }
      });
      // eyebrows and a big confident grin with teeth
      line(ctx, '#7a3300', 1.6, [[-12, cy - 5.5], [-4, cy - 4.5]]);
      line(ctx, '#7a3300', 1.6, [[12, cy - 5.5], [4, cy - 4.5]]);
      ctx.fillStyle = '#6b1d00';
      ctx.beginPath();
      ctx.moveTo(-7, cy + 7);
      ctx.quadraticCurveTo(0, cy + 15, 7, cy + 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-6.2, cy + 7.4);
      ctx.lineTo(6.2, cy + 7.4);
      ctx.quadraticCurveTo(0, cy + 10, -6.2, cy + 7.4);
      ctx.fill();
      drawCircle(ctx, 3.5, cy + 8.4, 0.9, GOLD); // a golden tooth
    } else {
      // the little blossom mark at the back
      drawCircle(ctx, cx, cy + 4, 2, 'rgba(150,60,0,0.5)');
    }
    // the halo: a golden ring with orange slices turning on it
    const hy = cy - r - 15;
    additive(ctx, () => {
      drawGlow(ctx, 0, hy, 22, 'rgba(255,200,60,0.45)');
      ctx.strokeStyle = 'rgba(255,215,90,0.95)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, hy, 17, 4.8, 0, 0, TAU);
      ctx.stroke();
    });
    for (let i = 0; i < 5; i++) {
      const a = f.t * 1.6 + (i * TAU) / 5;
      const front = Math.sin(a) > 0;
      ctx.save();
      ctx.globalAlpha *= front ? 1 : 0.6;
      orangeSlice(ctx, Math.cos(a) * 17, hy + Math.sin(a) * 4.8, front ? 3.6 : 2.8, a * 2, 0.8);
      ctx.restore();
    }
  },
  fx: (ctx, f) => {
    additive(ctx, () => {
      // juice drops splashing up and falling back, and sparkles
      for (let i = 0; i < 12; i++) {
        const k = (f.t * 0.9 + hash(i * 3.3)) % 1;
        const side = hash(i * 1.9) < 0.5 ? -1 : 1;
        const vx = side * (14 + hash(i * 5.1) * 26);
        // splashing off the shoulders, outwards (never over the sixpack)
        const x = side * 20 + vx * k * 1.4;
        const y = -80 - 50 * k + 80 * k * k;
        const vy = -60 + 160 * k;
        const a = Math.atan2(-vy, -vx * 1.4);
        juiceDrop(ctx, x, y, 2.2 * (1 - k * 0.5), a, i % 3 === 0 ? 'rgba(255,240,150,0.95)' : 'rgba(255,160,30,0.95)');
      }
      rising(f, 8, 61, 0.5, 80, (x, y, k, i) => twinkle(ctx, x, y, 3.6 * Math.sin(k * Math.PI) + 0.4, i % 2 === 0 ? '#fff3b0' : '#ffcc80'));
    });
    // two little oranges orbiting him
    for (let i = 0; i < 2; i++) {
      const a = f.t * 1.4 + i * Math.PI;
      const x = Math.cos(a) * 42;
      const y = -52 + Math.sin(a) * 12;
      ctx.save();
      ctx.globalAlpha *= Math.sin(a) < 0 ? 0.55 : 1;
      additive(ctx, () => drawGlow(ctx, x, y, 11, 'rgba(255,160,30,0.6)'));
      drawCircle(ctx, x, y, 5, PEEL);
      drawCircle(ctx, x - 1.6, y - 1.6, 1.6, 'rgba(255,240,200,0.7)');
      leaf(ctx, x, y - 5, -0.6, 5, 2, '#43a047');
      ctx.restore();
    }
  },
  roll: (ctx, f) => {
    // a spinning wheel of orange slices around the ball, juice spraying off
    additive(ctx, () => drawGlow(ctx, 0, -24, 70, 'rgba(255,150,30,0.55)'));
    const spin = f.t * 8;
    for (let i = 0; i < 8; i++) {
      const a = spin + (i * TAU) / 8;
      const front = Math.sin(a) > 0;
      ctx.save();
      ctx.globalAlpha *= front ? 1 : 0.65;
      orangeSlice(ctx, Math.cos(a) * 38, -24 + Math.sin(a) * 14, front ? 7.5 : 6, a * 1.5, 0.9);
      ctx.restore();
    }
    additive(ctx, () => {
      ctx.strokeStyle = 'rgba(255,215,90,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -24, 38, 14, 0, spin % TAU, (spin % TAU) + Math.PI * 1.4);
      ctx.stroke();
      for (let i = 0; i < 10; i++) {
        const k = (f.t * 2.6 + hash(i * 4.7)) % 1;
        const side = hash(i * 2.2) < 0.5 ? -1 : 1;
        juiceDrop(ctx, side * (20 + k * 42), -10 - k * 24 + k * k * 30, 2.4 * (1 - k) + 0.6, side > 0 ? Math.PI : 0, 'rgba(255,190,60,0.9)');
      }
    });
    rollSparks(ctx, f, 18, ['#ff9a1f', '#ffd54a', '#fff3b0', '#ffffff']);
  },
};

export const HEROES: Readonly<Record<string, HeroLook>> = {
  bea,
  kai,
  sami,
  frostbyte,
  magma,
  nebula,
  pia,
  jade,
  prisma,
  kosmo,
  stella,
  papafrita,
};

export function heroLook(id: string): HeroLook | null {
  return HEROES[id] ?? null;
}
