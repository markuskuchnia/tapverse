import { hash, smoothstep } from '../../core/math';
import { Particles, rand } from '../../core/particles';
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
import { StackBackdrop } from './backdrop';
import { STACK } from './config';
import { StackHubScene } from './hub';
import { placeBlock, pingPong, speedFor, type Block } from './logic';
import { drawBlock, findMaterial, type BlockMaterial } from './materials';
import { ZONES, blockHue, zoneIndexAt } from './theme';

const GROUND_Y = 700;
const BH = STACK.blockHeight;
const CENTER = W / 2;
/** Screen height where the moving block should hover. */
const FOCUS_Y = 330;

const blockTop = (level: number) => GROUND_Y - (level + 1) * BH;

interface Placed extends Block {
  level: number;
  /** Seconds since landing (squash animation). */
  age: number;
  /** Jelly wobble energy. */
  wobble: number;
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
  size: number;
}
interface Ring {
  x: number;
  y: number;
  w: number;
  age: number;
}

type State = 'playing' | 'falling' | 'over';

export class StackScene implements Scene {
  private readonly app: AppContext;
  private readonly material: BlockMaterial;
  private readonly backdrop = new StackBackdrop();
  private readonly particles = new Particles();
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
  private shake = 0;
  private scorePop = 0;
  private newBest = false;
  private pieces: Piece[] = [];
  private popups: Popup[] = [];
  private rings: Ring[] = [];
  private toast: { text: string; age: number } | null = null;
  private zoneIndex = 0;

  constructor(app: AppContext) {
    this.app = app;
    this.material = findMaterial(app.save.selectedBlock);
    this.reset();
  }

  private reset(): void {
    const w = STACK.startWidth;
    this.blocks = [{ x: CENTER - w / 2, w, level: 0, age: 1, wobble: 0 }];
    this.score = 0;
    this.streak = 0;
    this.coinsRun = 0;
    this.camY = 0;
    this.height = 0;
    this.state = 'playing';
    this.timer = 0;
    this.shake = 0;
    this.newBest = false;
    this.pieces = [];
    this.popups = [];
    this.rings = [];
    this.toast = null;
    this.zoneIndex = 0;
    this.particles.clear();
    this.dir = -1;
    this.app.audio.playMusic(ZONES[0].music);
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
    if (!clickButtons(this.buttons(), x, y, this.app.audio)) this.onAction();
  }

  onBack(): void {
    this.recordBest();
    this.app.setScene(new StackHubScene(this.app));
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
          y: 590,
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

  private earn(amount: number): void {
    this.coinsRun += amount;
    this.app.save.stackCoins += amount;
    this.app.persist();
  }

  private place(): void {
    const level = this.blocks.length;
    const moving: Block = { x: this.movingX, w: this.movingW };
    const res = placeBlock(this.top, moving, this.streak);
    const y = blockTop(level);
    const audio = this.app.audio;

    if (res.kind === 'miss') {
      this.pieces.push({ ...moving, y, vx: this.dir * 70, vy: 0, rot: 0, vr: this.dir * 1.6, level });
      this.streak = 0;
      this.state = 'falling';
      this.timer = 1.0;
      this.shake = 0.5;
      audio.sfx('crash');
      return;
    }

    this.blocks.push({ ...res.block, level, age: 0, wobble: 0 });
    this.score += 1;
    this.scorePop = 1;
    audio.sfx(this.material.sound);
    if (this.material.wobble > 0) {
      const n = this.blocks.length;
      for (let i = Math.max(1, n - 7); i < n; i++) {
        this.blocks[i].wobble = Math.max(this.blocks[i].wobble, this.material.wobble * (1 - (n - 1 - i) / 7));
      }
    }

    if (res.kind === 'perfect') {
      this.streak = res.streak;
      this.earn(STACK.coinsPerPerfect);
      this.rings.push({ x: res.block.x, y, w: res.block.w, age: 0 });
      this.sparkle(res.block.x, y, res.block.w, res.grew ? 40 : 18);
      if (res.grew) {
        audio.sfx('grow');
        this.popups.push({ text: 'GRÖSSER! 🎉', y: y - 36, age: 0, color: '#7cffb2', size: 32 });
      } else {
        audio.sfx('perfect', this.streak - 1);
        this.popups.push({ text: `PERFEKT ×${this.streak}`, y: y - 36, age: 0, color: '#ffe27a', size: 28 });
      }
    } else {
      this.streak = 0;
      audio.sfx('cut');
      this.cutEffect(res.cut, y, level, res.cut.x < res.block.x ? -1 : 1);
    }

    const zi = zoneIndexAt(this.score);
    if (zi > this.zoneIndex) {
      this.zoneIndex = zi;
      const zone = ZONES[zi];
      this.toast = { text: zone.label, age: 0 };
      this.earn(STACK.coinsPerZone);
      this.popups.push({ text: `+${STACK.coinsPerZone} Bonus`, y: y - 70, age: 0, color: '#a8e6ff', size: 22 });
      audio.sfx('zone');
      audio.playMusic(zone.music);
    }

    this.spawnMoving();
  }

  private sparkle(x: number, y: number, w: number, count: number): void {
    this.particles.burst(x, y, count, (i) => ({
      x: x + (i % 2 === 0 ? 0 : w) + rand(-4, 4),
      y: y + rand(0, BH),
      vx: (i % 2 === 0 ? -1 : 1) * rand(60, 220),
      vy: rand(-220, 40),
      gravity: 380,
      drag: 1.5,
      life: rand(0.5, 0.9),
      size: rand(2.5, 4.5),
      color: Math.random() < 0.5 ? '#fff6c2' : '#ffd23f',
      shape: 'spark',
      spin: rand(-6, 6),
      glow: true,
    }));
  }

  private cutEffect(cut: Block, y: number, level: number, out: number): void {
    const color = this.material.debris(blockHue(level));
    if (this.material.cut === 'shatter') {
      this.app.audio.sfx('shatter');
      const count = Math.min(40, 8 + Math.floor(cut.w / 4));
      this.particles.burst(cut.x, y, count, () => ({
        x: cut.x + rand(0, cut.w),
        y: y + rand(0, BH),
        vx: out * rand(20, 200),
        vy: rand(-200, 20),
        gravity: 1400,
        life: rand(0.7, 1.3),
        size: rand(3, 7),
        color,
        shape: 'shard',
        spin: rand(-12, 12),
        shrink: false,
      }));
      return;
    }
    if (this.material.cut === 'splat') {
      const count = Math.min(30, 6 + Math.floor(cut.w / 6));
      this.particles.burst(cut.x, y, count, () => ({
        x: cut.x + rand(0, cut.w),
        y: y + rand(0, BH),
        vx: out * rand(30, 160),
        vy: rand(-260, -40),
        gravity: 1100,
        life: rand(0.6, 1.1),
        size: rand(4, 9),
        color,
        shape: 'circle',
      }));
      return;
    }
    this.pieces.push({ ...cut, y, vx: out * 90, vy: -80, rot: 0, vr: out * 2.6, level });
    this.particles.burst(cut.x, y, 8, () => ({
      x: cut.x + (out > 0 ? 0 : cut.w),
      y: y + rand(0, BH),
      vx: out * rand(40, 140),
      vy: rand(-120, 0),
      gravity: 900,
      life: rand(0.3, 0.6),
      size: rand(1.5, 3),
      color,
      shape: 'square',
    }));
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
    this.shake = Math.max(0, this.shake - dt);
    this.scorePop = Math.max(0, this.scorePop - dt * 4);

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

    const decay = Math.exp(-2.5 * dt);
    for (const b of this.blocks) {
      b.age += dt;
      b.wobble *= decay;
    }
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
    this.rings = this.rings.filter((r) => r.age < 0.5);
    if (this.toast) {
      this.toast.age += dt;
      if (this.toast.age > 2.6) this.toast = null;
    }
    this.ambient(dt);
    this.particles.update(dt);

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

  /** Embers and sparkles rising from the visible tower. */
  private ambient(dt: number): void {
    const kind = this.material.ambient;
    if (kind === 'none' || Math.random() > dt * 14) return;
    const visible = this.blocks.filter((b) => {
      const y = blockTop(b.level) - this.camY;
      return y > -BH && y < H;
    });
    const b = visible[Math.floor(Math.random() * visible.length)];
    if (!b) return;
    const y = blockTop(b.level);
    if (kind === 'embers') {
      this.particles.emit({
        x: b.x + rand(0, b.w),
        y,
        vx: rand(-15, 15),
        vy: rand(-90, -40),
        life: rand(0.8, 1.5),
        size: rand(1.5, 3),
        color: Math.random() < 0.5 ? '#ff8c42' : '#ffd166',
        glow: true,
      });
    } else {
      this.particles.emit({
        x: b.x + rand(0, b.w),
        y: y + rand(0, BH),
        life: rand(0.4, 0.8),
        size: rand(2, 3.5),
        color: '#ffffff',
        shape: 'spark',
        glow: true,
        spin: 3,
      });
    }
  }

  // ------------------------------------------------------------ drawing

  render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    if (this.shake > 0) {
      const s = this.shake * 16;
      ctx.translate(rand(-s, s), rand(-s, s));
    }
    this.backdrop.render(ctx, this.height, this.camY, this.t, blockTop);
    this.drawGround(ctx);

    for (const b of this.blocks) {
      const y = blockTop(b.level) - this.camY;
      if (y > H || y < -BH * 2) continue;
      this.drawPlaced(ctx, b, y);
    }
    if (this.state === 'playing') {
      const level = this.blocks.length;
      const y = blockTop(level) - this.camY;
      fillRoundRect(ctx, this.movingX + 4, y + 10, this.movingW, BH, 6, 'rgba(0,0,0,0.16)');
      drawBlock(ctx, this.material.id, this.movingX, y, this.movingW, BH, level, this.t, true);
    }
    for (const p of this.pieces) {
      ctx.save();
      ctx.translate(p.x + p.w / 2, p.y - this.camY + BH / 2);
      ctx.rotate(p.rot);
      drawBlock(ctx, this.material.id, -p.w / 2, -BH / 2, p.w, BH, p.level, this.t);
      ctx.restore();
    }
    for (const r of this.rings) {
      const k = r.age / 0.5;
      const grow = k * 40;
      ctx.strokeStyle = `rgba(255,255,255,${1 - k})`;
      ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.strokeRect(r.x - grow, r.y - this.camY - grow * 0.6, r.w + grow * 2, BH + grow * 1.2);
    }
    this.particles.render(ctx, this.camY);
    for (const p of this.popups) {
      const pop = 1 + 0.4 * Math.max(0, 1 - p.age * 6);
      drawText(ctx, p.text, CENTER, p.y - this.camY - p.age * 44, {
        size: p.size * pop,
        weight: 900,
        color: p.color,
        outline: 'rgba(0,0,0,0.45)',
        alpha: 1 - smoothstep(0.6, 1.1, p.age),
        glow: p.color,
      });
    }
    ctx.restore();

    this.drawHud(ctx);
    if (this.state === 'over') this.drawGameOver(ctx);
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  private drawPlaced(ctx: CanvasRenderingContext2D, b: Placed, y: number): void {
    const squash = b.age < 0.2 ? 0.14 * Math.sin((b.age / 0.2) * Math.PI) : 0;
    const wob = b.wobble * Math.sin(this.t * 20 + b.level * 0.7);
    const sy = 1 - squash - wob * 0.08;
    const sx = 1 + squash * 0.5 + wob * 0.06;
    if (sx === 1 && sy === 1) {
      drawBlock(ctx, this.material.id, b.x, y, b.w, BH, b.level, this.t);
      return;
    }
    ctx.save();
    ctx.translate(b.x + b.w / 2, y + BH);
    ctx.scale(sx, sy);
    drawBlock(ctx, this.material.id, -b.w / 2, -BH, b.w, BH, b.level, this.t);
    ctx.restore();
  }

  private drawGround(ctx: CanvasRenderingContext2D): void {
    const gy = GROUND_Y - this.camY;
    if (gy > H + 160) return;
    ctx.fillStyle = '#7fd394';
    ctx.beginPath();
    ctx.moveTo(0, H + 200);
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, gy - 70 - 34 * Math.sin(x * 0.012 + 2) - 10 * Math.sin(x * 0.04));
    ctx.lineTo(W, H + 200);
    ctx.fill();
    ctx.fillStyle = '#5fbf6e';
    ctx.beginPath();
    ctx.moveTo(0, H + 200);
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, gy - 36 - 26 * Math.sin(x * 0.016) - 8 * Math.sin(x * 0.05 + 1));
    ctx.lineTo(W, H + 200);
    ctx.fill();
    // little trees
    for (let i = 0; i < 6; i++) {
      const x = 20 + i * 82 + hash(i) * 20;
      if (Math.abs(x - CENTER) < 130) continue;
      const ty = gy - 4;
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(x - 3, ty - 18, 6, 18);
      drawCircle(ctx, x, ty - 28, 16, '#3f9e4f');
      drawCircle(ctx, x - 6, ty - 34, 10, '#55b865');
    }
    const g = ctx.createLinearGradient(0, gy, 0, gy + 40);
    g.addColorStop(0, '#5ccf62');
    g.addColorStop(1, '#3f9e45');
    ctx.fillStyle = g;
    ctx.fillRect(0, gy, W, H + 200);
    ctx.fillStyle = '#8af08a';
    ctx.fillRect(0, gy, W, 5);
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(0, gy + 36, W, H + 200);
    // flowers
    for (let i = 0; i < 14; i++) {
      const x = hash(i + 100) * W;
      drawCircle(ctx, x, gy + 14 + hash(i + 7) * 14, 2.5, ['#ffffff', '#ffd23f', '#ff7ab6'][i % 3]);
    }
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    const pop = 1 + this.scorePop * 0.25;
    drawText(ctx, String(this.score), CENTER, 92, {
      size: 72 * pop,
      weight: 900,
      outline: 'rgba(0,0,0,0.35)',
      outlineWidth: 10,
    });
    for (let i = 0; i < STACK.perfectStreakForGrow; i++) {
      const filled = i < this.streak % STACK.perfectStreakForGrow;
      const x = CENTER - 40 + i * 20;
      if (filled) drawCircle(ctx, x, 142, 10, 'rgba(255,226,122,0.25)');
      drawCircle(ctx, x, 142, 6, filled ? '#ffe27a' : 'rgba(255,255,255,0.3)');
    }
    drawCoinCounter(ctx, this.app.save.stackCoins, W - 16, 44, 'blue');

    if (this.state === 'playing' && this.score === 0) {
      drawText(ctx, tapHint(this.app.isTouch), CENTER, 200, {
        size: 28 * (1 + Math.sin(this.t * 5) * 0.04),
        outline: 'rgba(0,0,0,0.35)',
      });
      drawText(ctx, 'um den Block zu setzen', CENTER, 236, {
        size: 20,
        weight: 700,
        outline: 'rgba(0,0,0,0.35)',
      });
    }

    if (this.toast) {
      const a = Math.min(1, this.toast.age * 4) * (1 - smoothstep(2, 2.6, this.toast.age));
      const s = 1 + 0.3 * Math.max(0, 1 - this.toast.age * 5);
      drawText(ctx, this.toast.text, CENTER, 196, {
        size: 34 * s,
        weight: 900,
        outline: 'rgba(0,0,0,0.45)',
        outlineWidth: 8,
        alpha: a,
        glow: 'rgba(255,255,255,0.8)',
      });
    }
  }

  private drawGameOver(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.45, this.timer)})`;
    ctx.fillRect(0, 0, W, H);
    const slide = (1 - smoothstep(0, 0.35, this.timer)) * 60;
    ctx.save();
    ctx.translate(0, slide);
    drawPanel(ctx, 45, 210, 360, 450);
    drawText(ctx, 'Turm eingestürzt!', CENTER, 262, { size: 30 });
    drawText(ctx, String(this.score), CENTER, 340, { size: 84, weight: 900, color: '#ffe27a', glow: 'rgba(255,200,60,0.7)' });
    drawText(ctx, this.score === 1 ? 'Block' : 'Blöcke', CENTER, 392, { size: 20, color: '#cfc8ff' });
    drawText(ctx, this.newBest ? '🏆 Neuer Rekord!' : `Rekord: ${this.app.save.stackBest}`, CENTER, 430, {
      size: 22,
      color: this.newBest ? '#7cffb2' : '#ffffff',
    });
    drawText(ctx, `+${this.coinsRun} blaue Münzen`, CENTER, 464, { size: 20, color: '#a8e6ff' });
    ctx.restore();
  }
}
