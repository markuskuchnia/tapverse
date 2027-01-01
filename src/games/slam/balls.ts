/**
 * The balls of the Slam Hop shop. They only change the look (ball, trail, swish effect),
 * never the rules. Drawn in code; the more expensive, the more alive.
 */
import { Particles, rand } from '../../core/particles';
import { drawCircle, drawGlow } from '../../core/ui';

export type TrailKind =
  | 'none'
  | 'dust'
  | 'bubbles'
  | 'drops'
  | 'sparkle'
  | 'ice'
  | 'pixel'
  | 'embers'
  | 'glow'
  | 'coins'
  | 'bolt'
  | 'stars'
  | 'rainbow'
  | 'fire'
  | 'nova';

export type SwishKind = 'ring' | 'bubbles' | 'drops' | 'sparkle' | 'snow' | 'hearts' | 'pixels' | 'embers' | 'coins' | 'bolt' | 'stars' | 'rainbow' | 'flames' | 'nova';

export interface BallDef {
  id: string;
  name: string;
  price: number;
  /** Main color for effects. */
  color: string;
  trail: TrailKind;
  trailColor: string;
  swish: SwishKind;
  /** Soft light around the ball. */
  halo?: string;
  /** Painted inside the ball, turned with the ball (ctx is at the middle, clipped). */
  paint(ctx: CanvasRenderingContext2D, r: number, t: number): void;
  /** Drawn behind the ball, not turned. */
  back?(ctx: CanvasRenderingContext2D, r: number, t: number): void;
  /** Drawn on top, not turned (rings, arcs, eyes). dir = flight direction in rad. */
  front?(ctx: CanvasRenderingContext2D, r: number, t: number, dir: number): void;
  /** Strength of the 3D shading (0 = flat, glowing balls). */
  shade?: number;
}

// ---------------------------------------------------------------- helpers

function seams(ctx: CanvasRenderingContext2D, r: number, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(0, r);
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.moveTo(-r * 0.66, -r * 0.76);
  ctx.quadraticCurveTo(-r * 0.12, 0, -r * 0.66, r * 0.76);
  ctx.moveTo(r * 0.66, -r * 0.76);
  ctx.quadraticCurveTo(r * 0.12, 0, r * 0.66, r * 0.76);
  ctx.stroke();
}

function fillBase(ctx: CanvasRenderingContext2D, r: number, light: string, mid: string, dark: string): void {
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
  g.addColorStop(0, light);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function jagged(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, seed: number, amp: number): void {
  ctx.moveTo(x0, y0);
  const n = 6;
  for (let i = 1; i < n; i++) {
    const k = i / n;
    const off = Math.sin(seed * 12.9898 + i * 78.233) * amp;
    const nx = -(y1 - y0);
    const ny = x1 - x0;
    const l = Math.hypot(nx, ny) || 1;
    ctx.lineTo(x0 + (x1 - x0) * k + (nx / l) * off, y0 + (y1 - y0) * k + (ny / l) * off);
  }
  ctx.lineTo(x1, y1);
}

// ---------------------------------------------------------------- the balls

export const BALLS: readonly BallDef[] = [
  {
    id: 'classic',
    name: 'Klassik',
    price: 0,
    color: '#ff8a2b',
    trail: 'none',
    trailColor: '#ffb070',
    swish: 'ring',
    paint: (ctx, r) => {
      fillBase(ctx, r, '#ffb35c', '#f57a1f', '#b84a0c');
      seams(ctx, r, '#2a1206', r * 0.09);
    },
  },
  {
    id: 'asphalt',
    name: 'Asphalt',
    price: 100,
    color: '#b5523a',
    trail: 'dust',
    trailColor: '#b9ada2',
    swish: 'ring',
    paint: (ctx, r) => {
      fillBase(ctx, r, '#d9785a', '#a2452f', '#5e2416');
      // scuffs
      ctx.fillStyle = 'rgba(40,20,10,0.35)';
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * r * 0.55, Math.sin(a * 1.3) * r * 0.55, r * 0.16, r * 0.07, a, 0, Math.PI * 2);
        ctx.fill();
      }
      seams(ctx, r, '#e9e2d6', r * 0.08);
    },
  },
  {
    id: 'gum',
    name: 'Kaugummi',
    price: 250,
    color: '#ff6bcf',
    trail: 'bubbles',
    trailColor: '#ffb8ea',
    swish: 'bubbles',
    paint: (ctx, r) => {
      fillBase(ctx, r, '#ffd1f1', '#ff6bcf', '#c2187a');
      seams(ctx, r, '#ffffff', r * 0.08);
    },
    front: (ctx, r, t) => {
      // a little gum bubble that grows and pops
      const k = (t * 0.6) % 1;
      const br = r * 0.42 * Math.sin(k * Math.PI);
      if (br > 1) {
        drawCircle(ctx, r * 0.78, -r * 0.62, br, 'rgba(255,150,220,0.55)');
        drawCircle(ctx, r * 0.7, -r * 0.72, br * 0.3, 'rgba(255,255,255,0.7)');
      }
    },
  },
  {
    id: 'melon',
    name: 'Melone',
    price: 400,
    color: '#3fcf5a',
    trail: 'drops',
    trailColor: '#ff5a72',
    swish: 'drops',
    paint: (ctx, r) => {
      fillBase(ctx, r, '#9cf08a', '#3fb24a', '#17622a');
      ctx.strokeStyle = '#0f4a1c';
      ctx.lineWidth = r * 0.16;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        const x = i * r * 0.42;
        ctx.moveTo(x, -r);
        ctx.bezierCurveTo(x + r * 0.15, -r * 0.4, x - r * 0.15, r * 0.3, x, r);
        ctx.stroke();
      }
    },
  },
  {
    id: 'felt',
    name: 'Filzball',
    price: 600,
    color: '#d8ff3a',
    trail: 'dust',
    trailColor: '#e9ff8a',
    swish: 'sparkle',
    paint: (ctx, r) => {
      fillBase(ctx, r, '#f4ff9c', '#d4f72a', '#8aa80e');
      // fuzz
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      for (let i = 0; i < 40; i++) {
        const a = i * 2.39996;
        const d = Math.sqrt((i + 0.5) / 40) * r;
        ctx.fillRect(Math.cos(a) * d, Math.sin(a) * d, 1.4, 1.4);
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = r * 0.11;
      ctx.beginPath();
      ctx.moveTo(-r, -r * 0.35);
      ctx.bezierCurveTo(-r * 0.3, -r * 0.1, -r * 0.3, r * 0.9, r * 0.1, r);
      ctx.moveTo(r, r * 0.35);
      ctx.bezierCurveTo(r * 0.3, r * 0.1, r * 0.3, -r * 0.9, -r * 0.1, -r);
      ctx.stroke();
    },
  },
  {
    id: 'disco',
    name: 'Disko',
    price: 850,
    color: '#c9d8ff',
    trail: 'sparkle',
    trailColor: '#ffffff',
    swish: 'sparkle',
    halo: 'rgba(200,220,255,0.35)',
    paint: (ctx, r, t) => {
      fillBase(ctx, r, '#f2f6ff', '#9aa8c8', '#3e4a66');
      const s = r / 3.2;
      for (let gy = -4; gy <= 4; gy++) {
        for (let gx = -4; gx <= 4; gx++) {
          const x = gx * s;
          const y = gy * s;
          if (x * x + y * y > r * r * 1.1) continue;
          const f = Math.sin(t * 5 + gx * 1.7 + gy * 2.3);
          const hue = (gx * 40 + gy * 25 + t * 90) % 360;
          ctx.fillStyle = f > 0.75 ? `hsl(${hue},90%,80%)` : `rgba(255,255,255,${0.1 + 0.25 * (f * 0.5 + 0.5)})`;
          ctx.fillRect(x - s / 2 + 0.6, y - s / 2 + 0.6, s - 1.2, s - 1.2);
        }
      }
    },
    front: (ctx, r, t) => {
      const k = (t * 1.3) % 1;
      if (k < 0.3) star(ctx, -r * 0.4, -r * 0.45, r * 0.35 * Math.sin((k / 0.3) * Math.PI), '#ffffff');
    },
  },
  {
    id: 'ice',
    name: 'Eiskristall',
    price: 1200,
    color: '#8fe6ff',
    trail: 'ice',
    trailColor: '#d8f6ff',
    swish: 'snow',
    halo: 'rgba(140,220,255,0.35)',
    paint: (ctx, r) => {
      fillBase(ctx, r, '#f2fdff', '#8fdcff', '#2f7fb8');
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = r * 0.06;
      // crystal facets
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        const ax = Math.cos(a) * r * 0.55;
        const ay = Math.sin(a) * r * 0.55;
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax + Math.cos(a + 0.6) * r * 0.25, ay + Math.sin(a + 0.6) * r * 0.25);
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax + Math.cos(a - 0.6) * r * 0.25, ay + Math.sin(a - 0.6) * r * 0.25);
      }
      ctx.stroke();
    },
  },
  {
    id: 'smiley',
    name: 'Grinsi',
    price: 1600,
    color: '#ffd23f',
    trail: 'sparkle',
    trailColor: '#ffe27a',
    swish: 'hearts',
    paint: (ctx, r) => {
      fillBase(ctx, r, '#fff3a0', '#ffd23f', '#d98e00');
    },
    front: (ctx, r, t) => {
      // the face always looks at you; blinks now and then
      const blink = t % 3.2 < 0.12;
      ctx.fillStyle = '#3a2200';
      if (blink) {
        ctx.fillRect(-r * 0.45, -r * 0.22, r * 0.3, r * 0.08);
        ctx.fillRect(r * 0.15, -r * 0.22, r * 0.3, r * 0.08);
      } else {
        ctx.beginPath();
        ctx.ellipse(-r * 0.3, -r * 0.2, r * 0.11, r * 0.18, 0, 0, Math.PI * 2);
        ctx.ellipse(r * 0.3, -r * 0.2, r * 0.11, r * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#3a2200';
      ctx.lineWidth = r * 0.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, r * 0.05, r * 0.48, 0.25 * Math.PI, 0.75 * Math.PI);
      ctx.stroke();
      drawCircle(ctx, -r * 0.55, r * 0.2, r * 0.13, 'rgba(255,110,90,0.45)');
      drawCircle(ctx, r * 0.55, r * 0.2, r * 0.13, 'rgba(255,110,90,0.45)');
    },
  },
  {
    id: 'pixel',
    name: 'Pixel',
    price: 2000,
    color: '#ff7a2f',
    trail: 'pixel',
    trailColor: '#ff9a4f',
    swish: 'pixels',
    shade: 0.35,
    paint: (ctx, r) => {
      const s = r / 4;
      for (let gy = -4; gy < 4; gy++) {
        for (let gx = -4; gx < 4; gx++) {
          const cx = (gx + 0.5) * s;
          const cy = (gy + 0.5) * s;
          if (cx * cx + cy * cy > r * r) continue;
          const seam = gx === -1 || gy === -1 || Math.abs(Math.abs(gx + 0.5) - 2.6 + Math.abs(gy + 0.5) * 0.25) < 0.5;
          const light = gx + gy < -3;
          ctx.fillStyle = seam ? '#2a1206' : light ? '#ffb15c' : gx + gy > 3 ? '#c4500f' : '#ff7a2f';
          ctx.fillRect(gx * s, gy * s, s + 0.5, s + 0.5);
        }
      }
    },
  },
  {
    id: 'planet',
    name: 'Planet',
    price: 2600,
    color: '#5cc8ff',
    trail: 'glow',
    trailColor: '#7fd8ff',
    swish: 'ring',
    back: (ctx, r) => {
      ctx.strokeStyle = 'rgba(255,220,160,0.55)';
      ctx.lineWidth = r * 0.16;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.6, r * 0.42, -0.35, Math.PI, Math.PI * 2);
      ctx.stroke();
    },
    paint: (ctx, r) => {
      fillBase(ctx, r, '#a8ecff', '#3f8de0', '#10306e');
      ctx.fillStyle = '#4fcf7a';
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, -r * 0.2, r * 0.38, r * 0.24, 0.5, 0, Math.PI * 2);
      ctx.ellipse(r * 0.35, r * 0.35, r * 0.3, r * 0.2, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(-r, -r * 0.62, r * 2, r * 0.08);
      ctx.fillRect(-r, r * 0.05, r * 2, r * 0.06);
    },
    front: (ctx, r) => {
      ctx.strokeStyle = 'rgba(255,225,170,0.9)';
      ctx.lineWidth = r * 0.16;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.6, r * 0.42, -0.35, 0, Math.PI);
      ctx.stroke();
    },
  },
  {
    id: 'lava',
    name: 'Lava',
    price: 3300,
    color: '#ff6a1f',
    trail: 'embers',
    trailColor: '#ffa13d',
    swish: 'embers',
    halo: 'rgba(255,100,30,0.45)',
    paint: (ctx, r, t) => {
      fillBase(ctx, r, '#5a3a30', '#2e1c18', '#120a08');
      const pulse = 0.65 + 0.35 * Math.sin(t * 4);
      ctx.strokeStyle = `rgba(255,${Math.round(120 + 80 * pulse)},40,${0.7 + 0.3 * pulse})`;
      ctx.lineWidth = r * 0.12;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      jagged(ctx, -r, -r * 0.2, r, r * 0.1, 1, r * 0.18);
      jagged(ctx, -r * 0.3, -r, r * 0.1, r, 2, r * 0.2);
      jagged(ctx, -r * 0.9, r * 0.6, -r * 0.1, r * 0.05, 3, r * 0.1);
      jagged(ctx, r * 0.2, -r * 0.2, r * 0.8, -r * 0.8, 4, r * 0.1);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,240,180,${0.6 * pulse})`;
      ctx.lineWidth = r * 0.04;
      ctx.stroke();
    },
  },
  {
    id: 'neon',
    name: 'Neon',
    price: 4200,
    color: '#3ff0ff',
    trail: 'glow',
    trailColor: '#ff4fd8',
    swish: 'ring',
    halo: 'rgba(63,240,255,0.5)',
    shade: 0.5,
    paint: (ctx, r, t) => {
      fillBase(ctx, r, '#2a2f4a', '#12142a', '#05060f');
      const hue = 185 + 120 * (0.5 + 0.5 * Math.sin(t * 1.5));
      seams(ctx, r, `hsla(${hue},100%,60%,0.35)`, r * 0.3);
      seams(ctx, r, `hsl(${hue},100%,70%)`, r * 0.1);
      seams(ctx, r, '#ffffff', r * 0.03);
    },
    front: (ctx, r, t) => {
      ctx.strokeStyle = `rgba(63,240,255,${0.5 + 0.3 * Math.sin(t * 6)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
      ctx.stroke();
    },
  },
  {
    id: 'gold',
    name: 'Goldstück',
    price: 5200,
    color: '#ffd23f',
    trail: 'coins',
    trailColor: '#ffe27a',
    swish: 'coins',
    halo: 'rgba(255,210,63,0.45)',
    paint: (ctx, r, t) => {
      fillBase(ctx, r, '#fff6c0', '#f2b81f', '#8a5a00');
      seams(ctx, r, '#9a6a00', r * 0.1);
      seams(ctx, r, 'rgba(255,245,190,0.6)', r * 0.03);
      // a glint wanders over the ball
      const gx = ((t * 0.8) % 1.6 - 0.8) * r * 2.4;
      const g = ctx.createLinearGradient(gx - r * 0.4, -r, gx + r * 0.4, r);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.65)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, r * 2, r * 2);
    },
    front: (ctx, r, t) => {
      const k = (t * 0.9) % 1;
      if (k < 0.25) star(ctx, r * 0.45, -r * 0.5, r * 0.4 * Math.sin((k / 0.25) * Math.PI), '#fffbe0');
    },
  },
  {
    id: 'thunder',
    name: 'Donnerball',
    price: 6500,
    color: '#9a7bff',
    trail: 'bolt',
    trailColor: '#c8b8ff',
    swish: 'bolt',
    halo: 'rgba(150,120,255,0.55)',
    paint: (ctx, r, t) => {
      fillBase(ctx, r, '#8a7cff', '#3a2a9e', '#120a3a');
      const flick = Math.floor(t * 14);
      ctx.strokeStyle = '#e8e0ff';
      ctx.lineWidth = r * 0.07;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = flick * 0.7 + i * 2.1;
        jagged(ctx, 0, 0, Math.cos(a) * r, Math.sin(a) * r, flick + i, r * 0.15);
      }
      ctx.stroke();
      drawCircle(ctx, 0, 0, r * 0.22, 'rgba(230,220,255,0.9)');
    },
    front: (ctx, r, t) => {
      // arcs jump around the ball
      const flick = Math.floor(t * 12);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(200,180,255,0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 2; i++) {
        const a = flick * 1.9 + i * 3;
        const x0 = Math.cos(a) * r;
        const y0 = Math.sin(a) * r;
        const x1 = Math.cos(a + 0.5) * r * 1.55;
        const y1 = Math.sin(a + 0.5) * r * 1.55;
        jagged(ctx, x0, y0, x1, y1, flick * 3 + i, r * 0.18);
      }
      ctx.stroke();
      ctx.restore();
    },
  },
  {
    id: 'galaxy',
    name: 'Galaxie',
    price: 8000,
    color: '#b06bff',
    trail: 'stars',
    trailColor: '#e0c8ff',
    swish: 'stars',
    halo: 'rgba(160,100,255,0.5)',
    shade: 0.6,
    paint: (ctx, r, t) => {
      fillBase(ctx, r, '#3a1f6e', '#1a0e3a', '#07031a');
      // a slowly turning spiral of stars
      ctx.save();
      ctx.rotate(t * 0.8);
      for (let arm = 0; arm < 2; arm++) {
        for (let i = 0; i < 26; i++) {
          const k = i / 26;
          const a = arm * Math.PI + k * 4.2;
          const d = k * r * 0.95;
          const c = i % 3 === 0 ? '#ffd1f1' : i % 3 === 1 ? '#a8d8ff' : '#ffffff';
          drawCircle(ctx, Math.cos(a) * d, Math.sin(a) * d, (1 - k) * r * 0.09 + 0.6, c);
        }
      }
      ctx.restore();
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.45);
      g.addColorStop(0, 'rgba(255,240,255,0.95)');
      g.addColorStop(1, 'rgba(200,120,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, r * 2, r * 2);
    },
  },
  {
    id: 'rainbow',
    name: 'Regenbogen',
    price: 10000,
    color: '#ff5d73',
    trail: 'rainbow',
    trailColor: '#ffffff',
    swish: 'rainbow',
    halo: 'rgba(255,255,255,0.35)',
    paint: (ctx, r, t) => {
      const bands = 7;
      for (let i = 0; i < bands; i++) {
        ctx.fillStyle = `hsl(${(i * 360) / bands + t * 120},95%,60%)`;
        ctx.fillRect(-r, -r + (i * 2 * r) / bands, r * 2, (2 * r) / bands + 0.6);
      }
      seams(ctx, r, 'rgba(255,255,255,0.9)', r * 0.07);
    },
  },
  {
    id: 'dragon',
    name: 'Drachenauge',
    price: 12500,
    color: '#ff3b2f',
    trail: 'fire',
    trailColor: '#ff8a2b',
    swish: 'flames',
    halo: 'rgba(255,70,30,0.6)',
    paint: (ctx, r) => {
      fillBase(ctx, r, '#ff6a4f', '#b3121e', '#3a0306');
      // scales
      ctx.strokeStyle = 'rgba(40,0,0,0.55)';
      ctx.lineWidth = r * 0.05;
      const s = r * 0.36;
      for (let row = -3; row <= 3; row++) {
        for (let col = -3; col <= 3; col++) {
          const x = col * s + (row % 2 ? s / 2 : 0);
          const y = row * s * 0.8;
          ctx.beginPath();
          ctx.arc(x, y, s * 0.55, 0.1 * Math.PI, 0.9 * Math.PI);
          ctx.stroke();
        }
      }
    },
    front: (ctx, r, t, dir) => {
      // a golden eye that looks where the ball flies
      const blink = t % 4 < 0.1 ? 0.15 : 1;
      const ex = Math.cos(dir) * r * 0.18;
      const ey = Math.sin(dir) * r * 0.18;
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.ellipse(ex, ey, r * 0.5, r * 0.32 * blink, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5a0a00';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#150000';
      ctx.beginPath();
      ctx.ellipse(ex + Math.cos(dir) * r * 0.12, ey + Math.sin(dir) * r * 0.08, r * 0.08, r * 0.28 * blink, 0, 0, Math.PI * 2);
      ctx.fill();
      drawCircle(ctx, ex - r * 0.18, ey - r * 0.1 * blink, r * 0.07, 'rgba(255,255,255,0.85)');
    },
  },
  {
    id: 'nova',
    name: 'Supernova',
    price: 15000,
    color: '#fff1a8',
    trail: 'nova',
    trailColor: '#ffe27a',
    swish: 'nova',
    halo: 'rgba(255,220,120,0.8)',
    shade: 0,
    back: (ctx, r, t) => {
      // corona: turning rays
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6 + t * 0.9;
        const len = r * (1.5 + 0.35 * Math.sin(t * 5 + i * 1.7));
        const g = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
        g.addColorStop(0, 'rgba(255,240,170,0.9)');
        g.addColorStop(1, 'rgba(255,140,40,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.2) * r * 0.8, Math.sin(a - 0.2) * r * 0.8);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.lineTo(Math.cos(a + 0.2) * r * 0.8, Math.sin(a + 0.2) * r * 0.8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    },
    paint: (ctx, r, t) => {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, '#fff3b0');
      g.addColorStop(0.8, '#ffb13d');
      g.addColorStop(1, '#ff6a1f');
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      // boiling spots
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + t * 0.6;
        const d = r * (0.45 + 0.2 * Math.sin(t * 2 + i));
        drawCircle(ctx, Math.cos(a) * d, Math.sin(a) * d, r * 0.14, 'rgba(255,170,60,0.45)');
      }
      seams(ctx, r, 'rgba(255,120,30,0.5)', r * 0.06);
    },
  },
];

export function findBall(id: string): BallDef {
  return BALLS.find((b) => b.id === id) ?? BALLS[0];
}

/** Draws a ball. rot = turn angle, dir = flight direction (for eyes), t = time. */
export function drawBall(
  ctx: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number,
  r: number,
  rot: number,
  t: number,
  dir = 0,
): void {
  const def = findBall(id);
  ctx.save();
  ctx.translate(x, y);
  if (def.halo) drawGlow(ctx, 0, 0, r * 2.2, def.halo);
  if (def.back) def.back(ctx, r, t);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.save();
  ctx.rotate(rot);
  def.paint(ctx, r, t);
  ctx.restore();
  const shade = def.shade ?? 1;
  if (shade > 0) {
    const g = ctx.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.05, 0, 0, r);
    g.addColorStop(0, `rgba(255,255,255,${0.45 * shade})`);
    g.addColorStop(0.35, 'rgba(255,255,255,0)');
    g.addColorStop(0.75, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(0,0,0,${0.45 * shade})`);
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
  }
  ctx.restore();
  if (def.front) def.front(ctx, r, t, dir);
  ctx.restore();
}

// ---------------------------------------------------------------- trails and swish effects

/** The ribbon trail of a ball plus the particles it sheds. */
export class BallTrail {
  private points: Array<{ x: number; y: number }> = [];
  private emit = 0;

  reset(): void {
    this.points = [];
  }

  /** Call once per frame with the ball position (jumps, e.g. at the screen edge, cut the ribbon). */
  update(def: BallDef, x: number, y: number, dt: number, speed: number, particles: Particles): void {
    const last = this.points[this.points.length - 1];
    if (last && Math.hypot(last.x - x, last.y - y) > 120) this.points = [];
    this.points.push({ x, y });
    if (this.points.length > 16) this.points.shift();
    if (speed < 60) return;
    this.emit += dt * (speed / 300) * 30;
    while (this.emit >= 1) {
      this.emit -= 1;
      shed(def, x, y, particles);
    }
  }

  draw(ctx: CanvasRenderingContext2D, def: BallDef, r: number, t: number): void {
    const p = this.points;
    if (p.length < 3) return;
    const kind = def.trail;
    if (kind !== 'glow' && kind !== 'rainbow' && kind !== 'bolt' && kind !== 'nova' && kind !== 'stars' && kind !== 'fire') return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 1; i < p.length; i++) {
      const k = i / p.length;
      ctx.lineWidth = r * (kind === 'rainbow' ? 1.2 : kind === 'nova' || kind === 'fire' ? 1.4 : 0.8) * k;
      if (kind === 'rainbow') ctx.strokeStyle = `hsla(${(i * 24 + t * 200) % 360},95%,60%,${0.55 * k})`;
      else if (kind === 'nova') ctx.strokeStyle = `rgba(255,${Math.round(180 + 60 * k)},${Math.round(80 + 120 * k)},${0.6 * k})`;
      else if (kind === 'fire') ctx.strokeStyle = `rgba(255,${Math.round(60 + 120 * k)},30,${0.45 * k})`;
      else if (kind === 'stars') ctx.strokeStyle = `rgba(170,120,255,${0.35 * k})`;
      else ctx.strokeStyle = hexA(def.trailColor, 0.5 * k);
      ctx.beginPath();
      if (kind === 'bolt') {
        const a = p[i - 1];
        const b = p[i];
        const j = Math.sin(i * 7.1 + Math.floor(t * 20)) * 6;
        ctx.moveTo(a.x, a.y);
        ctx.lineTo((a.x + b.x) / 2 + j, (a.y + b.y) / 2 - j);
        ctx.lineTo(b.x, b.y);
      } else {
        ctx.moveTo(p[i - 1].x, p[i - 1].y);
        ctx.lineTo(p[i].x, p[i].y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function shed(def: BallDef, x: number, y: number, particles: Particles): void {
  const c = def.trailColor;
  switch (def.trail) {
    case 'none':
    case 'glow':
    case 'rainbow':
      return;
    case 'dust':
      if (Math.random() < 0.5) return;
      particles.emit({ x: x + rand(-8, 8), y: y + rand(-8, 8), vx: rand(-20, 20), vy: rand(-20, 10), life: 0.5, size: rand(3, 6), color: hexA(c, 0.5), drag: 2 });
      return;
    case 'bubbles':
      if (Math.random() < 0.6) return;
      particles.emit({ x: x + rand(-10, 10), y: y + rand(-10, 10), vy: rand(-40, -10), life: 0.7, size: rand(2, 5), color: hexA(c, 0.7), shrink: false });
      return;
    case 'drops':
      if (Math.random() < 0.6) return;
      particles.emit({ x, y, vx: rand(-40, 40), vy: rand(-60, 0), gravity: 700, life: 0.6, size: rand(2, 3.5), color: c });
      return;
    case 'sparkle':
    case 'coins':
      if (Math.random() < 0.5) return;
      particles.emit({ x: x + rand(-12, 12), y: y + rand(-12, 12), life: 0.5, size: rand(1.5, 3), color: c, shape: 'spark', glow: true, spin: rand(-4, 4) });
      return;
    case 'ice':
      if (Math.random() < 0.5) return;
      particles.emit({ x: x + rand(-10, 10), y: y + rand(-10, 10), vy: rand(10, 40), life: 0.8, size: rand(1.5, 3), color: c, shape: 'spark', spin: rand(-3, 3) });
      return;
    case 'pixel':
      if (Math.random() < 0.4) return;
      particles.emit({ x: Math.round((x + rand(-10, 10)) / 4) * 4, y: Math.round((y + rand(-10, 10)) / 4) * 4, life: 0.5, size: rand(2, 3.5), color: Math.random() < 0.5 ? c : '#ffd23f', shape: 'square', shrink: true });
      return;
    case 'embers':
    case 'fire':
      particles.emit({ x: x + rand(-10, 10), y: y + rand(-10, 10), vx: rand(-20, 20), vy: rand(-90, -30), life: rand(0.3, 0.6), size: rand(2, def.trail === 'fire' ? 6 : 3.5), color: Math.random() < 0.5 ? c : '#ffd23f', glow: true });
      return;
    case 'bolt':
      if (Math.random() < 0.6) return;
      particles.emit({ x: x + rand(-14, 14), y: y + rand(-14, 14), life: 0.25, size: rand(1.5, 3), color: c, shape: 'spark', glow: true, spin: 10 });
      return;
    case 'stars':
      if (Math.random() < 0.4) return;
      particles.emit({ x: x + rand(-12, 12), y: y + rand(-12, 12), vx: rand(-15, 15), vy: rand(-15, 15), life: 0.9, size: rand(1.5, 3), color: `hsl(${Math.floor(rand(200, 320))},90%,80%)`, shape: 'spark', glow: true, spin: rand(-3, 3) });
      return;
    case 'nova':
      particles.emit({ x: x + rand(-8, 8), y: y + rand(-8, 8), vx: rand(-50, 50), vy: rand(-50, 50), life: 0.5, size: rand(2, 4), color: Math.random() < 0.5 ? '#fff6c0' : '#ffb13d', glow: true, shape: Math.random() < 0.3 ? 'spark' : 'circle' });
      return;
  }
}

/** Particles of a swish in the ball's own style (x, y = middle of the rim). */
export function swishBurst(def: BallDef, x: number, y: number, particles: Particles, big: boolean): void {
  const n = big ? 46 : 26;
  const kind = def.swish;
  particles.burst(x, y, n, (i) => {
    const a = (i / n) * Math.PI * 2 + rand(-0.2, 0.2);
    const sp = rand(120, big ? 420 : 300);
    const base = { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, gravity: 380, life: rand(0.5, 1), drag: 1.2 };
    switch (kind) {
      case 'bubbles':
        return { ...base, size: rand(3, 7), color: 'rgba(255,170,230,0.8)', gravity: -60, shrink: false };
      case 'drops':
        return { ...base, size: rand(2, 4), color: i % 4 === 0 ? '#1a1a1a' : '#ff4d6a', gravity: 800 };
      case 'sparkle':
        return { ...base, size: rand(2, 4), color: '#ffffff', shape: 'spark' as const, glow: true, spin: rand(-6, 6) };
      case 'snow':
        return { ...base, size: rand(2, 4), color: '#e6fbff', shape: 'spark' as const, gravity: 120, spin: rand(-3, 3) };
      case 'hearts':
        return { ...base, size: rand(3, 5), color: i % 2 ? '#ff5d8a' : '#ffd23f', shape: 'square' as const, spin: rand(-5, 5) };
      case 'pixels':
        return { ...base, size: rand(2.5, 4.5), color: i % 3 === 0 ? '#ffd23f' : def.color, shape: 'square' as const };
      case 'embers':
      case 'flames':
        return { ...base, size: rand(3, kind === 'flames' ? 8 : 5), color: i % 3 === 0 ? '#ffd23f' : '#ff6a1f', glow: true, gravity: -200 };
      case 'coins':
        return { ...base, size: rand(3, 5), color: '#ffd23f', shape: 'square' as const, spin: rand(-8, 8), gravity: 700 };
      case 'bolt':
        return { ...base, size: rand(2, 4), color: '#d8ccff', shape: 'spark' as const, glow: true, spin: 12, life: rand(0.3, 0.6) };
      case 'stars':
        return { ...base, size: rand(2, 4), color: `hsl(${Math.floor(rand(200, 320))},90%,80%)`, shape: 'spark' as const, glow: true, spin: rand(-4, 4) };
      case 'rainbow':
        return { ...base, size: rand(3, 5), color: `hsl(${Math.floor((i / n) * 360)},95%,62%)`, glow: true };
      case 'nova':
        return { ...base, vx: base.vx * 1.4, vy: base.vy * 1.4, size: rand(2, 5), color: i % 2 ? '#fff6c0' : '#ffb13d', glow: true, shape: i % 3 === 0 ? ('spark' as const) : ('circle' as const) };
      case 'ring':
      default:
        return { ...base, size: rand(2, 4), color: def.color, glow: true };
    }
  });
}
