import { hash, mod, smoothstep } from '../../core/math';
import { H, W, drawCircle, drawGlow } from '../../core/ui';
import { featureAlpha, skyAt } from './theme';

interface Cloud {
  level: number;
  x: number;
  r: number;
  speed: number;
}

/** Sky, stars, clouds and the special sights of each height zone. */
export class StackBackdrop {
  private readonly clouds: Cloud[];

  constructor() {
    this.clouds = Array.from({ length: 18 }, (_, i) => ({
      level: 14 + i * 1.2 + hash(i) * 2,
      x: hash(i + 50) * W,
      r: 20 + hash(i + 90) * 28,
      speed: 6 + hash(i + 7) * 14,
    }));
  }

  /**
   * height: smoothed tower height in blocks (drives colors).
   * camY / blockTop: camera and world position, so clouds move with the tower.
   */
  render(ctx: CanvasRenderingContext2D, height: number, camY: number, t: number, blockTop: (level: number) => number): void {
    const sky = skyAt(height);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, sky.top);
    g.addColorStop(1, sky.bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const starAlpha = smoothstep(32, 52, height);
    if (starAlpha > 0) {
      for (let i = 0; i < 140; i++) {
        const y = mod(hash(i * 3 + 2) * H - camY * (0.04 + hash(i) * 0.06), H);
        ctx.globalAlpha = starAlpha * (0.45 + 0.55 * Math.abs(Math.sin(t * 1.6 + i)));
        drawCircle(ctx, hash(i * 3 + 1) * W, y, 0.6 + hash(i * 3 + 3) * 1.6, '#ffffff');
      }
      ctx.globalAlpha = 1;
    }

    this.aurora(ctx, featureAlpha('aurora', height), t);
    this.earth(ctx, featureAlpha('earth', height), t);
    this.moon(ctx, featureAlpha('moon', height));
    this.nebula(ctx, featureAlpha('nebula', height), t);
    this.blackhole(ctx, featureAlpha('blackhole', height), t);
    this.galaxies(ctx, featureAlpha('galaxies', height), t);

    for (const c of this.clouds) {
      const y = blockTop(c.level) - camY;
      if (y < -80 || y > H + 80) continue;
      const x = mod(c.x + t * c.speed, W + 180) - 90;
      ctx.globalAlpha = 0.88;
      drawCircle(ctx, x, y, c.r, '#ffffff');
      drawCircle(ctx, x + c.r * 0.95, y + 6, c.r * 0.75, '#ffffff');
      drawCircle(ctx, x - c.r * 0.95, y + 8, c.r * 0.65, '#ffffff');
      drawCircle(ctx, x + c.r * 0.2, y + 10, c.r * 0.8, 'rgba(210,225,255,1)');
      ctx.globalAlpha = 1;
    }
  }

  private aurora(ctx: CanvasRenderingContext2D, a: number, t: number): void {
    if (a <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let band = 0; band < 3; band++) {
      const base = 110 + band * 80;
      const g = ctx.createLinearGradient(0, base - 40, 0, base + 110);
      const c = band === 1 ? '186,104,255' : '80,255,170';
      g.addColorStop(0, `rgba(${c},0)`);
      g.addColorStop(0.4, `rgba(${c},${0.28 * a})`);
      g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, base);
      for (let x = 0; x <= W; x += 10) ctx.lineTo(x, base + Math.sin(x * 0.012 + t * 0.6 + band * 2) * 32);
      for (let x = W; x >= 0; x -= 10) ctx.lineTo(x, base + 110 + Math.sin(x * 0.01 + t * 0.5 + band) * 26);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private earth(ctx: CanvasRenderingContext2D, a: number, t: number): void {
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    const cx = W / 2;
    const cy = H + 820;
    const r = 1000;
    drawGlow(ctx, cx, cy, r + 120, 'rgba(90,170,255,0.5)');
    const g = ctx.createRadialGradient(cx - 200, cy - r, 50, cx, cy, r);
    g.addColorStop(0, '#5fb6ff');
    g.addColorStop(0.5, '#1d5fbf');
    g.addColorStop(1, '#0a1f4d');
    drawCircle(ctx, cx, cy, r, g);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(80,190,110,0.7)';
    for (let i = 0; i < 5; i++) {
      const x = mod(hash(i) * 900 + t * 6, 900) - 225;
      ctx.beginPath();
      ctx.ellipse(x, cy - r + 30 + hash(i + 5) * 60, 60 + hash(i + 9) * 60, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 6; i++) {
      const x = mod(hash(i + 20) * 900 + t * 14, 900) - 225;
      ctx.beginPath();
      ctx.ellipse(x, cy - r + 12 + hash(i + 30) * 70, 50, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private moon(ctx: CanvasRenderingContext2D, a: number): void {
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    const x = 335;
    const y = 215;
    drawGlow(ctx, x, y, 160, 'rgba(230,230,255,0.35)');
    const g = ctx.createRadialGradient(x - 25, y - 25, 10, x, y, 72);
    g.addColorStop(0, '#f4f4f8');
    g.addColorStop(1, '#8d8da3');
    drawCircle(ctx, x, y, 72, g);
    const craters: [number, number, number][] = [
      [-25, -12, 13],
      [18, 22, 18],
      [26, -28, 9],
      [-10, 34, 8],
      [-38, 18, 7],
    ];
    for (const [dx, dy, r] of craters) {
      drawCircle(ctx, x + dx, y + dy, r, 'rgba(90,90,115,0.35)');
      drawCircle(ctx, x + dx - r * 0.2, y + dy - r * 0.2, r * 0.7, 'rgba(255,255,255,0.12)');
    }
    ctx.restore();
  }

  private nebula(ctx: CanvasRenderingContext2D, a: number, t: number): void {
    if (a <= 0) return;
    const clouds = [
      { c: 'rgba(255,70,190,0.45)', r: 260 },
      { c: 'rgba(120,80,255,0.45)', r: 300 },
      { c: 'rgba(40,220,255,0.3)', r: 220 },
      { c: 'rgba(255,140,80,0.25)', r: 200 },
    ];
    clouds.forEach((n, i) => {
      const x = W / 2 + Math.sin(t * 0.07 + i * 1.9) * 170;
      const y = 260 + Math.cos(t * 0.05 + i * 2.3) * 200;
      drawGlow(ctx, x, y, n.r, n.c, a);
    });
  }

  private blackhole(ctx: CanvasRenderingContext2D, a: number, t: number): void {
    if (a <= 0) return;
    const x = W / 2;
    const y = 240;
    ctx.save();
    ctx.globalAlpha = a;
    drawGlow(ctx, x, y, 220, 'rgba(255,140,60,0.4)');
    ctx.translate(x, y);
    ctx.rotate(-0.25);
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.scale(1, 0.28);
      ctx.rotate(t * (0.4 + i * 0.15));
      const g = ctx.createRadialGradient(0, 0, 50, 0, 0, 170 - i * 25);
      g.addColorStop(0, 'rgba(255,230,180,0)');
      g.addColorStop(0.35, `rgba(255,${170 - i * 30},70,${0.8 - i * 0.2})`);
      g.addColorStop(1, 'rgba(120,30,10,0)');
      ctx.globalCompositeOperation = 'lighter';
      drawCircle(ctx, 0, 0, 170 - i * 25, g);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
    drawCircle(ctx, 0, 0, 46, '#000000');
    ctx.strokeStyle = 'rgba(255,220,170,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private galaxies(ctx: CanvasRenderingContext2D, a: number, t: number): void {
    if (a <= 0) return;
    const list = [
      { x: 110, y: 170, r: 90, c: '200,160,255' },
      { x: 340, y: 330, r: 120, c: '120,200,255' },
      { x: 150, y: 520, r: 70, c: '255,170,220' },
    ];
    for (const gx of list) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(gx.x, gx.y);
      ctx.rotate(t * 0.05 + gx.r);
      ctx.scale(1, 0.45);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, gx.r);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.2, `rgba(${gx.c},0.6)`);
      g.addColorStop(1, `rgba(${gx.c},0)`);
      ctx.globalCompositeOperation = 'lighter';
      drawCircle(ctx, 0, 0, gx.r, g);
      ctx.restore();
    }
  }
}
