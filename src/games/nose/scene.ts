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
import { drawSky } from './backdrop';
import { NOSE } from './config';
import { PLATFORM_LOOK, drawBubble, drawCap, drawItem, drawMonster, drawPlatform, drawRocket, drawShot } from './draw';
import { drawHero, findSkin, type HeroPose } from './hero';
import { NoseHubScene } from './hub';
import { heroAlive, score, stepRun, wrapDx, type FlyKind, type Input, type Monster, type NoseEvent, type Run } from './logic';
import { TiltSensor, type Steering } from './tilt';
import { newRun } from './world';
import { ZONES } from './zones';

const STEP = 1 / 120;

type Mode = 'keys' | Steering;

interface Popup {
  text: string;
  x: number;
  /** World height. */
  y: number;
  age: number;
  color: string;
  size: number;
}

/** The big round "Nies!" button in touch steering. */
export const SHOOT_BUTTON = { x: W / 2, y: H - 76, r: 46 } as const;

const KILL_WORDS = ['PLOPP!', 'ZACK!', 'HATSCHI!', 'WEG!', 'BUMM!'];
const ITEM_NAMES: Record<string, string> = {
  cap: 'Blüten-Kappe!',
  rocket: 'Brause-Rakete!',
  shield: 'Seifenblase!',
  pepper: 'RIESEN-NIESER!',
};

/** A run of Nose Up: bounce up, steer, sneeze bubbles at monsters. */
export class NoseScene implements Scene {
  private readonly app: AppContext;
  private run: Run;
  private state: 'play' | 'over' = 'play';
  private stateT = 0;
  private t = 0;
  private acc = 0;
  private paused = false;
  private mode: Mode;
  private readonly tilt = new TiltSensor();
  private keys = { left: false, right: false };
  /** Fingers that steer in touch mode: pointer id → side (-1 left, 1 right). */
  private steerFingers = new Map<number, number>();
  /** Every finger counts: steer one way and tap the sneeze button with another finger. */
  readonly multiTouch = true;

  /** Steering from the fingers: the finger that pressed last wins. */
  private get touchSteer(): number {
    let s = 0;
    for (const side of this.steerFingers.values()) s = side;
    return s;
  }
  private pendingShot: number | null = null;
  private readonly particles = new Particles();
  private popups: Popup[] = [];
  private banner: { text: string; sub: string; color: string; age: number } | null = null;
  private shake = 0;
  private flash = 0;
  // hero looks
  private squash = 0;
  private sneeze = 0;
  private aimT = 9;
  private aim = 0;
  private flip = -1;
  private dropped: { kind: FlyKind; x: number; y: number; vy: number; rot: number } | null = null;
  private readonly squish = new Map<number, number>();
  private readonly press = new Map<number, number>();
  private readonly hitFlash = new Map<number, number>();
  private bounceStreak = 0;
  private passedBest = false;
  private newBest = false;
  private earned = 0;
  private hintT = 0;
  private tiltWarned = false;

  constructor(app: AppContext, seed = Math.floor(Math.random() * 2 ** 31), steering?: Steering) {
    this.app = app;
    this.run = newRun(seed);
    const pick = app.save.nose.picks.steer === 'touch' ? 'touch' : 'tilt';
    this.mode = app.isTouch ? (steering ?? pick) : 'keys';
    if (this.mode === 'tilt') this.tilt.start();
    app.audio.playMusic(ZONES[0].music);
    const s = app.save.nose;
    s.progress.played = 1;
    s.progress.runs = (s.progress.runs ?? 0) + 1;
    app.persist();
  }

  private get skin(): string {
    return this.app.save.nose.selected;
  }

  private sy(y: number): number {
    return this.run.camY + H - y;
  }

  // ---------------------------------------------------------------- flow

  private restart(): void {
    this.tilt.stop();
    this.app.setScene(new NoseScene(this.app, undefined, this.mode === 'keys' ? undefined : this.mode));
  }

  private toHub(): void {
    this.tilt.stop();
    this.app.setScene(new NoseHubScene(this.app));
  }

  /** Stores record and coins once (also when the run is given up). */
  private finish(): void {
    if (this.state === 'over') return;
    const s = this.app.save.nose;
    const sc = score(this.run);
    this.earned = this.run.coinsGot;
    s.coins += this.run.coinsGot;
    this.newBest = sc > s.best && sc > 0;
    s.best = Math.max(s.best, sc);
    s.progress.kills = (s.progress.kills ?? 0) + this.run.kills;
    s.progress.bestZone = Math.max(s.progress.bestZone ?? 0, this.run.zone);
    this.app.persist();
    this.state = 'over';
    this.stateT = 0;
    this.tilt.stop();
  }

  // ---------------------------------------------------------------- input

  private buttons(): Button[] {
    if (this.paused) {
      return [
        { x: 75, y: 390, w: 300, h: 76, label: 'Weiter', sub: this.app.isTouch ? undefined : 'Leertaste', color: '#7cff4d', onClick: () => (this.paused = false) },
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
        { x: 75, y: 590, w: 300, h: 78, label: 'Nochmal', sub: this.app.isTouch ? undefined : 'Leertaste', color: '#b88cff', onClick: () => this.restart() },
        { x: 75, y: 684, w: 300, h: 56, label: 'Menü', size: 22, color: '#9fb8ff', onClick: () => this.toHub() },
      ];
    }
    return [{ ...backButton(() => this.onBack()), label: 'II', size: 22 }];
  }

  /** Angle from the nose to a point on screen, for aiming at a tap. */
  private aimAt(x: number, y: number): number {
    const h = this.run.hero;
    const nx = h.x;
    const ny = this.sy(h.y + NOSE.noseTipY);
    const dx = wrapDx(x - nx);
    return Math.atan2(dx, Math.max(8, ny - y));
  }

  private shoot(angle: number): void {
    if (this.state !== 'play' || !heroAlive(this.run)) return;
    this.pendingShot = angle;
  }

  private inShootButton(x: number, y: number): boolean {
    return Math.hypot(x - SHOOT_BUTTON.x, y - SHOOT_BUTTON.y) <= SHOOT_BUTTON.r + 10;
  }

  onPointerDown(x: number, y: number, id = 0): void {
    if (clickButtons(this.buttons(), x, y, this.app.audio)) return;
    if (this.paused || this.state !== 'play') return;
    if (this.mode === 'touch') {
      if (this.inShootButton(x, y)) this.shoot(0);
      else {
        this.steerFingers.delete(id);
        this.steerFingers.set(id, x < W / 2 ? -1 : 1);
      }
      return;
    }
    this.shoot(this.aimAt(x, y));
  }

  onPointerMove(x: number, y: number, id = 0): void {
    if (this.mode !== 'touch' || !this.steerFingers.has(id)) return;
    if (this.inShootButton(x, y)) return;
    this.steerFingers.set(id, x < W / 2 ? -1 : 1);
  }

  onPointerUp(_x?: number, _y?: number, id = 0): void {
    this.steerFingers.delete(id);
  }

  onKey(dir: Direction, down: boolean): void {
    if (dir === 'left') this.keys.left = down;
    else if (dir === 'right') this.keys.right = down;
    else if (dir === 'up' && down) {
      if (this.paused) this.paused = false;
      else this.shoot(0);
    }
  }

  onRelease(): void {
    // window lost focus: stop steering
    if (!this.app.isTouch) this.keys = { left: false, right: false };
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
    this.shoot(0);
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
    this.keys = { left: false, right: false };
    this.steerFingers.clear();
  }

  private input(): Input {
    let steer = 0;
    if (this.keys.left) steer -= 1;
    if (this.keys.right) steer += 1;
    if (this.mode === 'touch') steer += this.touchSteer;
    if (this.mode === 'tilt') steer += this.tilt.steer;
    const shoot = this.pendingShot;
    this.pendingShot = null;
    return { steer: Math.max(-1, Math.min(1, steer)), shoot };
  }

  // ---------------------------------------------------------------- update

  update(dt: number): void {
    this.t += dt;
    if (this.paused) return;
    this.stateT += dt;
    this.hintT += dt;
    this.shake = Math.max(0, this.shake - dt * 2.4);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.squash *= Math.max(0, 1 - dt * 10);
    this.sneeze = Math.max(0, this.sneeze - dt * 4);
    this.aimT += dt;
    if (this.flip >= 0) {
      this.flip += dt / 0.7;
      if (this.flip >= 1) this.flip = -1;
    }
    for (const m of [this.squish, this.press, this.hitFlash]) {
      for (const [k, v] of m) {
        const n = v - dt * 4;
        if (n <= 0) m.delete(k);
        else m.set(k, n);
      }
    }
    if (this.banner) {
      this.banner.age += dt;
      if (this.banner.age > 1.8) this.banner = null;
    }
    for (const p of this.popups) p.age += dt;
    this.popups = this.popups.filter((p) => p.age < 1.1);
    if (this.dropped) {
      this.dropped.vy -= 1500 * dt;
      this.dropped.y += this.dropped.vy * dt;
      this.dropped.rot += dt * 6;
      if (this.dropped.y < this.run.camY - 100) this.dropped = null;
    }
    // tilt that never arrives (e.g. a laptop with touch screen): steer by holding instead
    if (this.mode === 'tilt' && !this.tilt.alive && this.stateT > 1.6 && !this.tiltWarned) {
      this.tiltWarned = true;
      this.mode = 'touch';
      this.hintT = 0;
      this.banner = { text: 'Neigen geht nicht', sub: 'Halte links oder rechts zum Lenken', color: '#ffd23f', age: 0 };
    }

    if (this.state === 'play') {
      this.acc += dt;
      while (this.acc >= STEP) {
        this.acc -= STEP;
        const events = stepRun(this.run, STEP, this.input());
        for (const e of events) this.handle(e);
        if (this.run.over) break;
      }
      if (this.run.over) this.finish();
      this.ambient();
    }
    this.particles.update(dt);
  }

  /** Steady effects: rocket fizz, cap petals, shield sparkles. */
  private ambient(): void {
    const h = this.run.hero;
    if (h.fly?.kind === 'rocket') {
      for (let i = 0; i < 2; i++) {
        this.particles.emit({
          x: h.x - h.facing * 14 + rand(-6, 6),
          y: this.sy(h.y) + 10,
          vx: rand(-40, 40),
          vy: rand(120, 260),
          life: rand(0.3, 0.6),
          size: rand(2, 5),
          color: i ? 'rgba(255,255,255,0.8)' : Math.random() < 0.5 ? '#ff5db8' : '#3fe0ff',
        });
      }
    } else if (h.fly?.kind === 'cap' && Math.random() < 0.3) {
      this.particles.emit({ x: h.x + rand(-14, 14), y: this.sy(h.y + 64), vx: rand(-60, 60), vy: rand(40, 120), life: 0.6, size: rand(2, 4), color: '#ffb0de', spin: 6, shape: 'square' });
    }
  }

  private popup(text: string, x: number, y: number, color: string, size = 22): void {
    this.popups.push({ text, x, y, age: 0, color, size });
  }

  private handle(e: NoseEvent): void {
    const audio = this.app.audio;
    const h = this.run.hero;
    switch (e.kind) {
      case 'bounce': {
        this.bounceStreak++;
        audio.sfx('boop', Math.min(6, Math.floor(this.bounceStreak / 4)));
        this.squash = 0.9;
        this.squish.set(e.platform.id, 1);
        const c = PLATFORM_LOOK[e.platform.kind].top;
        this.particles.burst(e.x, this.sy(e.y), 6, () => ({ vx: rand(-90, 90), vy: rand(-60, -10), life: 0.35, size: rand(2, 4), color: c, drag: 3 }));
        break;
      }
      case 'spring':
      case 'trampoline':
        audio.sfx('boing');
        this.squash = -0.8;
        this.press.set(e.platform.id, 1);
        this.squish.set(e.platform.id, 1);
        if (e.kind === 'trampoline') this.flip = 0;
        this.particles.burst(e.x, this.sy(e.y) - 10, 12, () => ({ vx: rand(-160, 160), vy: rand(-260, -60), gravity: 500, life: 0.5, size: rand(2, 3.5), color: '#ffe14d', shape: 'spark', glow: true }));
        break;
      case 'break': {
        audio.sfx('crumble');
        const p = e.platform;
        this.particles.burst(p.x, this.sy(p.y) + 8, 14, () => ({ x: p.x + rand(-p.w / 2, p.w / 2), vx: rand(-60, 60), vy: rand(-40, 80), gravity: 700, life: 0.8, size: rand(2, 4.5), color: Math.random() < 0.3 ? '#5a2f12' : '#e8b47a', shape: 'square', spin: 5 }));
        break;
      }
      case 'vanish': {
        audio.sfx('puff');
        const p = e.platform;
        this.particles.burst(p.x, this.sy(p.y) + 8, 14, (i) => ({ x: p.x + (i / 13 - 0.5) * p.w, vx: rand(-50, 50), vy: rand(-40, 40), drag: 2, life: 0.6, size: rand(6, 11), color: 'rgba(255,255,255,0.85)' }));
        break;
      }
      case 'fuse':
        audio.sfx('tick');
        break;
      case 'explode': {
        audio.sfx('boom');
        const p = e.platform;
        const near = Math.abs(p.y - this.run.hero.y) < 500;
        if (near) this.shake = Math.max(this.shake, 0.5);
        this.particles.burst(p.x, this.sy(p.y) + 8, 30, (i) => {
          const a = (i / 30) * Math.PI * 2;
          return { vx: Math.cos(a) * rand(120, 320), vy: Math.sin(a) * rand(120, 320), drag: 2.5, life: rand(0.4, 0.8), size: rand(3, 7), color: i % 3 === 0 ? '#ffe14d' : i % 3 === 1 ? '#ff7a1f' : '#ff3b2f', glow: true };
        });
        break;
      }
      case 'coin':
        audio.sfx('coin');
        this.popup('+1', e.x, e.y + 14, '#dcc8ff', 18);
        this.particles.burst(e.x, this.sy(e.y), 8, () => ({ vx: rand(-120, 120), vy: rand(-140, 40), gravity: 300, life: 0.5, size: rand(1.5, 3), color: '#c9a6ff', shape: 'spark', glow: true }));
        break;
      case 'item':
        if (e.item === 'pepper') {
          audio.sfx('bigSneeze');
          this.sneeze = 1;
          this.aimT = 0;
          this.aim = 0;
          this.flash = 0.7;
          this.shake = Math.max(this.shake, 0.6);
          const x = h.x;
          const y = this.sy(h.y + NOSE.noseTipY);
          for (let i = 0; i < 46; i++) {
            const a = (i / 46) * Math.PI * 2;
            this.particles.emit({ x, y, vx: Math.cos(a) * rand(300, 600), vy: Math.sin(a) * rand(300, 600), drag: 1.8, life: rand(0.5, 0.9), size: rand(4, 9), color: i % 2 ? findSkin(this.skin).shot : '#ffffff', glow: true });
          }
        } else {
          audio.sfx(e.item === 'rocket' ? 'fizz' : e.item === 'cap' ? 'whirr' : e.item === 'shield' ? 'bubble' : 'powerup');
          audio.sfx('powerup');
        }
        this.popup(ITEM_NAMES[e.item] ?? '', e.x, e.y + 30, '#ffffff', e.item === 'pepper' ? 30 : 22);
        break;
      case 'flyEnd':
        this.dropped = { kind: e.fly, x: h.x, y: h.y + (e.fly === 'cap' ? 46 : 20), vy: 200, rot: 0 };
        break;
      case 'shieldEnd':
        audio.sfx('puff');
        break;
      case 'shoot': {
        audio.sfx('sneeze', Math.floor(this.t * 7));
        this.sneeze = 1;
        this.aimT = 0;
        this.aim = e.angle;
        const y = this.sy(e.y);
        this.particles.burst(e.x, y, 5, () => ({ vx: rand(-50, 50) + Math.sin(e.angle) * 80, vy: rand(-140, -40), drag: 4, life: 0.3, size: rand(2, 4), color: 'rgba(255,255,255,0.7)' }));
        break;
      }
      case 'hit':
        audio.sfx('splat');
        this.hitFlash.set(e.monster.id, 1);
        break;
      case 'absorb':
        audio.sfx('gulp');
        break;
      case 'kill':
        this.onKill(e.monster, e.how);
        break;
      case 'appear':
        audio.sfx('growl', e.monster.kind === 'brummi' ? -1 : e.monster.kind === 'ufo' ? 3 : e.monster.kind === 'vortex' ? -2 : 1);
        break;
      case 'die':
        this.bounceStreak = 0;
        if (e.how === 'vortex') {
          audio.sfx('gulp');
        } else {
          audio.sfx(e.how === 'fall' ? 'ohno' : 'crash');
          if (e.how !== 'fall') {
            audio.sfx('ohno');
            this.shake = 0.8;
            this.flash = 0.4;
          }
        }
        break;
      case 'zone': {
        const z = ZONES[e.zone];
        this.banner = { text: z.name.toUpperCase(), sub: 'Neue Zone!', color: z.accent, age: 0 };
        audio.sfx('zone');
        audio.playMusic(z.music);
        break;
      }
      case 'over':
        break;
    }
    if (!this.passedBest && this.app.save.nose.best > 0 && score(this.run) > this.app.save.nose.best && heroAlive(this.run)) {
      this.passedBest = true;
      this.banner = { text: 'NEUER REKORD!', sub: 'Weiter so!', color: '#ffe27a', age: 0 };
      audio.sfx('unlock');
    }
  }

  private onKill(m: Monster, how: string): void {
    const audio = this.app.audio;
    audio.sfx(how === 'stomp' ? 'stomp' : 'splat');
    const word = how === 'stomp' ? 'PLATT!' : how === 'sneeze' ? 'HATSCHI!' : KILL_WORDS[m.id % KILL_WORDS.length];
    this.popup(word, m.x, m.y + m.r + 10, '#ffffff', 24);
    if (how === 'stomp') {
      this.squash = 0.9;
      this.shake = Math.max(this.shake, 0.25);
    }
    const colors: Record<string, string> = { blob: '#c86bff', flutter: '#2ea8ff', brummi: '#ff9a2e', spiky: '#ff4d5e', ufo: '#7cff8a', vortex: '#a06bff' };
    const c = colors[m.kind] ?? '#ffffff';
    this.particles.burst(m.x, this.sy(m.y), 22, (i) => {
      const a = (i / 22) * Math.PI * 2;
      return { vx: Math.cos(a) * rand(120, 300), vy: Math.sin(a) * rand(120, 300), drag: 2.5, life: rand(0.4, 0.7), size: rand(3, 6), color: i % 3 ? c : '#ffffff', glow: i % 3 === 0 };
    });
  }

  // ---------------------------------------------------------------- render

  render(ctx: CanvasRenderingContext2D): void {
    const run = this.run;
    ctx.save();
    if (this.shake > 0) {
      const s = this.shake * this.shake * 12;
      ctx.translate(rand(-s, s), rand(-s, s));
    }
    drawSky(ctx, run.camY, this.t);
    this.drawBestLine(ctx);
    this.drawPlatforms(ctx);
    this.drawCoins(ctx);
    this.drawMonsters(ctx);
    const skin = findSkin(this.skin);
    for (const s of run.shots) drawShot(ctx, s.x, this.sy(s.y), skin.shot, this.t);
    this.drawDropped(ctx);
    this.drawHeroAll(ctx);
    this.particles.render(ctx);
    for (const p of this.popups) {
      const k = p.age / 1.1;
      const x = Math.max(50, Math.min(W - 50, p.x));
      drawText(ctx, p.text, x, this.sy(p.y) - k * 46, {
        size: p.size * (k < 0.12 ? 0.6 + k * 3.3 : 1),
        weight: 900,
        color: p.color,
        outline: 'rgba(20,6,40,0.7)',
        outlineWidth: 5,
        alpha: 1 - Math.max(0, k - 0.6) / 0.4,
      });
    }
    ctx.restore();
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.flash * 0.55})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (this.mode === 'touch' && this.state === 'play') this.drawTouchControls(ctx);
    this.drawHud(ctx);
    if (this.banner) this.drawBanner(ctx);
    if (this.state === 'play' && this.hintT < 4 && heroAlive(run)) this.drawHint(ctx);
    if (!heroAlive(run) && this.state === 'play') this.drawOhNo(ctx);
    if (this.state === 'over') this.drawOver(ctx);
    if (this.paused) this.drawPause(ctx);
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  private drawBestLine(ctx: CanvasRenderingContext2D): void {
    const best = this.app.save.nose.best;
    if (best <= 0) return;
    const y = this.sy(best * NOSE.pxPerPoint);
    if (y < -20 || y > H + 20) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,226,122,0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 9]);
    ctx.lineDashOffset = -this.t * 30;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    ctx.restore();
    fillRoundRect(ctx, W - 124, y - 26, 112, 22, 11, 'rgba(40,20,0,0.6)');
    drawText(ctx, `🏆 Rekord ${best}`, W - 68, y - 15, { size: 13, weight: 900, color: '#ffe27a' });
  }

  private drawPlatforms(ctx: CanvasRenderingContext2D): void {
    const run = this.run;
    const h = run.hero;
    for (const p of run.platforms) {
      const y = this.sy(p.y);
      if (y < -40 || y > H + 40) continue;
      const alpha = p.kind === 'ghost' ? Math.max(0.12, Math.min(1, 1.6 - Math.abs(p.y - h.y) / NOSE.platform.ghostNear)) : 1;
      const broken = p.state === 'broken' ? Math.min(1, -p.vy / 500 + 0.2) : 0;
      drawPlatform(ctx, p.kind, p.x, y, p.w, { squish: this.squish.get(p.id) ?? 0, alpha, fuse: p.fuse, broken, t: this.t });
      const it = p.item;
      if (it && !it.used && p.state === 'ok') {
        const ix = p.x + it.dx;
        if (it.kind === 'spring' || it.kind === 'trampoline') drawItem(ctx, it.kind, ix, y, this.t, this.press.get(p.id) ?? 0);
        else drawItem(ctx, it.kind, ix, y - 22, this.t);
      } else if (it && (it.kind === 'spring' || it.kind === 'trampoline') && p.state === 'ok') {
        drawItem(ctx, it.kind, p.x + it.dx, y, this.t, this.press.get(p.id) ?? 0);
      }
    }
  }

  private drawCoins(ctx: CanvasRenderingContext2D): void {
    for (const c of this.run.coins) {
      const y = this.sy(c.y);
      if (y < -20 || y > H + 20) continue;
      drawGlow(ctx, c.x, y, 18, 'rgba(184,140,255,0.6)', 0.5);
      drawCoin(ctx, c.x, y + Math.sin(this.t * 3 + c.id) * 2, 10, this.t + c.id * 0.3, 'violet');
    }
  }

  private drawMonsters(ctx: CanvasRenderingContext2D): void {
    const run = this.run;
    for (const m of run.monsters) {
      const y = this.sy(m.y);
      if (y < -320 || y > H + 80) continue;
      const xs = [m.x];
      if (m.x < m.r + 20) xs.push(m.x + W);
      if (m.x > W - m.r - 20) xs.push(m.x - W);
      for (const x of xs) {
        drawMonster(ctx, m.kind, x, y, m.r, {
          t: this.t + m.phase * 10,
          hit: this.hitFlash.get(m.id) ?? 0,
          hp: m.hp,
          maxHp: m.maxHp,
          dead: m.dead,
          beam: run.hero.beam && m.kind === 'ufo' && Math.abs(wrapDx(m.x - run.hero.x)) < NOSE.monsters.ufoBeamW ? 1 : 0,
        });
      }
    }
  }

  private drawDropped(ctx: CanvasRenderingContext2D): void {
    const d = this.dropped;
    if (!d) return;
    const y = this.sy(d.y);
    ctx.save();
    ctx.translate(d.x, y);
    ctx.rotate(d.rot);
    if (d.kind === 'cap') drawCap(ctx, 0, 0, this.t, 0.2);
    else drawRocket(ctx, 0, 12, this.t, false, 1);
    ctx.restore();
  }

  private pose(): HeroPose {
    const h = this.run.hero;
    const aimK = this.aimT < 0.28 ? 1 : Math.max(0, 1 - (this.aimT - 0.28) / 0.18);
    const stretch = h.vy > 1000 ? -Math.min(0.35, (h.vy - 1000) / 1500) : 0;
    return {
      facing: h.facing,
      squash: this.squash > 0.05 ? this.squash * 0.5 : stretch,
      aim: this.aim,
      aimK,
      sneeze: this.sneeze,
      vy: h.vy,
      t: this.t,
      dizzy: h.state === 'hit',
      scared: h.state === 'fallen',
    };
  }

  private drawHeroAll(ctx: CanvasRenderingContext2D): void {
    const h = this.run.hero;
    const y = this.sy(h.y);
    if (y < -120 || y > H + 120) return;
    const xs = [h.x];
    if (h.x < 40) xs.push(h.x + W);
    if (h.x > W - 40) xs.push(h.x - W);
    const pose = this.pose();
    for (const x of xs) {
      ctx.save();
      if (h.state === 'sucked') {
        const k = Math.max(0, 1 - h.deadT / 0.9);
        ctx.translate(x, y - 24);
        ctx.rotate(h.deadT * 14);
        ctx.scale(k, k);
        ctx.translate(-x, -(y - 24));
      } else if (this.flip >= 0) {
        ctx.translate(x, y - 24);
        ctx.rotate(this.flip * Math.PI * 2 * h.facing);
        ctx.translate(-x, -(y - 24));
      } else if (h.state === 'hit') {
        ctx.translate(x, y - 24);
        ctx.rotate(Math.sin(h.deadT * 10) * 0.4 + h.deadT * 3);
        ctx.translate(-x, -(y - 24));
      }
      if (h.fly?.kind === 'rocket') {
        // strapped to the back, a bit bigger than the pick-up so it reads behind the body
        ctx.save();
        ctx.translate(x - h.facing * 22, y - 4);
        ctx.scale(1.3, 1.3);
        drawRocket(ctx, 0, 0, this.t, true, h.facing);
        ctx.restore();
      }
      drawHero(ctx, this.skin, x, y, pose);
      if (h.fly?.kind === 'cap') drawCap(ctx, x, y - 44, this.t, 1);
      if (h.shield > 0) {
        const blink = h.shield < 2 ? Math.sin(this.t * 20) > 0 : true;
        if (blink) drawBubble(ctx, x + 4 * h.facing, y - 26, 40, this.t, 0.95);
      }
      ctx.restore();
    }
  }

  private drawTouchControls(ctx: CanvasRenderingContext2D): void {
    const fresh = this.hintT < 5 ? 1 : 0.35;
    ctx.save();
    ctx.globalAlpha = fresh;
    for (const s of [-1, 1]) {
      const on = this.touchSteer === s;
      const x = s < 0 ? 52 : W - 52;
      drawCircle(ctx, x, H - 76, 34, on ? 'rgba(255,255,255,0.35)' : 'rgba(10,10,30,0.25)');
      drawText(ctx, s < 0 ? '◀' : '▶', x, H - 75, { size: 28, color: '#ffffff', outline: 'rgba(0,0,0,0.4)', outlineWidth: 4 });
    }
    ctx.restore();
    // the sneeze button
    const b = SHOOT_BUTTON;
    drawGlow(ctx, b.x, b.y, b.r * 1.6, 'rgba(184,140,255,0.6)', 0.6);
    drawCircle(ctx, b.x, b.y + 4, b.r, 'rgba(60,20,110,0.7)');
    drawCircle(ctx, b.x, b.y, b.r, 'rgba(184,140,255,0.9)');
    drawCircle(ctx, b.x, b.y, b.r - 6, 'rgba(120,70,220,0.9)');
    drawShot(ctx, b.x + 14, b.y - 14, '#ffffff', this.t);
    drawCircle(ctx, b.x - 10, b.y + 2, 11, '#ff8fb8');
    drawCircle(ctx, b.x - 7, b.y + 4, 2.5, '#3a0f24');
    drawCircle(ctx, b.x - 14, b.y + 4, 2.5, '#3a0f24');
    drawText(ctx, 'Nies!', b.x, b.y + b.r - 11, { size: 13, weight: 900, color: '#ffffff' });
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    const run = this.run;
    const sc = score(run);
    drawText(ctx, String(sc), 80, 45, { size: 36, weight: 900, align: 'left', outline: 'rgba(20,6,40,0.75)', outlineWidth: 8, color: '#ffffff' });
    drawCoinCounter(ctx, run.coinsGot, W - 16, 44, 'violet');
    // active power-ups as rings
    const h = run.hero;
    const rings: Array<{ share: number; color: string; draw: (x: number, y: number) => void }> = [];
    if (h.fly) {
      const kind = h.fly.kind;
      rings.push({
        share: h.fly.t / NOSE.items[kind].time,
        color: kind === 'cap' ? '#ffb0de' : '#3fe0ff',
        draw: (x, y) => (kind === 'cap' ? drawCap(ctx, x, y + 8, this.t, 1) : drawRocket(ctx, x, y + 12, this.t, false, 1)),
      });
    }
    if (h.shield > 0) rings.push({ share: h.shield / NOSE.items.shield.time, color: '#b8e8ff', draw: (x, y) => drawBubble(ctx, x, y, 11, this.t) });
    rings.forEach((r, i) => {
      const x = W - 38 - i * 54;
      const y = 104;
      drawCircle(ctx, x, y, 22, 'rgba(10,6,30,0.55)');
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, r.share));
      ctx.stroke();
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(0.6, 0.6);
      ctx.translate(-x, -y);
      r.draw(x, y);
      ctx.restore();
    });
  }

  private drawBanner(ctx: CanvasRenderingContext2D): void {
    const bn = this.banner;
    if (!bn) return;
    const k = bn.age;
    const s = k < 0.15 ? 0.5 + (k / 0.15) * 0.6 : k < 0.25 ? 1.1 - ((k - 0.15) / 0.1) * 0.1 : 1;
    const a = 1 - Math.max(0, k - 1.4) / 0.4;
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    ctx.translate(W / 2, 190);
    ctx.scale(s, s);
    drawText(ctx, bn.text, 0, 0, { size: 38, weight: 900, color: bn.color, outline: 'rgba(20,6,40,0.85)', outlineWidth: 9, glow: bn.color });
    drawText(ctx, bn.sub, 0, 34, { size: 17, weight: 800, color: '#ffffff', outline: 'rgba(0,0,0,0.6)', outlineWidth: 5 });
    ctx.restore();
  }

  private drawHint(ctx: CanvasRenderingContext2D): void {
    const a = Math.min(1, (4 - this.hintT) / 0.6);
    const lines =
      this.mode === 'keys'
        ? ['← → oder A D = lenken', 'Leertaste, ↑ oder Klick = niesen']
        : this.mode === 'tilt'
          ? ['Gerät neigen = lenken', 'Tippen = niesen (dahin, wo du tippst)']
          : ['Links / rechts halten = lenken', 'Nies-Knopf = niesen'];
    ctx.save();
    ctx.globalAlpha = a;
    const y = this.mode === 'touch' ? 560 : 600;
    fillRoundRect(ctx, 50, y, W - 100, 80, 22, 'rgba(20,8,50,0.6)');
    drawText(ctx, lines[0], W / 2, y + 28, { size: 20, weight: 900 });
    drawText(ctx, lines[1], W / 2, y + 56, { size: 15, weight: 700, color: '#e0d4ff' });
    ctx.restore();
  }

  private drawOhNo(ctx: CanvasRenderingContext2D): void {
    const h = this.run.hero;
    const y = Math.max(70, Math.min(H - 140, this.sy(h.y) - 96));
    const x = Math.max(90, Math.min(W - 90, h.x));
    const pop = Math.min(1, h.deadT / 0.15);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pop, pop);
    fillRoundRect(ctx, -70, -24, 140, 46, 20, '#ffffff');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-8, 20);
    ctx.lineTo(4, 36);
    ctx.lineTo(10, 20);
    ctx.fill();
    drawText(ctx, h.state === 'sucked' ? 'Hilfeee!' : 'Oh nein!', 0, -1, { size: 24, weight: 900, color: '#3a0f5c' });
    ctx.restore();
  }

  private drawOver(ctx: CanvasRenderingContext2D): void {
    const k = Math.min(1, this.stateT / 0.35);
    ctx.fillStyle = `rgba(10,4,24,${0.6 * k})`;
    ctx.fillRect(0, 0, W, H);
    const run = this.run;
    const y0 = 140 + (1 - k) * 40;
    const titles: Record<string, string> = { fall: 'Abgestürzt!', monster: 'Erwischt!', spike: 'Autsch, Stacheln!', vortex: 'Eingesaugt!' };
    ctx.save();
    ctx.globalAlpha = k;
    drawPanel(ctx, 45, y0, 360, 420);
    drawText(ctx, titles[run.deathBy ?? 'fall'] ?? 'Oh nein!', W / 2, y0 + 46, { size: 32, weight: 900, color: '#ffb8e0' });
    drawText(ctx, String(score(run)), W / 2, y0 + 118, { size: 72, weight: 900, glow: 'rgba(184,140,255,0.8)' });
    drawText(ctx, 'Punkte (Höhe)', W / 2, y0 + 164, { size: 16, weight: 700, color: '#cfe6f5' });
    const best = this.app.save.nose.best;
    if (this.newBest) {
      const p = 1 + 0.06 * Math.sin(this.t * 6);
      drawText(ctx, '🏆 Neuer Rekord!', W / 2, y0 + 204, { size: 24 * p, weight: 900, color: '#ffe27a' });
    } else {
      drawText(ctx, `🏆 Rekord: ${best}`, W / 2, y0 + 204, { size: 20, weight: 800, color: '#ffe9a8' });
    }
    const stats: Array<[string, string]> = [
      ['Monster', String(run.kills)],
      ['Zone', String(run.zone + 1)],
      ['Münzen', String(run.coinsGot)],
    ];
    stats.forEach(([label, value], i) => {
      const x = 105 + i * 120;
      fillRoundRect(ctx, x - 52, y0 + 234, 104, 66, 14, 'rgba(255,255,255,0.07)');
      drawText(ctx, value, x, y0 + 258, { size: 24, weight: 900 });
      drawText(ctx, label, x, y0 + 284, { size: 13, weight: 700, color: '#9fb8cc' });
    });
    drawText(ctx, ZONES[run.zone].name, W / 2, y0 + 322, { size: 15, weight: 800, color: ZONES[run.zone].accent });
    drawCoin(ctx, W / 2 - 46, y0 + 360, 14, this.t, 'violet');
    drawText(ctx, `+${this.earned}`, W / 2 - 24, y0 + 361, { size: 28, weight: 900, align: 'left', color: '#dcc8ff' });
    drawText(ctx, `Du hast ${this.app.save.nose.coins}`, W / 2, y0 + 394, { size: 14, weight: 700, color: '#9fb8cc' });
    ctx.restore();
  }

  private drawPause(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, W, H);
    drawPanel(ctx, 45, 230, 360, 340);
    drawText(ctx, 'Pause', W / 2, 284, { size: 40, weight: 900 });
    drawText(ctx, `${score(this.run)} Punkte · ${this.run.coinsGot} Münzen`, W / 2, 330, { size: 17, color: '#cfe6f5' });
  }
}
