import { Particles, rand } from '../../core/particles';
import type { AppContext, Scene } from '../../core/scene';
import {
  H,
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCoin,
  drawCoinCounter,
  drawGlow,
  drawPanel,
  drawText,
  fillRoundRect,
  type Button,
} from '../../core/ui';
import { BallTrail, drawBall, findBall, swishBurst } from './balls';
import { SLAM } from './config';
import { ZONES, drawBumper, drawCourt, drawFloatingCoin, drawHoopBack, drawHoopFront, type NetState } from './court';
import { SlamHubScene } from './hub';
import { newRun, rimY, stepRun, timeShare, zoneFor, type Hoop, type Run, type SlamEvent } from './logic';

const STEP = 1 / 120;
const R = SLAM.ballR;

type State = 'ready' | 'play' | 'over';

interface Popup {
  text: string;
  x: number;
  y: number;
  age: number;
  color: string;
  size: number;
}

interface OldHoop {
  hoop: Hoop;
  ry: number;
  age: number;
  net: NetState & { v: number };
}

/** A round of Slam Hop: tap to jump, dunk from above, beat the timer. */
export class SlamScene implements Scene {
  private readonly app: AppContext;
  private run: Run;
  private state: State = 'ready';
  private stateT = 0;
  private t = 0;
  private acc = 0;
  private tapQueued = false;
  private paused = false;
  private readonly particles = new Particles();
  private readonly trail = new BallTrail();
  private popups: Popup[] = [];
  private banner: { text: string; sub: string; color: string; age: number } | null = null;
  private shake = 0;
  private flash = 0;
  private slow = 0;
  private rimGlow = 0;
  private boardFlash = 0;
  private bumperHit = 9;
  private net: NetState & { v: number } = { pulse: 0, sway: 0, v: 0 };
  private old: OldHoop | null = null;
  private hoopAge = 1;
  private zone = 0;
  private prevZone = 0;
  private zoneFade = 1;
  private fireGlow = 0;
  private lastTick = 99;
  private newBest = false;
  private earned = 0;
  private scorePop = 0;

  constructor(app: AppContext, seed = Math.floor(Math.random() * 2 ** 31)) {
    this.app = app;
    this.run = newRun(seed);
    app.audio.playMusic('slam-play');
  }

  private get ball(): string {
    return this.app.save.slam.selected;
  }

  // ---------------------------------------------------------------- flow

  private start(): void {
    this.state = 'play';
    this.stateT = 0;
    const s = this.app.save.slam;
    s.progress.played = 1;
    s.progress.runs = (s.progress.runs ?? 0) + 1;
    this.app.persist();
  }

  private restart(): void {
    this.app.setScene(new SlamScene(this.app));
  }

  private toHub(): void {
    this.app.setScene(new SlamHubScene(this.app));
  }

  /** Stores record and coins once when the run ends (also when it is given up). */
  private finish(): void {
    if (this.state === 'over') return;
    const s = this.app.save.slam;
    const run = this.run;
    this.earned = run.coins;
    s.coins += run.coins;
    this.newBest = run.score > s.best && run.score > 0;
    s.best = Math.max(s.best, run.score);
    s.progress.dunks = (s.progress.dunks ?? 0) + run.dunks;
    s.progress.bestStreak = Math.max(s.progress.bestStreak ?? 0, run.bestStreak);
    this.app.persist();
    this.state = 'over';
    this.stateT = 0;
  }

  // ---------------------------------------------------------------- input

  private buttons(): Button[] {
    if (this.paused) {
      return [
        {
          x: 75,
          y: 390,
          w: 300,
          h: 76,
          label: 'Weiter',
          sub: this.app.isTouch ? undefined : 'Leertaste',
          color: '#7cff4d',
          onClick: () => (this.paused = false),
        },
        {
          x: 75,
          y: 486,
          w: 300,
          h: 58,
          label: 'Beenden',
          size: 22,
          color: '#ff8a7a',
          onClick: () => {
            this.paused = false;
            this.finish();
            this.toHub();
          },
        },
      ];
    }
    if (this.state === 'over') {
      if (this.stateT < 0.6) return [];
      return [
        {
          x: 75,
          y: 580,
          w: 300,
          h: 78,
          label: 'Nochmal',
          sub: this.app.isTouch ? undefined : 'Leertaste',
          color: '#ff8a3d',
          onClick: () => this.restart(),
        },
        { x: 75, y: 674, w: 300, h: 56, label: 'Menü', size: 22, color: '#9fb8ff', onClick: () => this.toHub() },
      ];
    }
    return [{ ...backButton(() => this.onBack()), label: 'II', size: 22 }];
  }

  onPointerDown(x: number, y: number): void {
    if (clickButtons(this.buttons(), x, y, this.app.audio)) return;
    this.press();
  }

  onAction(): void {
    if (this.paused) {
      this.paused = false;
      return;
    }
    if (this.state === 'over') {
      if (this.stateT > 0.6) this.restart();
      return;
    }
    this.press();
  }

  private press(): void {
    if (this.paused || this.state === 'over') return;
    if (this.state === 'ready') this.start();
    this.tapQueued = true;
  }

  onBack(): void {
    if (this.paused) {
      this.paused = false;
      return;
    }
    if (this.state === 'over') {
      this.toHub();
      return;
    }
    this.paused = true;
    this.tapQueued = false;
  }

  // ---------------------------------------------------------------- update

  update(dt: number): void {
    this.t += dt;
    if (this.paused) return;
    this.stateT += dt;
    this.shake = Math.max(0, this.shake - dt * 2.2);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.rimGlow = Math.max(0, this.rimGlow - dt * 1.8);
    this.boardFlash = Math.max(0, this.boardFlash - dt * 4);
    this.bumperHit += dt;
    this.hoopAge += dt;
    this.scorePop = Math.max(0, this.scorePop - dt * 3);
    this.zoneFade = Math.min(1, this.zoneFade + dt / 1.2);
    this.fireGlow += ((this.run.fire && this.state !== 'over' ? 1 : 0) - this.fireGlow) * Math.min(1, dt * 4);
    if (this.banner) {
      this.banner.age += dt;
      if (this.banner.age > 1.4) this.banner = null;
    }
    for (const p of this.popups) p.age += dt;
    this.popups = this.popups.filter((p) => p.age < 1.1);
    this.updateNet(this.net, dt);
    if (this.old) {
      this.old.age += dt;
      this.updateNet(this.old.net, dt);
      if (this.old.age > 0.9) this.old = null;
    }

    // slow motion after a fire dunk
    let rate = 1;
    if (this.slow > 0) {
      this.slow -= dt;
      rate = this.slow > 0.15 ? 0.3 : 0.3 + (0.15 - Math.max(0, this.slow)) / 0.15 * 0.7;
    }
    this.particles.update(dt * rate);

    if (this.state === 'play') {
      this.acc += dt * rate;
      while (this.acc >= STEP) {
        this.acc -= STEP;
        const events = stepRun(this.run, STEP, this.tapQueued);
        this.tapQueued = false;
        for (const e of events) this.handle(e);
        if (this.state !== 'play') break;
      }
      this.timerTicks();
    }
    const b = this.run.ball;
    this.trail.update(findBall(this.ball), b.x, b.y, dt, Math.hypot(b.vx, b.vy), this.particles);
    if (this.run.fire && this.state === 'play') this.fireParticles();
  }

  private updateNet(net: NetState & { v: number }, dt: number): void {
    net.pulse = Math.max(0, net.pulse - dt * 2.2);
    net.v += (-90 * net.sway - 6 * net.v) * dt;
    net.sway += net.v * dt;
  }

  private timerTicks(): void {
    const run = this.run;
    if (!run.timerOn) return;
    const left = Math.ceil(run.time);
    if (run.time < 3 && left !== this.lastTick) {
      this.lastTick = left;
      this.app.audio.sfx('beep');
    }
    if (run.time >= 3) this.lastTick = 99;
  }

  private fireParticles(): void {
    const b = this.run.ball;
    for (let i = 0; i < 3; i++) {
      this.particles.emit({
        x: b.x + rand(-12, 12),
        y: b.y + rand(-12, 12),
        vx: rand(-30, 30) - b.vx * 0.2,
        vy: rand(-180, -60) - b.vy * 0.15,
        life: rand(0.25, 0.5),
        size: rand(4, 9),
        color: i === 0 ? '#ffd23f' : i === 1 ? '#ff7a1f' : '#ff3b2f',
        glow: true,
      });
    }
  }

  private handle(e: SlamEvent): void {
    const audio = this.app.audio;
    const b = this.run.ball;
    switch (e.kind) {
      case 'tap':
        audio.sfx('flap');
        this.particles.burst(b.x, b.y + R * 0.8, 5, () => ({
          vx: rand(-60, 60),
          vy: rand(20, 80),
          life: 0.3,
          size: rand(2, 3.5),
          color: 'rgba(255,255,255,0.5)',
        }));
        break;
      case 'rim':
        audio.sfx('rim', Math.min(5, e.speed / 200));
        this.net.v += (b.vx > 0 ? 1 : -1) * 60;
        this.particles.burst(e.x, e.y, Math.min(10, 3 + Math.floor(e.speed / 100)), () => ({
          vx: rand(-140, 140),
          vy: rand(-160, 20),
          gravity: 500,
          life: 0.35,
          size: rand(1.5, 3),
          color: '#ffe1a0',
          shape: 'spark',
          glow: true,
        }));
        break;
      case 'board':
        audio.sfx('board');
        this.boardFlash = Math.min(1, e.speed / 600);
        break;
      case 'floor':
        audio.sfx('land');
        this.particles.burst(b.x, SLAM.floorY, 4, () => ({ vx: rand(-80, 80), vy: rand(-60, -10), life: 0.35, size: rand(2, 4), color: 'rgba(255,255,255,0.35)', drag: 3 }));
        break;
      case 'bumper':
        audio.sfx('boing');
        this.bumperHit = 0;
        this.shake = Math.max(this.shake, 0.25);
        break;
      case 'coin':
        audio.sfx('coin');
        this.popups.push({ text: `+${e.amount}`, x: e.x, y: e.y - 20, age: 0, color: '#f5c9a0', size: 24 });
        this.particles.burst(e.x, e.y, 14, () => ({ vx: rand(-160, 160), vy: rand(-200, 40), gravity: 400, life: 0.6, size: rand(2, 4), color: '#ffb070', shape: 'spark', glow: true }));
        break;
      case 'dunk':
        this.onDunk(e);
        break;
      case 'fire':
        audio.sfx('fire');
        this.banner = { text: 'IN FLAMMEN!', sub: 'Doppelte Punkte', color: '#ff8a2b', age: 0 };
        break;
      case 'fireOut':
        this.popups.push({ text: 'Feuer aus', x: W / 2, y: 250, age: 0, color: '#ffb8a0', size: 22 });
        break;
      case 'timeUp':
        audio.sfx('crash');
        this.shake = 0.6;
        this.finish();
        break;
    }
  }

  private onDunk(e: Extract<SlamEvent, { kind: 'dunk' }>): void {
    const audio = this.app.audio;
    const def = findBall(this.ball);
    const x = e.hoop.cx;
    const y = e.rimY;
    // the scored hoop stays a moment and its net swings
    this.old = { hoop: e.hoop, ry: y, age: 0, net: { pulse: 1, sway: 0, v: this.run.ball.vx * 0.6 } };
    this.net = { pulse: 0, sway: 0, v: 0 };
    this.hoopAge = 0;
    this.scorePop = 1;
    if (e.swish) {
      audio.sfx('swish', Math.min(5, e.streak));
      swishBurst(def, x, y + 20, this.particles, e.fire);
      this.rimGlow = 1;
      const label = e.fire ? `🔥 SWISH ×${e.streak}` : e.streak > 1 ? `SWISH ×${e.streak}` : 'SWISH!';
      this.popups.push({ text: label, x, y: y - 56, age: 0, color: e.fire ? '#ffb13d' : '#7cffea', size: e.fire ? 30 : 26 });
    } else {
      audio.sfx('dunk');
      this.particles.burst(x, y + 10, 14, () => ({ vx: rand(-150, 150), vy: rand(-220, -40), gravity: 500, life: 0.6, size: rand(2, 4), color: '#ffffff', glow: true }));
    }
    this.popups.push({ text: `+${e.points}`, x, y: y - 24, age: 0, color: '#ffffff', size: e.points >= 6 ? 34 : 28 });
    if (e.big) {
      this.shake = Math.max(this.shake, e.fire ? 0.9 : 0.55);
      this.flash = e.fire ? 0.55 : 0.25;
    }
    if (e.fire) {
      this.slow = 0.5;
      audio.sfx('smash');
      this.particles.burst(x, y, 40, (i) => {
        const a = (i / 40) * Math.PI * 2;
        return { vx: Math.cos(a) * rand(200, 480), vy: Math.sin(a) * rand(200, 480), drag: 2, life: rand(0.5, 0.9), size: rand(3, 7), color: i % 2 ? '#ffd23f' : '#ff5a1f', glow: true };
      });
    }
    const z = zoneFor(this.run.dunks);
    if (z !== this.zone) {
      this.prevZone = this.zone;
      this.zone = z;
      this.zoneFade = 0;
      this.banner = { text: ZONES[z].name, sub: 'Neuer Platz!', color: ZONES[z].accent, age: 0 };
      audio.sfx('zone');
    }
  }

  // ---------------------------------------------------------------- render

  render(ctx: CanvasRenderingContext2D): void {
    const zone = ZONES[this.zone];
    ctx.save();
    if (this.shake > 0) {
      const s = this.shake * this.shake * 12;
      ctx.translate(rand(-s, s), rand(-s, s));
    }
    if (this.zoneFade < 1) {
      drawCourt(ctx, this.prevZone, this.t);
      ctx.save();
      ctx.globalAlpha = this.zoneFade;
      drawCourt(ctx, this.zone, this.t);
      ctx.restore();
    } else {
      drawCourt(ctx, this.zone, this.t);
    }
    if (this.fireGlow > 0.02) this.drawFireEdges(ctx);

    const run = this.run;
    const hoop = run.hoop;
    const ry = rimY(hoop, run.t);
    const old = this.old;
    const oldAlpha = old ? Math.max(0, Math.min(1, 1 - (old.age - 0.35) / 0.55)) : 0;
    if (old) drawHoopBack(ctx, old.hoop, old.ry, zone, old.net, 0, oldAlpha);
    this.withPop(ctx, hoop, ry, () => drawHoopBack(ctx, hoop, ry, zone, this.net, this.boardFlash));
    if (hoop.bumper) drawBumper(ctx, hoop.bumper, this.t, this.bumperHit);
    if (hoop.coin) drawFloatingCoin(ctx, hoop.coin, this.t);

    this.drawBallAll(ctx);

    if (old) drawHoopFront(ctx, old.hoop, old.ry, zone, old.net, this.rimGlow, oldAlpha);
    this.withPop(ctx, hoop, ry, () => drawHoopFront(ctx, hoop, ry, zone, this.net, 0));
    this.particles.render(ctx);
    for (const p of this.popups) {
      const k = p.age / 1.1;
      drawText(ctx, p.text, p.x < 60 ? 60 : p.x > W - 60 ? W - 60 : p.x, p.y - k * 50, {
        size: p.size * (k < 0.12 ? 0.6 + k * 3.3 : 1),
        weight: 900,
        color: p.color,
        outline: 'rgba(0,0,0,0.6)',
        outlineWidth: 6,
        alpha: 1 - Math.max(0, k - 0.6) / 0.4,
      });
    }
    ctx.restore();

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,240,210,${this.flash * 0.5})`;
      ctx.fillRect(0, 0, W, H);
    }
    this.drawHud(ctx);
    if (this.banner) this.drawBanner(ctx);
    if (this.state === 'ready') this.drawReady(ctx);
    if (this.state === 'over') this.drawOver(ctx);
    if (this.paused) this.drawPause(ctx);
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  /** A new hoop pops in with a little bounce. */
  private withPop(ctx: CanvasRenderingContext2D, hoop: Hoop, ry: number, draw: () => void): void {
    const k = Math.min(1, this.hoopAge / 0.3);
    if (k >= 1) {
      draw();
      return;
    }
    const s = 0.4 + 0.6 * k + Math.sin(k * Math.PI) * 0.18;
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 2);
    ctx.translate(hoop.cx, ry);
    ctx.scale(s, s);
    ctx.translate(-hoop.cx, -ry);
    draw();
    ctx.restore();
  }

  private drawBallAll(ctx: CanvasRenderingContext2D): void {
    const b = this.run.ball;
    const def = findBall(this.ball);
    // shadow on the floor
    const h = SLAM.floorY - (b.y + R);
    const k = Math.max(0.2, 1 - h / 500);
    ctx.fillStyle = `rgba(0,0,0,${0.35 * k})`;
    ctx.beginPath();
    ctx.ellipse(b.x, SLAM.floorY + 4, R * 1.1 * k, 6 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    this.trail.draw(ctx, def, R, this.t);
    const dir = Math.atan2(b.vy, b.vx || 0.001);
    const xs = [b.x];
    if (b.x < R * 2.2) xs.push(b.x + W);
    if (b.x > W - R * 2.2) xs.push(b.x - W);
    for (const x of xs) {
      if (this.fireGlow > 0.02) {
        drawGlow(ctx, x, b.y, R * 3.4, 'rgba(255,120,30,0.7)', this.fireGlow);
      }
      if (this.state === 'over') ctx.globalAlpha = Math.max(0.5, 1 - this.stateT);
      drawBall(ctx, this.ball, x, b.y, R, b.rot, this.t, dir);
      ctx.globalAlpha = 1;
      if (this.fireGlow > 0.02) this.drawFlames(ctx, x, b.y);
    }
  }

  private drawFlames(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = this.fireGlow;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.4 + Math.sin(this.t * 9 + i) * 0.12;
      const len = R * (1.2 + 0.5 * Math.sin(this.t * 13 + i * 1.7));
      const g = ctx.createLinearGradient(x, y, x + Math.cos(a) * (R + len), y + Math.sin(a) * (R + len));
      g.addColorStop(0, 'rgba(255,200,60,0.0)');
      g.addColorStop(0.45, 'rgba(255,150,40,0.7)');
      g.addColorStop(1, 'rgba(255,60,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a - 0.5) * R * 0.9, y + Math.sin(a - 0.5) * R * 0.9);
      ctx.quadraticCurveTo(x + Math.cos(a) * (R + len * 0.6), y + Math.sin(a) * (R + len * 0.6) + 4, x + Math.cos(a) * (R + len), y + Math.sin(a) * (R + len));
      ctx.quadraticCurveTo(x + Math.cos(a) * (R + len * 0.6), y + Math.sin(a) * (R + len * 0.6) - 4, x + Math.cos(a + 0.5) * R * 0.9, y + Math.sin(a + 0.5) * R * 0.9);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawFireEdges(ctx: CanvasRenderingContext2D): void {
    const a = this.fireGlow * (0.55 + 0.15 * Math.sin(this.t * 8));
    for (const [x0, x1] of [
      [0, 70],
      [W, W - 70],
    ]) {
      const g = ctx.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, `rgba(255,90,20,${a})`);
      g.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = g;
      ctx.fillRect(Math.min(x0, x1), 0, 70, H);
    }
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    const run = this.run;
    // score
    const pop = 1 + this.scorePop * 0.25;
    drawText(ctx, String(run.score), W / 2, 58, {
      size: 50 * pop,
      weight: 900,
      outline: 'rgba(4,8,20,0.85)',
      outlineWidth: 9,
      glow: run.fire ? 'rgba(255,140,40,0.9)' : 'rgba(255,255,255,0.35)',
    });
    // timer bar
    const x = 90;
    const w = W - 180;
    const y = 96;
    const share = run.timerOn ? timeShare(run) : 1;
    fillRoundRect(ctx, x - 3, y - 3, w + 6, 18, 9, 'rgba(4,8,20,0.7)');
    const low = run.timerOn && share < 0.3;
    const color = !run.timerOn ? 'rgba(160,190,220,0.5)' : share > 0.55 ? '#7cff4d' : share > 0.3 ? '#ffd23f' : '#ff4d5e';
    if (share > 0) {
      const g = ctx.createLinearGradient(0, y, 0, y + 12);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, color);
      g.addColorStop(1, color);
      fillRoundRect(ctx, x, y, w * share, 12, 6, g);
    }
    if (low) {
      const p = 0.5 + 0.5 * Math.sin(this.t * 14);
      drawGlow(ctx, x + w * share, y + 6, 40, 'rgba(255,60,80,0.8)', p);
    }
    if (!run.timerOn && this.state === 'play') {
      drawText(ctx, 'Die Zeit läuft ab dem ersten Korb', W / 2, y + 30, { size: 13, weight: 700, color: 'rgba(230,240,255,0.75)', outline: 'rgba(0,0,0,0.5)', outlineWidth: 4 });
    }
    // streak and fire
    if (run.streak >= 2 || run.fire) {
      const label = run.fire ? `🔥 Serie ${run.streak}` : `Swish-Serie ${run.streak}`;
      drawText(ctx, label, W / 2, y + 32, { size: 16, weight: 900, color: run.fire ? '#ffb13d' : '#7cffea', outline: 'rgba(0,0,0,0.6)', outlineWidth: 5 });
    }
    drawCoinCounter(ctx, run.coins, W - 16, 44, 'bronze');
  }

  private drawBanner(ctx: CanvasRenderingContext2D): void {
    const bn = this.banner;
    if (!bn) return;
    const k = bn.age;
    const s = k < 0.15 ? 0.5 + (k / 0.15) * 0.6 : k < 0.25 ? 1.1 - ((k - 0.15) / 0.1) * 0.1 : 1;
    const a = 1 - Math.max(0, k - 1.0) / 0.4;
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    ctx.translate(W / 2, 178);
    ctx.scale(s, s);
    drawText(ctx, bn.text, 0, 0, { size: 38, weight: 900, color: bn.color, outline: 'rgba(10,4,20,0.85)', outlineWidth: 9, glow: bn.color });
    drawText(ctx, bn.sub, 0, 32, { size: 16, weight: 800, color: '#ffffff', outline: 'rgba(0,0,0,0.6)', outlineWidth: 5 });
    ctx.restore();
  }

  private drawReady(ctx: CanvasRenderingContext2D): void {
    const a = 0.75 + 0.25 * Math.sin(this.t * 4);
    fillRoundRect(ctx, 55, 180, W - 110, 112, 24, 'rgba(4,8,20,0.6)');
    drawText(ctx, this.app.isTouch ? 'Tippen = hüpfen' : 'Leertaste = hüpfen', W / 2, 216, { size: 28, weight: 900, alpha: a });
    drawText(ctx, 'Dunke den Ball von oben in den Korb!', W / 2, 252, { size: 16, weight: 700, color: '#ffe0c0' });
    drawText(ctx, 'Ohne Ring = Swish = Bonus', W / 2, 274, { size: 14, weight: 700, color: '#9fe8ff' });
    // a little arrow towards the hoop
    const hoop = this.run.hoop;
    const ax = hoop.cx - hoop.side * 70 + Math.sin(this.t * 5) * 6 * hoop.side;
    const ay = rimY(hoop, 0) - 70;
    drawText(ctx, hoop.side > 0 ? '➜' : '⬅', ax, ay, { size: 34, color: '#ffffff', outline: 'rgba(0,0,0,0.5)', outlineWidth: 5, alpha: a });
  }

  private drawOver(ctx: CanvasRenderingContext2D): void {
    const k = Math.min(1, this.stateT / 0.35);
    ctx.fillStyle = `rgba(2,4,12,${0.6 * k})`;
    ctx.fillRect(0, 0, W, H);
    if (this.stateT < 0.25) {
      drawText(ctx, 'ZEIT UM!', W / 2, 330, { size: 56, weight: 900, color: '#ff5d6b', outline: '#1a0206', outlineWidth: 10 });
      return;
    }
    const run = this.run;
    const y0 = 150 + (1 - k) * 40;
    ctx.save();
    ctx.globalAlpha = k;
    drawPanel(ctx, 45, y0, 360, 400);
    drawText(ctx, 'Zeit um!', W / 2, y0 + 46, { size: 34, weight: 900, color: '#ffb8a0' });
    drawText(ctx, String(run.score), W / 2, y0 + 118, { size: 72, weight: 900, glow: 'rgba(255,140,60,0.7)' });
    drawText(ctx, 'Punkte', W / 2, y0 + 164, { size: 16, weight: 700, color: '#cfe6f5' });
    const best = this.app.save.slam.best;
    if (this.newBest) {
      const p = 1 + 0.06 * Math.sin(this.t * 6);
      drawText(ctx, '🏆 Neuer Rekord!', W / 2, y0 + 204, { size: 24 * p, weight: 900, color: '#ffe27a' });
    } else {
      drawText(ctx, `🏆 Rekord: ${best}`, W / 2, y0 + 204, { size: 20, weight: 800, color: '#ffe9a8' });
    }
    const stats: Array<[string, string]> = [
      ['Körbe', String(run.dunks)],
      ['Swishes', String(run.swishes)],
      ['Beste Serie', String(run.bestStreak)],
    ];
    stats.forEach(([label, value], i) => {
      const x = 105 + i * 120;
      fillRoundRect(ctx, x - 52, y0 + 234, 104, 66, 14, 'rgba(255,255,255,0.07)');
      drawText(ctx, value, x, y0 + 258, { size: 24, weight: 900 });
      drawText(ctx, label, x, y0 + 284, { size: 13, weight: 700, color: '#9fb8cc' });
    });
    drawCoin(ctx, W / 2 - 46, y0 + 342, 14, this.t, 'bronze');
    drawText(ctx, `+${this.earned}`, W / 2 - 24, y0 + 343, { size: 28, weight: 900, align: 'left', color: '#f5c9a0' });
    drawText(ctx, `Du hast ${this.app.save.slam.coins}`, W / 2, y0 + 376, { size: 14, weight: 700, color: '#9fb8cc' });
    ctx.restore();
  }

  private drawPause(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, W, H);
    drawPanel(ctx, 45, 230, 360, 340);
    drawText(ctx, 'Pause', W / 2, 284, { size: 40, weight: 900 });
    drawText(ctx, `${this.run.score} Punkte · ${this.run.dunks} Körbe`, W / 2, 330, { size: 17, color: '#cfe6f5' });
    drawText(ctx, 'Die Zeit steht still', W / 2, 358, { size: 15, weight: 700, color: '#ffe9a8' });
  }
}
