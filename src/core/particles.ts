/** A small particle system for sparkles, debris, shards, embers and trails. */

export type ParticleShape = 'circle' | 'square' | 'shard' | 'spark';

export interface ParticleOpts {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  life?: number;
  size?: number;
  color: string;
  gravity?: number;
  /** Air resistance per second (0 = none). */
  drag?: number;
  shape?: ParticleShape;
  /** Additive blending: looks like light. */
  glow?: boolean;
  spin?: number;
  /** Shrinks towards the end of its life. */
  shrink?: boolean;
}

interface Particle extends Required<ParticleOpts> {
  age: number;
  rot: number;
}

const MAX_PARTICLES = 700;

export function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export class Particles {
  private list: Particle[] = [];

  get count(): number {
    return this.list.length;
  }

  emit(o: ParticleOpts): void {
    if (this.list.length >= MAX_PARTICLES) this.list.shift();
    this.list.push({
      vx: 0,
      vy: 0,
      life: 0.8,
      size: 4,
      gravity: 0,
      drag: 0,
      shape: 'circle',
      glow: false,
      spin: 0,
      shrink: true,
      ...o,
      age: 0,
      rot: Math.random() * Math.PI * 2,
    });
  }

  /** Emits count particles around x/y; make() returns the per-particle options. */
  burst(x: number, y: number, count: number, make: (i: number) => Omit<ParticleOpts, 'x' | 'y'> & { x?: number; y?: number }): void {
    for (let i = 0; i < count; i++) this.emit({ x, y, ...make(i) });
  }

  clear(): void {
    this.list = [];
  }

  update(dt: number): void {
    for (const p of this.list) {
      p.age += dt;
      if (p.drag) {
        const k = Math.max(0, 1 - p.drag * dt);
        p.vx *= k;
        p.vy *= k;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
    }
    this.list = this.list.filter((p) => p.age < p.life);
  }

  render(ctx: CanvasRenderingContext2D, offsetY = 0): void {
    for (const p of this.list) {
      const k = p.age / p.life;
      const size = p.shrink ? p.size * (1 - k * 0.8) : p.size;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - k * k);
      if (p.glow) ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y - offsetY);
      ctx.rotate(p.rot);
      switch (p.shape) {
        case 'circle':
          ctx.beginPath();
          ctx.arc(0, 0, size, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'square':
          ctx.fillRect(-size, -size, size * 2, size * 2);
          break;
        case 'shard':
          ctx.beginPath();
          ctx.moveTo(0, -size * 1.4);
          ctx.lineTo(size, size);
          ctx.lineTo(-size * 0.8, size * 0.6);
          ctx.closePath();
          ctx.fill();
          break;
        case 'spark':
          ctx.fillRect(-size * 2.5, -size * 0.35, size * 5, size * 0.7);
          ctx.fillRect(-size * 0.35, -size * 2.5, size * 0.7, size * 5);
          break;
      }
      ctx.restore();
    }
  }
}
