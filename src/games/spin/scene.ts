import { rgba } from '../../core/color';
import { clamp, smoothstep } from '../../core/math';
import { Particles, rand } from '../../core/particles';
import type { AppContext, Direction, Scene } from '../../core/scene';
import {
  H,
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCircle,
  drawCoin,
  drawCoinCounter,
  drawGlow,
  drawPanel,
  drawText,
  fillRoundRect,
  type Button,
} from '../../core/ui';
import { drawBackdrop, drawDepthFog, glow, prepareBackdrop } from './backdrop';
import { drawBall, findBall, trailColor } from './balls';
import { SPIN } from './config';
import { Fireworks, Shockwaves, drawBurst, drawChunk, drawPopText, type Chunk } from './fx';
import { SpinHubScene } from './hub';
import {
  TAU,
  angleDiff,
  cellAt,
  generateLevel,
  levelBonusCoins,
  levelPoints,
  localUnderBall,
  paletteFor,
  moverArc,
  ringCoins,
  ringOffset,
  ringPoints,
  ringY,
  startBall,
  stepBall,
  type Ball,
  type BallEvent,
  type Level,
} from './logic';
import { DANGER, PALETTES, type Palette } from './palettes';
import { drawPillar, drawRing, ringPaint, ringPoint, solidArcs, type Half, type TowerView } from './tower';
import { shadeHex } from './tint';

type State = 'playing' | 'dying' | 'complete' | 'over';

const VIEW: TowerView = { cx: W / 2, s: 1 };
const TILT = SPIN.tilt;
const MAX_SHARDS = 160;
const MAX_TRAIL = 12;
const MAX_EMBERS_PER_SECOND = 26;
const MAX_SPLATS = 24;

interface Splat {
  ring: number;
  /** Ring angle. */
  angle: number;
  age: number;
  color: string;
  seed: number;
}

interface Popup {
  text: string;
  x: number;
  /** World y. */
  y: number;
  age: number;
  color: string;
  size: number;
  /** Color of a spiky burst behind the text, or null. */
  burst: string | null;
}

export class SpinScene implements Scene {
  private readonly app: AppContext;
  private readonly particles = new Particles();
  private levelNo: number;
  private level!: Level;
  private ball: Ball = startBall();
  private state: State = 'playing';
  private rot = 0;
  private rotVel = 0;
  private keyLeft = false;
  private keyRight = false;
  private dragX: number | null = null;
  private rotated = false;
  private t = 0;
  private levelTime = 0;
  private timer = 0;
  private camY = 0;
  private camTarget = 0;
  private score = 0;
  private scorePop = 0;
  private coinsRun = 0;
  private ringsPassed = 0;
  private squash = 0;
  private shake = 0;
  private flash = 0;
  private flashColor = '255,255,255';
  private trailTimer = 0;
  private newBest = false;
  private bonusCoins = 0;
  private broken = new Set<number>();
  private coinsTaken = new Set<number>();
  private ringFlash = new Map<number, number>();
  private shards: Chunk[] = [];
  private readonly fireworks = new Fireworks();
  private readonly waves = new Shockwaves();
  /** Recent ball heights (world y) for the motion trail. */
  private trail: number[] = [];
  private trailStep = 0;
  private emberTimer = 0;
  /** Short zoom kick of the camera (smash, finish). */
  private punch = 0;
  private comboPop = 0;
  private splats: Splat[] = [];
  private popups: Popup[] = [];
  private banner: { text: string; sub: string; age: number } | null = null;

  constructor(app: AppContext) {
    this.app = app;
    this.fireworks.onBurst = () => this.app.audio.sfx('point');
    this.levelNo = Math.max(1, app.save.spin.level);
    this.startLevel(this.levelNo, false);
  }

  private get pal(): Palette {
    return PALETTES[this.level.palette];
  }

  private startLevel(n: number, keepScore: boolean): void {
    this.levelNo = n;
    this.level = generateLevel(n);
    this.ball = startBall();
    this.state = 'playing';
    this.rot = this.level.startRot;
    this.rotVel = 0;
    this.levelTime = 0;
    this.timer = 0;
    this.camTarget = ringY(this.level, 0) - SPIN.bounceScreenY;
    this.camY = this.camTarget;
    if (!keepScore) {
      this.score = 0;
      this.coinsRun = 0;
      this.newBest = false;
    }
    this.ringsPassed = 0;
    this.squash = 0;
    this.broken.clear();
    this.coinsTaken.clear();
    this.ringFlash.clear();
    this.shards = [];
    this.splats = [];
    this.popups = [];
    this.trail = [];
    this.particles.clear();
    this.fireworks.clear();
    this.waves.clear();
    this.punch = 0;
    this.banner = { text: `Level ${n}`, sub: this.pal.name, age: 0 };
    this.app.audio.playMusic(this.level.music);
  }

  // ------------------------------------------------------------ input

  onKey(dir: Direction, down: boolean): void {
    if (dir === 'left') this.keyLeft = down;
    if (dir === 'right') this.keyRight = down;
    if (down && (dir === 'left' || dir === 'right')) this.rotated = true;
  }

  onPointerDown(x: number, y: number): void {
    if (clickButtons(this.buttons(), x, y, this.app.audio)) return;
    this.dragX = x;
  }

  onPointerMove(x: number): void {
    if (this.dragX === null) return;
    const dx = x - this.dragX;
    this.dragX = x;
    if (this.state === 'over') return;
    this.rot -= dx * SPIN.dragFactor;
    if (Math.abs(dx) > 0.5) this.rotated = true;
  }

  onPointerUp(): void {
    this.dragX = null;
  }

  onRelease(): void {
    // window lost focus: let go of everything
    this.keyLeft = false;
    this.keyRight = false;
    this.dragX = null;
  }

  onAction(): void {
    if (this.state === 'over' && this.timer > 0.4) this.restart();
  }

  onBack(): void {
    this.saveBest();
    this.app.setScene(new SpinHubScene(this.app));
  }

  private restart(): void {
    this.startLevel(this.levelNo, false);
  }

  private buttons(): Button[] {
    const list: Button[] = [backButton(() => this.onBack())];
    if (this.state === 'over') {
      list.push(
        {
          x: 75,
          y: 532,
          w: 300,
          h: 70,
          label: 'Nochmal',
          sub: this.app.isTouch ? undefined : 'Leertaste',
          color: '#ffa13d',
          onClick: () => this.restart(),
        },
        {
          x: 75,
          y: 620,
          w: 300,
          h: 50,
          label: 'Menü',
          size: 22,
          color: '#5d7896',
          textColor: '#ffffff',
          onClick: () => this.onBack(),
        },
      );
    }
    return list;
  }

  // ------------------------------------------------------------ rules and effects

  private saveBest(): void {
    const save = this.app.save.spin;
    if (this.score > save.best) {
      save.best = this.score;
      this.newBest = true;
    }
    this.app.persist();
  }

  private addCoins(n: number): void {
    if (n <= 0) return;
    this.app.save.spin.coins += n;
    this.coinsRun += n;
    this.app.persist();
  }

  private ballScreenX(): number {
    return VIEW.cx;
  }

  /** Screen y where the ball touches the ring surface. */
  private contactY(worldY: number): number {
    return worldY - this.camY + SPIN.ballPath * TILT;
  }

  private popup(text: string, color = '#ffffff', size = 26, dx = 0, burst: string | null = null): void {
    if (burst) {
      // big shouts stay in one place on the screen, the newest replaces the old one
      this.popups = this.popups.filter((p) => !p.burst);
      this.popups.push({ text, x: W / 2, y: 300, age: 0, color, size, burst });
      // the level title makes room
      if (this.banner && this.state === 'playing') this.banner.age = Math.max(this.banner.age, 1.9);
      return;
    }
    if (this.popups.length > 8) this.popups.shift();
    this.popups.push({ text, x: this.ballScreenX() + 60 + dx, y: this.ball.y - 20, age: 0, color, size, burst });
  }

  private shatter(index: number, smash: boolean): void {
    const ring = this.level.rings[index];
    const y0 = ring.y - this.camY;
    const w = this.rot + ringOffset(ring, this.levelTime);
    const pal = this.pal;
    const midR = (SPIN.pillarRadius + SPIN.ringOuter) / 2;
    for (const arc of solidArcs(ring)) {
      const n = Math.max(1, Math.ceil(arc.size / 0.36));
      for (let k = 0; k < n; k++) {
        const a0 = arc.start + (arc.size * k) / n + w;
        const a1 = arc.start + (arc.size * (k + 1)) / n + w;
        const mid = (a0 + a1) / 2;
        const danger = cellAt(ring, mid - w, this.levelTime) === 'danger';
        for (const [r0, r1] of [
          [SPIN.pillarRadius, midR],
          [midR, SPIN.ringOuter],
        ]) {
          const raw = [
            ringPoint(VIEW, y0, a0, r0),
            ringPoint(VIEW, y0, a0, r1),
            ringPoint(VIEW, y0, mid, r1),
            ringPoint(VIEW, y0, a1, r1),
            ringPoint(VIEW, y0, a1, r0),
          ];
          const cx = raw.reduce((s, p) => s + p[0], 0) / raw.length;
          const cy = raw.reduce((s, p) => s + p[1], 0) / raw.length;
          const speed = rand(120, smash ? 420 : 300) * (r1 / SPIN.ringOuter + 0.3);
          if (this.shards.length >= MAX_SHARDS) this.shards.shift();
          const color = danger ? DANGER.core : pal.ring;
          this.shards.push({
            pts: raw.flatMap((p) => [p[0] - cx, p[1] - cy]),
            x: cx,
            y: cy + this.camY,
            vx: Math.cos(mid) * speed,
            vy: Math.sin(mid) * speed * 0.5 - rand(60, smash ? 340 : 220),
            rot: 0,
            vr: rand(-4, 4),
            flip: 0,
            vflip: rand(4, 11) * (Math.random() < 0.5 ? -1 : 1),
            age: 0,
            life: rand(0.55, 0.95),
            color,
            side: danger ? DANGER.side : pal.ringSide,
            under: danger ? '#5a0814' : shadeHex(pal.ringSide, -0.35),
            thick: SPIN.ringThickness * 0.7,
            hot: danger,
          });
        }
      }
    }
    // a ring of light where it was
    this.waves.add(VIEW.cx, ring.y, SPIN.pillarRadius, SPIN.ringOuter * (smash ? 1.7 : 1.25), smash ? '#ffb347' : pal.accent, smash ? 0.5 : 0.35, smash ? 9 : 4);
    this.particles.burst(VIEW.cx, ring.y, smash ? 30 : 12, () => {
      const a = rand(0, TAU);
      const r = rand(SPIN.pillarRadius, SPIN.ringOuter);
      return {
        x: VIEW.cx + Math.cos(a) * r,
        y: ring.y + Math.sin(a) * r * TILT,
        vx: Math.cos(a) * rand(40, 160),
        vy: rand(-160, -20),
        life: rand(0.3, 0.6),
        size: rand(2, 3.5),
        color: smash ? (Math.random() < 0.5 ? '#ffb347' : '#ffffff') : '#ffffff',
        shape: 'spark',
        glow: true,
        drag: 2,
      };
    });
  }

  private handle(e: BallEvent): void {
    const ballDesign = findBall(this.app.save.spin.selected);
    switch (e.type) {
      case 'bounce': {
        this.squash = 1;
        this.app.audio.sfx('bounce', e.streak);
        this.ringFlash.set(e.ring, 1);
        if (this.splats.length >= MAX_SPLATS) this.splats.shift();
        this.splats.push({ ring: e.ring, angle: e.angle, age: 0, color: trailColor(ballDesign, this.t), seed: Math.random() * 100 });
        const cy = this.level.rings[e.ring].y + SPIN.ballPath * TILT;
        this.waves.add(this.ballScreenX(), cy, 6, 34, trailColor(ballDesign, this.t), 0.3, 3);
        this.particles.burst(this.ballScreenX(), cy, 7, () => ({
          vx: rand(-140, 140),
          vy: rand(-220, -60),
          gravity: 900,
          life: rand(0.25, 0.45),
          size: rand(2, 3.5),
          color: trailColor(ballDesign, this.t),
        }));
        if (e.streak >= 2) this.shake = Math.max(this.shake, 0.12);
        if (e.shielded) {
          this.popup('Glück gehabt!', '#7cffb2', 22);
          this.app.audio.sfx('perfect');
        }
        break;
      }
      case 'pass':
      case 'smash': {
        this.broken.add(e.ring);
        const pts = ringPoints(e.streak, this.levelNo);
        this.score += pts;
        this.scorePop = 1;
        const before = this.ringsPassed;
        this.ringsPassed += 1;
        this.addCoins(ringCoins(before, this.ringsPassed));
        this.shatter(e.ring, e.type === 'smash');
        this.popup(`+${pts}`, e.streak >= 3 ? '#ffcf5a' : '#ffffff', 24 + Math.min(14, e.streak * 3));
        if (e.type === 'pass' && e.streak === 2) this.popup('Super!', '#7cf2ff', 30, -150, '#2a8dff');
        if (e.streak >= 2) this.comboPop = 1;
        const ring = this.level.rings[e.ring];
        if (ring.coin !== null && !this.coinsTaken.has(e.ring) && Math.abs(angleDiff(e.angle, ring.coin)) < 0.45) {
          this.coinsTaken.add(e.ring);
          this.addCoins(1);
          this.app.audio.sfx('coin');
          this.particles.burst(this.ballScreenX(), ring.y - 20, 14, () => ({
            vx: rand(-160, 160),
            vy: rand(-160, 160),
            drag: 3,
            life: rand(0.3, 0.6),
            size: rand(2, 3.5),
            color: Math.random() < 0.5 ? '#ffcf9e' : '#ffffff',
            shape: 'spark',
            glow: true,
          }));
          this.popup('+1 Münze', '#ffcf9e', 20, -140);
        }
        if (e.type === 'smash') {
          this.app.audio.sfx('smash', 10);
          this.app.audio.sfx('shatter');
          this.shake = Math.max(this.shake, 0.45);
          this.flash = 0.75;
          this.flashColor = '255,190,90';
          this.punch = 1;
          this.popup('WUMMS!', '#ffe14d', 40, -60, '#ff6a1f');
          this.particles.burst(VIEW.cx, this.ball.y, 26, () => ({
            vx: rand(-420, 420),
            vy: rand(-380, 60),
            gravity: 900,
            drag: 1,
            life: rand(0.4, 0.8),
            size: rand(2.5, 4.5),
            color: Math.random() < 0.5 ? '#ff7a1f' : '#ffe14d',
            shape: 'spark',
            glow: true,
          }));
        } else {
          this.app.audio.sfx('smash', e.streak);
          if (e.streak >= 2) this.shake = Math.max(this.shake, 0.06 + e.streak * 0.03);
        }
        break;
      }
      case 'fire':
        this.app.audio.sfx('fire');
        this.popup('FEUERBALL!', '#ffd23f', 30, -60, '#ff4a1f');
        this.flash = 0.3;
        this.flashColor = '255,140,40';
        break;
      case 'die': {
        this.state = 'dying';
        this.timer = 0;
        this.shake = 0.5;
        this.flash = 0.8;
        this.flashColor = '255,60,70';
        this.app.audio.sfx('crash');
        this.punch = 0.5;
        this.waves.add(VIEW.cx, ringY(this.level, e.ring) + SPIN.ballPath * TILT, 8, 70, '#ff3355', 0.5, 6);
        const color = trailColor(ballDesign, this.t);
        const cy = this.ball.y - SPIN.ballRadius + SPIN.ballPath * TILT;
        this.particles.burst(this.ballScreenX(), cy, 34, (i) => ({
          vx: rand(-300, 300),
          vy: rand(-420, 40),
          gravity: 1300,
          life: rand(0.6, 1.1),
          size: rand(2.5, 5.5),
          color: i % 4 === 0 ? '#ffffff' : i % 4 === 1 ? DANGER.hot : color,
          shape: i % 2 === 0 ? 'square' : 'circle',
          spin: rand(-10, 10),
        }));
        break;
      }
      case 'finish': {
        this.state = 'complete';
        this.timer = 0;
        this.squash = 1;
        this.score += levelPoints(this.levelNo);
        this.scorePop = 1;
        this.bonusCoins = levelBonusCoins(this.levelNo);
        this.addCoins(this.bonusCoins);
        const save = this.app.save.spin;
        save.level = Math.max(save.level, this.levelNo + 1);
        this.saveBest();
        this.app.audio.sfx('win');
        this.flash = 0.6;
        this.flashColor = '255,255,255';
        this.ringFlash.set(this.level.rings.length, 1);
        const fy = this.level.finishY;
        this.particles.burst(VIEW.cx, fy, 60, () => ({
          x: VIEW.cx + rand(-150, 150),
          y: fy + rand(-30, 30),
          vx: rand(-260, 260),
          vy: rand(-720, -260),
          gravity: 900,
          life: rand(0.9, 1.6),
          size: rand(3, 6),
          color: `hsl(${Math.floor(rand(0, 360))}, 95%, 65%)`,
          shape: Math.random() < 0.5 ? 'square' : 'spark',
          spin: rand(-8, 8),
          glow: true,
        }));
        this.banner = { text: 'Level geschafft!', sub: `+${this.bonusCoins} Münzen`, age: 0 };
        this.punch = 0.6;
        this.waves.add(VIEW.cx, fy, SPIN.pillarRadius, SPIN.ringOuter * 2, '#ffffff', 0.6, 8);
        this.fireworks.show(8, this.camY + H + 40, this.camY + 340, W, 1.3);
        break;
      }
    }
  }

  update(dt: number): void {
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.shake = Math.max(0, this.shake - dt);
    this.scorePop = Math.max(0, this.scorePop - dt * 4);
    this.squash = Math.max(0, this.squash - dt * 7);
    this.particles.update(dt);
    for (const [k, v] of this.ringFlash) {
      if (v - dt * 4 <= 0) this.ringFlash.delete(k);
      else this.ringFlash.set(k, v - dt * 4);
    }
    this.punch = Math.max(0, this.punch - dt * 4);
    this.comboPop = Math.max(0, this.comboPop - dt * 3);
    this.fireworks.update(dt, this.particles);
    this.waves.update(dt);
    for (const s of this.shards) {
      s.age += dt;
      s.vy += 1100 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vr * dt;
      s.flip += s.vflip * dt;
    }
    this.shards = this.shards.filter((s) => s.age < s.life);
    for (const s of this.splats) s.age += dt;
    this.splats = this.splats.filter((s) => s.age < 2.6);
    for (const p of this.popups) p.age += dt;
    this.popups = this.popups.filter((p) => p.age < (p.burst ? 1.1 : 0.9));
    if (this.banner) {
      this.banner.age += dt;
      if (this.banner.age > 2.4) this.banner = null;
    }

    // rotation by keys (smooth start and stop)
    const want = (this.keyLeft ? 1 : 0) - (this.keyRight ? 1 : 0);
    const target = this.state === 'over' ? 0 : want * SPIN.keySpeed;
    this.rotVel += (target - this.rotVel) * Math.min(1, SPIN.keyAccel * dt);
    this.rot += this.rotVel * dt;

    switch (this.state) {
      case 'playing': {
        this.levelTime += dt;
        const events = stepBall(this.level, this.ball, this.rot, this.levelTime, dt);
        for (const e of events) this.handle(e);
        this.emitTrail(dt);
        this.recordTrail();
        this.emitEmbers(dt);
        break;
      }
      case 'dying':
        this.emitEmbers(dt);
        this.levelTime += dt;
        this.timer += dt;
        if (this.timer > 0.9) {
          this.state = 'over';
          this.timer = 0;
          this.saveBest();
        }
        break;
      case 'complete':
        this.levelTime += dt;
        this.timer += dt;
        if (this.timer > 2.5) this.startLevel(this.levelNo + 1, true);
        break;
      case 'over':
        this.timer += dt;
        break;
    }

    this.camTarget = Math.max(this.camTarget, this.ball.y - SPIN.bounceScreenY);
    this.camY += (this.camTarget - this.camY) * Math.min(1, dt * 9);
  }

  private recordTrail(): void {
    this.trailStep = (this.trailStep + 1) % 2;
    if (this.trailStep !== 0) return;
    this.trail.push(this.ball.y);
    if (this.trail.length > MAX_TRAIL) this.trail.shift();
  }

  /** Glowing sparks that rise from the lava fields on screen. */
  private emitEmbers(dt: number): void {
    this.emberTimer -= dt;
    if (this.emberTimer > 0) return;
    this.emberTimer = 1 / MAX_EMBERS_PER_SECOND;
    const top = this.camY - 40;
    const bottom = this.camY + H * 0.85;
    const candidates: number[] = [];
    this.level.rings.forEach((r, i) => {
      if (r.y > top && r.y < bottom && !this.broken.has(i) && r.dangers.length + r.movers.length > 0) candidates.push(i);
    });
    if (candidates.length === 0) return;
    const ring = this.level.rings[candidates[Math.floor(Math.random() * candidates.length)]];
    const fields = [...ring.dangers, ...ring.movers.map((m) => moverArc(m, this.levelTime))];
    const arc = fields[Math.floor(Math.random() * fields.length)];
    const a = arc.start + Math.random() * arc.size + this.rot + ringOffset(ring, this.levelTime);
    if (Math.sin(a) < -0.2) return;
    const [x, y] = ringPoint(VIEW, ring.y, a, rand(SPIN.pillarRadius + 8, SPIN.ringOuter - 6));
    this.particles.emit({
      x,
      y,
      vx: rand(-20, 20),
      vy: rand(-110, -50),
      gravity: -30,
      drag: 0.8,
      life: rand(0.5, 0.9),
      size: rand(1.4, 2.6),
      color: Math.random() < 0.6 ? '#ffb347' : '#ffe680',
      glow: true,
    });
  }

  private emitTrail(dt: number): void {
    this.trailTimer -= dt;
    if (this.trailTimer > 0) return;
    this.trailTimer = 0.016;
    const r = SPIN.ballRadius;
    const cy = this.ball.y - r + SPIN.ballPath * TILT;
    const x = this.ballScreenX();
    if (this.ball.burning) {
      for (let i = 0; i < 2; i++) {
        this.particles.emit({
          x: x + rand(-r * 0.7, r * 0.7),
          y: cy + rand(-r * 0.3, r * 0.5),
          vx: rand(-30, 30),
          vy: rand(-260, -120),
          life: rand(0.25, 0.45),
          size: rand(4, 7),
          color: i === 0 ? '#ff5a1f' : '#ffd23f',
          glow: i !== 0,
        });
      }
    } else if (this.ball.vy > SPIN.bounceVelocity + 40) {
      this.particles.emit({
        x: x + rand(-3, 3),
        y: cy - r * 0.5,
        vy: -40,
        life: 0.28,
        size: r * 0.45,
        color: trailColor(findBall(this.app.save.spin.selected), this.t),
        glow: true,
      });
    }
  }

  // ------------------------------------------------------------ drawing

  render(ctx: CanvasRenderingContext2D): void {
    const pal = this.pal;
    // the world behind does not shake: that makes the tower feel closer
    drawBackdrop(ctx, pal, this.camY, this.t);
    if (this.state === 'complete' && this.timer > 0.8) prepareBackdrop(ctx, PALETTES[paletteFor(this.levelNo + 1)]);
    ctx.save();
    if (this.shake > 0) {
      const s = this.shake * 16;
      ctx.translate(rand(-s, s), rand(-s, s));
    }
    if (this.punch > 0) {
      const z = 1 + this.punch * this.punch * 0.05;
      ctx.translate(VIEW.cx, SPIN.bounceScreenY);
      ctx.scale(z, z);
      ctx.translate(-VIEW.cx, -SPIN.bounceScreenY);
    }

    // which rings are on screen
    const visible: { index: number; y0: number }[] = [];
    this.level.rings.forEach((r, i) => {
      const y0 = r.y - this.camY;
      if (!this.broken.has(i) && y0 > -90 && y0 < H + 60) visible.push({ index: i, y0 });
    });
    const finishY0 = this.level.finishY - this.camY;
    const finishVisible = finishY0 < H + 60;
    const paint = ringPaint(ctx, VIEW, pal);
    const finishPaint = ringPaint(ctx, VIEW, pal, pal.accent, pal.ringSide);
    const finishRing = { y: this.level.finishY, gaps: [], dangers: [], movers: [], spin: 0, coin: null };

    const pass = (half: Half): void => {
      for (const { index, y0 } of visible) {
        const ring = this.level.rings[index];
        drawRing(ctx, VIEW, ring, y0, this.rot, this.levelTime, half, pal, paint, { flash: this.ringFlash.get(index) });
        this.drawSplats(ctx, index, y0, half);
        this.drawRingCoin(ctx, index, y0, half);
      }
      if (finishVisible) {
        drawRing(ctx, VIEW, finishRing, finishY0, this.rot, this.levelTime, half, pal, finishPaint, {
          finish: true,
          flash: this.ringFlash.get(this.level.rings.length),
        });
      }
    };

    pass('back');
    const pillarTop = -260 - this.camY;
    const ringTops = visible.map((v) => v.y0);
    if (finishVisible) ringTops.push(finishY0);
    const pillarBottom = finishVisible ? Math.min(H + 20, finishY0 + 24) : H + 20;
    drawPillar(ctx, VIEW, Math.max(-20, pillarTop), pillarBottom, this.rot, pal, pillarTop > -20, -this.camY, ringTops);
    if (finishVisible) {
      glow(ctx, VIEW.cx, finishY0 + 20, 200, pal.accent, 0.25 + 0.1 * Math.sin(this.t * 4));
    }
    pass('front');
    drawDepthFog(ctx, pal, H * 0.7, H + 20, 0.55);

    this.waves.render(ctx, this.camY);
    this.drawShadow(ctx);
    this.particles.render(ctx, this.camY);
    if (this.state !== 'dying' && this.state !== 'over') this.drawPlayerBall(ctx);
    for (const c of this.shards) drawChunk(ctx, c, this.camY);
    this.fireworks.render(ctx, this.camY);

    for (const p of this.popups) {
      const life = p.burst ? 1.1 : 0.9;
      const k = p.age / life;
      const y = p.y - this.camY - k * 60;
      if (p.burst) {
        drawPopText(ctx, p.text, p.x, p.y - k * 20, p.size, p.color, p.age, life, p.burst, this.t);
        continue;
      }
      drawText(ctx, p.text, p.x, y, {
        size: p.size * (1 + 0.25 * Math.max(0, 1 - p.age * 6)),
        weight: 900,
        color: p.color,
        outline: 'rgba(0,0,0,0.45)',
        outlineWidth: 6,
        alpha: 1 - k * k,
      });
    }
    ctx.restore();

    if (this.flash > 0) {
      // the flash comes from the ball: bright in the middle, softer at the edges
      const g = ctx.createRadialGradient(VIEW.cx, SPIN.bounceScreenY, 20, VIEW.cx, SPIN.bounceScreenY, H * 0.8);
      g.addColorStop(0, `rgba(${this.flashColor},${(this.flash * 0.6).toFixed(3)})`);
      g.addColorStop(1, `rgba(${this.flashColor},${(this.flash * 0.25).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    this.drawHud(ctx);
    if (this.state === 'over') this.drawGameOver(ctx);
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  private drawSplats(ctx: CanvasRenderingContext2D, index: number, y0: number, half: Half): void {
    const ring = this.level.rings[index];
    for (const s of this.splats) {
      if (s.ring !== index) continue;
      const a = s.angle + this.rot + ringOffset(ring, this.levelTime);
      if ((Math.sin(a) > 0) !== (half === 'front')) continue;
      const [x, y] = ringPoint(VIEW, y0, a, SPIN.ballPath);
      const alpha = 0.6 * (1 - smoothstep(1.2, 2.6, s.age));
      const grow = Math.min(1, s.age * 12);
      const depth = 0.5 + 0.5 * Math.sin(a);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.ellipse(x, y, 14 * grow * (0.6 + depth * 0.4), 14 * grow * TILT, 0, 0, TAU);
      for (let i = 0; i < 4; i++) {
        const da = s.seed + i * 1.7;
        const dx = Math.cos(da) * 21 * grow;
        const dy = Math.sin(da) * 21 * grow * TILT;
        ctx.moveTo(x + dx + 3.5, y + dy);
        ctx.ellipse(x + dx, y + dy, 3.5, 3.5 * TILT * 1.4, 0, 0, TAU);
      }
      ctx.fill();
      ctx.restore();
    }
  }

  private drawRingCoin(ctx: CanvasRenderingContext2D, index: number, y0: number, half: Half): void {
    const ring = this.level.rings[index];
    if (ring.coin === null || this.coinsTaken.has(index)) return;
    const a = ring.coin + this.rot + ringOffset(ring, this.levelTime);
    if ((Math.sin(a) > 0) !== (half === 'front')) return;
    const [x, y] = ringPoint(VIEW, y0, a, SPIN.ballPath);
    const fy = y - 34 + Math.sin(this.t * 3 + index) * 5;
    const depth = 0.75 + 0.25 * Math.sin(a);
    drawGlow(ctx, x, fy, 26 * depth, 'rgba(255,170,70,0.5)');
    drawCoin(ctx, x, fy, 11 * depth, this.t + index, 'orange');
  }

  private drawShadow(ctx: CanvasRenderingContext2D): void {
    if (this.state === 'dying' || this.state === 'over') return;
    const i = this.ball.ring;
    const isFinish = i >= this.level.rings.length;
    if (!isFinish) {
      const ring = this.level.rings[i];
      if (cellAt(ring, localUnderBall(ring, this.rot, this.levelTime), this.levelTime) === 'gap') return;
    }
    const ry = ringY(this.level, i);
    const height = Math.max(0, ry - this.ball.y);
    const k = clamp(1 - height / 260, 0.2, 1);
    const y = this.contactY(ry);
    ctx.fillStyle = `rgba(0,0,0,${0.32 * k})`;
    ctx.beginPath();
    ctx.ellipse(this.ballScreenX(), y, SPIN.ballRadius * (0.6 + 0.5 * k), SPIN.ballRadius * 0.32 * (0.6 + 0.5 * k), 0, 0, TAU);
    ctx.fill();
  }

  private drawPlayerBall(ctx: CanvasRenderingContext2D): void {
    const r = SPIN.ballRadius;
    const x = this.ballScreenX();
    const contact = this.contactY(this.ball.y);
    const stretch = this.ball.vy > 0 ? Math.min(0.35, this.ball.vy / 3500) : Math.min(0.2, -this.ball.vy / 5000);
    const squash = this.squash > 0 ? this.squash * 0.75 : -stretch;
    const cy = contact - r * (1 - Math.max(0, squash) * 0.3) - (squash < 0 ? -squash * r * 0.3 : 0);
    // motion trail: a glowing streak along the way the ball came
    if (this.state === 'playing' && this.trail.length > 1 && (this.ball.vy > 450 || this.ball.burning)) {
      const color = this.ball.burning ? '#ff8a2a' : trailColor(findBall(this.app.save.spin.selected), this.t);
      const tail = this.contactY(this.trail[0]) - r;
      if (cy - tail > 8) {
        const strength = this.ball.burning ? 1 : Math.min(1, (this.ball.vy - 450) / 600);
        const g = ctx.createLinearGradient(0, tail, 0, cy);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(1, color.startsWith('#') ? rgba(color, 0.55 * strength) : color);
        ctx.save();
        if (!this.ball.burning) ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = color.startsWith('#') ? 1 : 0.4 * strength;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - r * 0.15, tail);
        ctx.lineTo(x + r * 0.15, tail);
        ctx.lineTo(x + r * 0.9, cy);
        ctx.lineTo(x - r * 0.9, cy);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    glow(ctx, x, cy, r * 2.4, '#ffffff', 0.18);
    if (this.ball.burning) {
      const f = 0.8 + 0.2 * Math.sin(this.t * 30);
      drawGlow(ctx, x, cy, r * 4 * f, 'rgba(255,120,30,0.55)');
      // flames trail behind the ball; normal blending keeps them orange even in front of a bright pillar
      const dir = this.ball.vy >= 0 ? -1 : 1;
      const layers: [string, number, number][] = [
        ['rgba(200,40,20,0.75)', 1.25, 2.2],
        ['rgba(255,120,30,0.85)', 1, 1.7],
        ['rgba(255,220,90,0.9)', 0.65, 1.15],
      ];
      for (const [color, width, length] of layers) {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const fx = x + Math.sin(this.t * 17 + i * 2.1) * r * 0.45 * width;
          const len = r * length * (1 + 0.3 * Math.sin(this.t * 23 + i * 1.7));
          ctx.moveTo(fx - r * 0.75 * width, cy);
          ctx.quadraticCurveTo(fx + Math.sin(this.t * 11 + i) * r * 0.3, cy + dir * len * 1.5, fx + r * 0.75 * width, cy);
        }
        ctx.fill();
      }
    } else if (this.ball.shield) {
      drawGlow(ctx, x, cy, r * 2.6, 'rgba(124,255,178,0.4)');
      ctx.strokeStyle = `rgba(124,255,178,${(0.5 + 0.3 * Math.sin(this.t * 12)).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, cy, r * 1.45, 0, TAU);
      ctx.stroke();
    }
    drawBall(ctx, this.app.save.spin.selected, x, cy, r, this.t, -this.rot, squash);
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    const pal = this.pal;
    drawCoinCounter(ctx, this.app.save.spin.coins, W - 16, 44, 'orange');

    // progress bar from this level to the next, with a tick for every ring
    const total = this.level.rings.length;
    const done = this.state === 'complete' ? 1 : Math.min(1, this.ball.ring / total);
    const bx = 112;
    const bw = W - 224;
    const by = 100;
    fillRoundRect(ctx, bx - 2, by - 9, bw + 4, 18, 9, 'rgba(0,0,0,0.45)');
    if (done > 0) {
      const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      g.addColorStop(0, pal.ring);
      g.addColorStop(1, pal.accent);
      const fw = Math.max(14, bw * done);
      fillRoundRect(ctx, bx, by - 7, fw, 14, 7, g);
      fillRoundRect(ctx, bx + 4, by - 5, fw - 8, 4, 2, 'rgba(255,255,255,0.45)');
      glow(ctx, bx + fw - 6, by, 22, pal.accent, 0.6);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    for (let i = 1; i < total; i++) ctx.fillRect(bx + (bw * i) / total - 0.5, by + 3, 1, 4);
    const badge = (x: number, n: number, on: boolean): void => {
      if (on) glow(ctx, x, by, 40, pal.accent, 0.5);
      const g = ctx.createLinearGradient(0, by - 22, 0, by + 22);
      g.addColorStop(0, on ? shadeHex(pal.accent, 0.35) : 'rgba(40,40,60,0.85)');
      g.addColorStop(1, on ? shadeHex(pal.accent, -0.2) : 'rgba(10,10,20,0.85)');
      drawCircle(ctx, x, by, 22, g);
      ctx.strokeStyle = on ? '#ffffff' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, by, 22, 0, TAU);
      ctx.stroke();
      drawText(ctx, String(n), x, by + 1, { size: n > 99 ? 15 : 19, weight: 900, color: on ? '#0b1a2a' : '#ffffff' });
    };
    badge(bx - 26, this.levelNo, true);
    badge(bx + bw + 26, this.levelNo + 1, this.state === 'complete');

    drawText(ctx, String(this.score), W / 2, 168, {
      size: 58 * (1 + this.scorePop * 0.2),
      weight: 900,
      outline: 'rgba(0,0,0,0.4)',
      outlineWidth: 10,
    });
    if (this.ball.streak >= 2 && this.state === 'playing') {
      const hot = this.ball.burning;
      const pop = 1 + this.comboPop * 0.35;
      drawBurst(ctx, W / 2, 216, 62 * pop, this.t, hot ? 'rgba(255,90,30,0.5)' : 'rgba(255,200,60,0.35)', 0.9);
      drawText(ctx, `${this.ball.streak}× COMBO`, W / 2, 216, {
        size: 26 * pop,
        weight: 900,
        color: hot ? '#ffd23f' : '#fff3a0',
        outline: 'rgba(40,8,0,0.7)',
        outlineWidth: 7,
      });
    }

    if (this.banner) {
      const a = Math.min(1, this.banner.age * 5) * (1 - smoothstep(1.4, 2, this.banner.age));
      const pop = 1 + 0.25 * Math.max(0, 1 - this.banner.age * 5);
      drawText(ctx, this.banner.text, W / 2, 290, {
        size: 44 * pop,
        weight: 900,
        alpha: a,
        outline: 'rgba(0,0,0,0.45)',
        outlineWidth: 10,
        glow: pal.glow,
      });
      drawText(ctx, this.banner.sub, W / 2, 334, {
        size: 20,
        weight: 800,
        alpha: a,
        color: this.state === 'complete' ? '#ffcf9e' : pal.accent,
        outline: 'rgba(0,0,0,0.45)',
      });
    }

    if (!this.rotated && this.state === 'playing') {
      const pulse = 0.7 + 0.3 * Math.sin(this.t * 4);
      const sway = Math.sin(this.t * 3) * 14;
      drawText(ctx, '◀', W / 2 - 150 - Math.abs(sway), 740, { size: 26, alpha: pulse, outline: 'rgba(0,0,0,0.4)' });
      drawText(ctx, '▶', W / 2 + 150 + Math.abs(sway), 740, { size: 26, alpha: pulse, outline: 'rgba(0,0,0,0.4)' });
      drawText(ctx, this.app.isTouch ? 'Ziehen zum Drehen' : '← → oder Maus ziehen', W / 2, 740, {
        size: 21,
        alpha: pulse,
        outline: 'rgba(0,0,0,0.45)',
        outlineWidth: 6,
      });
    }
  }

  private drawGameOver(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.45, this.timer)})`;
    ctx.fillRect(0, 0, W, H);
    const slide = (1 - smoothstep(0, 0.35, this.timer)) * 60;
    ctx.save();
    ctx.translate(0, slide);
    drawPanel(ctx, 45, 196, 360, 494);
    drawText(ctx, 'Autsch!', W / 2, 244, { size: 34, weight: 900 });
    const percent = Math.floor((this.ball.ring / this.level.rings.length) * 100);
    drawText(ctx, `Level ${this.levelNo} · ${percent} % geschafft`, W / 2, 282, { size: 18, color: '#bcd3e6' });
    drawText(ctx, String(this.score), W / 2, 352, { size: 80, weight: 900, color: '#ffcf9e', glow: 'rgba(255,150,60,0.7)' });
    drawText(ctx, this.score === 1 ? 'Punkt' : 'Punkte', W / 2, 402, { size: 20, color: '#bcd3e6' });
    drawText(ctx, this.newBest ? '🏆 Neuer Rekord!' : `Rekord: ${this.app.save.spin.best}`, W / 2, 442, {
      size: 22,
      color: this.newBest ? '#7cffb2' : '#ffffff',
    });
    drawCoin(ctx, W / 2 - 78, 482, 11, this.t, 'orange');
    drawText(ctx, `+${this.coinsRun} ${this.coinsRun === 1 ? 'Münze' : 'Münzen'}`, W / 2 - 60, 483, { size: 20, align: 'left', color: '#ffcf9e' });
    ctx.restore();
  }
}
