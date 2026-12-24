import { H, W, drawGlow } from '../../core/ui';
import type { Ambient } from './palette';

interface Mote {
  kind: Ambient;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  spin: number;
  color: string;
}

const MAX: Record<Ambient, number> = { petals: 18, leaves: 22, fireflies: 22, snow: 60 };
const PETALS = ['#ffffff', '#ffd1e3', '#ff9cc6', '#fff3a8'];
const LEAVES = ['#e0523a', '#ff8a3d', '#ffbe3d', '#c9602f'];

/** Weather of the zone: petals, falling leaves, fireflies or snow. Screen space, capped. */
export class AmbientFx {
  private motes: Mote[] = [];
  private spawn = 0;

  clear(): void {
    this.motes = [];
  }

  get count(): number {
    return this.motes.length;
  }

  /** dy = how far the camera moved down the screen this step (world scrolls). */
  update(dt: number, kind: Ambient, dy: number): void {
    this.spawn += dt;
    const max = MAX[kind];
    const every = kind === 'snow' ? 0.05 : 0.22;
    const alive = this.motes.filter((m) => m.kind === kind).length;
    while (this.spawn > every) {
      this.spawn -= every;
      if (alive < max && this.motes.length < 70) this.motes.push(this.make(kind));
    }
    for (const m of this.motes) {
      m.age += dt;
      if (m.kind === 'fireflies') {
        m.vx += (Math.random() - 0.5) * 60 * dt;
        m.vy += (Math.random() - 0.5) * 60 * dt;
        m.vx *= 0.98;
        m.vy *= 0.98;
      }
      m.x += (m.vx + Math.sin(m.age * 2 + m.spin) * (m.kind === 'fireflies' ? 0 : 14)) * dt;
      m.y += m.vy * dt + dy;
    }
    this.motes = this.motes.filter((m) => m.age < m.life && m.y < H + 20 && m.x > -30 && m.x < W + 30);
  }

  private make(kind: Ambient): Mote {
    const r = Math.random;
    switch (kind) {
      case 'petals':
        return { kind, x: r() * W * 1.2 - 40, y: -10 + r() * 200, vx: 20 + r() * 20, vy: 22 + r() * 18, age: 0, life: 9, size: 2.5 + r() * 1.5, spin: r() * 6, color: PETALS[Math.floor(r() * PETALS.length)] };
      case 'leaves':
        return { kind, x: r() * W * 1.2 - 40, y: -10 + r() * 150, vx: 14 + r() * 26, vy: 30 + r() * 25, age: 0, life: 10, size: 3 + r() * 2, spin: r() * 6, color: LEAVES[Math.floor(r() * LEAVES.length)] };
      case 'fireflies':
        return { kind, x: r() * W, y: 80 + r() * (H - 200), vx: (r() - 0.5) * 20, vy: (r() - 0.5) * 20, age: 0, life: 4 + r() * 4, size: 1.6 + r(), spin: r() * 6, color: r() < 0.7 ? '#e6ff7a' : '#9be8ff' };
      case 'snow':
        return { kind, x: r() * W * 1.2 - 40, y: -10 + r() * 100, vx: 10 + r() * 14, vy: 40 + r() * 40, age: 0, life: 14, size: 1.2 + r() * 2, spin: r() * 6, color: '#ffffff' };
    }
  }

  render(ctx: CanvasRenderingContext2D, lamps: number): void {
    for (const m of this.motes) {
      const fade = Math.min(1, m.age * 2, (m.life - m.age) * 1.5);
      if (m.kind === 'fireflies') {
        const blink = 0.5 + 0.5 * Math.sin(m.age * 4 + m.spin);
        drawGlow(ctx, m.x, m.y, 10, m.color === '#9be8ff' ? 'rgba(155,232,255,0.7)' : 'rgba(220,255,120,0.7)', fade * blink * Math.max(0.4, lamps));
        ctx.globalAlpha = fade * (0.4 + 0.6 * blink);
        ctx.fillStyle = m.color;
        ctx.fillRect(m.x - 1, m.y - 1, 2, 2);
        ctx.globalAlpha = 1;
        continue;
      }
      ctx.globalAlpha = fade * (m.kind === 'snow' ? 0.85 : 0.9);
      ctx.fillStyle = m.color;
      if (m.kind === 'snow') {
        ctx.fillRect(m.x, m.y, m.size, m.size);
      } else {
        const w = m.size * (0.4 + 0.6 * Math.abs(Math.cos(m.age * 3 + m.spin)));
        ctx.fillRect(m.x - w / 2, m.y - m.size / 2, w, m.size);
        if (m.kind === 'leaves') ctx.fillRect(m.x - 0.5, m.y - m.size / 2 - 1, 1, 1);
      }
      ctx.globalAlpha = 1;
    }
  }
}
