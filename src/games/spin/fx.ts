/** Extra effects of Spin Drop: fireworks, shock waves, tumbling ring chunks and combo bursts. Pure looks. */
import { rgba } from '../../core/color';
import { Particles, rand } from '../../core/particles';
import { drawText } from '../../core/ui';
import { glow } from './backdrop';
import { SPIN } from './config';

const TAU = Math.PI * 2;
const MAX_ROCKETS = 10;
const MAX_WAVES = 8;
const MAX_FLASHES = 10;
const ROCKET_GRAVITY = 900;

// ------------------------------------------------------------ fireworks

interface Rocket {
  x: number;
  /** World y. */
  y: number;
  vx: number;
  vy: number;
  hue: number;
  trail: number;
}

interface Flash {
  x: number;
  y: number;
  age: number;
  color: string;
}

/** Rockets that rise from the bottom and burst into colored sparks. Coordinates in world space. */
export class Fireworks {
  private rockets: Rocket[] = [];
  private flashes: Flash[] = [];
  private queue: { delay: number; x: number; fromY: number; toY: number }[] = [];
  /** Called when a rocket bursts (for a sound). */
  onBurst: (() => void) | null = null;

  get active(): boolean {
    return this.rockets.length + this.queue.length + this.flashes.length > 0;
  }

  clear(): void {
    this.rockets = [];
    this.flashes = [];
    this.queue = [];
  }

  /** Plans count rockets over the next seconds, launched at world y fromY and bursting around toY. */
  show(count: number, fromY: number, toY: number, width: number, seconds = 1.6): void {
    for (let i = 0; i < count; i++) {
      this.queue.push({
        delay: (i / Math.max(1, count - 1)) * seconds + rand(0, 0.15),
        x: rand(width * 0.16, width * 0.84),
        fromY,
        toY: toY + rand(-70, 70),
      });
    }
  }

  update(dt: number, particles: Particles): void {
    for (const q of this.queue) q.delay -= dt;
    const ready = this.queue.filter((q) => q.delay <= 0);
    this.queue = this.queue.filter((q) => q.delay > 0);
    for (const q of ready) {
      if (this.rockets.length >= MAX_ROCKETS) break;
      const g = ROCKET_GRAVITY;
      const dist = Math.max(80, q.fromY - q.toY);
      this.rockets.push({ x: q.x, y: q.fromY, vx: rand(-40, 40), vy: -Math.sqrt(2 * g * dist), hue: Math.floor(rand(0, 360)), trail: 0 });
    }
    for (const r of this.rockets) {
      r.vy += ROCKET_GRAVITY * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.trail -= dt;
      if (r.trail <= 0) {
        r.trail = 0.02;
        particles.emit({ x: r.x, y: r.y, vx: rand(-15, 15), vy: rand(10, 40), life: 0.35, size: 2.2, color: '#ffe2a8', glow: true });
      }
    }
    const bursting = this.rockets.filter((r) => r.vy >= -20);
    this.rockets = this.rockets.filter((r) => r.vy < -20);
    for (const r of bursting) {
      const main = `hsl(${r.hue}, 100%, 66%)`;
      const second = `hsl(${(r.hue + 50) % 360}, 100%, 75%)`;
      const n = 44;
      particles.burst(r.x, r.y, n, (i) => {
        const a = (i / n) * TAU + rand(-0.05, 0.05);
        const speed = i % 2 === 0 ? rand(210, 260) : rand(110, 150);
        return {
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          drag: 1.6,
          gravity: 170,
          life: rand(0.9, 1.3),
          size: rand(2.2, 3.6),
          color: i % 2 === 0 ? main : second,
          shape: i % 2 === 0 ? 'circle' : 'spark',
          glow: true,
        };
      });
      if (this.flashes.length < MAX_FLASHES) this.flashes.push({ x: r.x, y: r.y, age: 0, color: `hsl(${r.hue}, 100%, 70%)` });
      this.onBurst?.();
    }
    for (const f of this.flashes) f.age += dt;
    this.flashes = this.flashes.filter((f) => f.age < 0.35);
  }

  render(ctx: CanvasRenderingContext2D, camY: number): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const r of this.rockets) {
      glow(ctx, r.x, r.y - camY, 14, '#ffd9a0', 0.9);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(r.x - 1.5, r.y - camY - 1.5, 3, 3);
    }
    for (const f of this.flashes) {
      const k = f.age / 0.35;
      glow(ctx, f.x, f.y - camY, 70 + k * 60, '#ffffff', (1 - k) * 0.55);
    }
    ctx.restore();
  }
}

// ------------------------------------------------------------ shock waves

interface Wave {
  x: number;
  /** World y of the ring plane. */
  y: number;
  age: number;
  life: number;
  from: number;
  to: number;
  color: string;
  width: number;
}

/** Flat rings of light that race outwards on the ring plane (smash, landing, finish). */
export class Shockwaves {
  private list: Wave[] = [];

  clear(): void {
    this.list = [];
  }

  add(x: number, y: number, from: number, to: number, color: string, life = 0.45, width = 6): void {
    if (this.list.length >= MAX_WAVES) this.list.shift();
    this.list.push({ x, y, age: 0, life, from, to, color, width });
  }

  update(dt: number): void {
    for (const w of this.list) w.age += dt;
    this.list = this.list.filter((w) => w.age < w.life);
  }

  render(ctx: CanvasRenderingContext2D, camY: number): void {
    if (this.list.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const w of this.list) {
      const k = w.age / w.life;
      const ease = 1 - (1 - k) * (1 - k);
      const r = w.from + (w.to - w.from) * ease;
      ctx.strokeStyle = w.color;
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.lineWidth = w.width * (1 - k * 0.7);
      ctx.beginPath();
      ctx.ellipse(w.x, w.y - camY, r, r * SPIN.tilt, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ------------------------------------------------------------ ring chunks

export interface Chunk {
  /** Outline of the top face around the center (x, y pairs). */
  pts: number[];
  x: number;
  /** World y. */
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  /** Tumbling around the horizontal axis: shows the top, the edge or the bottom. */
  flip: number;
  vflip: number;
  age: number;
  life: number;
  color: string;
  side: string;
  under: string;
  thick: number;
  hot: boolean;
}

/** A chunk of a broken ring as a thick tile that tumbles and catches the light. */
export function drawChunk(ctx: CanvasRenderingContext2D, c: Chunk, camY: number): void {
  const k = c.age / c.life;
  ctx.save();
  ctx.globalAlpha = 1 - k * k * k;
  ctx.translate(c.x, c.y - camY);
  ctx.rotate(c.rot);
  const shrink = 1 - k * 0.45;
  ctx.scale(shrink, shrink);
  const cos = Math.cos(c.flip);
  const ys = Math.max(0.14, Math.abs(cos));
  const dy = c.thick * (0.35 + 0.65 * Math.abs(Math.sin(c.flip))) * (cos >= 0 ? 1 : -1);
  const path = (off: number): void => {
    ctx.beginPath();
    ctx.moveTo(c.pts[0], c.pts[1] * ys + off);
    for (let i = 2; i < c.pts.length; i += 2) ctx.lineTo(c.pts[i], c.pts[i + 1] * ys + off);
    ctx.closePath();
  };
  // the thick edge, then the face that looks at us
  ctx.fillStyle = c.side;
  path(dy);
  ctx.fill();
  ctx.fillStyle = cos >= 0 ? c.color : c.under;
  path(0);
  ctx.fill();
  const light = cos >= 0 ? 0.3 * cos : 0;
  if (light > 0.02) {
    ctx.fillStyle = `rgba(255,255,255,${light.toFixed(3)})`;
    ctx.fill();
  }
  ctx.strokeStyle = c.hot ? 'rgba(255,220,120,0.8)' : 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------ combo text

/** A spiky star behind big texts (combo, smash, finish). */
export function drawBurst(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, color: string, alpha: number): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(t * 1.5);
  ctx.fillStyle = color;
  ctx.beginPath();
  const n = 12;
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * TAU;
    const rr = i % 2 === 0 ? r : r * 0.55;
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.62);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.62);
  }
  ctx.fill();
  ctx.restore();
}

/** Big bouncy text with an optional burst behind it. age in seconds, life = how long it stays. */
export function drawPopText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  age: number,
  life: number,
  burst: string | null,
  t: number,
): void {
  const k = age / life;
  const pop = age < 0.12 ? 0.6 + (age / 0.12) * 0.6 : 1.2 - Math.min(0.2, (age - 0.12) * 1.5);
  const alpha = 1 - Math.max(0, (k - 0.6) / 0.4);
  if (burst) drawBurst(ctx, x, y, size * 1.5 * pop, t, rgba(burst, 0.45), alpha * 0.8);
  drawText(ctx, text, x, y, {
    size: size * pop,
    weight: 900,
    color,
    outline: 'rgba(20,6,30,0.65)',
    outlineWidth: Math.max(5, size * 0.22),
    alpha,
  });
}
