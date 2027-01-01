import { rgba } from '../../core/color';
import { clamp, mod, smoothstep } from '../../core/math';
import { Particles, rand } from '../../core/particles';
import type { AppContext, Scene } from '../../core/scene';
import {
  H,
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCircle,
  drawCoin,
  drawGlow,
  drawPanel,
  drawText,
  fillRoundRect,
  roundRect,
  type Button,
} from '../../core/ui';
import { getBackdrop, type Backdrop } from './backdrop';
import { BEAT } from './config';
import {
  drawBlock,
  drawFinish,
  drawFlash,
  drawGate,
  drawGround,
  GATE_H,
  GATE_W,
  drawPad,
  drawPortal,
  drawRing,
  drawRoof,
  drawSaw,
  drawSecretCoin,
  drawSlopeWall,
  drawSpike,
  portalColor,
  sx,
  sy,
  type View,
} from './draw';
import { glow } from './fx';
import { BeatHubScene } from './hub';
import { LEVELS, getLevel, type Level } from './levels';
import {
  beatAt,
  cloneRun,
  coinKey,
  collectSecretCoin,
  expectedX,
  isUnlocked,
  levelKey,
  newRun,
  objectSpan,
  objectsNear,
  progressPercent,
  recordAttempt,
  SpanPlayer,
  stepRun,
  type AttemptReward,
  type BlockObj,
  type GateObj,
  type Mode,
  type RunEvent,
  type RunState,
} from './logic';
import { drawArrowShip, drawBall, drawJet, drawSkin, drawWings, findSkin } from './skins';

type State = 'play' | 'dead' | 'done';

const S = BEAT.block;
const AIR_TIME = (2 * BEAT.jumpVelocity) / BEAT.gravity;

interface Wave {
  x: number;
  y: number;
  age: number;
  color: string;
  size: number;
}

interface Popup {
  text: string;
  x: number;
  y: number;
  age: number;
  color: string;
}

interface RoofZone {
  x0: number;
  x1: number;
  roof: number;
}

interface Checkpoint {
  run: RunState;
}

/** A short light burst in world coordinates. */
interface Flash {
  x: number;
  y: number;
  age: number;
  life: number;
  size: number;
  color: string;
}

/** Firework rocket after a completed level (screen coordinates). */
interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuse: number;
  color: string;
}

/** How far the camera looks further ahead while flying (pixels). */
const JET_LEAD = 34;

/** Hints the first times a mode or thing appears in a level. */
const MODE_HINTS: Partial<Record<Mode, string>> = {
  jet: 'Halten = hoch · Loslassen = runter',
  arrow: 'PFEIL! · Halten = schräg hoch, Loslassen = runter',
  ball: 'KUGEL! · Tippen = Schwerkraft umdrehen',
  flap: 'FLÜGEL! · Jeder Tipp = ein Flügelschlag',
};

const SPEED_NAMES: [number, string][] = [
  [0.95, 'Langsamer …'],
  [1.1, 'Normales Tempo'],
  [1.4, 'Schneller!'],
  [9, 'TURBO!'],
];

/** Camera lead for a mode and speed: flying modes look further ahead, and so does a faster run. */
function leadFor(run: RunState): number {
  const flying = run.mode === 'jet' || run.mode === 'arrow' || run.mode === 'flap';
  return (flying ? JET_LEAD : 0) + (run.speedMul - 1) * 90;
}

/** Pieces of a broken drum wall (world coordinates). */
interface Shard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  size: number;
  color: string;
}

/** One level of Beat Rush: runs attempt after attempt until the level is done. */
export class BeatScene implements Scene {
  private readonly app: AppContext;
  private readonly level: Level;
  private readonly practice: boolean;
  private readonly particles = new Particles();
  /** Fireworks after a completed level: drawn above the dimmed level, below the result panel. */
  private readonly fireworks = new Particles();
  private readonly roofZones: RoofZone[] = [];
  private run: RunState = newRun();
  private state: State = 'play';
  private timer = 0;
  private t = 0;
  private attempts = 0;
  private camX = -BEAT.screenX;
  private camY = 0;
  private rot = 0;
  private stretch = 0;
  private shake = 0;
  private flash = 0;
  private flashColor = '255,255,255';
  private keyHeld = false;
  private pointerHeld = false;
  /** Presses not yet handed to the simulation (one per step, so fast drumming is never lost). */
  private pressQueued = 0;
  /** Wing position for drawing (1 right after a wing beat). */
  private wing = 0;
  /** Arrow zigzag trail (world points) and the drum wall pieces. */
  private zigzag: { x: number; y: number }[] = [];
  private shards: Shard[] = [];
  /** Hints already shown in this level (once per visit, also in practice mode). */
  private readonly hinted = new Set<string>();
  /** Little punch of the drum wall counter on every tap. */
  private tapPunch = 0;
  private goFlash = 0;
  private trailTimer = 0;
  private waves: Wave[] = [];
  private popups: Popup[] = [];
  private toast: { text: string; age: number } | null = null;
  private reward: AttemptReward | null = null;
  private newCoins = 0;
  private bestAtStart = 0;
  private checkpoints: Checkpoint[] = [];
  private sinceCheckpoint = 0;
  private respawnAt = 0;
  private exitX = 0;
  private exitY = 0;
  private readonly backdrop: Backdrop;
  /** Recent player centers (world), for the light trail. */
  private trail: { x: number; y: number }[] = [];
  private flashes: Flash[] = [];
  private rockets: Rocket[] = [];
  private rocketTimer = 0;
  /** Practice mode: the verified route through the jet parts, shown as a faint dotted line. */
  private readonly guide: { x: number; y: number }[] = [];
  private lead = 0;

  constructor(app: AppContext, n: number, practice = false) {
    this.app = app;
    this.level = getLevel(n);
    this.practice = practice;
    let roof: number | null = null;
    let from = 0;
    for (const o of this.level.data.objects) {
      if (o.kind !== 'portal' || o.roof === undefined) continue;
      if (roof !== null) this.roofZones.push({ x0: from, x1: o.x, roof });
      roof = o.roof;
      from = o.x;
    }
    if (roof !== null) this.roofZones.push({ x0: from, x1: this.level.data.length + W, roof });
    this.backdrop = getBackdrop(this.level.spec.scenery, this.level.spec.palette);
    if (practice) {
      app.audio.playMusic(this.level.spec.track);
      this.buildGuide();
    }
    this.startAttempt();
  }

  private get n(): number {
    return this.level.spec.n;
  }

  private buildGuide(): void {
    const s = newRun();
    const player = new SpanPlayer(this.level.basic, this.level.spec.bpm);
    let k = 0;
    while (!s.dead && !s.finished && s.time < 300) {
      stepRun(this.level.data, s, player.input(s.time));
      if ((s.mode === 'jet' || s.mode === 'arrow' || s.mode === 'flap') && k++ % 3 === 0) this.guide.push({ x: s.x, y: s.y + S / 2 });
    }
  }

  private get save() {
    return this.app.save.beat;
  }

  private get skinId(): string {
    return this.save.selected;
  }

  // ------------------------------------------------------------ attempts

  private startAttempt(): void {
    const cp = this.practice ? this.checkpoints[this.checkpoints.length - 1] : undefined;
    this.run = cp ? cloneRun(cp.run) : newRun();
    this.state = 'play';
    this.timer = 0;
    this.attempts += 1;
    this.rot = 0;
    this.stretch = 0;
    this.sinceCheckpoint = 0;
    this.respawnAt = this.run.time;
    this.newCoins = 0;
    this.reward = null;
    this.bestAtStart = this.save.progress[levelKey(this.n)] ?? 0;
    this.trail = [];
    this.rockets = [];
    this.lead = leadFor(this.run);
    this.camX = this.run.x - BEAT.screenX + this.lead;
    this.zigzag = [];
    this.shards = [];
    this.goFlash = 0;
    if (!this.practice) this.app.audio.restartMusic(this.level.spec.track);
  }

  private get holding(): boolean {
    return this.keyHeld || this.pointerHeld;
  }

  private press(): void {
    if (this.state === 'play') this.pressQueued = Math.min(3, this.pressQueued + 1);
    else if (this.state === 'done' && this.timer > 1.2) this.restartLevel();
  }

  private restartLevel(): void {
    this.checkpoints = [];
    this.attempts = 0;
    this.particles.clear();
    this.fireworks.clear();
    this.startAttempt();
  }

  onAction(): void {
    this.keyHeld = true;
    this.press();
  }

  onRelease(): void {
    this.keyHeld = false;
  }

  onPointerDown(x: number, y: number): void {
    if (clickButtons(this.buttons(), x, y, this.app.audio)) return;
    this.pointerHeld = true;
    this.press();
  }

  onPointerUp(): void {
    this.pointerHeld = false;
  }

  onBack(): void {
    if (this.state === 'play' && !this.practice) this.saveAttempt();
    this.app.audio.playMusic(null);
    this.app.setScene(new BeatHubScene(this.app));
  }

  private buttons(): Button[] {
    const list: Button[] = [backButton(() => this.onBack())];
    if (this.state === 'done' && this.timer > 1.2) {
      const next = LEVELS[this.n];
      const canNext = next && isUnlocked(this.save.progress, next.n);
      if (canNext) {
        list.push({
          x: 75,
          y: 486,
          w: 300,
          h: 66,
          label: `Weiter: ${next.name}`,
          size: 22,
          color: '#ff6bcf',
          onClick: () => this.app.setScene(new BeatScene(this.app, next.n, this.practice)),
        });
      }
      list.push(
        {
          x: 75,
          y: canNext ? 566 : 500,
          w: 300,
          h: 62,
          label: 'Nochmal',
          sub: this.app.isTouch ? undefined : 'Leertaste',
          size: canNext ? 24 : 28,
          color: '#ffcc33',
          onClick: () => this.restartLevel(),
        },
        {
          x: 75,
          y: canNext ? 640 : 580,
          w: 300,
          h: 48,
          label: 'Menü',
          size: 22,
          color: '#8f86c9',
          onClick: () => this.onBack(),
        },
      );
    }
    return list;
  }

  // ------------------------------------------------------------ results

  /** Saves the best percent of this attempt (normal mode only). */
  private saveAttempt(): void {
    if (this.practice) return;
    const percent = this.run.finished ? 100 : progressPercent(this.run.x, this.level.data.length);
    this.reward = recordAttempt(this.save, this.n, percent, LEVELS.length);
    for (const mark of this.run.finished ? [] : this.reward.milestones) {
      this.popups.push({ text: `${mark} % geschafft! +2`, x: W / 2, y: 150, age: 0, color: '#ffb8ea' });
    }
    this.app.persist();
  }

  private die(cause?: 'gate'): void {
    if (cause === 'gate') this.popups.push({ text: 'Zu langsam! Schneller trommeln!', x: W / 2, y: 330, age: 0, color: '#ffcc66' });
    this.state = 'dead';
    this.timer = 0;
    this.shake = 0.5;
    this.flash = 0.6;
    this.flashColor = '255,255,255';
    this.app.audio.sfx('crash');
    if (!this.practice) this.app.audio.stopMusic();
    const skin = findSkin(this.skinId);
    const p = this.playerScreen();
    this.waves.push({ x: this.run.x, y: this.run.y + S / 2, age: 0, color: skin.color, size: 90 });
    this.waves.push({ x: this.run.x, y: this.run.y + S / 2, age: -0.08, color: '#ffffff', size: 140 });
    this.flashes.push({ x: this.run.x, y: this.run.y + S / 2, age: 0, life: 0.35, size: 70, color: skin.color });
    this.particles.burst(p.x, p.y, 34, (i) => ({
      vx: rand(-380, 380),
      vy: rand(-420, 200),
      gravity: 900,
      drag: 1.2,
      life: rand(0.5, 1.1),
      size: rand(3, 7),
      color: i % 3 === 0 ? '#ffffff' : i % 2 ? skin.color : skin.color2,
      shape: i % 2 ? 'shard' : 'square',
      spin: rand(-12, 12),
    }));
    if (this.practice) {
      // a checkpoint that kills right away is useless: drop it
      if (this.run.time - this.respawnAt < 0.6 && this.checkpoints.length > 0) this.checkpoints.pop();
    } else {
      this.saveAttempt();
      const percent = progressPercent(this.run.x, this.level.data.length);
      if (percent > this.bestAtStart && this.bestAtStart > 0) {
        this.popups.push({ text: `Neuer Rekord: ${percent} %`, x: W / 2, y: 190, age: 0, color: '#7cffb2' });
      }
    }
  }

  private complete(): void {
    this.state = 'done';
    this.timer = 0;
    this.exitX = this.run.x;
    this.exitY = this.run.y;
    this.app.audio.sfx('win');
    this.flash = 0.5;
    this.flashColor = '255,230,250';
    if (!this.practice) {
      this.saveAttempt();
      if (this.reward?.unlocked) {
        this.toast = { text: `🔓 ${LEVELS[this.reward.unlocked - 1].name} ist frei!`, age: 0 };
        this.app.audio.sfx('unlock');
      }
    }
    const pal = this.level.spec.palette;
    this.rocketTimer = 0;
    for (let i = 0; i < 70; i++) {
      this.particles.emit({
        x: rand(0, W),
        y: rand(-40, 0),
        vx: rand(-60, 60),
        vy: rand(80, 260),
        gravity: 120,
        life: rand(1.6, 3),
        size: rand(3, 6),
        color: [pal.accent, pal.line, '#ffffff', '#ff6bcf'][i % 4],
        shape: i % 2 ? 'square' : 'spark',
        spin: rand(-8, 8),
        glow: i % 3 === 0,
        shrink: false,
      });
    }
  }

  private onEvent(e: RunEvent): void {
    const skin = findSkin(this.skinId);
    const p = this.playerScreen();
    const view = this.view();
    switch (e.type) {
      case 'jump':
        this.app.audio.sfx('jump');
        this.stretch = 1;
        this.particles.burst(p.x, p.y + (S / 2) * this.run.grav, 6, () => ({
          vx: rand(-140, -20),
          vy: rand(-60, 60),
          life: rand(0.2, 0.4),
          size: rand(2, 3.5),
          color: skin.color2,
          shape: 'square',
          glow: true,
        }));
        break;
      case 'land':
        if (e.speed > 120) {
          this.stretch = -0.7;
          this.flashes.push({ x: this.run.x, y: this.run.grav === 1 ? this.run.y : this.run.y + S, age: 0, life: 0.18, size: 16, color: this.level.spec.palette.line });
          this.particles.burst(p.x, p.y + (S / 2) * this.run.grav, 8, (i) => ({
            vx: (i % 2 ? 1 : -1) * rand(40, 160),
            vy: rand(-80, -10) * this.run.grav,
            life: rand(0.25, 0.45),
            size: rand(1.5, 3),
            color: this.level.spec.palette.line,
            shape: 'circle',
            glow: true,
          }));
        }
        break;
      case 'pad':
      case 'ring':
        this.app.audio.sfx('orb', e.type === 'pad' ? 3 : 0);
        this.stretch = 1;
        this.waves.push({ x: e.x, y: e.y, age: 0, color: '#ffe14d', size: 46 });
        this.flashes.push({ x: e.x, y: e.y, age: 0, life: 0.25, size: 30, color: '#ffe14d' });
        this.particles.burst(sx(view, e.x), sy(view, e.y), 14, () => ({
          vx: rand(-160, 160),
          vy: rand(-200, 120),
          drag: 3,
          life: rand(0.3, 0.6),
          size: rand(2, 3.5),
          color: '#ffe14d',
          shape: 'spark',
          glow: true,
          spin: rand(-6, 6),
        }));
        break;
      case 'portal': {
        this.app.audio.sfx(e.portal.speed !== undefined && !e.portal.mode ? 'whoosh' : 'portal');
        const hintText = e.portal.mode ? MODE_HINTS[e.portal.mode] : undefined;
        if (e.portal.mode && hintText && (e.portal.mode !== 'jet' || (this.attempts <= 2 && !this.practice))) this.hint(e.portal.mode, hintText);
        if (e.portal.speed !== undefined) {
          const name = SPEED_NAMES.find(([limit]) => (e.portal.speed ?? 1) < limit)?.[1] ?? '';
          this.popups.push({ text: name, x: W / 2, y: 200, age: 0, color: portalColor(e.portal) });
        }
        const color = portalColor(e.portal);
        this.flash = 0.25;
        this.flashColor = '255,255,255';
        this.waves.push({ x: e.portal.x, y: e.portal.y, age: 0, color, size: 80 });
        this.flashes.push({ x: e.portal.x, y: e.portal.y, age: 0, life: 0.3, size: 60, color });
        this.particles.burst(p.x, p.y, 18, () => ({
          vx: rand(-220, 220),
          vy: rand(-220, 220),
          drag: 2.5,
          life: rand(0.35, 0.7),
          size: rand(2, 4),
          color,
          shape: 'spark',
          glow: true,
          spin: rand(-6, 6),
        }));
        break;
      }
      case 'coin': {
        const fresh = !this.practice && collectSecretCoin(this.save, this.n, e.index);
        if (fresh) {
          this.newCoins += 1;
          this.app.persist();
          this.popups.push({ text: '+5', x: sx(view, e.x), y: sy(view, e.y), age: 0, color: '#ffb8ea' });
        }
        this.app.audio.sfx('coin');
        this.flashes.push({ x: e.x, y: e.y, age: 0, life: 0.3, size: 34, color: '#ff6bcf' });
        this.particles.burst(sx(view, e.x), sy(view, e.y), 18, () => ({
          vx: rand(-200, 200),
          vy: rand(-200, 200),
          drag: 3,
          life: rand(0.35, 0.7),
          size: rand(2, 4),
          color: Math.random() < 0.5 ? '#ff6bcf' : '#ffffff',
          shape: 'spark',
          glow: true,
          spin: rand(-6, 6),
        }));
        break;
      }
      case 'flip':
        this.app.audio.sfx('jump', 2);
        this.stretch = 0.8;
        this.waves.push({ x: this.run.x, y: this.run.y + S / 2, age: 0, color: '#ff4d5e', size: 30 });
        break;
      case 'flap':
        this.app.audio.sfx('flap');
        this.wing = 1;
        this.particles.burst(p.x - 6, p.y + 6, 4, () => ({
          vx: rand(-120, -30),
          vy: rand(20, 90),
          life: rand(0.25, 0.45),
          size: rand(2, 3.5),
          color: '#ffffff',
          shape: 'circle',
          glow: true,
        }));
        break;
      case 'gate':
        this.app.audio.sfx('tackle');
        this.shake = 0.15;
        this.hint('gate', 'Tippe so schnell du kannst!');
        break;
      case 'gateTap': {
        this.app.audio.sfx('hit', Math.min(12, Math.floor((e.taps / e.need) * 12)));
        this.tapPunch = 1;
        this.shake = Math.max(this.shake, 0.06);
        const gate = this.currentGate();
        if (gate) {
          const x = sx(view, gate.x);
          this.particles.burst(x, p.y + rand(-50, 30), 3, () => ({
            vx: rand(-160, -20),
            vy: rand(-160, 40),
            gravity: 600,
            life: rand(0.25, 0.5),
            size: rand(2, 4),
            color: Math.random() < 0.5 ? '#f3e2c0' : this.level.spec.palette.accent,
            shape: 'square',
            spin: rand(-10, 10),
          }));
        }
        break;
      }
      case 'gateBreak':
        this.breakGate(e.gate);
        break;
      case 'gateGo':
        this.goFlash = 1;
        this.popups.push({ text: 'LOS!', x: BEAT.screenX + 90, y: 380, age: 0, color: '#ffffff' });
        break;
      case 'death':
        this.die(e.cause);
        break;
      case 'finish':
        this.complete();
        break;
    }
  }

  /** Shows a hint the first three attempts in a level (every mode and thing has its own). */
  private hint(key: string, text: string): void {
    const seen = this.attempts <= 3 || !this.hinted.has(key);
    if (!seen) return;
    this.hinted.add(key);
    this.toast = { text, age: 0 };
  }

  private currentGate(): GateObj | null {
    const g = this.run.gate;
    if (!g) return null;
    const o = this.level.data.objects[g.index];
    return o.kind === 'gate' ? o : null;
  }

  /** The drum wall bursts into pieces. */
  private breakGate(gate: GateObj): void {
    this.app.audio.sfx('smash');
    this.app.audio.sfx('boom');
    this.shake = 0.35;
    this.flash = 0.45;
    this.flashColor = '255,236,200';
    const pal = this.level.spec.palette;
    for (let i = 0; i < 26; i++) {
      this.shards.push({
        x: gate.x + rand(0, GATE_W),
        y: gate.y + rand(0, GATE_H),
        vx: rand(120, 520),
        vy: rand(-80, 420),
        rot: rand(0, 6),
        spin: rand(-12, 12),
        size: rand(6, 16),
        color: ['#f3e2c0', '#a8683a', '#ffd45e', pal.accent][i % 4],
      });
    }
    this.waves.push({ x: gate.x + GATE_W / 2, y: gate.y + GATE_H / 2, age: 0, color: pal.accent, size: 160 });
    this.flashes.push({ x: gate.x + GATE_W / 2, y: gate.y + GATE_H / 2, age: 0, life: 0.4, size: 120, color: '#ffffff' });
    const view = this.view();
    this.particles.burst(sx(view, gate.x + GATE_W / 2), sy(view, gate.y + GATE_H / 2), 40, (i) => ({
      vx: rand(0, 520),
      vy: rand(-380, 260),
      gravity: 700,
      drag: 1,
      life: rand(0.5, 1),
      size: rand(2, 5),
      color: i % 3 ? pal.accent : '#ffffff',
      shape: i % 2 ? 'spark' : 'square',
      glow: i % 2 === 0,
      spin: rand(-8, 8),
    }));
  }

  // ------------------------------------------------------------ update

  update(dt: number): void {
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.stretch += (0 - this.stretch) * Math.min(1, dt * 12);
    this.particles.update(dt);
    this.fireworks.update(dt);
    for (const w of this.waves) w.age += dt;
    this.waves = this.waves.filter((w) => w.age < 0.6);
    for (const f of this.flashes) f.age += dt;
    this.flashes = this.flashes.filter((f) => f.age < f.life);
    this.updateRockets(dt);
    this.wing = Math.max(0, this.wing - dt * 4);
    this.tapPunch = Math.max(0, this.tapPunch - dt * 8);
    this.goFlash = Math.max(0, this.goFlash - dt * 2.5);
    for (const sh of this.shards) {
      sh.vy -= 1400 * dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.rot += sh.spin * dt;
    }
    this.shards = this.shards.filter((sh) => sh.y > -200);
    for (const p of this.popups) p.age += dt;
    this.popups = this.popups.filter((p) => p.age < 1.4);
    if (this.toast) {
      this.toast.age += dt;
      if (this.toast.age > 3) this.toast = null;
    }

    switch (this.state) {
      case 'play':
        this.updatePlay(dt);
        break;
      case 'dead':
        this.timer += dt;
        if (this.timer > (this.practice ? BEAT.practiceRestartDelay : BEAT.restartDelay)) this.startAttempt();
        break;
      case 'done':
        this.timer += dt;
        this.rocketTimer -= dt;
        if (this.rocketTimer <= 0 && this.timer < 6) {
          this.rocketTimer = this.timer < 1.5 ? 0.22 : 0.55;
          const pal = this.level.spec.palette;
          // first a few in the middle, then along the sides around the result panel
          const side = Math.random() < 0.5 ? -1 : 1;
          const early = this.timer < 1;
          this.rockets.push({
            x: early ? rand(80, W - 80) : W / 2 + side * rand(170, 210),
            y: H - 80,
            vx: early ? rand(-40, 40) : side * rand(0, 30),
            vy: rand(-760, -620),
            fuse: rand(0.7, 0.95),
            color: [pal.accent, pal.line, '#ff6bcf', '#ffffff', '#7cffb2'][Math.floor(rand(0, 5))],
          });
        }
        this.exitX += this.level.data.speed * dt * 1.4;
        this.exitY += 160 * dt;
        this.rot += dt * 8;
        break;
    }
  }

  private updateRockets(dt: number): void {
    for (const r of this.rockets) {
      r.fuse -= dt;
      r.vy += 500 * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      if (this.fireworks.count < 500 && Math.random() < 0.7) {
        this.fireworks.emit({ x: r.x, y: r.y, vx: rand(-20, 20), vy: rand(20, 60), life: 0.35, size: rand(1.5, 2.5), color: '#ffe9b0', glow: true });
      }
      if (r.fuse <= 0) {
        const n = 44;
        this.app.audio.sfx('orb', 6);
        this.fireworks.burst(r.x, r.y, n, (i) => {
          const a = (i / n) * Math.PI * 2;
          const sp = rand(150, 260);
          return {
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            gravity: 160,
            drag: 1.6,
            life: rand(0.8, 1.3),
            size: rand(2, 3.2),
            color: i % 4 === 0 ? '#ffffff' : r.color,
            shape: i % 3 === 0 ? 'spark' : 'circle',
            glow: true,
            spin: rand(-6, 6),
          };
        });
        this.flashes.push({ x: r.x + this.camX, y: BEAT.groundScreenY + this.camY - r.y, age: 0, life: 0.3, size: 50, color: r.color });
      }
    }
    this.rockets = this.rockets.filter((r) => r.fuse > 0);
  }

  private updatePlay(dt: number): void {
    const run = this.run;
    const input = { hold: this.holding, press: this.pressQueued > 0 };
    this.pressQueued = Math.max(0, this.pressQueued - 1);

    // stay in time with the music: nudge the position a little (never jumps)
    if (!this.practice && !run.gate) {
      const mt = this.app.audio.musicTime();
      if (mt !== null && mt > 0.25) {
        const err = expectedX(run, this.level.data, mt) - run.x;
        if (Math.abs(err) > 4 && Math.abs(err) < 240) run.shift += clamp(err * 0.05, -1.2, 1.2);
      }
    }

    const prevMode = run.mode;
    const events = stepRun(this.level.data, run, input, dt);
    const g = run.grav;
    if (run.mode !== prevMode) this.rot = run.mode === 'cube' ? Math.round(this.rot / (Math.PI / 2)) * (Math.PI / 2) : 0;
    if (run.gate) {
      // standing at the drum wall: settle upright
      this.rot += (Math.round(this.rot / (Math.PI / 2)) * (Math.PI / 2) - this.rot) * Math.min(1, dt * 20);
    } else if (run.mode === 'cube') {
      if (run.onGround) {
        const target = Math.round(this.rot / (Math.PI / 2)) * (Math.PI / 2);
        this.rot += (target - this.rot) * Math.min(1, dt * 20);
      } else {
        this.rot += (BEAT.turnPerJump / AIR_TIME) * dt * g;
      }
    } else if (run.mode === 'ball') {
      // rolls along its surface
      this.rot += ((this.level.data.speed * run.speedMul) / (S / 2)) * dt * g;
    } else if (run.mode === 'arrow') {
      const target = -Math.atan2(run.vy, this.level.data.speed * run.speedMul);
      this.rot += (target - this.rot) * Math.min(1, dt * 30);
    } else {
      const target = -Math.atan2(run.vy, this.level.data.speed * run.speedMul) * 0.8;
      this.rot += (target - this.rot) * Math.min(1, dt * 14);
    }
    for (const e of events) this.onEvent(e);
    if (this.state !== 'play') return;

    // camera: looks a bit further ahead while flying and when fast
    this.lead += (leadFor(run) - this.lead) * Math.min(1, dt * 3);
    this.camX = run.x - BEAT.screenX + this.lead;
    this.trail.push({ x: run.x, y: run.y + S / 2 });
    if (this.trail.length > 26) this.trail.shift();
    if (run.mode === 'arrow') {
      const last = this.zigzag[this.zigzag.length - 1];
      if (!last || run.x - last.x > 3) this.zigzag.push({ x: run.x, y: run.y + S / 2 });
      while (this.zigzag.length > 0 && run.x - this.zigzag[0].x > 380) this.zigzag.shift();
    } else if (this.zigzag.length) {
      this.zigzag.shift();
    }
    const targetY = run.roof !== null ? Math.max(0, run.roof - 360) : Math.max(0, run.y - BEAT.cameraFollowAbove);
    this.camY += (targetY - this.camY) * Math.min(1, dt * 4);

    // trail
    this.trailTimer -= dt;
    const skin = findSkin(this.skinId);
    if (this.trailTimer <= 0) {
      const p = this.playerScreen();
      if (run.gate || run.mode === 'arrow') {
        this.trailTimer = 0.05;
      } else if (run.mode === 'jet') {
        this.trailTimer = 0.016;
        const back = Math.cos(this.rot) * S * 0.7;
        const ex = p.x - back;
        const ey = p.y + Math.sin(this.rot) * S * 0.7 * (run.grav === -1 ? -1 : 1) + 3 * run.grav;
        const hot = this.holding;
        this.particles.emit({
          x: ex,
          y: ey + rand(-2, 2),
          vx: -this.level.data.speed * 0.5 + rand(-40, 0),
          vy: rand(-20, 20) + (hot ? 90 : 30) * run.grav,
          life: hot ? 0.32 : 0.22,
          size: hot ? rand(3.5, 5.5) : rand(2, 3.5),
          color: hot ? (Math.random() < 0.4 ? '#ffffff' : skin.color2) : skin.color,
          shape: 'circle',
          glow: true,
        });
        if (Math.random() < 0.35) {
          this.particles.emit({
            x: ex - 6,
            y: ey,
            vx: -this.level.data.speed * 0.35 + rand(-20, 20),
            vy: rand(-20, 20),
            life: 0.6,
            size: rand(4, 7),
            color: 'rgba(200,200,220,0.25)',
            shape: 'circle',
            shrink: false,
          });
        }
      } else if (run.onGround) {
        this.trailTimer = 0.05;
        this.particles.emit({
          x: p.x - S / 2,
          y: p.y + (S / 2) * g,
          vx: rand(-120, -40),
          vy: rand(-40, -5) * g,
          life: 0.3,
          size: rand(1.5, 2.5),
          color: this.level.spec.palette.line,
          shape: 'square',
          glow: true,
        });
      } else {
        this.trailTimer = 0.02;
        this.particles.emit({
          x: p.x + rand(-6, 6),
          y: p.y + rand(-6, 6),
          vx: -this.level.data.speed * 0.3,
          life: 0.22,
          size: rand(1.5, 3),
          color: skin.color2,
          shape: 'circle',
          glow: true,
        });
      }
    }

    // practice: checkpoints every few seconds in a calm moment
    if (this.practice) {
      this.sinceCheckpoint += dt;
      const calm = run.mode === 'jet' || run.mode === 'arrow' || run.mode === 'flap' || run.onGround;
      if (this.sinceCheckpoint >= BEAT.checkpointEvery && calm && !run.gate) {
        this.sinceCheckpoint = 0;
        this.checkpoints.push({ run: cloneRun(run) });
      }
    }
  }

  // ------------------------------------------------------------ drawing

  private view(): View {
    return { camX: this.camX, camY: this.camY, groundY: BEAT.groundScreenY };
  }

  private playerScreen(): { x: number; y: number } {
    const v = this.view();
    if (this.state === 'done') return { x: sx(v, this.exitX), y: sy(v, this.exitY + S / 2) };
    return { x: sx(v, this.run.x), y: sy(v, this.run.y + S / 2) };
  }

  render(ctx: CanvasRenderingContext2D): void {
    const pal = this.level.spec.palette;
    const v = this.view();
    const beat = beatAt(this.run.time, this.level.spec.bpm);
    const pulse = Math.exp(-mod(beat, 1) * 5);
    ctx.save();
    if (this.shake > 0) {
      const s = this.shake * 16;
      ctx.translate(rand(-s, s), rand(-s, s));
    }
    this.backdrop.back(ctx, v, this.t, beat);
    for (const z of this.roofZones) drawRoof(ctx, pal, v, sx(v, z.x0), sx(v, z.x1), z.roof, beat);
    drawGround(ctx, pal, v, beat, this.level.spec.scenery);
    this.drawAttemptText(ctx, v);
    this.drawGuide(ctx, v);
    this.drawObjects(ctx, v, pulse);
    drawFinish(ctx, pal, sx(v, this.level.data.length), sy(v, 0), this.t);
    this.drawCheckpoints(ctx, v);

    for (const w of this.waves) {
      if (w.age < 0) continue;
      const k = w.age / 0.6;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = w.color;
      ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(sx(v, w.x), sy(v, w.y), 8 + k * w.size, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    this.drawTrail(ctx, v);
    this.drawZigzag(ctx, v);
    this.drawShards(ctx, v);
    this.particles.render(ctx);
    for (const f of this.flashes) drawFlash(ctx, sx(v, f.x), sy(v, f.y), f.size, f.color, f.age / f.life);
    this.drawPlayer(ctx, pulse);
    this.backdrop.front(ctx, v, this.t, beat);
    for (const p of this.popups) {
      drawText(ctx, p.text, p.x, p.y - p.age * 40, {
        size: 24,
        color: p.color,
        outline: 'rgba(0,0,0,0.5)',
        alpha: 1 - smoothstep(0.9, 1.4, p.age),
      });
    }
    ctx.restore();

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(${this.flashColor},${this.flash * 0.5})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (this.goFlash > 0) glow(ctx, BEAT.screenX, BEAT.groundScreenY - 40, 160 + (1 - this.goFlash) * 200, this.level.spec.palette.accent, this.goFlash * 0.5);
    this.drawHud(ctx);
    if (this.state === 'done') this.drawComplete(ctx);
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  private drawAttemptText(ctx: CanvasRenderingContext2D, v: View): void {
    const x = sx(v, 200);
    if (x < -200 || x > W + 200) return;
    drawText(ctx, this.practice ? 'Übungsmodus' : `Versuch ${this.attempts}`, x, sy(v, 200), {
      size: 38,
      weight: 900,
      color: '#ffffff',
      alpha: 0.9,
      outline: 'rgba(0,0,0,0.35)',
      outlineWidth: 8,
    });
  }

  private drawObjects(ctx: CanvasRenderingContext2D, v: View, pulse: number): void {
    const pal = this.level.spec.palette;
    const left = v.camX - 80;
    const right = v.camX + W + 80;
    const objects = this.level.data.objects;
    const near = objectsNear(this.level.data, left, right);
    this.drawSlopeWalls(ctx, v, near, left, right, pulse);
    // blocks first, then everything else on top
    for (let pass = 0; pass < 2; pass++) {
      for (const i of near) {
        const o = objects[i];
        const [l, r] = objectSpan(o);
        if (r < left || l > right) continue;
        if ((o.kind === 'block') !== (pass === 0)) continue;
        switch (o.kind) {
          case 'block':
            if (o.wall) break;
            drawBlock(ctx, pal, sx(v, o.x), sy(v, o.y + o.h), o.w, o.h, pulse);
            break;
          case 'spike':
            drawSpike(ctx, pal, sx(v, o.x), sy(v, o.y), o.dir, o.size, pulse);
            break;
          case 'saw':
            drawSaw(ctx, pal, sx(v, o.x), sy(v, o.y), o.r, this.t);
            break;
          case 'pad':
            drawPad(ctx, sx(v, o.x), sy(v, o.y), o.dir, this.t, this.run.used.includes(i));
            break;
          case 'ring':
            drawRing(ctx, sx(v, o.x), sy(v, o.y), this.t, this.run.used.includes(i), pulse);
            break;
          case 'portal':
            drawPortal(ctx, o, sx(v, o.x), sy(v, o.y), S * 3, this.t);
            break;
          case 'coin':
            if (this.run.coins.includes(o.index)) break;
            drawSecretCoin(ctx, sx(v, o.x), sy(v, o.y), this.t, this.practice || !!this.save.progress[coinKey(this.n, o.index)]);
            break;
          case 'gate': {
            const g = this.run.gate;
            const here = g?.index === i;
            if (this.run.used.includes(i) || (here && g.broke >= 0)) break;
            drawGate(ctx, pal, sx(v, o.x), sy(v, o.y), here ? g.taps / o.taps : 0, this.t, pulse, here, this.tapPunch);
            break;
          }
        }
      }
    }
  }

  /**
   * Corridor walls of the arrow parts: neighbouring wall blocks become one sloped shape. Every
   * corner point takes the higher of the two blocks next to it, so the slope covers all blocks.
   */
  private drawSlopeWalls(ctx: CanvasRenderingContext2D, v: View, near: number[], left: number, right: number, pulse: number): void {
    const objects = this.level.data.objects;
    const walls: BlockObj[] = [];
    for (const i of near) {
      const o = objects[i];
      if (o.kind === 'block' && o.wall && o.x + o.w >= left - 40 && o.x <= right + 40) walls.push(o);
    }
    if (!walls.length) return;
    walls.sort((a, b) => a.wall! - b.wall! || a.x - b.x);
    let group: BlockObj[] = [];
    const flush = () => {
      if (!group.length) return;
      const dir = group[0].wall!;
      const baseY = dir === 1 ? group[0].y : group[0].y + group[0].h;
      const height = (o: BlockObj) => o.h;
      const pts: [number, number][] = [];
      const edge = (h: number) => (dir === 1 ? baseY + h : baseY - h);
      pts.push([sx(v, group[0].x), sy(v, edge(height(group[0])))]);
      for (let k = 0; k < group.length; k++) {
        const o = group[k];
        const next = group[k + 1];
        const h = next ? Math.max(height(o), height(next)) : height(o);
        // the flat middle of a wide block stays flat
        if (o.w > S * 0.75) {
          if (k > 0) pts.push([sx(v, o.x + S * 0.25), sy(v, edge(height(o)))]);
          pts.push([sx(v, o.x + o.w - S * 0.25), sy(v, edge(height(o)))]);
        }
        pts.push([sx(v, o.x + o.w), sy(v, edge(h))]);
      }
      drawSlopeWall(ctx, this.level.spec.palette, pts, sy(v, baseY), pulse);
      group = [];
    };
    for (const o of walls) {
      const last = group[group.length - 1];
      if (last && (last.wall !== o.wall || Math.abs(last.x + last.w - o.x) > 0.5)) flush();
      group.push(o);
    }
    flush();
  }

  /** Practice mode: faint dots along a safe route through the flying parts (only ahead of the player). */
  private drawGuide(ctx: CanvasRenderingContext2D, v: View): void {
    if (!this.guide.length || this.state === 'done') return;
    const x0 = Math.max(v.camX, this.run.x + S);
    const x1 = v.camX + W + 20;
    ctx.save();
    let k = 0;
    for (const g of this.guide) {
      if (g.x < x0 || g.x > x1 || k++ % 2) continue;
      const fade = Math.min(1, (g.x - this.run.x - S) / 60);
      ctx.globalAlpha = 0.75 * fade;
      drawCircle(ctx, sx(v, g.x), sy(v, g.y), 3, 'rgba(124,255,178,0.45)');
      drawCircle(ctx, sx(v, g.x), sy(v, g.y), 1.5, '#eafff3');
    }
    ctx.restore();
  }

  /** The arrow leaves a glowing zigzag line behind it. */
  private drawZigzag(ctx: CanvasRenderingContext2D, v: View): void {
    const n = this.zigzag.length;
    if (n < 2 || this.state === 'done') return;
    const skin = findSkin(this.skinId);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const head = this.zigzag[n - 1].x;
    for (const [width, color, alpha] of [
      [14, skin.color, 0.22],
      [7, skin.color2, 0.55],
      [2.5, '#ffffff', 0.9],
    ] as const) {
      ctx.lineWidth = width;
      // fade out towards the tail in a few pieces
      for (let part = 0; part < 4; part++) {
        ctx.strokeStyle = rgba(color, alpha * (part + 1) * 0.25);
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < n; i++) {
          const p = this.zigzag[i];
          const k = 1 - (head - p.x) / 380;
          if (k < part * 0.25 - 0.02 || k > (part + 1) * 0.25 + 0.02) continue;
          if (!started) ctx.moveTo(sx(v, p.x), sy(v, p.y));
          else ctx.lineTo(sx(v, p.x), sy(v, p.y));
          started = true;
        }
        if (this.state === 'play' && part === 3 && this.run.mode === 'arrow') ctx.lineTo(sx(v, this.run.x), sy(v, this.run.y + S / 2));
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Pieces of a smashed drum wall. */
  private drawShards(ctx: CanvasRenderingContext2D, v: View): void {
    for (const sh of this.shards) {
      ctx.save();
      ctx.translate(sx(v, sh.x), sy(v, sh.y));
      ctx.rotate(sh.rot);
      fillRoundRect(ctx, -sh.size / 2, -sh.size / 3, sh.size, (sh.size * 2) / 3, 2, sh.color);
      ctx.restore();
    }
  }

  /** Glowing ribbon behind the player. */
  private drawTrail(ctx: CanvasRenderingContext2D, v: View): void {
    const n = this.trail.length;
    if (n < 3 || this.state !== 'play' || this.run.mode === 'arrow' || this.run.gate) return;
    const skin = findSkin(this.skinId);
    const jet = this.run.mode === 'jet';
    const width = jet ? 9 : 7;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      const top: [number, number][] = [];
      const bottom: [number, number][] = [];
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        const w = (pass === 0 ? width : width * 0.35) * k;
        const p = this.trail[i];
        top.push([sx(v, p.x) - (jet ? 10 : 0) * k, sy(v, p.y) - w]);
        bottom.push([sx(v, p.x) - (jet ? 10 : 0) * k, sy(v, p.y) + w]);
      }
      top.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      for (let i = bottom.length - 1; i >= 0; i--) ctx.lineTo(bottom[i][0], bottom[i][1]);
      ctx.closePath();
      const g = ctx.createLinearGradient(top[0][0], 0, top[n - 1][0], 0);
      const col = pass === 0 ? (jet ? skin.color2 : skin.color) : '#ffffff';
      g.addColorStop(0, rgba(col, 0));
      g.addColorStop(1, rgba(col, pass === 0 ? 0.45 : 0.6));
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.restore();
  }

  private drawCheckpoints(ctx: CanvasRenderingContext2D, v: View): void {
    for (const cp of this.checkpoints) {
      const x = sx(v, cp.run.x);
      if (x < -20 || x > W + 20) continue;
      const y = sy(v, cp.run.y + S / 2);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      fillRoundRect(ctx, -7, -7, 14, 14, 3, 'rgba(124,255,178,0.85)');
      ctx.restore();
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, pulse: number): void {
    if (this.state === 'dead') return;
    const p = this.playerScreen();
    const skin = findSkin(this.skinId);
    glow(ctx, p.x, p.y, 50, skin.color, 0.3 + pulse * 0.2);
    ctx.save();
    ctx.translate(p.x, p.y);
    if (this.run.grav === -1) ctx.scale(1, -1);
    const rot = this.run.grav === -1 ? -this.rot : this.rot;
    const mode = this.state === 'play' ? this.run.mode : 'cube';
    if (mode === 'jet') {
      drawJet(ctx, this.skinId, 0, 0, S * 1.25, rot, this.t, this.holding ? 1 : 0.3, pulse);
    } else if (mode === 'arrow') {
      drawArrowShip(ctx, this.skinId, 0, 0, S * 0.95, rot, this.t, pulse);
    } else if (mode === 'ball') {
      drawBall(ctx, this.skinId, 0, 0, S, rot, this.t, pulse);
    } else if (mode === 'flap') {
      drawWings(ctx, this.skinId, 0, 0, S * 1.05, rot, this.t, this.wing, pulse);
    } else {
      // at a drum wall the cube squashes on every tap
      const squash = this.run.gate ? -this.tapPunch * 0.5 : this.stretch;
      drawSkin(ctx, this.skinId, 0, 0, S, rot, this.t, squash, pulse);
    }
    ctx.restore();
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    const percent = this.state === 'done' ? 100 : progressPercent(this.run.x, this.level.data.length);
    const x = 86;
    const w = 268;
    const y = 30;
    fillRoundRect(ctx, x, y, w, 16, 8, 'rgba(0,0,0,0.45)');
    const best = this.practice ? 0 : (this.save.progress[levelKey(this.n)] ?? 0);
    if (best > 0) fillRoundRect(ctx, x + 2, y + 2, ((w - 4) * best) / 100, 12, 6, 'rgba(255,255,255,0.18)');
    const pal = this.level.spec.palette;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, pal.line);
    g.addColorStop(1, pal.accent);
    if (percent > 0) {
      const fw = Math.max(12, ((w - 4) * percent) / 100);
      glow(ctx, x + 2 + fw, y + 8, 22, pal.accent, 0.6);
      fillRoundRect(ctx, x + 2, y + 2, fw, 12, 6, g);
      fillRoundRect(ctx, x + 6, y + 3.5, fw - 8, 3, 1.5, 'rgba(255,255,255,0.45)');
      // a little marker at the tip
      ctx.save();
      ctx.translate(x + 2 + fw, y + 8);
      ctx.rotate(Math.PI / 4);
      fillRoundRect(ctx, -6, -6, 12, 12, 3, '#ffffff');
      fillRoundRect(ctx, -3.5, -3.5, 7, 7, 2, pal.accent);
      ctx.restore();
    }
    if (best > 0 && best < 100) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(x + 2 + ((w - 4) * best) / 100 - 1, y - 3, 2, 22);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, w, 16, 8);
    ctx.stroke();
    drawText(ctx, `${percent} %`, x + w / 2, y + 34, { size: 20, outline: 'rgba(0,0,0,0.45)', outlineWidth: 5 });
    if (this.practice) {
      drawText(ctx, 'ÜBEN', x + w / 2, y + 60, { size: 14, color: '#7cffb2', outline: 'rgba(0,0,0,0.45)', outlineWidth: 4 });
    }
    // secret coins of this level
    for (let i = 0; i < 3; i++) {
      const cx = 380 + i * 24;
      const cy = 44;
      const owned = !!this.save.progress[coinKey(this.n, i)];
      const now = this.run.coins.includes(i);
      if (owned || now) drawCoin(ctx, cx, cy, 9, 0, 'pink');
      else drawCircle(ctx, cx, cy, 9, 'rgba(255,255,255,0.15)');
    }
    this.drawGateHud(ctx);
    if (this.toast) {
      const a = Math.min(1, this.toast.age * 4) * (1 - smoothstep(2.4, 3, this.toast.age));
      // long hints are split into two lines at the "·"
      const lines = this.toast.text.split(' · ');
      lines.forEach((line, i) => {
        drawText(ctx, line, W / 2, 128 + i * 28, { size: line.length > 26 ? 19 : 22, color: '#7cffb2', outline: 'rgba(0,0,0,0.5)', alpha: a });
      });
    }
    if (this.state === 'play' && this.attempts <= 2 && this.run.time < 4) {
      const a = 1 - smoothstep(3.2, 4, this.run.time);
      drawText(ctx, this.app.isTouch ? 'Tippen = Springen' : 'Leertaste = Springen', W / 2, 690, { size: 22, alpha: a, outline: 'rgba(0,0,0,0.45)', outlineWidth: 5 });
      drawText(ctx, 'Gedrückt halten = Fliegen', W / 2, 722, { size: 17, weight: 700, alpha: a * 0.85, outline: 'rgba(0,0,0,0.45)', outlineWidth: 5 });
    }
  }

  /** At a drum wall: big tap counter and a time bar. */
  private drawGateHud(ctx: CanvasRenderingContext2D): void {
    const g = this.run.gate;
    const wall = this.currentGate();
    if (!g || !wall || this.state !== 'play') return;
    const left = Math.max(0, wall.seconds - (this.run.time - g.start));
    const done = g.broke >= 0;
    const cx = W / 2;
    const cy = 250;
    fillRoundRect(ctx, cx - 150, cy - 86, 300, 170, 26, 'rgba(8,6,20,0.62)');
    ctx.strokeStyle = rgba(this.level.spec.palette.accent, 0.8);
    ctx.lineWidth = 2;
    roundRect(ctx, cx - 150, cy - 86, 300, 170, 26);
    ctx.stroke();
    drawText(ctx, done ? 'GESCHAFFT!' : 'TROMMELWAND', cx, cy - 58, { size: 20, weight: 900, color: done ? '#7cffb2' : '#ffd45e' });
    const shown = Math.min(g.taps, wall.taps);
    drawText(ctx, `${shown} / ${wall.taps}`, cx, cy - 4, {
      size: 58 * (1 + this.tapPunch * 0.12),
      weight: 900,
      color: '#ffffff',
      outline: 'rgba(0,0,0,0.5)',
      outlineWidth: 8,
    });
    // time bar: green, then yellow, then red
    const k = left / wall.seconds;
    const bw = 240;
    fillRoundRect(ctx, cx - bw / 2, cy + 42, bw, 16, 8, 'rgba(255,255,255,0.15)');
    const color = done ? '#7cffb2' : k > 0.5 ? '#7cffb2' : k > 0.25 ? '#ffd45e' : '#ff5a4d';
    if (k > 0) fillRoundRect(ctx, cx - bw / 2 + 2, cy + 44, Math.max(8, (bw - 4) * k), 12, 6, color);
    const blink = !done && k < 0.25 && mod(this.t * 6, 1) < 0.5;
    drawText(ctx, done ? 'Gleich geht es weiter …' : `${left.toFixed(1)} s · ${this.app.isTouch ? 'Tippen, tippen, tippen!' : 'Leertaste hämmern!'}`, cx, cy + 74, {
      size: 15,
      weight: 800,
      color: blink ? '#ff5a4d' : '#ffffff',
    });
  }

  private drawComplete(ctx: CanvasRenderingContext2D): void {
    const k = smoothstep(0.6, 1.2, this.timer);
    if (k <= 0) {
      this.fireworks.render(ctx);
      drawText(ctx, 'GESCHAFFT!', W / 2, 330, {
        size: 52 * (1 + Math.max(0, 0.6 - this.timer)),
        weight: 900,
        color: '#ffffff',
        outline: 'rgba(0,0,0,0.4)',
        outlineWidth: 10,
        glow: '#ff6bcf',
      });
      return;
    }
    ctx.fillStyle = `rgba(0,0,0,${0.45 * k})`;
    ctx.fillRect(0, 0, W, H);
    this.fireworks.render(ctx);
    ctx.save();
    ctx.translate(0, (1 - k) * 60);
    ctx.globalAlpha = k;
    drawPanel(ctx, 45, 150, 360, 560);
    const spec = this.level.spec;
    drawText(ctx, this.practice ? 'Übung geschafft!' : 'Level geschafft!', W / 2, 200, { size: 32, glow: '#ff6bcf' });
    drawText(ctx, spec.name, W / 2, 240, { size: 20, color: spec.palette.accent });
    if (this.practice) {
      drawText(ctx, 'Jetzt im echten Modus probieren!', W / 2, 300, { size: 18, color: '#cfc8ff' });
    } else {
      drawText(ctx, `${this.attempts} ${this.attempts === 1 ? 'Versuch' : 'Versuche'}`, W / 2, 290, { size: 24, color: '#ffffff' });
      for (let i = 0; i < 3; i++) {
        const cx = W / 2 + (i - 1) * 46;
        const owned = !!this.save.progress[coinKey(this.n, i)];
        if (owned) {
          drawGlow(ctx, cx, 350, 30, 'rgba(255,107,207,0.5)');
          drawCoin(ctx, cx, 350, 16, this.t + i, 'pink');
        } else {
          drawCircle(ctx, cx, 350, 16, 'rgba(255,255,255,0.12)');
        }
      }
      const earned = (this.reward?.coins ?? 0) + this.newCoins * 5;
      drawText(ctx, earned > 0 ? `+${earned} Münzen` : 'Geheime Münzen', W / 2, 396, { size: 20, color: '#ffb8ea' });
      if (this.reward?.unlocked) {
        drawText(ctx, `🔓 Neu: ${LEVELS[this.reward.unlocked - 1].name}`, W / 2, 436, { size: 18, color: '#7cffb2' });
      }
    }
    ctx.restore();
  }
}
