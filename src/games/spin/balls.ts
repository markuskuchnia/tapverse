/** Ball designs of Spin Drop: data and drawing. Pure looks, they never change the rules. */
import { hash } from '../../core/math';
import { drawCircle, fillRoundRect } from '../../core/ui';

export interface BallDesign {
  id: string;
  name: string;
  price: number;
  /** Color of the trail and the splat marks; 'rainbow' cycles through all colors. */
  trail: string;
}

export const BALLS: readonly BallDesign[] = [
  { id: 'classic', name: 'Flummi', price: 0, trail: '#bfe6ff' },
  { id: 'smiley', name: 'Grinser', price: 30, trail: '#ffd84d' },
  { id: 'tennis', name: 'Tennis', price: 40, trail: '#d7ff4a' },
  { id: 'beach', name: 'Wasserball', price: 50, trail: '#5cc8ff' },
  { id: 'candy', name: 'Bonbon', price: 60, trail: '#ff8fd0' },
  { id: 'moon', name: 'Mond', price: 70, trail: '#c9d3e0' },
  { id: 'ice', name: 'Eiskugel', price: 80, trail: '#a8f0ff' },
  { id: 'eye', name: 'Auge', price: 90, trail: '#7cd2ff' },
  { id: 'soccer', name: 'Fußball', price: 100, trail: '#ffffff' },
  { id: 'planet', name: 'Planet', price: 110, trail: '#ffb46b' },
  { id: 'eight', name: 'Billard', price: 120, trail: '#9aa5b1' },
  { id: 'disco', name: 'Disco', price: 140, trail: '#e0e8ff' },
  { id: 'lava', name: 'Lava', price: 160, trail: '#ff7a1f' },
  { id: 'globe', name: 'Erde', price: 180, trail: '#4dd0e1' },
  { id: 'rainbow', name: 'Regenbogen', price: 220, trail: 'rainbow' },
  { id: 'gold', name: 'Goldkugel', price: 300, trail: '#ffd23f' },
];

export function findBall(id: string): BallDesign {
  return BALLS.find((b) => b.id === id) ?? BALLS[0];
}

/** Trail color at time t (the rainbow ball changes its color). */
export function trailColor(ball: BallDesign, t: number): string {
  return ball.trail === 'rainbow' ? `hsl(${Math.floor((t * 160) % 360)}, 95%, 62%)` : ball.trail;
}

function sphere(ctx: CanvasRenderingContext2D, r: number, light: string, mid: string, dark: string): void {
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, light);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, dark);
  drawCircle(ctx, 0, 0, r, g);
}

/** Round shading and a shiny spot on top of the surface pattern. */
function gloss(ctx: CanvasRenderingContext2D, r: number, strength = 1): void {
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.05, 0, 0, r);
  g.addColorStop(0, `rgba(255,255,255,${0.28 * strength})`);
  g.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.32)');
  drawCircle(ctx, 0, 0, r, g);
  ctx.save();
  ctx.globalAlpha = 0.85 * strength;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-r * 0.36, -r * 0.42, r * 0.26, r * 0.15, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function clipCircle(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
}

/**
 * Draws a ball centered at x/y with radius r.
 * spin = rolling angle (follows the tower), squash > 0 flattens it (landing), < 0 stretches it (falling).
 */
export function drawBall(
  ctx: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number,
  r: number,
  t = 0,
  spin = 0,
  squash = 0,
): void {
  const ball = findBall(id);
  ctx.save();
  ctx.translate(x, y);
  if (squash !== 0) ctx.scale(1 + squash * 0.35, 1 - squash * 0.3);

  switch (ball.id) {
    case 'classic': {
      sphere(ctx, r, '#ffffff', '#e6f2ff', '#7fa8d8');
      ctx.save();
      clipCircle(ctx, r);
      ctx.rotate(spin);
      ctx.strokeStyle = 'rgba(90,150,230,0.45)';
      ctx.lineWidth = r * 0.22;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.05, r * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      gloss(ctx, r);
      break;
    }
    case 'smiley': {
      sphere(ctx, r, '#fff6a0', '#ffd84d', '#e09a12');
      ctx.save();
      ctx.rotate(Math.sin(spin) * 0.25);
      const blink = Math.sin(t * 2.3) > 0.97;
      ctx.fillStyle = '#5a3200';
      if (blink || squash > 0.4) {
        fillRoundRect(ctx, -r * 0.45, -r * 0.25, r * 0.3, r * 0.1, r * 0.05, '#5a3200');
        fillRoundRect(ctx, r * 0.15, -r * 0.25, r * 0.3, r * 0.1, r * 0.05, '#5a3200');
      } else {
        ctx.beginPath();
        ctx.ellipse(-r * 0.3, -r * 0.2, r * 0.11, r * 0.17, 0, 0, Math.PI * 2);
        ctx.ellipse(r * 0.3, -r * 0.2, r * 0.11, r * 0.17, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#5a3200';
      ctx.lineWidth = r * 0.13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, r * 0.02, r * 0.5, Math.PI * 0.18, Math.PI * 0.82);
      ctx.stroke();
      drawCircle(ctx, -r * 0.55, r * 0.22, r * 0.12, 'rgba(255,120,90,0.45)');
      drawCircle(ctx, r * 0.55, r * 0.22, r * 0.12, 'rgba(255,120,90,0.45)');
      ctx.restore();
      gloss(ctx, r, 0.8);
      break;
    }
    case 'tennis': {
      sphere(ctx, r, '#f4ff9a', '#d4f53c', '#86a80f');
      ctx.save();
      clipCircle(ctx, r);
      ctx.rotate(spin);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = r * 0.14;
      ctx.beginPath();
      ctx.arc(-r * 1.25, 0, r * 0.95, -0.9, 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 1.25, 0, r * 0.95, Math.PI - 0.9, Math.PI + 0.9);
      ctx.stroke();
      ctx.restore();
      gloss(ctx, r, 0.6);
      break;
    }
    case 'beach': {
      ctx.save();
      clipCircle(ctx, r);
      ctx.rotate(spin);
      const colors = ['#ff4d5e', '#ffffff', '#3a9bff', '#ffffff', '#ffd23f', '#ffffff'];
      colors.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3);
        ctx.closePath();
        ctx.fill();
      });
      drawCircle(ctx, 0, 0, r * 0.18, '#ffffff');
      ctx.restore();
      gloss(ctx, r);
      break;
    }
    case 'candy': {
      sphere(ctx, r, '#ffffff', '#ffe3f3', '#e79ac7');
      ctx.save();
      clipCircle(ctx, r);
      ctx.rotate(spin * 1.5);
      ctx.strokeStyle = '#ff5fb4';
      ctx.lineWidth = r * 0.24;
      ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        for (let i = 0; i <= 20; i++) {
          const a = (k * Math.PI * 2) / 3 + i * 0.16;
          const rr = (i / 20) * r * 1.05;
          if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.stroke();
      }
      ctx.restore();
      gloss(ctx, r);
      break;
    }
    case 'moon': {
      sphere(ctx, r, '#f2f5fa', '#c3cad6', '#6c7486');
      ctx.save();
      clipCircle(ctx, r);
      ctx.rotate(spin);
      const craters = [
        [-0.35, -0.2, 0.24],
        [0.35, 0.25, 0.3],
        [0.15, -0.5, 0.14],
        [-0.25, 0.5, 0.16],
        [0.6, -0.25, 0.12],
      ];
      for (const [cx, cy, cr] of craters) {
        drawCircle(ctx, cx * r, cy * r, cr * r, 'rgba(90,98,115,0.45)');
        drawCircle(ctx, cx * r + cr * r * 0.2, cy * r + cr * r * 0.2, cr * r * 0.7, 'rgba(150,158,175,0.5)');
      }
      ctx.restore();
      gloss(ctx, r, 0.5);
      break;
    }
    case 'ice': {
      sphere(ctx, r, '#ffffff', '#bff4ff', '#4fb8e0');
      ctx.save();
      clipCircle(ctx, r);
      ctx.rotate(spin);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = Math.max(1, r * 0.07);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
        ctx.lineTo(Math.cos(a + 0.5) * r * 0.75, Math.sin(a + 0.5) * r * 0.75);
      }
      ctx.stroke();
      ctx.restore();
      gloss(ctx, r, 1.2);
      const tw = 0.5 + 0.5 * Math.sin(t * 5);
      ctx.fillStyle = `rgba(255,255,255,${0.5 + tw * 0.5})`;
      const s = r * (0.15 + tw * 0.12);
      ctx.fillRect(r * 0.35 - s, r * 0.1 - s * 0.12, s * 2, s * 0.24);
      ctx.fillRect(r * 0.35 - s * 0.12, r * 0.1 - s, s * 0.24, s * 2);
      break;
    }
    case 'eye': {
      sphere(ctx, r, '#ffffff', '#f7f1ee', '#d8b8b0');
      ctx.save();
      clipCircle(ctx, r);
      ctx.strokeStyle = 'rgba(220,60,60,0.45)';
      ctx.lineWidth = Math.max(1, r * 0.05);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.3 + 0.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.quadraticCurveTo(Math.cos(a + 0.3) * r * 0.7, Math.sin(a + 0.3) * r * 0.7, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
        ctx.stroke();
      }
      // looks around a bit, mostly down where it falls
      const lx = Math.sin(t * 0.9) * r * 0.18;
      const ly = r * 0.12 + Math.cos(t * 1.3) * r * 0.08;
      const iris = ctx.createRadialGradient(lx, ly, 0, lx, ly, r * 0.45);
      iris.addColorStop(0, '#9fe8ff');
      iris.addColorStop(0.7, '#2a8de0');
      iris.addColorStop(1, '#0f3f8a');
      drawCircle(ctx, lx, ly, r * 0.45, iris);
      drawCircle(ctx, lx, ly, r * (squash > 0.3 ? 0.14 : 0.21), '#0a0d18');
      ctx.restore();
      gloss(ctx, r, 1);
      break;
    }
    case 'soccer': {
      sphere(ctx, r, '#ffffff', '#f1f3f7', '#9aa3b5');
      ctx.save();
      clipCircle(ctx, r);
      ctx.rotate(spin);
      const pent = (cx: number, cy: number, pr: number): void => {
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
          if (i === 0) ctx.moveTo(cx + Math.cos(a) * pr, cy + Math.sin(a) * pr);
          else ctx.lineTo(cx + Math.cos(a) * pr, cy + Math.sin(a) * pr);
        }
        ctx.closePath();
        ctx.fill();
      };
      ctx.fillStyle = '#1d2230';
      pent(0, 0, r * 0.32);
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5 + Math.PI / 5;
        pent(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, r * 0.3);
      }
      ctx.restore();
      gloss(ctx, r, 0.8);
      break;
    }
    case 'planet': {
      // ring behind
      ctx.save();
      ctx.rotate(-0.35);
      ctx.strokeStyle = 'rgba(255,220,170,0.55)';
      ctx.lineWidth = r * 0.16;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.55, r * 0.42, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      sphere(ctx, r, '#ffe0b0', '#f39a4a', '#a24a1c');
      ctx.save();
      clipCircle(ctx, r);
      ctx.rotate(-0.35);
      const shift = (spin * r * 0.5) % (r * 0.8);
      for (let i = -3; i <= 3; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,240,210,0.35)' : 'rgba(150,60,20,0.3)';
        ctx.fillRect(-r, i * r * 0.32 + shift * 0.2 - r * 0.08, r * 2, r * 0.16);
      }
      ctx.restore();
      gloss(ctx, r, 0.7);
      // ring in front
      ctx.save();
      ctx.rotate(-0.35);
      ctx.strokeStyle = 'rgba(255,232,190,0.9)';
      ctx.lineWidth = r * 0.16;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.55, r * 0.42, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'eight': {
      sphere(ctx, r, '#5b6170', '#1b1e27', '#05060a');
      ctx.save();
      ctx.rotate(Math.sin(spin) * 0.6);
      drawCircle(ctx, 0, -r * 0.05, r * 0.46, '#ffffff');
      ctx.fillStyle = '#10131a';
      ctx.font = `900 ${Math.round(r * 0.62)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('8', 0, -r * 0.02);
      ctx.restore();
      gloss(ctx, r, 1.1);
      break;
    }
    case 'disco': {
      sphere(ctx, r, '#ffffff', '#b8c4dc', '#4c5872');
      ctx.save();
      clipCircle(ctx, r);
      const n = 6;
      const cell = (r * 2) / n;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const k = hash(i * 13 + j * 7);
          const flash = Math.sin(t * 6 + k * 20 + spin * 3) > 0.75;
          const hue = Math.floor((k * 360 + t * 90) % 360);
          ctx.fillStyle = flash ? `hsla(${hue}, 100%, 75%, 0.95)` : `rgba(255,255,255,${0.12 + k * 0.3})`;
          ctx.fillRect(-r + i * cell + 0.8, -r + j * cell + 0.8, cell - 1.6, cell - 1.6);
        }
      }
      ctx.restore();
      gloss(ctx, r, 0.9);
      break;
    }
    case 'lava': {
      sphere(ctx, r, '#6a4a44', '#2c1a18', '#0d0605');
      ctx.save();
      clipCircle(ctx, r);
      ctx.rotate(spin);
      const pulse = 0.65 + 0.35 * Math.sin(t * 4);
      ctx.strokeStyle = `rgba(255,${Math.floor(120 + 80 * pulse)},40,${0.85})`;
      ctx.lineWidth = r * 0.12;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r, -r * 0.2);
      ctx.lineTo(-r * 0.4, -r * 0.05);
      ctx.lineTo(-r * 0.1, -r * 0.45);
      ctx.lineTo(r * 0.3, -r * 0.3);
      ctx.lineTo(r, -r * 0.6);
      ctx.moveTo(-r * 0.4, -r * 0.05);
      ctx.lineTo(-r * 0.2, r * 0.45);
      ctx.lineTo(r * 0.35, r * 0.35);
      ctx.lineTo(r * 0.7, r * 0.8);
      ctx.moveTo(r * 0.3, -r * 0.3);
      ctx.lineTo(r * 0.35, r * 0.35);
      ctx.stroke();
      ctx.restore();
      gloss(ctx, r, 0.5);
      break;
    }
    case 'globe': {
      sphere(ctx, r, '#8fe1ff', '#2f8fe0', '#123a8a');
      ctx.save();
      clipCircle(ctx, r);
      // continents drift sideways as if the globe turns
      const off = ((spin * r * 0.6) % (r * 4) + r * 4) % (r * 4);
      ctx.fillStyle = '#4fd27a';
      for (let copy = -1; copy <= 1; copy++) {
        const bx = -r * 2 + off + copy * r * 4;
        ctx.beginPath();
        ctx.ellipse(bx, -r * 0.3, r * 0.55, r * 0.35, 0.4, 0, Math.PI * 2);
        ctx.ellipse(bx + r * 0.3, r * 0.35, r * 0.3, r * 0.45, -0.3, 0, Math.PI * 2);
        ctx.ellipse(bx + r * 1.9, -r * 0.05, r * 0.4, r * 0.6, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.95, r * 0.6, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      gloss(ctx, r, 0.9);
      break;
    }
    case 'rainbow': {
      ctx.save();
      clipCircle(ctx, r);
      ctx.rotate(spin);
      for (let i = 0; i < 7; i++) {
        const hue = Math.floor((i * 51 + t * 120) % 360);
        ctx.fillStyle = `hsl(${hue}, 95%, 60%)`;
        ctx.fillRect(-r, -r + (i * r * 2) / 7, r * 2, (r * 2) / 7 + 1);
      }
      ctx.restore();
      gloss(ctx, r, 1);
      break;
    }
    case 'gold': {
      sphere(ctx, r, '#fff7c2', '#ffc833', '#9a6400');
      ctx.save();
      clipCircle(ctx, r);
      ctx.rotate(spin * 0.5);
      const sweep = ((t * 0.8) % 2) * r * 2 - r * 2;
      const g = ctx.createLinearGradient(sweep, -r, sweep + r, r);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.6)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
      gloss(ctx, r, 1.2);
      break;
    }
  }
  ctx.restore();
}
