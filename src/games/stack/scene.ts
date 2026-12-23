import { hash, mod, smoothstep } from '../../core/math';
import type { AppContext, Scene } from '../../core/scene';
import {
  H,
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCircle,
  drawCoinCounter,
  drawPanel,
  drawText,
  fillRoundRect,
  tapHint,
  type Button,
} from '../../core/ui';
import { GameSelectScene } from '../../scenes/gameSelect';
import { STACK } from './config';
import { placeBlock, pingPong, speedFor, type Block } from './logic';
import { ZONES, blockHue, skyAt } from './theme';

const GROUND_Y = 700;
const BH = STACK.blockHeight;
const CENTER = W / 2;
/** Screen height where the moving block should hover. */
const FOCUS_Y = 330;

const blockTop = (level: number) => GROUND_Y - (level + 1) * BH;

interface Placed extends Block {
  level: number;
}
interface Piece {
  x: number;
  y: number;
  w: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  level: number;
}
interface Popup {
  text: string;
  y: number;
  age: number;
  color: string;
}
interface Ring {
  x: number;
  y: number;
  w: number;
  age: number;
}
interface Cloud {
  level: number;
  x: number;
  r: number;
  speed: number;
}
interface Star {
  x: number;
  y: number;
  r: number;
  twinkle: number;
}
interface Planet {
  level: number;
  x: number;
  r: number;
  color: string;
  ring: boolean;
}

const PLANETS: Planet[] = [
  { level: 72, x: 345, r: 54, color: '#ff9f43', ring: true },
  { level: 98, x: 95, r: 30, color: '#48dbfb', ring: false },
  { level: 128, x: 350, r: 76, color: '#a29bfe', ring: true },
  { level: 160, x: 110, r: 40, color: '#ff6b81', ring: false },
  { level: 200, x: 310, r: 62, color: '#1dd1a1', ring: true },
];

type State = 'playing' | 'falling' | 'over';

export class StackScene implements Scene {
  private readonly app: AppContext;
  private blocks: Placed[] = [];
  private movingX = 0;
  private movingW = 0;
  private dir: 1 | -1 = 1;
  private score = 0;
  private streak = 0;
  private coinsRun = 0;
  private camY = 0;
  /** Smoothed tower height, drives the sky colors. */
  private height = 0;
  private state: State = 'playing';
  private timer = 0;
  private t = 0;
  private newBest = false;
  private pieces: Piece[] = [];
  private popups: Popup[] = [];
  private rings: Ring[] = [];
  private toast: { text: string; age: number } | null = null;
  private readonly clouds: Cloud[];
  private readonly stars: Star[];

  constructor(app: AppContext) {
    this.app = app;
    this.clouds = Array.from({ length: 16 }, (_, i) => ({
      level: 16 + i * 1.8 + hash(i) * 2,
      x: hash(i + 50) * W,
      r: 22 + hash(i + 90) * 26,
      speed: 6 + hash(i + 7) * 14,
    }));
    this.stars = Array.from({ length: 120 }, (_, i) => ({
      x: hash(i * 3 + 1) * W,
      y: hash(i * 3 + 2) * H,
      r: 0.6 + hash(i * 3 + 3) * 1.6,
      twinkle: hash(i + 400) * 6,
    }));
    this.reset();
  }

  private reset(): void {
    const w = STACK.startWidth;
    this.blocks = [{ x: CENTER - w / 2, w, level: 0 }];
    this.score = 0;
    this.streak = 0;
    this.coinsRun = 0;
    this.camY = 0;
    this.height = 0;
    this.state = 'playing';
    this.timer = 0;
    this.newBest = false;
    this.pieces = [];
    this.popups = [];
    this.rings = [];
    this.toast = null;
    this.dir = -1;
    this.spawnMoving();
  }

  private get top(): Placed {
    return this.blocks[this.blocks.length - 1];
  }

  /** A new block starts at the far left or right, alternating. */
  private spawnMoving(): void {
    this.movingW = this.top.w;
    this.dir = this.dir === 1 ? -1 : 1;
    const center = this.dir === 1 ? CENTER - STACK.amplitude : CENTER + STACK.amplitude;
    this.movingX = center - this.movingW / 2;
  }

  // ------------------------------------------------------------ input

  onAction(): void {
    if (this.state === 'playing') this.place();
    else if (this.state === 'over' && this.timer > 0.4) this.reset();
  }

  onPointerDown(x: number, y: number): void {
    if (!clickButtons(this.buttons(), x, y)) this.onAction();
  }

  onBack(): void {
    this.recordBest();
    this.app.setScene(new GameSelectScene(this.app));
  }

  private buttons(): Button[] {
    const list: Button[] = [backButton(() => this.onBack())];
    if (this.state === 'over') {
      list.push(
        {
          x: 75,
          y: 500,
          w: 300,
          h: 70,
          label: 'Nochmal',
          sub: this.app.isTouch ? undefined : 'Leertaste',
          color: '#ffcc33',
          onClick: () => this.reset(),
        },
        {
          x: 75,
          y: 588,
          w: 300,
          h: 50,
          label: 'Menü',
          size: 22,
          color: '#8f86c9',
          onClick: () => this.onBack(),
        },
      );
    }
    return list;
  }

  // ------------------------------------------------------------ game logic

  private place(): void {
    const level = this.blocks.length;
    const moving: Block = { x: this.movingX, w: this.movingW };
    const res = placeBlock(this.top, moving, this.streak);
    const y = blockTop(level);

    if (res.kind === 'miss') {
      this.pieces.push({ ...moving, y, vx: this.dir * 70, vy: 0, rot: 0, vr: this.dir * 1.6, level });
      this.streak = 0;
      this.state = 'falling';
      this.timer = 1.0;
      return;
    }

    this.blocks.push({ ...res.block, level });
    this.score += 1;

    if (res.kind === 'perfect') {
      this.streak = res.streak;
      this.coinsRun += 1;
      this.app.save.coins += 1;
      this.app.persist();
      this.rings.push({ x: res.block.x, y, w: res.block.w, age: 0 });
      this.popups.push(
        res.grew
          ? { text: 'GRÖSSER! 🎉', y: y - 34, age: 0, color: '#7cffb2' }
          : { text: `PERFEKT! ×${this.streak}`, y: y - 34, age: 0, color: '#ffe27a' },
      );
    } else {
      this.streak = 0;
      const out = res.cut.x < res.block.x ? -1 : 1;
      this.pieces.push({ ...res.cut, y, vx: out * 90, vy: -80, rot: 0, vr: out * 2.6, level });
    }

    const zone = ZONES.find((z) => z.at > 0 && z.at === this.score);
    if (zone) this.toast = { text: zone.label, age: 0 };

    this.spawnMoving();
  }

  private recordBest(): void {
    if (this.score > this.app.save.stackBest) {
      this.app.save.stackBest = this.score;
      this.newBest = true;
    }
    this.app.persist();
  }

  update(dt: number): void {
    this.t += dt;

    if (this.state === 'playing') {
      const half = this.movingW / 2;
      const r = pingPong(
        this.movingX + half,
        this.dir,
        speedFor(this.score),
        dt,
        CENTER - STACK.amplitude,
        CENTER + STACK.amplitude,
      );
      this.movingX = r.pos - half;
      this.dir = r.dir;
    }

    const targetCam = Math.min(0, blockTop(this.blocks.length) - FOCUS_Y);
    this.camY += (targetCam - this.camY) * Math.min(1, dt * 5);
    this.height += (this.score - this.height) * Math.min(1, dt * 2);

    for (const p of this.pieces) {
      p.vy += 1800 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    this.pieces = this.pieces.filter((p) => p.y - this.camY < H + 200);
    for (const p of this.popups) p.age += dt;
    this.popups = this.popups.filter((p) => p.age < 1.1);
    for (const r of this.rings) r.age += dt;
    this.rings = this.rings.filter((r) => r.age < 0.45);
    if (this.toast) {
      this.toast.age += dt;
      if (this.toast.age > 2.4) this.toast = null;
    }

    if (this.state === 'falling') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.state = 'over';
        this.timer = 0;
        this.recordBest();
      }
    } else if (this.state === 'over') {
      this.timer += dt;
    }
  }

  // ------------------------------------------------------------ drawing

  render(ctx: CanvasRenderingContext2D): void {
    this.drawSky(ctx);
    this.drawGround(ctx);

    for (const b of this.blocks) {
      const y = blockTop(b.level) - this.camY;
      if (y > H || y < -BH) continue;
      drawBlock(ctx, b.x, y, b.w, blockHue(b.level));
    }
    if (this.state === 'playing') {
      const level = this.blocks.length;
      drawBlock(ctx, this.movingX, blockTop(level) - this.camY, this.movingW, blockHue(level), true);
    }
    for (const p of this.pieces) {
      ctx.save();
      ctx.translate(p.x + p.w / 2, p.y - this.camY + BH / 2);
      ctx.rotate(p.rot);
      drawBlock(ctx, -p.w / 2, -BH / 2, p.w, blockHue(p.level));
      ctx.restore();
    }
    for (const r of this.rings) {
      const grow = r.age * 60;
      ctx.strokeStyle = `rgba(255,255,255,${1 - r.age / 0.45})`;
      ctx.lineWidth = 4;
      ctx.strokeRect(r.x - grow, r.y - this.camY - grow, r.w + grow * 2, BH + grow * 2);
    }
    for (const p of this.popups) {
      drawText(ctx, p.text, CENTER, p.y - this.camY - p.age * 40, {
        size: 28,
        color: p.color,
        outline: 'rgba(0,0,0,0.45)',
        alpha: 1 - smoothstep(0.6, 1.1, p.age),
      });
    }

    this.drawHud(ctx);
    if (this.state === 'over') this.drawGameOver(ctx);
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  private drawSky(ctx: CanvasRenderingContext2D): void {
    const sky = skyAt(this.height);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, sky.top);
    g.addColorStop(1, sky.bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const starAlpha = smoothstep(38, 60, this.height);
    if (starAlpha > 0) {
      for (const s of this.stars) {
        ctx.globalAlpha = starAlpha * (0.55 + 0.45 * Math.sin(this.t * 2 + s.twinkle));
        drawCircle(ctx, s.x, mod(s.y - this.camY * 0.08, H), s.r, '#ffffff');
      }
      ctx.globalAlpha = 1;
    }

    for (const p of PLANETS) {
      const y = 250 + (-this.camY - p.level * BH) * 0.45;
      if (y < -p.r * 2 || y > H + p.r * 2) continue;
      drawPlanet(ctx, p, y);
    }

    for (const c of this.clouds) {
      const y = blockTop(c.level) - this.camY;
      if (y < -60 || y > H + 60) continue;
      const x = mod(c.x + this.t * c.speed, W + 160) - 80;
      ctx.globalAlpha = 0.85;
      drawCircle(ctx, x, y, c.r, '#ffffff');
      drawCircle(ctx, x + c.r * 0.9, y + 6, c.r * 0.75, '#ffffff');
      drawCircle(ctx, x - c.r * 0.9, y + 8, c.r * 0.65, '#ffffff');
      ctx.globalAlpha = 1;
    }
  }

  private drawGround(ctx: CanvasRenderingContext2D): void {
    const gy = GROUND_Y - this.camY;
    if (gy > H + 120) return;
    // hills in the background
    ctx.fillStyle = '#6cc983';
    ctx.beginPath();
    ctx.moveTo(0, H + 200);
    for (let x = 0; x <= W; x += 10) {
      ctx.lineTo(x, gy - 40 - 30 * Math.sin(x * 0.014 + 1) - 14 * Math.sin(x * 0.035));
    }
    ctx.lineTo(W, H + 200);
    ctx.fill();
    ctx.fillStyle = '#4caf50';
    ctx.fillRect(0, gy, W, H + 200);
    ctx.fillStyle = '#7ee07e';
    ctx.fillRect(0, gy, W, 10);
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(0, gy + 34, W, H + 200);
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    drawText(ctx, String(this.score), CENTER, 92, {
      size: 72,
      weight: 900,
      outline: 'rgba(0,0,0,0.35)',
      outlineWidth: 10,
    });
    for (let i = 0; i < STACK.perfectStreakForGrow; i++) {
      const filled = i < this.streak % STACK.perfectStreakForGrow;
      drawCircle(ctx, CENTER - 40 + i * 20, 140, 6, filled ? '#ffe27a' : 'rgba(255,255,255,0.3)');
    }
    drawCoinCounter(ctx, this.app.save.coins, W - 16, 44);

    if (this.state === 'playing' && this.score === 0) {
      drawText(ctx, tapHint(this.app.isTouch), CENTER, 200, {
        size: 28,
        outline: 'rgba(0,0,0,0.35)',
      });
      drawText(ctx, 'um den Block zu setzen', CENTER, 236, {
        size: 20,
        weight: 700,
        outline: 'rgba(0,0,0,0.35)',
      });
    }

    if (this.toast) {
      const a = Math.min(1, this.toast.age * 4) * (1 - smoothstep(1.8, 2.4, this.toast.age));
      drawText(ctx, this.toast.text, CENTER, 196, {
        size: 34,
        weight: 900,
        outline: 'rgba(0,0,0,0.45)',
        outlineWidth: 8,
        alpha: a,
      });
    }
  }

  private drawGameOver(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.45, this.timer)})`;
    ctx.fillRect(0, 0, W, H);
    drawPanel(ctx, 45, 210, 360, 450);
    drawText(ctx, 'Turm eingestürzt!', CENTER, 262, { size: 30 });
    drawText(ctx, String(this.score), CENTER, 340, { size: 84, weight: 900, color: '#ffe27a' });
    drawText(ctx, this.score === 1 ? 'Block' : 'Blöcke', CENTER, 392, {
      size: 20,
      color: '#cfc8ff',
    });
    drawText(
      ctx,
      this.newBest ? '🏆 Neuer Rekord!' : `Rekord: ${this.app.save.stackBest}`,
      CENTER,
      432,
      { size: 22, color: this.newBest ? '#7cffb2' : '#ffffff' },
    );
    drawText(ctx, `+${this.coinsRun} Münzen`, CENTER, 466, { size: 20, color: '#ffe27a' });
  }
}

function drawBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  hue: number,
  glow = false,
): void {
  if (w <= 0) return;
  ctx.save();
  if (glow) {
    ctx.shadowColor = `hsla(${hue}, 90%, 70%, 0.9)`;
    ctx.shadowBlur = 18;
  }
  fillRoundRect(ctx, x, y, w, BH, 5, `hsl(${hue}, 72%, 56%)`);
  ctx.restore();
  fillRoundRect(ctx, x, y, w, 9, 4, `hsl(${hue}, 88%, 71%)`);
  ctx.fillStyle = `hsl(${hue}, 65%, 42%)`;
  ctx.fillRect(x + 3, y + BH - 7, Math.max(0, w - 6), 4);
}

function drawPlanet(ctx: CanvasRenderingContext2D, p: Planet, y: number): void {
  const g = ctx.createRadialGradient(p.x - p.r * 0.4, y - p.r * 0.4, p.r * 0.1, p.x, y, p.r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, p.color);
  g.addColorStop(1, '#10081f');
  if (p.ring) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(p.x, y, p.r * 1.7, p.r * 0.42, -0.3, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  drawCircle(ctx, p.x, y, p.r, g);
  if (p.ring) {
    ctx.beginPath();
    ctx.ellipse(p.x, y, p.r * 1.7, p.r * 0.42, -0.3, 0, Math.PI);
    ctx.stroke();
  }
}
