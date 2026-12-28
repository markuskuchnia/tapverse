/** One Kick Flick level: dribble past the red defenders, break ankles, flick the ball into the goal. */
import { clamp, smoothstep } from '../../core/math';
import { Particles, rand } from '../../core/particles';
import type { AppContext, Direction, Scene } from '../../core/scene';
import {
  H,
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCoin,
  drawCoinCounter,
  drawPanel,
  drawText,
  fillRoundRect,
  type Button,
} from '../../core/ui';
import { IDENTITY, drawBall, findBall, roll, type Mat3 } from './balls';
import { KICK } from './config';
import { drawBackdrop, drawWeather } from './draw/backdrop';
import { drawGoalBack, drawGoalFront, type Bulge } from './draw/goal';
import { GroundLayer, zonePath } from './draw/ground';
import { PALETTES } from './draw/palette';
import { drawDefender, drawKeeper, type Pose } from './draw/people';
import { drawBar, drawBlock, drawLaser, drawProp } from './draw/props';
import { LEVELS, getLevel } from './levels';
import {
  addPointerDelta,
  coinsFor,
  decayPending,
  flickShot,
  moveOffset,
  pointerDesired,
  pointsKey,
  starKey,
  starThresholds,
  starsFor,
  totalStars,
  unlockAfter,
  type PointerSample,
  type Shot,
  type Vec,
} from './logic';
import { KickMapScene } from './levelSelect';
import { NO_INPUT, Sim, type Def, type LostReason, type StepInput } from './sim';
import { keyInput } from './solution';
import { BOSS_MUSIC, WORLDS } from './worlds';

type State = 'intro' | 'play' | 'end' | 'won' | 'failed';

interface Popup {
  text: string;
  x: number;
  y: number;
  age: number;
  color: string;
  size: number;
}

interface Result {
  stars: number;
  coins: number;
  points: number;
  best: boolean;
  firstClear: boolean;
}

const BREAK_WORDS = ['AUSGETRICKST!', 'KNÖCHELBRECHER!', 'TSCHÜSS!', 'OLÉ!', 'ZU LANGSAM!', 'WEG IST ER!'];

const LOST_TEXT: Record<LostReason, string> = {
  tackle: 'Ball verloren!',
  keeper: 'Der Torwart hat ihn!',
  water: 'Platsch!',
  fall: 'Abgestürzt!',
  zap: 'Gezappt!',
  blocked: 'Abgeblockt!',
  saved: 'Gehalten!',
  miss: 'Daneben!',
  short: 'Zu schwach!',
};

const TOP_CAM = -250;

export class KickScene implements Scene {
  private readonly app: AppContext;
  readonly level: number;
  private readonly spec;
  private sim: Sim;
  private ground: GroundLayer;
  private state: State = 'intro';
  private stateT = 0;
  private paused = false;
  private t = 0;
  private camY = TOP_CAM;
  private shake = 0;
  private slowAcc = 0;
  private winningShot = false;
  private bulge: Bulge | null = null;
  private excite = 0;
  private flash = 0;
  private result: Result | null = null;
  private readonly particles = new Particles();
  private popups: Popup[] = [];
  private spin: Mat3 = IDENTITY;
  private trail: Array<{ x: number; y: number; z: number }> = [];
  private bumperHit = new Map<number, number>();
  private comboShow = 0;
  // input
  private pointerDown = false;
  private pointerLast = { x: 0, y: 0 };
  private samples: PointerSample[] = [];
  private pending: Vec = { x: 0, y: 0 };
  private queuedShot: Shot | null = null;
  private keyShot = false;
  private usingKeys = false;
  private readonly keys: Record<Direction, boolean> = { left: false, right: false, up: false, down: false };
  private dragDist = 0;
  /** Average time to draw one frame (ms), for performance checks. */
  renderMs = 0;

  constructor(app: AppContext, n: number) {
    this.app = app;
    this.spec = getLevel(n);
    this.level = this.spec.n;
    this.sim = new Sim(this.spec);
    this.ground = new GroundLayer(this.spec);
    app.audio.playMusic(this.spec.boss ? BOSS_MUSIC : WORLDS[this.spec.world].music);
    this.camY = TOP_CAM;
    this.ground.warm(this.camY, H);
  }

  private get introTime(): number {
    return this.spec.boss ? 3.2 : 1.9;
  }

  private restart(): void {
    this.sim = new Sim(this.spec);
    this.state = 'play';
    this.stateT = 0;
    this.result = null;
    this.winningShot = false;
    this.bulge = null;
    this.excite = 0;
    this.slowAcc = 0;
    this.popups = [];
    this.particles.clear();
    this.trail = [];
    this.queuedShot = null;
    this.keyShot = false;
    this.pending = { x: 0, y: 0 };
    this.pointerDown = false;
    this.camY = this.followCam();
    this.app.audio.sfx('whistle');
  }

  private startPlay(): void {
    if (this.state !== 'intro') return;
    this.state = 'play';
    this.stateT = 0;
    this.app.audio.sfx('whistle');
  }

  private followCam(): number {
    const b = this.sim.ball;
    const target = b.y - H * 0.6 + clamp(b.vy * 0.25, -120, 60);
    return clamp(target, TOP_CAM, this.spec.length + KICK.backRoom + 30 - H);
  }

  // ---------------------------------------------------------------- input

  private currentInput(): StepInput {
    const sim = this.sim;
    if (sim.over) return NO_INPUT;
    if (this.usingKeys && !this.pointerDown) {
      const dx = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      const dy = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
      const input = keyInput(sim, dx, dy, this.keyShot);
      this.keyShot = false;
      return input;
    }
    const shot = this.queuedShot;
    this.queuedShot = null;
    if (shot) return { move: null, hold: false, shot };
    if (this.pointerDown) return { move: pointerDesired(this.pending), hold: true, shot: null };
    return NO_INPUT;
  }

  onPointerDown(x: number, y: number): void {
    if (clickButtons(this.buttons(), x, y, this.app.audio)) return;
    if (this.paused) return;
    if (this.state === 'intro') {
      this.startPlay();
    }
    if (this.state === 'won' || this.state === 'failed') return;
    this.usingKeys = false;
    this.pointerDown = true;
    this.pointerLast = { x, y };
    this.samples = [{ t: this.t, x, y }];
    this.pending = { x: 0, y: 0 };
    this.dragDist = 0;
  }

  onPointerMove(x: number, y: number): void {
    if (!this.pointerDown) return;
    const dx = x - this.pointerLast.x;
    const dy = y - this.pointerLast.y;
    this.pointerLast = { x, y };
    this.dragDist += Math.hypot(dx, dy);
    if (this.state === 'play' && !this.paused) this.pending = addPointerDelta(this.pending, dx, dy);
    this.samples.push({ t: this.t, x, y });
    while (this.samples.length > 2 && this.t - this.samples[0].t > 0.3) this.samples.shift();
  }

  onPointerUp(x: number, y: number): void {
    if (!this.pointerDown) return;
    this.onPointerMove(x, y);
    this.pointerDown = false;
    this.pending = { x: 0, y: 0 };
    if (this.state !== 'play' || this.paused || this.sim.ball.shooting) return;
    const shot = flickShot(this.samples, this.t);
    if (shot) this.queuedShot = shot;
  }

  onKey(dir: Direction, down: boolean): void {
    this.keys[dir] = down;
    if (!down) return;
    if (this.state === 'intro') this.startPlay();
    if (this.state === 'play') this.usingKeys = true;
  }

  onAction(): void {
    if (this.paused) {
      this.paused = false;
      return;
    }
    switch (this.state) {
      case 'intro':
        this.startPlay();
        break;
      case 'play':
        this.usingKeys = true;
        this.keyShot = true;
        break;
      case 'won':
        if (this.stateT > 0.5) this.next();
        break;
      case 'failed':
        if (this.stateT > 0.25) this.restart();
        break;
      default:
        break;
    }
  }

  onRelease(): void {
    for (const k of Object.keys(this.keys) as Direction[]) this.keys[k] = false;
  }

  onBack(): void {
    if (this.paused) {
      this.paused = false;
      return;
    }
    if (this.state === 'play' || this.state === 'intro') {
      this.paused = true;
      this.pointerDown = false;
      this.pending = { x: 0, y: 0 };
      return;
    }
    this.toMap();
  }

  private toMap(): void {
    this.app.setScene(new KickMapScene(this.app, this.spec.world));
  }

  private next(): void {
    if (this.level >= LEVELS.length) {
      this.toMap();
      return;
    }
    const n = this.level + 1;
    // a new world starts on its map
    if (getLevel(n).world !== this.spec.world) {
      this.app.setScene(new KickMapScene(this.app, getLevel(n).world));
      return;
    }
    this.app.setScene(new KickScene(this.app, n));
  }

  private buttons(): Button[] {
    const list: Button[] = [];
    if (this.paused) {
      list.push(
        { x: 75, y: 390, w: 300, h: 76, label: 'Weiter', sub: this.app.isTouch ? undefined : 'Leertaste', color: '#7cff4d', onClick: () => (this.paused = false) },
        { x: 75, y: 486, w: 300, h: 58, label: 'Aufgeben', size: 22, color: '#ff8a7a', onClick: () => this.toMap() },
      );
      return list;
    }
    if (this.state === 'play' || this.state === 'intro') {
      list.push({ ...backButton(() => this.onBack()), label: 'II', size: 22 });
    }
    if (this.state === 'won' && this.stateT > 0.4) {
      const last = this.level >= LEVELS.length;
      list.push(
        {
          x: 75,
          y: 566,
          w: 300,
          h: 76,
          label: last ? 'Geschafft!' : 'Nächstes Level',
          sub: this.app.isTouch ? undefined : 'Leertaste',
          color: '#4ff0e0',
          onClick: () => this.next(),
        },
        { x: 75, y: 656, w: 142, h: 56, label: 'Nochmal', size: 20, color: '#ffd23f', onClick: () => this.restart() },
        { x: 233, y: 656, w: 142, h: 56, label: 'Karte', size: 20, color: '#9fb8ff', onClick: () => this.toMap() },
      );
    }
    if (this.state === 'failed') {
      list.push(
        { x: 75, y: 470, w: 300, h: 80, label: 'Nochmal', sub: this.app.isTouch ? undefined : 'Leertaste', color: '#ffd23f', onClick: () => this.restart() },
        { x: 75, y: 566, w: 300, h: 56, label: 'Karte', size: 22, color: '#9fb8ff', onClick: () => this.toMap() },
      );
    }
    return list;
  }

  // ---------------------------------------------------------------- update

  update(dt: number): void {
    this.t += dt;
    if (this.paused) return;
    this.stateT += dt;
    this.shake = Math.max(0, this.shake - dt * 2.5);
    this.flash = Math.max(0, this.flash - dt * 2);
    this.comboShow = Math.max(0, this.comboShow - dt);
    this.excite = Math.max(this.state === 'won' || this.state === 'end' ? this.excite : 0, this.excite - dt * 0.5);
    if (this.bulge) {
      this.bulge.age += dt;
      this.bulge.amount = Math.max(0, this.bulge.amount - dt * 0.45);
    }
    for (const [k, v] of this.bumperHit) this.bumperHit.set(k, v + dt);
    this.particles.update(dt);
    for (const p of this.popups) p.age += dt;
    this.popups = this.popups.filter((p) => p.age < 1.3);

    if (this.state === 'intro') {
      const k = smoothstep(0.35, this.introTime - 0.2, this.stateT);
      this.camY = TOP_CAM + (this.followCam() - TOP_CAM) * k;
      if (this.stateT >= this.introTime) this.startPlay();
      return;
    }

    // the winning shot runs in slow motion near the goal
    let steps = 1;
    if (this.winningShot && this.sim.ball.y < 200 && !this.sim.over) {
      this.slowAcc += 0.3;
      steps = Math.floor(this.slowAcc);
      this.slowAcc -= steps;
    }
    for (let i = 0; i < steps; i++) this.stepSim();

    if (this.pointerDown) this.pending = decayPending(this.pending, dt);

    // camera
    const target = this.followCam();
    const k = Math.min(1, dt * (this.sim.ball.shooting ? 9 : 6));
    this.camY += (target - this.camY) * k;

    if (this.state === 'end') {
      const wait = this.sim.status === 'goal' ? 2.3 : 1.2;
      if (this.stateT > wait) {
        this.state = this.sim.status === 'goal' ? 'won' : 'failed';
        this.stateT = 0;
        if (this.state === 'won') this.app.audio.sfx('win');
      }
    }
    if (this.state === 'won' && this.result && this.stateT > 0.3) {
      // star pop sounds
      for (let i = 0; i < this.result.stars; i++) {
        const at = 0.35 + i * 0.28;
        if (this.stateT - dt < at && this.stateT >= at) this.app.audio.sfx('star', i);
      }
    }
    if (this.state === 'won' && Math.random() < 0.3) this.confetti(rand(0, W), -10, 1);
  }

  private stepSim(): void {
    const sim = this.sim;
    const before = sim.ball.shooting;
    sim.step(this.state === 'play' ? this.currentInput() : NO_INPUT);
    if (!before && sim.ball.shooting) {
      // will this shot go in? Then show it in slow motion.
      const probe = sim.clone();
      for (let i = 0; i < 120 * 4 && !probe.over; i++) probe.step(NO_INPUT);
      this.winningShot = probe.status === 'goal';
    }
    this.handleEvents();
    const b = sim.ball;
    // ball spin and trail
    this.spin = roll(this.spin, b.vx * KICK.dt, b.vy * KICK.dt, KICK.ballR);
    const sp = Math.hypot(b.vx, b.vy);
    const trailKind = findBall(this.app.save.kick.selected).trail;
    if (sp > (trailKind === 'dust' ? 380 : 140) && !b.gone) this.trail.push({ x: b.x, y: b.y, z: b.z });
    else if (this.trail.length) this.trail.shift();
    if (this.trail.length > 18) this.trail.shift();
    // dust while dribbling fast
    if (!b.shooting && sp > 200 && Math.random() < 0.08 && !sim.over) {
      const surf = sim.surfaceAt(b.x, b.y);
      const col = surf === 'ice' ? 'rgba(230,250,255,0.9)' : surf === 'sand' ? 'rgba(240,210,150,0.9)' : surf === 'mud' ? 'rgba(110,70,40,0.9)' : this.spec.world === 2 ? 'rgba(255,255,255,0.9)' : 'rgba(200,240,160,0.8)';
      this.particles.emit({ x: b.x, y: b.y, vx: -b.vx * 0.15 + rand(-20, 20), vy: -b.vy * 0.15 - rand(10, 30), life: 0.4, size: rand(1.5, 3), color: col, drag: 3 });
    }
    if (sim.over && this.state === 'play') {
      this.state = 'end';
      this.stateT = 0;
      this.pointerDown = false;
      if (sim.status === 'goal') this.win();
    }
  }

  private handleEvents(): void {
    const sim = this.sim;
    const audio = this.app.audio;
    for (const e of sim.events) {
      switch (e.type) {
        case 'kick':
          audio.sfx('kick', Math.round((e.power - KICK.shotMin) / 60));
          this.burst(sim.ball.x, sim.ball.y, 8, '#e8ffd0');
          break;
        case 'bounce':
          if (e.speed > 160) audio.sfx('kick', 0);
          break;
        case 'bumper': {
          audio.sfx('boing');
          const idx = this.spec.props.findIndex((p) => p.kind === 'bumper' && Math.abs(p.x + moveOffset(p.move, sim.t).x - e.x) < 1 && Math.abs(p.y + moveOffset(p.move, sim.t).y - e.y) < 1);
          if (idx >= 0) this.bumperHit.set(idx, 0);
          break;
        }
        case 'post':
          audio.sfx('post');
          this.shake = Math.max(this.shake, 0.4);
          break;
        case 'alert':
          break;
        case 'slide':
          audio.sfx('slide');
          break;
        case 'break': {
          audio.sfx('ankle', e.combo);
          const word = e.close ? 'KNAPP!' : BREAK_WORDS[(sim.breaks * 7 + e.def) % BREAK_WORDS.length];
          this.popups.push({ text: word, x: e.x, y: e.y - 70, age: 0, color: '#ffffff', size: 20 });
          this.popups.push({ text: `+${e.points}`, x: e.x, y: e.y - 48, age: -0.08, color: '#ffe14d', size: 24 });
          if (e.combo >= 2) this.comboShow = 1.6;
          for (let i = 0; i < 14; i++) {
            this.particles.emit({
              x: e.x,
              y: e.y - 30,
              vx: rand(-160, 160),
              vy: rand(-220, -40),
              gravity: 400,
              life: rand(0.5, 0.9),
              size: rand(2.5, 4.5),
              color: i % 2 ? '#ffe14d' : '#ffffff',
              shape: 'spark',
              spin: rand(-6, 6),
              glow: true,
            });
          }
          this.shake = Math.max(this.shake, 0.15);
          break;
        }
        case 'save':
          audio.sfx('save');
          break;
        case 'lost':
          this.lost(e.reason, e.x, e.y);
          break;
        case 'goal':
          break;
      }
    }
    sim.events.length = 0;
  }

  private lost(reason: LostReason, x: number, y: number): void {
    const audio = this.app.audio;
    if (reason === 'water') {
      audio.sfx('splash');
      for (let i = 0; i < 26; i++) {
        this.particles.emit({ x, y, vx: rand(-120, 120), vy: rand(-260, -60), gravity: 700, life: rand(0.5, 0.9), size: rand(2, 4), color: i % 3 ? '#bfefff' : '#ffffff' });
      }
    } else if (reason === 'fall') {
      audio.sfx('crash');
    } else if (reason === 'zap') {
      audio.sfx('zap');
      this.flash = 0.5;
      this.burst(x, y, 18, '#ff4f8a');
    } else if (reason === 'tackle' || reason === 'blocked') {
      audio.sfx('tackle');
      this.shake = 0.35;
      this.burst(x, y, 12, '#ffffff');
    } else if (reason === 'saved' || reason === 'keeper') {
      audio.sfx('save');
    } else {
      audio.sfx('denied');
    }
  }

  private burst(x: number, y: number, n: number, color: string): void {
    for (let i = 0; i < n; i++) {
      this.particles.emit({ x, y, vx: rand(-140, 140), vy: rand(-180, -20), gravity: 500, life: rand(0.3, 0.6), size: rand(1.5, 3), color });
    }
  }

  private confetti(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) {
      this.particles.emit({
        x,
        y: y + this.camY,
        vx: rand(-60, 60),
        vy: rand(60, 200),
        gravity: 120,
        drag: 0.6,
        life: rand(1.6, 2.6),
        size: rand(2.5, 4.5),
        color: `hsl(${Math.floor(rand(0, 360))}, 95%, 62%)`,
        shape: 'square',
        spin: rand(-8, 8),
        shrink: false,
      });
    }
  }

  /** Goal: celebrate and save the result. */
  private win(): void {
    const sim = this.sim;
    const audio = this.app.audio;
    audio.sfx('net');
    audio.sfx('cheer');
    this.shake = 0.9;
    this.excite = 1;
    this.flash = 0.35;
    this.bulge = { x: sim.ball.x, amount: Math.min(1, 0.45 + Math.hypot(sim.ball.vx, sim.ball.vy) / 1400), age: 0 };
    for (let i = 0; i < 70; i++) this.confetti(rand(0, W), rand(-40, 120), 1);
    const save = this.app.save.kick;
    const n = this.spec.n;
    const th = starThresholds(this.spec.defs);
    const stars = starsFor(true, sim.points, th);
    const prev = save.progress[starKey(n)] ?? 0;
    const firstClear = prev === 0;
    const coins = coinsFor({ stars, previousStars: prev, breaks: sim.breaks, firstClear, boss: Boolean(this.spec.boss) });
    const bestBefore = save.progress[pointsKey(n)] ?? 0;
    save.progress[starKey(n)] = Math.max(prev, stars);
    save.progress[pointsKey(n)] = Math.max(bestBefore, sim.points);
    save.level = unlockAfter(save.level, n, LEVELS.length);
    save.coins += coins;
    save.best = totalStars(save.progress);
    this.app.persist();
    this.result = { stars, coins, points: sim.points, best: sim.points > bestBefore && bestBefore > 0, firstClear };
  }

  // ---------------------------------------------------------------- render

  render(ctx: CanvasRenderingContext2D): void {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const shakeX = this.shake > 0 ? Math.sin(this.t * 70) * this.shake * 7 : 0;
    const shakeY = this.shake > 0 ? Math.cos(this.t * 55) * this.shake * 5 : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    const cam = this.camY;
    const pal = PALETTES[this.spec.world];
    ctx.fillStyle = pal.outside;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    this.ground.draw(ctx, cam, H);
    this.drawAnimatedGround(ctx, cam);
    drawBackdrop(ctx, this.spec.world, cam, this.t, this.excite);
    this.drawWorld(ctx, cam);
    this.particles.render(ctx, cam);
    if (pal.tint) {
      ctx.fillStyle = pal.tint;
      ctx.fillRect(-20, -20, W + 40, H + 40);
    }
    drawWeather(ctx, this.spec.world, this.t, cam, H);
    this.drawPopups(ctx, cam);
    ctx.restore();
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.flash * 0.6})`;
      ctx.fillRect(0, 0, W, H);
    }
    this.drawHud(ctx);
    if (this.state === 'intro') this.drawIntro(ctx);
    if (this.state === 'play' && this.spec.hint) this.drawHint(ctx);
    if ((this.state === 'end' && this.sim.status === 'lost') || this.state === 'failed') this.drawLost(ctx);
    if (this.state === 'end' && this.sim.status === 'goal') this.drawGoalBanner(ctx);
    if (this.state === 'won') this.drawWon(ctx);
    if (this.paused) this.drawPause(ctx);
    for (const b of this.buttons()) drawButton(ctx, b);
    if (t0) this.renderMs = this.renderMs * 0.95 + (performance.now() - t0) * 0.05;
  }

  private drawAnimatedGround(ctx: CanvasRenderingContext2D, cam: number): void {
    const t = this.t;
    for (const [i, z] of this.spec.zones.entries()) {
      if (z.y - cam > H + 20 || z.y + z.h - cam < -20) continue;
      if (z.kind === 'water' || (z.kind === 'void' && this.spec.world === 1)) {
        ctx.save();
        ctx.translate(0, -cam);
        zonePath(ctx, z, 3, i * 131 + this.spec.n * 7);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 1.5;
        for (let k = 0; k < (z.w * z.h) / 2500; k++) {
          const x = z.x + ((k * 53 + t * 18) % z.w);
          const y = z.y + ((k * 37) % z.h) + Math.sin(t * 2 + k) * 3;
          ctx.beginPath();
          ctx.moveTo(x - 6, y);
          ctx.quadraticCurveTo(x, y - 3, x + 6, y);
          ctx.stroke();
        }
        ctx.restore();
      } else if (z.kind === 'wind') {
        ctx.save();
        ctx.strokeStyle = this.spec.world === 5 ? 'rgba(80,240,255,0.45)' : 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        const ax = z.ax ?? 0;
        const ay = z.ay ?? 0;
        const l = Math.hypot(ax, ay) || 1;
        const gust = 0.6 + 0.4 * Math.sin(t * 1.9 + z.y * 0.01);
        for (let k = 0; k < (z.w * z.h) / 3000; k++) {
          const f = (k * 0.618 + t * 0.9 * gust) % 1;
          const bx = z.x + ((k * 97) % z.w);
          const by = z.y + ((k * 61) % z.h);
          const x = bx + (ax / l) * f * 90;
          const y = by + (ay / l) * f * 90 - cam;
          ctx.globalAlpha = Math.sin(f * Math.PI) * gust;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + (ax / l) * 22, y + (ay / l) * 22);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    // watch cones on the ground
    for (const d of this.sim.defs) {
      if (d.kind !== 'watch' || d.state === 'down') continue;
      if (d.y - cam < -200 || d.y - cam > H + 200) continue;
      const alert = d.state === 'alert' || d.state === 'chase';
      const g = ctx.createRadialGradient(d.x, d.y - cam, 10, d.x, d.y - cam, d.range);
      g.addColorStop(0, alert ? 'rgba(255,60,60,0.38)' : 'rgba(255,240,120,0.32)');
      g.addColorStop(1, alert ? 'rgba(255,60,60,0)' : 'rgba(255,240,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y - cam);
      ctx.arc(d.x, d.y - cam, d.range, d.face - KICK.watchHalfAngle, d.face + KICK.watchHalfAngle);
      ctx.closePath();
      ctx.fill();
    }
  }

  private pose(d: Def): Pose {
    switch (d.state) {
      case 'alert':
        return 'alert';
      case 'chase':
        return 'run';
      case 'return':
        return 'walk';
      case 'windup':
        return 'windup';
      case 'lunge':
        return 'slide';
      case 'lying':
        return 'lying';
      case 'down':
        return 'down';
      case 'recover':
        return 'recover';
      default:
        if (this.sim.status === 'lost' && (this.sim.reason === 'tackle' || this.sim.reason === 'blocked')) return 'cheer';
        return d.kind === 'patrol' ? 'walk' : 'idle';
    }
  }

  private drawWorld(ctx: CanvasRenderingContext2D, cam: number): void {
    const sim = this.sim;
    const L = this.spec;
    const t = sim.t;
    const items: Array<{ y: number; draw: () => void }> = [];
    const visible = (y: number, h = 120): boolean => y - cam > -h && y - cam < H + 60;
    const world = L.world;
    L.props.forEach((p, i) => {
      const off = moveOffset(p.move, t);
      const x = p.x + off.x;
      const y = p.y + off.y;
      if (!visible(y)) return;
      items.push({ y, draw: () => drawProp(ctx, p.kind, p.r, x, y - cam, world, this.t, this.bumperHit.get(i) ?? 9) });
    });
    for (const b of L.blocks) {
      const off = moveOffset(b.move, t);
      if (!visible(b.y + off.y + b.h, 120 + b.h)) continue;
      items.push({ y: b.y + off.y + b.h, draw: () => drawBlock(ctx, b, b.x + off.x, b.y + off.y - cam, this.t) });
    }
    for (const b of L.bars) {
      if (!visible(b.cy, 120 + b.len)) continue;
      items.push({ y: b.cy + (b.kind === 'log' ? 4 : -100), draw: () => drawBar(ctx, b, cam, t) });
    }
    for (const l of L.lasers) {
      if (!visible(l.y + l.h, 120 + l.h)) continue;
      items.push({ y: l.y + l.h, draw: () => drawLaser(ctx, l, cam, t) });
    }
    sim.defs.forEach((d, i) => {
      if (!visible(d.y, 140)) return;
      const boss = d.kind === 'boss';
      items.push({
        y: d.y,
        draw: () => {
          drawDefender(ctx, {
            x: d.x,
            y: d.y - cam,
            s: boss ? KICK.bossR / KICK.defR : 1,
            face: d.face,
            pose: this.pose(d),
            walk: d.walk,
            t: this.t,
            st: d.st,
            seed: i * 13 + L.n * 3 + 1,
            world,
            boss,
            lx: d.lx,
          });
          if (boss) this.drawBossTag(ctx, d, cam);
        },
      });
    });
    const k = sim.keeper;
    items.push({ y: k.y, draw: () => drawKeeper(ctx, k.x, k.y - cam, k.state, k.dir, k.st, this.t, k.vx) });
    items.push({ y: -KICK.goalDepth - 1, draw: () => drawGoalBack(ctx, L.goalX, L.goalW, cam, this.bulge, world) });
    items.push({ y: 0.5, draw: () => drawGoalFront(ctx, L.goalX, L.goalW, cam, this.bulge, world, this.t) });
    const b = sim.ball;
    if (!b.gone || sim.endT < 0.5) items.push({ y: b.y, draw: () => this.drawBallNow(ctx, cam) });
    items.sort((a, c) => a.y - c.y);
    for (const it of items) it.draw();
  }

  private drawBallNow(ctx: CanvasRenderingContext2D, cam: number): void {
    const sim = this.sim;
    const b = sim.ball;
    const id = this.app.save.kick.selected;
    const def = findBall(id);
    const r = KICK.ballR;
    let scale = 1;
    let alpha = 1;
    if (b.gone) {
      // sinks or falls
      const k = Math.min(1, sim.endT / 0.5);
      scale = 1 - k * 0.7;
      alpha = 1 - k;
    }
    this.drawTrail(ctx, cam, def.trail, def.trailColor);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(b.x + 2 + b.z * 0.2, b.y - cam + 1, r * 1.05 * scale, r * 0.45 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    drawBall(ctx, id, b.x, b.y - cam - r * scale - b.z, r * scale, this.spin, this.t);
    ctx.restore();
  }

  private drawTrail(ctx: CanvasRenderingContext2D, cam: number, kind: string, color: string): void {
    const tr = this.trail;
    if (tr.length < 2 || kind === 'none') return;
    const r = KICK.ballR;
    ctx.save();
    const n = tr.length;
    if (kind === 'fire' || kind === 'glow' || kind === 'comet' || kind === 'rainbow' || kind === 'ice') ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const p = tr[i];
      const k = (i + 1) / n;
      const x = p.x;
      const y = p.y - cam - r - p.z;
      switch (kind) {
        case 'fire':
          ctx.fillStyle = `rgba(255,${Math.floor(80 + 150 * k)},30,${0.5 * k})`;
          ctx.beginPath();
          ctx.arc(x + Math.sin(this.t * 30 + i) * 2, y, r * (0.4 + 0.8 * k), 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'rainbow':
          ctx.fillStyle = `hsla(${(i * 25 + this.t * 200) % 360}, 95%, 60%, ${0.5 * k})`;
          ctx.beginPath();
          ctx.arc(x, y, r * (0.5 + 0.6 * k), 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'pixel':
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.6 * k;
          ctx.fillRect(x - r * 0.5 * k, y - r * 0.5 * k, r * k, r * k);
          break;
        case 'sparkle':
          if (i % 2 === 0) {
            ctx.fillStyle = color;
            ctx.globalAlpha = k;
            ctx.fillRect(x - 1 + Math.sin(i * 3) * 6, y - 4, 2, 8);
            ctx.fillRect(x - 4 + Math.sin(i * 3) * 6, y - 1, 8, 2);
          }
          break;
        case 'bubble':
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.7 * k;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(x + Math.sin(i * 2) * 5, y, 2 + (1 - k) * 4, 0, Math.PI * 2);
          ctx.stroke();
          break;
        case 'dust':
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          ctx.globalAlpha = k;
          ctx.beginPath();
          ctx.arc(x, y + r * 0.6, r * 0.6 * k, 0, Math.PI * 2);
          ctx.fill();
          break;
        default:
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.45 * k;
          ctx.beginPath();
          ctx.arc(x, y, r * (kind === 'comet' ? 0.5 + 0.9 * k : 0.3 + 0.7 * k), 0, Math.PI * 2);
          ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawBossTag(ctx: CanvasRenderingContext2D, d: Def, cam: number): void {
    if (d.state === 'down' && d.hp <= 0) return;
    const y = d.y - cam - 86;
    const name = this.spec.boss ?? 'Boss';
    ctx.font = '900 12px ui-rounded, system-ui, sans-serif';
    const w = Math.max(70, ctx.measureText(name).width + 18);
    fillRoundRect(ctx, d.x - w / 2, y - 10, w, 20, 10, 'rgba(20,4,8,0.75)');
    drawText(ctx, name, d.x, y + 1, { size: 12, weight: 900, color: '#ffd0d4' });
    const hp = d.spec.hp ?? 2;
    for (let i = 0; i < hp; i++) {
      drawText(ctx, i < d.hp ? '♥' : '♡', d.x + (i - (hp - 1) / 2) * 14, y + 18, { size: 13, color: '#ff4d5e', outline: 'rgba(0,0,0,0.6)', outlineWidth: 3 });
    }
  }

  private drawPopups(ctx: CanvasRenderingContext2D, cam: number): void {
    for (const p of this.popups) {
      if (p.age < 0) continue;
      const k = p.age / 1.3;
      const pop = p.age < 0.12 ? 0.6 + (p.age / 0.12) * 0.5 : 1.1 - Math.min(0.1, (p.age - 0.12) * 0.5);
      drawText(ctx, p.text, p.x, p.y - cam - k * 40, {
        size: p.size * pop,
        weight: 900,
        color: p.color,
        outline: 'rgba(20,10,30,0.75)',
        outlineWidth: p.size > 30 ? 9 : 6,
        alpha: 1 - Math.max(0, k - 0.7) / 0.3,
      });
    }
  }

  // ---------------------------------------------------------------- HUD and panels

  private drawHud(ctx: CanvasRenderingContext2D): void {
    const sim = this.sim;
    const g = ctx.createLinearGradient(0, 0, 0, 96);
    g.addColorStop(0, 'rgba(4,10,20,0.6)');
    g.addColorStop(1, 'rgba(4,10,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 96);
    const world = WORLDS[this.spec.world];
    drawText(ctx, `Level ${this.spec.n}`, 80, 34, { size: 17, weight: 900, align: 'left', outline: 'rgba(0,0,0,0.5)', outlineWidth: 4 });
    drawText(ctx, world.name, 80, 54, { size: 12, weight: 800, align: 'left', color: world.accent, outline: 'rgba(0,0,0,0.5)', outlineWidth: 3 });
    // points and star progress
    drawText(ctx, String(sim.points), W / 2 + 34, 34, { size: 26, weight: 900, color: '#ffffff', outline: 'rgba(0,0,0,0.55)', outlineWidth: 6 });
    const th = starThresholds(this.spec.defs);
    const goal = sim.status === 'goal';
    for (let i = 0; i < 3; i++) {
      const need = i === 0 ? 0 : th[i - 1];
      const got = goal && sim.points >= need;
      const ready = !goal && sim.points + KICK.goalPoints >= need;
      drawText(ctx, '★', W / 2 + 34 + (i - 1) * 20, 60, {
        size: 18,
        color: got ? '#ffd23f' : ready ? 'rgba(255,210,63,0.55)' : 'rgba(255,255,255,0.22)',
        outline: 'rgba(0,0,0,0.5)',
        outlineWidth: 3,
      });
    }
    drawCoinCounter(ctx, this.app.save.kick.coins, W - 12, 40, 'cyan');
    // combo
    if (sim.combo >= 2 && sim.t - sim.lastBreakT < KICK.comboWindow && this.state === 'play') {
      const left = 1 - (sim.t - sim.lastBreakT) / KICK.comboWindow;
      const pulse = 1 + Math.max(0, this.comboShow - 1.3) * 1.2;
      drawText(ctx, `COMBO x${sim.combo}`, W / 2, 104, { size: 22 * pulse, weight: 900, color: '#ff7ae0', outline: 'rgba(30,0,30,0.7)', outlineWidth: 6 });
      fillRoundRect(ctx, W / 2 - 50, 120, 100, 6, 3, 'rgba(0,0,0,0.4)');
      fillRoundRect(ctx, W / 2 - 50, 120, 100 * left, 6, 3, '#ff7ae0');
    }
  }

  private drawIntro(ctx: CanvasRenderingContext2D): void {
    const k = this.stateT;
    const a = Math.min(1, k / 0.25) * (1 - smoothstep(this.introTime - 0.4, this.introTime, k));
    const boss = this.spec.boss;
    const world = WORLDS[this.spec.world];
    ctx.save();
    ctx.globalAlpha = a;
    const y = boss ? 330 : 360;
    const slide = (1 - smoothstep(0, 0.35, k)) * -80;
    ctx.translate(slide, 0);
    fillRoundRect(ctx, 20, y - 70, W - 40, boss ? 190 : 120, 26, boss ? 'rgba(60,0,10,0.82)' : 'rgba(4,14,26,0.78)');
    ctx.strokeStyle = boss ? '#ff4d5e' : world.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(20, y - 70, W - 40, boss ? 190 : 120, 26);
    ctx.stroke();
    if (boss) {
      drawText(ctx, '⚠ BOSS-LEVEL ⚠', W / 2, y - 40, { size: 18, weight: 900, color: '#ff8a95' });
      drawText(ctx, boss, W / 2, y + 2, { size: 36, weight: 900, color: '#ffffff', outline: '#5a0010', outlineWidth: 8, glow: 'rgba(255,60,80,0.8)' });
      drawText(ctx, world.bossTitle, W / 2, y + 40, { size: 16, weight: 800, color: '#ffd0d4' });
      drawText(ctx, `Level ${this.spec.n} · ${world.name}`, W / 2, y + 76, { size: 15, weight: 700, color: 'rgba(255,255,255,0.75)' });
      drawText(ctx, 'Brich ihm mehrmals die Knöchel!', W / 2, y + 100, { size: 13, weight: 700, color: '#ffe14d' });
    } else {
      drawText(ctx, `Level ${this.spec.n}`, W / 2, y - 38, { size: 16, weight: 800, color: world.accent });
      drawText(ctx, this.spec.name, W / 2, y - 4, { size: 32, weight: 900, color: '#ffffff', outline: 'rgba(0,0,0,0.6)', outlineWidth: 7 });
      drawText(ctx, world.name, W / 2, y + 30, { size: 14, weight: 700, color: 'rgba(255,255,255,0.7)' });
    }
    ctx.restore();
  }

  private drawHint(ctx: CanvasRenderingContext2D): void {
    const k = this.stateT;
    const short = this.spec.hint !== 'first' && this.spec.hint !== 'break' && this.spec.hint !== 'combo';
    const a = Math.min(1, k / 0.4) * (1 - (short ? smoothstep(4.5, 5.5, k) : smoothstep(9, 10, k)));
    if (a <= 0) return;
    const touch = this.app.isTouch;
    let lines: string[];
    switch (this.spec.hint) {
      case 'first':
        lines = touch
          ? ['Zieh mit dem Finger irgendwo: der Ball folgt.', 'Wisch schnell nach oben = Schuss aufs Tor!']
          : ['Pfeiltasten oder Maus ziehen: dribbeln.', 'Leertaste oder schnell wischen = Schuss!'];
        break;
      case 'break':
        lines = ['Lauf ganz knapp an Rot vorbei, wenn er', 'reagiert: Knöchelbrecher! Das gibt Punkte.'];
        break;
      case 'combo':
        lines = ['Mehrere Knöchelbrecher schnell nacheinander', '= Combo! Berühren = Ball weg.'];
        break;
      default:
        lines = [this.spec.hint ?? ''];
    }
    ctx.save();
    ctx.globalAlpha = a;
    const top = 136;
    fillRoundRect(ctx, 24, top, W - 48, 26 + lines.length * 26, 20, 'rgba(4,14,26,0.82)');
    lines.forEach((l, i) => drawText(ctx, l, W / 2, top + 25 + i * 26, { size: 15, weight: 800, color: i === 1 ? '#ffe14d' : '#ffffff' }));
    if (this.spec.hint === 'first') {
      // a finger that shows the flick
      const p = (this.t % 1.6) / 1.6;
      const fx = W - 60;
      const fy = top + 150 - smoothstep(0.5, 0.75, p) * 60 + (p < 0.5 ? Math.sin(p * Math.PI * 4) * 4 : 0);
      drawText(ctx, '👆', fx, fy, { size: 30, alpha: p > 0.85 ? (1 - p) / 0.15 : 1 });
    }
    ctx.restore();
  }

  private drawGoalBanner(ctx: CanvasRenderingContext2D): void {
    const k = this.stateT;
    const pop = k < 0.18 ? 0.3 + (k / 0.18) * 0.9 : 1.2 - Math.min(0.2, (k - 0.18) * 0.8);
    const wob = Math.sin(k * 9) * 0.06 * Math.max(0, 1 - k);
    ctx.save();
    ctx.translate(W / 2, 330);
    ctx.rotate(wob);
    ctx.scale(pop, pop);
    drawText(ctx, this.spec.boss ? 'BOSS BESIEGT!' : 'TOOOR!', 0, 0, {
      size: this.spec.boss ? 46 : 70,
      weight: 900,
      color: '#ffe14d',
      outline: '#5a2a00',
      outlineWidth: 12,
      glow: 'rgba(255,200,40,0.9)',
    });
    ctx.restore();
    if (this.result && k > 0.4) {
      drawText(ctx, `+${this.sim.points} Punkte`, W / 2, 390, { size: 24, weight: 900, color: '#ffffff', outline: 'rgba(0,0,0,0.6)', outlineWidth: 6, alpha: Math.min(1, (k - 0.4) * 4) });
    }
  }

  private drawLost(ctx: CanvasRenderingContext2D): void {
    const reason = this.sim.reason ?? 'tackle';
    const k = this.state === 'end' ? this.stateT : this.stateT + 1.2;
    // the big word fades out when the panel (with the same word) comes in
    const a = this.state === 'end' ? Math.min(1, k / 0.2) : Math.max(0, 1 - this.stateT * 5);
    if (a > 0) drawText(ctx, LOST_TEXT[reason], W / 2, 300, {
      size: 40 * (0.8 + Math.min(0.2, k)),
      weight: 900,
      color: '#ffffff',
      outline: '#7a0a14',
      outlineWidth: 9,
      alpha: a,
    });
    if (this.state !== 'failed') return;
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.4, this.stateT * 1.5)})`;
    ctx.fillRect(0, 0, W, H);
    drawPanel(ctx, 45, 340, 360, 300);
    drawText(ctx, LOST_TEXT[reason], W / 2, 384, { size: 28, weight: 900 });
    const tips: Record<LostReason, string> = {
      tackle: 'Nicht berühren – knapp vorbei!',
      keeper: 'Schieß lieber, statt zum Torwart zu laufen.',
      water: 'Vorsicht am Wasser!',
      fall: 'Bleib auf dem Weg!',
      zap: 'Warte, bis der Laser aus ist.',
      blocked: 'Schieß, wenn kein Roter im Weg steht.',
      saved: 'Näher ran und in die Ecke zielen!',
      miss: 'Ziel genauer aufs Tor.',
      short: 'Wisch schneller für mehr Kraft.',
    };
    drawText(ctx, tips[reason], W / 2, 422, { size: 15, weight: 700, color: '#cfe6f5' });
  }

  private drawWon(ctx: CanvasRenderingContext2D): void {
    const r = this.result;
    if (!r) return;
    const k = this.stateT;
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.45, k * 1.5)})`;
    ctx.fillRect(0, 0, W, H);
    const slide = (1 - smoothstep(0, 0.35, k)) * 80;
    ctx.save();
    ctx.translate(0, slide);
    drawPanel(ctx, 40, 190, 370, 540);
    drawText(ctx, this.spec.boss ? 'BOSS BESIEGT!' : 'TOR!', W / 2, 240, { size: 40, weight: 900, color: '#4ff0e0', outline: 'rgba(0,0,0,0.5)', outlineWidth: 8 });
    drawText(ctx, `Level ${this.spec.n} · ${this.spec.name}`, W / 2, 278, { size: 15, weight: 700, color: '#cfe6f5' });
    for (let i = 0; i < 3; i++) {
      const at = 0.35 + i * 0.28;
      const p = clamp((k - at) / 0.25, 0, 1);
      const got = i < r.stars;
      const size = 54 * (got ? (p < 1 ? 0.4 + p * 0.8 - Math.max(0, p - 0.8) : 1) : 1);
      drawText(ctx, '★', W / 2 + (i - 1) * 74, 345 - (i === 1 ? 10 : 0), {
        size: got ? size : 54,
        color: got && p > 0 ? '#ffd23f' : 'rgba(255,255,255,0.18)',
        outline: got && p > 0 ? '#8a4a0a' : undefined,
        outlineWidth: 5,
      });
    }
    drawText(ctx, `${r.points} Punkte`, W / 2, 412, { size: 30, weight: 900, color: '#ffffff' });
    const sim = this.sim;
    drawText(ctx, `Knöchelbrecher: ${sim.breaks} · beste Combo: x${Math.max(1, sim.maxCombo)}`, W / 2, 446, { size: 14, weight: 700, color: '#ffe9a8' });
    if (r.best) drawText(ctx, '🏆 Neuer Rekord für dieses Level!', W / 2, 474, { size: 15, weight: 800, color: '#7cffb2' });
    const coinText = `+${r.coins} Türkis-Münzen`;
    ctx.font = '800 20px ui-rounded, system-ui, sans-serif';
    const cw = ctx.measureText(coinText).width + 32;
    drawCoin(ctx, W / 2 - cw / 2 + 12, 516, 13, this.t, 'cyan');
    drawText(ctx, coinText, W / 2 - cw / 2 + 32, 517, { size: 20, align: 'left', color: '#a8fff5' });
    ctx.restore();
  }

  private drawPause(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, W, H);
    drawPanel(ctx, 45, 230, 360, 340);
    drawText(ctx, 'Pause', W / 2, 284, { size: 40, weight: 900 });
    drawText(ctx, `Level ${this.spec.n} · ${this.spec.name}`, W / 2, 330, { size: 17, color: '#cfe6f5' });
    drawText(ctx, `${this.sim.points} Punkte`, W / 2, 358, { size: 16, weight: 700, color: '#ffe9a8' });
  }
}
