/**
 * One Kick Flick level: dribble past the red defenders, break ankles, flick the ball into the goal.
 * The camera sits behind and a bit above the ball and looks up the field towards the goal; the
 * simulation stays flat 2D (see draw/view.ts for the projection).
 */
import { shade } from '../../core/color';
import { clamp, hash, smoothstep } from '../../core/math';
import { rand } from '../../core/particles';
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
import { drawBackdrop3D, drawWeather } from './draw/backdrop';
import { drawGoalBack3D, drawGoalFront3D, type Bulge } from './draw/goal';
import { GroundLayer } from './draw/ground';
import { PALETTES } from './draw/palette';
import { FIGURE_H, drawDizzy, drawFigure, drawKeeperFigure, lookFor, type Facing, type KeeperPose, type Look, type Pose } from './draw/people';
import { drawBar3D, drawBlock3D, drawLaser3D, drawProp } from './draw/props';
import { NEAR, flatness, followView, kAt, makeView, project, type View } from './draw/view';
import { LEVELS, getLevel } from './levels';
import {
  coinsFor,
  followAnchor,
  joystickDesired,
  moveOffset,
  pointsKey,
  starKey,
  starThresholds,
  starsFor,
  swipeShot,
  syncWorlds,
  totalStars,
  unlockAfter,
  worldOpen,
  zoneContains,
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
  z: number;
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

/** A spark, splash or confetti bit in the 3D world (z = height). */
interface Bit {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  age: number;
  size: number;
  color: string;
  gravity: number;
  glow: boolean;
  square: boolean;
  rot: number;
  spin: number;
}

const BREAK_WORDS = ['AUSGETRICKST!', 'KNÖCHELBRECHER!', 'TSCHÜSS!', 'OLÉ!', 'ZU LANGSAM!', 'WEG IST ER!'];

const LOST_TEXT: Record<LostReason, string> = {
  tackle: 'Ball verloren!',
  keeper: 'Der Torwart hat ihn!',
  water: 'Platsch!',
  fall: 'Abgestürzt!',
  zap: 'Gezappt!',
  saved: 'Gehalten!',
  miss: 'Aus! Daneben!',
};

/** The camera never gets closer to the goal line than this. */
const CAM_MIN_Y = 165;
/** Camera height at the start of the fly-in. */
const INTRO_H = 190;
/** Level where the power shot is explained (once). */
const SUPER_TIP_LEVEL = 3;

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
  /** Camera position (smoothed). */
  private cam: { x: number; y: number; h: number } = { x: 225, y: 0, h: KICK.camHeight };
  private view: View;
  private shake = 0;
  private slowAcc = 0;
  private winningShot = false;
  /** Power shot in flight: slow motion and a closer camera. */
  private superOn = false;
  private superFx = 0;
  /** A short slow motion after an ankle break (seconds left). */
  private breakSlow = 0;
  private bulge: Bulge | null = null;
  private excite = 0;
  private flash = 0;
  private result: Result | null = null;
  private bits: Bit[] = [];
  private popups: Popup[] = [];
  private spin: Mat3 = IDENTITY;
  private trail: Array<{ x: number; y: number; z: number }> = [];
  private bumperHit = new Map<number, number>();
  private comboShow = 0;
  private readonly looks: Look[];
  private readonly keeperLook: Look;
  /** Power shot tip shown in this level. */
  private superTip = false;
  // input
  private pointerDown = false;
  private finger: Vec = { x: 0, y: 0 };
  private anchor: Vec = { x: 0, y: 0 };
  private samples: PointerSample[] = [];
  private queuedShot: Shot | null = null;
  private keyShot = false;
  /** Scene time Space went down (charging a shot), or -1. */
  private chargeT = -1;
  private keyHeld = 0;
  private usingKeys = false;
  private readonly keys: Record<Direction, boolean> = { left: false, right: false, up: false, down: false };
  /** Average time to draw one frame (ms), for performance checks. */
  renderMs = 0;

  constructor(app: AppContext, n: number) {
    this.app = app;
    this.spec = getLevel(n);
    this.level = this.spec.n;
    this.sim = new Sim(this.spec);
    this.ground = new GroundLayer(this.spec);
    app.audio.playMusic(this.spec.boss ? BOSS_MUSIC : WORLDS[this.spec.world].music);
    const save = app.save.kick;
    if (syncWorlds(save.progress, save.level, WORLDS.length)) app.persist();
    this.looks = this.spec.defs.map((d, i) => lookFor(this.spec.world, i * 13 + this.spec.n * 3 + 1, d.kind === 'boss' ? 'boss' : 'def'));
    this.keeperLook = lookFor(this.spec.world, 0, 'keeper');
    if (n === SUPER_TIP_LEVEL && (save.progress['tip-super'] ?? 0) === 0) this.superTip = true;
    this.placeIntroCam(0);
    this.view = this.makeCamView();
    this.ground.warm(this.view, H);
    this.ground.warm(this.followTarget(), H);
  }

  private get introTime(): number {
    return this.spec.boss ? 3.4 : 2.2;
  }

  private restart(): void {
    this.sim = new Sim(this.spec);
    this.state = 'play';
    this.stateT = 0;
    this.result = null;
    this.winningShot = false;
    this.superOn = false;
    this.superFx = 0;
    this.bulge = null;
    this.excite = 0;
    this.slowAcc = 0;
    this.popups = [];
    this.bits = [];
    this.trail = [];
    this.queuedShot = null;
    this.keyShot = false;
    this.chargeT = -1;
    this.pointerDown = false;
    const f = this.followTarget();
    this.cam = { x: f.x, y: f.y, h: f.h };
    this.view = this.makeCamView();
    this.app.audio.sfx('whistle');
  }

  private startPlay(): void {
    if (this.state !== 'intro') return;
    this.state = 'play';
    this.stateT = 0;
    const f = this.followTarget();
    this.cam = { x: f.x, y: f.y, h: f.h };
    this.app.audio.sfx('whistle');
  }

  // ---------------------------------------------------------------- camera

  /** Where the camera wants to be for the ball now. */
  private followTarget(): View {
    const b = this.sim.ball;
    const v = followView(b.x, b.y);
    const maxY = this.spec.length + KICK.backRoom + 60;
    v.y = clamp(v.y, CAM_MIN_Y, maxY);
    return v;
  }

  /** Intro: the camera starts high in front of the goal and flies back along the level to the ball. */
  private placeIntroCam(k: number): void {
    const f = this.followTarget();
    const e = smoothstep(0, 1, k);
    const mid = (KICK.fieldL + KICK.fieldR) / 2;
    const y0 = Math.min(f.y, CAM_MIN_Y + 120);
    this.cam = {
      x: mid + (f.x - mid) * e,
      y: y0 + (f.y - y0) * e,
      h: INTRO_H + (f.h - INTRO_H) * e,
    };
  }

  private makeCamView(): View {
    return makeView(this.cam.x, this.cam.y, this.cam.h);
  }

  private moveCam(dt: number): void {
    const b = this.sim.ball;
    const f = this.followTarget();
    let rate = 7;
    // lead by the ball speed so the ball stays at the same height on screen while dribbling
    let ty = clamp(f.y + b.vy / rate, CAM_MIN_Y, f.y + 200);
    if (b.shooting && !b.gone && b.vy < 0) {
      if (this.superOn) {
        // the power shot: chase the ball closely
        ty = clamp(b.y + KICK.camBack * 0.75, CAM_MIN_Y - 40, f.y);
        rate = 9;
      } else {
        // a normal shot flies away from the camera, which follows slowly
        rate = 2.2;
      }
    }
    if (this.state === 'end' || this.state === 'won' || this.state === 'failed') rate = 1.5;
    const k = Math.min(1, dt * rate);
    this.cam.x += (f.x - this.cam.x) * Math.min(1, dt * 6);
    this.cam.y += (ty - this.cam.y) * k;
    // a ball coming back (parry, rebound) never gets too close to the camera
    if (!b.gone) this.cam.y = Math.max(this.cam.y, b.y + KICK.camBack * 0.6);
    this.cam.h += (f.h - this.cam.h) * Math.min(1, dt * 4);
  }

  // ---------------------------------------------------------------- input

  private currentInput(): StepInput {
    const sim = this.sim;
    if (sim.over) return NO_INPUT;
    if (this.usingKeys && !this.pointerDown) {
      const dx = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      const dy = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
      const input = keyInput(sim, dx, dy, this.keyShot, this.keyHeld);
      this.keyShot = false;
      return input;
    }
    const shot = this.queuedShot;
    this.queuedShot = null;
    if (shot) return { move: null, hold: false, shot };
    if (this.pointerDown) return { move: joystickDesired(this.anchor, this.finger), hold: true, shot: null };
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
    this.finger = { x, y };
    this.anchor = { x, y };
    this.samples = [{ t: this.t, x, y }];
  }

  onPointerMove(x: number, y: number): void {
    if (!this.pointerDown) return;
    this.finger = { x, y };
    this.anchor = followAnchor(this.anchor, this.finger);
    this.samples.push({ t: this.t, x, y });
    while (this.samples.length > 2 && this.t - this.samples[0].t > 0.6) this.samples.shift();
  }

  onPointerUp(x: number, y: number): void {
    if (!this.pointerDown) return;
    this.onPointerMove(x, y);
    this.pointerDown = false;
    if (this.state !== 'play' || this.paused || this.sim.ball.shooting) return;
    const shot = swipeShot(this.samples, this.t);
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
        // Space charges the shot; it goes off when Space is let go (long = power shot)
        this.usingKeys = true;
        if (this.chargeT < 0) this.chargeT = this.t;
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
    if (this.chargeT >= 0) {
      const held = this.t - this.chargeT;
      this.chargeT = -1;
      if (this.state === 'play' && !this.paused) {
        this.keyShot = true;
        this.keyHeld = held;
      }
    }
  }

  onBack(): void {
    if (this.paused) {
      this.paused = false;
      return;
    }
    if (this.state === 'play' || this.state === 'intro') {
      this.paused = true;
      this.pointerDown = false;
      this.chargeT = -1;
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
    // a new world starts on its map (which also shows when it still needs stars)
    const world = getLevel(n).world;
    if (world !== this.spec.world) {
      this.app.setScene(new KickMapScene(this.app, world));
      return;
    }
    const save = this.app.save.kick;
    if (!worldOpen(world, save.progress, save.level)) {
      this.toMap();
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
    this.superFx = Math.max(0, Math.min(1, this.superFx + (this.superOn ? dt * 4 : -dt * 2)));
    this.excite = Math.max(this.state === 'won' || this.state === 'end' ? this.excite : 0, this.excite - dt * 0.5);
    if (this.bulge) {
      this.bulge.age += dt;
      this.bulge.amount = Math.max(0, this.bulge.amount - dt * 0.45);
    }
    for (const [k, v] of this.bumperHit) this.bumperHit.set(k, v + dt);
    this.updateBits(dt * (this.superOn ? KICK.superSlow : 1));
    for (const p of this.popups) p.age += dt;
    this.popups = this.popups.filter((p) => p.age < 1.3);

    if (this.state === 'intro') {
      this.placeIntroCam(smoothstep(0.3, this.introTime - 0.15, this.stateT));
      this.view = this.makeCamView();
      if (this.stateT >= this.introTime) this.startPlay();
      return;
    }

    // power shots fly in slow motion; a normal winning shot slows down near the goal
    let steps = 1;
    const b = this.sim.ball;
    this.breakSlow = Math.max(0, this.breakSlow - dt);
    const slow =
      this.superOn && b.shooting && !this.sim.over
        ? KICK.superSlow
        : this.winningShot && b.y < 200 && !this.sim.over
          ? 0.3
          : this.breakSlow > 0
            ? 0.45
            : 1;
    if (slow < 1) {
      this.slowAcc += slow;
      steps = Math.floor(this.slowAcc);
      this.slowAcc -= steps;
    }
    for (let i = 0; i < steps; i++) this.stepSim();
    if (this.superOn && (!this.sim.ball.shooting || this.sim.over)) this.superOn = false;

    this.moveCam(dt);
    this.view = this.makeCamView();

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
    if (this.superTip && this.state === 'play' && this.stateT > 1) {
      // shown once
      const save = this.app.save.kick;
      if ((save.progress['tip-super'] ?? 0) === 0) {
        save.progress['tip-super'] = 1;
        this.app.persist();
      }
    }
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
      if (sim.ball.superShot) {
        this.superOn = true;
        this.flash = Math.max(this.flash, 0.25);
        this.app.audio.sfx('ankle', 3);
      }
    }
    this.handleEvents();
    const b = sim.ball;
    // ball spin and trail
    this.spin = roll(this.spin, b.vx * KICK.dt, b.vy * KICK.dt, KICK.ballR);
    const sp = Math.hypot(b.vx, b.vy);
    const trailKind = findBall(this.app.save.kick.selected).trail;
    if ((sp > (trailKind === 'dust' ? 380 : 140) || (this.superOn && b.shooting)) && !b.gone) this.trail.push({ x: b.x, y: b.y, z: b.z });
    else if (this.trail.length) this.trail.shift();
    if (this.trail.length > (this.superOn ? 40 : 18)) this.trail.shift();
    // dust while dribbling fast
    if (!b.shooting && sp > 200 && Math.random() < 0.08 && !sim.over) {
      const surf = sim.surfaceAt(b.x, b.y);
      const col = surf === 'ice' ? 'rgba(230,250,255,0.9)' : surf === 'sand' ? 'rgba(240,210,150,0.9)' : surf === 'mud' ? 'rgba(110,70,40,0.9)' : this.spec.world === 2 ? 'rgba(255,255,255,0.9)' : 'rgba(200,240,160,0.8)';
      this.emit({ x: b.x, y: b.y, z: 2, vx: -b.vx * 0.15 + rand(-20, 20), vy: -b.vy * 0.15, vz: rand(10, 40), life: 0.4, size: rand(1.2, 2.4), color: col, gravity: 120 });
    }
    if (sim.over && this.state === 'play') {
      this.state = 'end';
      this.stateT = 0;
      this.pointerDown = false;
      this.chargeT = -1;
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
          this.popups.push({ text: 'PFOSTEN!', x: e.x, y: 0, z: 80, age: 0, color: '#ffffff', size: 22 });
          break;
        case 'alert':
          break;
        case 'slide':
          audio.sfx('slide');
          break;
        case 'break': {
          audio.sfx('ankle', e.combo);
          const word = e.close ? 'KNAPP!' : BREAK_WORDS[(sim.breaks * 7 + e.def) % BREAK_WORDS.length];
          // shown above the ball, where the player looks
          const px = (e.x + sim.ball.x) / 2;
          const py = Math.min(e.y, sim.ball.y) - 10;
          this.popups.push({ text: word, x: px, y: py, z: 80, age: 0, color: '#ffffff', size: 24 });
          this.popups.push({ text: `+${e.points}`, x: px, y: py, z: 60, age: -0.08, color: '#ffe14d', size: 28 });
          this.breakSlow = 0.3;
          if (e.combo >= 2) this.comboShow = 1.6;
          for (let i = 0; i < 16; i++) {
            this.emit({
              x: e.x,
              y: e.y,
              z: 30,
              vx: rand(-110, 110),
              vy: rand(-110, 110),
              vz: rand(60, 220),
              gravity: 380,
              life: rand(0.5, 0.9),
              size: rand(2, 3.5),
              color: i % 2 ? '#ffe14d' : '#ffffff',
              glow: true,
            });
          }
          this.shake = Math.max(this.shake, 0.15);
          break;
        }
        case 'save':
          audio.sfx('save');
          break;
        case 'parry':
          this.superOn = false;
          this.popups.push({ text: 'ABGEWEHRT!', x: e.x, y: e.y, z: 60, age: 0, color: '#9fe8ff', size: 22 });
          this.popups.push({ text: 'Nachschuss!', x: e.x, y: e.y, z: 38, age: -0.15, color: '#ffe14d', size: 17 });
          this.shake = Math.max(this.shake, 0.25);
          break;
        case 'block':
          this.superOn = false;
          audio.sfx('kick', 0);
          this.popups.push({ text: 'ABGEBLOCKT!', x: e.x, y: e.y, z: FIGURE_H + 14, age: 0, color: '#ffffff', size: 20 });
          this.burst(e.x, e.y, 8, '#ffffff');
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
      for (let i = 0; i < 30; i++) {
        this.emit({ x, y, z: 0, vx: rand(-80, 80), vy: rand(-80, 80), vz: rand(80, 260), gravity: 700, life: rand(0.5, 0.9), size: rand(1.5, 3), color: i % 3 ? '#bfefff' : '#ffffff' });
      }
    } else if (reason === 'fall') {
      audio.sfx('crash');
    } else if (reason === 'zap') {
      audio.sfx('zap');
      this.flash = 0.5;
      this.burst(x, y, 18, '#ff4f8a');
    } else if (reason === 'tackle') {
      audio.sfx('tackle');
      this.shake = 0.35;
      this.burst(x, y, 12, '#ffffff');
    } else if (reason === 'saved' || reason === 'keeper') {
      audio.sfx('save');
    } else {
      audio.sfx('denied');
    }
  }

  // ---------------------------------------------------------------- particles in the world

  private emit(o: Partial<Bit> & { x: number; y: number; color: string }): void {
    if (this.bits.length > 500) this.bits.shift();
    this.bits.push({ z: 0, vx: 0, vy: 0, vz: 0, life: 0.8, size: 2, gravity: 0, glow: false, square: false, rot: Math.random() * 6, spin: 0, ...o, age: 0 });
  }

  private updateBits(dt: number): void {
    for (const p of this.bits) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vz -= p.gravity * dt;
      p.z += p.vz * dt;
      p.rot += p.spin * dt;
      if (p.z < 0) {
        p.z = 0;
        p.vz = -p.vz * 0.3;
        p.vx *= 0.6;
        p.vy *= 0.6;
      }
    }
    this.bits = this.bits.filter((p) => p.age < p.life);
  }

  private burst(x: number, y: number, n: number, color: string): void {
    for (let i = 0; i < n; i++) {
      this.emit({ x, y, z: 6, vx: rand(-90, 90), vy: rand(-90, 90), vz: rand(40, 160), gravity: 500, life: rand(0.3, 0.6), size: rand(1.2, 2.4), color });
    }
  }

  private confetti(n: number): void {
    const gx = this.spec.goalX;
    for (let i = 0; i < n; i++) {
      this.emit({
        x: gx + rand(-140, 140),
        y: rand(-60, 60),
        z: rand(60, 140),
        vx: rand(-30, 30),
        vy: rand(-20, 60),
        vz: rand(-20, 40),
        gravity: 40,
        life: rand(2, 3),
        size: rand(2, 3.4),
        color: `hsl(${Math.floor(rand(0, 360))}, 95%, 62%)`,
        square: true,
        spin: rand(-8, 8),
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
    this.confetti(90);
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
    syncWorlds(save.progress, save.level, WORLDS.length);
    this.app.persist();
    this.result = { stars, coins, points: sim.points, best: sim.points > bestBefore && bestBefore > 0, firstClear };
  }

  // ---------------------------------------------------------------- render

  render(ctx: CanvasRenderingContext2D): void {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const shakeX = this.shake > 0 ? Math.sin(this.t * 70) * this.shake * 7 : 0;
    const shakeY = this.shake > 0 ? Math.cos(this.t * 55) * this.shake * 5 : 0;
    const v = this.view;
    const pal = PALETTES[this.spec.world];
    ctx.save();
    ctx.translate(shakeX, shakeY);
    this.drawSky(ctx, v);
    drawBackdrop3D(ctx, v, this.spec.world, this.t, this.excite);
    this.ground.drawView(ctx, v, H + 12);
    this.drawGroundFx(ctx, v);
    this.drawBoards(ctx, v);
    this.drawWorld(ctx, v);
    this.drawBits(ctx, v);
    this.drawHaze(ctx, v);
    if (pal.tint) {
      ctx.fillStyle = pal.tint;
      ctx.fillRect(-20, -20, W + 40, H + 40);
    }
    drawWeather(ctx, this.spec.world, this.t, v.y * 0.8, H);
    this.drawPopups(ctx, v);
    ctx.restore();
    if (this.superFx > 0) this.drawSuperFx(ctx);
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.flash * 0.6})`;
      ctx.fillRect(0, 0, W, H);
    }
    this.drawControls(ctx);
    this.drawHud(ctx);
    if (this.state === 'intro') this.drawIntro(ctx);
    if (this.state === 'play' && this.superFx < 0.05) this.drawHint(ctx);
    if ((this.state === 'end' && this.sim.status === 'lost') || this.state === 'failed') {
      this.popups = [];
      this.drawLost(ctx);
    }
    if (this.state === 'end' && this.sim.status === 'goal') this.drawGoalBanner(ctx);
    if (this.state === 'won') this.drawWon(ctx);
    if (this.paused) this.drawPause(ctx);
    for (const b of this.buttons()) drawButton(ctx, b);
    if (t0) this.renderMs = this.renderMs * 0.95 + (performance.now() - t0) * 0.05;
  }

  private drawSky(ctx: CanvasRenderingContext2D, v: View): void {
    const pal = PALETTES[this.spec.world];
    const g = ctx.createLinearGradient(0, 0, 0, v.hy + 10);
    g.addColorStop(0, pal.sky[0]);
    g.addColorStop(1, pal.sky[1]);
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, v.hy + 30);
    // ground beyond the field up to the horizon
    ctx.fillStyle = this.ground.outsideColor;
    ctx.fillRect(-20, v.hy + 8, W + 40, H - v.hy + 20);
    const haze = ctx.createLinearGradient(0, v.hy - 30, 0, v.hy + 24);
    haze.addColorStop(0, 'rgba(255,255,255,0)');
    haze.addColorStop(0.6, this.hazeColor(0.55));
    haze.addColorStop(1, this.hazeColor(0));
    ctx.fillStyle = haze;
    ctx.fillRect(-20, v.hy - 30, W + 40, 54);
  }

  private hazeColor(a: number): string {
    const c = PALETTES[this.spec.world].sky[1];
    const n = parseInt(c.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  /** Distance fog over the far end of the field. */
  private drawHaze(ctx: CanvasRenderingContext2D, v: View): void {
    const g = ctx.createLinearGradient(0, v.hy - 4, 0, v.hy + 46);
    g.addColorStop(0, this.hazeColor(0.5));
    g.addColorStop(1, this.hazeColor(0));
    ctx.fillStyle = g;
    ctx.fillRect(-20, v.hy - 4, W + 40, 50);
  }

  /** The side boards (only on fields with boards). */
  private drawBoards(ctx: CanvasRenderingContext2D, v: View): void {
    if (this.spec.sides !== 'boards') return;
    const pal = PALETTES[this.spec.world];
    const lim = v.y - NEAR;
    const end = this.spec.length + KICK.backRoom;
    const seg = 60;
    const bh = 13;
    for (const side of [0, 1]) {
      const x = side === 0 ? KICK.fieldL : KICK.fieldR;
      const out = side === 0 ? -6 : 6;
      for (let y0 = -80; y0 < end; y0 += seg) {
        if (y0 > lim) break;
        const y1 = Math.min(y0 + seg, end, lim);
        if (v.y - y1 > 1600) continue;
        const i = Math.round((y0 + 80) / seg);
        const a = project(v, x, y0, 0);
        const b = project(v, x, y1, 0);
        const at = project(v, x, y0, bh);
        const bt = project(v, x, y1, bh);
        ctx.fillStyle = i % 3 === 0 ? '#f4f7fb' : i % 3 === 1 ? pal.boardFace : shade(pal.boardFace, -0.22);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(bt.x, bt.y);
        ctx.lineTo(at.x, at.y);
        ctx.closePath();
        ctx.fill();
        // top edge
        const ao = project(v, x + out, y0, bh);
        const bo = project(v, x + out, y1, bh);
        ctx.fillStyle = pal.boardTop;
        ctx.beginPath();
        ctx.moveTo(at.x, at.y);
        ctx.lineTo(bt.x, bt.y);
        ctx.lineTo(bo.x, bo.y);
        ctx.lineTo(ao.x, ao.y);
        ctx.closePath();
        ctx.fill();
        if (i % 3 !== 0 && v.y - y0 < 700) {
          // a simple ad stripe
          const m0 = project(v, x, y0 + seg * 0.2, bh * 0.4);
          const m1 = project(v, x, Math.min(y1, y0 + seg * 0.8), bh * 0.4);
          ctx.strokeStyle = 'rgba(255,255,255,0.7)';
          ctx.lineWidth = Math.max(0.6, 2.2 * kAt(v, y1));
          ctx.beginPath();
          ctx.moveTo(m0.x, m0.y);
          ctx.lineTo(m1.x, m1.y);
          ctx.stroke();
        }
      }
    }
  }

  /** Moving water, wind streaks and the watchers' view cones, on the ground. */
  private drawGroundFx(ctx: CanvasRenderingContext2D, v: View): void {
    const t = this.t;
    const lim = v.y - NEAR;
    for (const z of this.spec.zones) {
      if (z.y > lim || v.y - (z.y + z.h) > 1500) continue;
      if (z.kind === 'water' || (z.kind === 'void' && this.spec.world === 1)) {
        ctx.strokeStyle = 'rgba(255,255,255,0.38)';
        ctx.lineCap = 'round';
        const n = Math.min(60, (z.w * z.h) / 1800);
        for (let k = 0; k < n; k++) {
          const x = z.x + ((k * 53 + t * 18) % z.w);
          const y = z.y + ((k * 37) % z.h) + Math.sin(t * 2 + k) * 3;
          if (y > lim || !zoneContains(z, x, y) || !zoneContains(z, x - 8, y) || !zoneContains(z, x + 8, y)) continue;
          const kk = kAt(v, y);
          const a = project(v, x - 7, y);
          const c = project(v, x + 7, y);
          ctx.lineWidth = Math.max(0.6, 1.4 * kk);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.quadraticCurveTo((a.x + c.x) / 2, a.y - 3 * kk * flatness(v, y), c.x, c.y);
          ctx.stroke();
        }
      } else if (z.kind === 'wind') {
        ctx.save();
        ctx.strokeStyle = this.spec.world === 5 ? 'rgba(80,240,255,0.55)' : 'rgba(255,255,255,0.65)';
        ctx.lineCap = 'round';
        const ax = z.ax ?? 0;
        const ay = z.ay ?? 0;
        const l = Math.hypot(ax, ay) || 1;
        const gust = 0.6 + 0.4 * Math.sin(t * 1.9 + z.y * 0.01);
        for (let k = 0; k < (z.w * z.h) / 3000; k++) {
          const f = (k * 0.618 + t * 0.9 * gust) % 1;
          const x = z.x + ((k * 97) % z.w) + (ax / l) * f * 90;
          const y = z.y + ((k * 61) % z.h) + (ay / l) * f * 90;
          const y2 = y + (ay / l) * 22;
          if (y > lim || y2 > lim) continue;
          const h = 6 + (k % 4) * 5;
          const a = project(v, x, y, h);
          const c = project(v, x + (ax / l) * 22, y2, h);
          ctx.globalAlpha = Math.sin(f * Math.PI) * gust;
          ctx.lineWidth = Math.max(0.6, 1.6 * kAt(v, y));
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(c.x, c.y);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    // slide tacklers: a yellow circle on the ground shows where they slide in; it gets stronger
    // as the ball comes near and flashes right before the slide
    const ball = this.sim.ball;
    for (const d of this.sim.defs) {
      if (d.kind !== 'slide') continue;
      const ready = (d.state === 'idle' && d.cool <= 0) || d.state === 'windup';
      if (!ready || d.y - d.range > lim || v.y - d.y > 1500) continue;
      const dist = Math.hypot(ball.x - d.x, ball.y - d.y);
      const warn = d.range * KICK.slideWarn;
      const windup = d.state === 'windup';
      const near = clamp((warn - dist) / (warn - d.range), 0, 1);
      const pulse = windup ? 0.5 + 0.5 * Math.sin(this.t * 40) : 0;
      const a = windup ? 0.75 + 0.25 * pulse : 0.16 + 0.5 * near;
      ctx.beginPath();
      const n = 40;
      for (let j = 0; j <= n; j++) {
        const ang = (j / n) * Math.PI * 2;
        const q = project(v, d.x + Math.cos(ang) * d.range, Math.min(d.y + Math.sin(ang) * d.range, lim));
        if (j === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      }
      ctx.closePath();
      ctx.fillStyle = `rgba(255,214,40,${windup ? 0.22 + 0.18 * pulse : 0.05 + 0.1 * near})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255,222,60,${a})`;
      ctx.lineWidth = Math.max(1, (windup ? 4 : 2 + near) * kAt(v, Math.min(d.y, lim)));
      ctx.stroke();
    }
    // watch cones on the ground
    for (const d of this.sim.defs) {
      if (d.kind !== 'watch' || d.state === 'down') continue;
      if (d.y > lim + d.range || v.y - d.y > 1500) continue;
      const alert = d.state === 'alert' || d.state === 'chase';
      ctx.beginPath();
      const c = project(v, d.x, Math.min(d.y, lim));
      ctx.moveTo(c.x, c.y);
      const n = 14;
      for (let i = 0; i <= n; i++) {
        const a = d.face - KICK.watchHalfAngle + (2 * KICK.watchHalfAngle * i) / n;
        const px = d.x + Math.cos(a) * d.range;
        const py = Math.min(d.y + Math.sin(a) * d.range, lim);
        const q = project(v, px, py);
        ctx.lineTo(q.x, q.y);
      }
      ctx.closePath();
      ctx.fillStyle = alert ? 'rgba(255,60,60,0.3)' : 'rgba(255,240,120,0.26)';
      ctx.fill();
      ctx.strokeStyle = alert ? 'rgba(255,80,80,0.7)' : 'rgba(255,240,140,0.65)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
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
        if (this.sim.status === 'lost' && this.sim.reason === 'tackle') return 'cheer';
        return d.kind === 'patrol' ? 'walk' : 'idle';
    }
  }

  /** Front, back or side view of a figure looking along angle a (π/2 = towards the camera). */
  private facing(a: number): { facing: Facing; mirror: boolean } {
    const s = Math.sin(a);
    if (s > 0.42) return { facing: 'front', mirror: false };
    if (s < -0.42) return { facing: 'back', mirror: false };
    return { facing: 'side', mirror: Math.cos(a) < 0 };
  }

  private drawWorld(ctx: CanvasRenderingContext2D, v: View): void {
    const sim = this.sim;
    const L = this.spec;
    const t = sim.t;
    const lim = v.y - NEAR;
    const items: Array<{ y: number; draw: () => void }> = [];
    const visible = (y: number, ahead = 1700): boolean => y < lim + 40 && v.y - y < ahead;
    const world = L.world;
    L.props.forEach((p, i) => {
      const off = moveOffset(p.move, t);
      const x = p.x + off.x;
      const y = p.y + off.y;
      if (!visible(y) || y > lim) return;
      items.push({
        y,
        draw: () => {
          const k = kAt(v, y);
          const q = project(v, x, y);
          const fade = this.nearFade(y, x, p.r * 3);
          ctx.save();
          ctx.globalAlpha *= fade;
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.beginPath();
          ctx.ellipse(q.x + 2 * k, q.y, p.r * 1.1 * k, p.r * 1.1 * k * flatness(v, y), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.translate(q.x, q.y);
          ctx.scale(k, k);
          drawProp(ctx, p.kind, p.r, 0, 0, world, this.t, this.bumperHit.get(i) ?? 9);
          ctx.restore();
        },
      });
    });
    for (const b of L.blocks) {
      const off = moveOffset(b.move, t);
      const y = b.y + off.y;
      if (!visible(y + b.h) || y > lim) continue;
      items.push({
        y: y + b.h,
        draw: () => {
          ctx.save();
          ctx.globalAlpha *= this.nearFade(y + b.h, b.x + off.x + b.w / 2, 30);
          drawBlock3D(ctx, v, b, b.x + off.x, y, this.t);
          ctx.restore();
        },
      });
    }
    for (const b of L.bars) {
      if (!visible(b.cy, 1700 + b.len) || b.cy - b.len > lim) continue;
      items.push({ y: b.cy + (b.kind === 'log' ? 4 : 0), draw: () => drawBar3D(ctx, v, b, t) });
    }
    for (const l of L.lasers) {
      if (!visible(l.y + l.h) || l.y > lim) continue;
      items.push({ y: l.w >= l.h ? l.y + l.h / 2 : l.y + l.h, draw: () => drawLaser3D(ctx, v, l, t) });
    }
    sim.defs.forEach((d, i) => {
      if (!visible(d.y) || d.y > lim) return;
      items.push({ y: d.y, draw: () => this.drawDef(ctx, v, d, i) });
    });
    const k = sim.keeper;
    if (k.y < lim) items.push({ y: k.y, draw: () => this.drawKeeperNow(ctx, v) });
    items.push({ y: -KICK.goalDepth - 1, draw: () => drawGoalBack3D(ctx, v, L.goalX, L.goalW, this.bulge, world) });
    items.push({ y: 0.5, draw: () => drawGoalFront3D(ctx, v, L.goalX, L.goalW, this.bulge, world, this.t) });
    const b = sim.ball;
    if ((!b.gone || sim.endT < 0.5) && b.y < lim) items.push({ y: b.y + 0.1, draw: () => this.drawBallNow(ctx, v) });
    items.sort((a, c) => a.y - c.y);
    for (const it of items) it.draw();
  }

  /**
   * Things between the camera and the ball fade out where they would hide it; things that stay
   * below the ball on screen or beside it (a defender who just got his ankles broken) stay visible.
   */
  private nearFade(y: number, x: number, height: number): number {
    const v = this.view;
    const d = v.y - y;
    const close = clamp((d - 22) / 26, 0.15, 1);
    const b = this.sim.ball;
    if (y <= b.y) return close;
    const top = project(v, x, y, height).y;
    const ballY = project(v, b.x, b.y, KICK.ballR * 2).y;
    if (top > ballY) return close;
    const side = Math.abs(project(v, x, y).x - project(v, b.x, b.y).x);
    if (side > 60 * kAt(v, y)) return close;
    // the one who wins the ball stays solid; right next to the ball only a light fade
    if (this.sim.over) return close;
    return Math.min(close, y - b.y < 40 ? 0.6 : 0.3);
  }

  private drawDef(ctx: CanvasRenderingContext2D, v: View, d: Def, i: number): void {
    const boss = d.kind === 'boss';
    const k = kAt(v, d.y);
    const q = project(v, d.x, d.y);
    const size = (boss ? KICK.bossR / KICK.defR : 1) * 1.05;
    const pose = this.pose(d);
    const fade = this.nearFade(d.y, d.x, FIGURE_H * size);
    let { facing, mirror } = this.facing(d.face);
    if (pose === 'slide' || pose === 'lying') mirror = Math.cos(d.face) < 0;
    if (pose === 'alert' || pose === 'windup') facing = Math.sin(d.face) < -0.6 ? 'back' : 'front';
    ctx.save();
    ctx.globalAlpha *= fade;
    // shadow and a red ring so they are easy to spot from far away
    const fl = flatness(v, d.y);
    const rr = (boss ? KICK.bossR : KICK.defR) * k;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(q.x, q.y, rr * 1.05, rr * 1.05 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
    if (d.state !== 'down' && d.state !== 'lying') {
      // slide tacklers wear a yellow ring, all others a red one
      ctx.strokeStyle = d.state === 'windup' ? 'rgba(255,230,80,0.95)' : d.kind === 'slide' ? 'rgba(255,214,40,0.7)' : 'rgba(255,60,70,0.55)';
      ctx.lineWidth = Math.max(1, (d.state === 'windup' ? 2.2 : 1.4) * k);
      ctx.beginPath();
      ctx.ellipse(q.x, q.y, rr * 1.2, rr * 1.2 * fl, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    const phase = d.walk / 34 + i * 0.37;
    drawFigure(ctx, { x: q.x, y: q.y, scale: k * size, look: this.looks[i], pose, facing, mirror, phase, st: d.st, t: this.t + i * 0.3, alpha: 1 });
    const headY = q.y - FIGURE_H * size * k;
    if (d.state === 'down' && d.st < 1.4) drawDizzy(ctx, q.x, q.y - 34 * size * k, k * size, this.t);
    if (d.state === 'alert') drawText(ctx, '!', q.x, headY - 12 * k, { size: Math.max(12, 22 * k), weight: 900, color: '#ffe14d', outline: 'rgba(60,0,0,0.8)', outlineWidth: 4 });
    ctx.restore();
    if (boss) this.drawBossTag(ctx, d, q.x, headY - 16 * k, k);
  }

  private drawKeeperNow(ctx: CanvasRenderingContext2D, v: View): void {
    const kp = this.sim.keeper;
    const k = kAt(v, kp.y);
    const q = project(v, kp.x, kp.y);
    const fl = flatness(v, kp.y);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(q.x, q.y, KICK.keeperR * k, KICK.keeperR * k * fl, 0, 0, Math.PI * 2);
    ctx.fill();
    let pose: KeeperPose = 'ready';
    switch (kp.state) {
      case 'dive':
        pose = 'dive';
        break;
      case 'hold':
        pose = 'hold';
        break;
      case 'parry':
        pose = 'dive';
        break;
      case 'beaten':
        pose = 'beaten';
        break;
      case 'cheer':
        pose = 'cheer';
        break;
      default:
        pose = Math.abs(kp.vx) > 20 ? 'step' : this.sim.ball.shooting ? 'crouch' : 'ready';
    }
    drawKeeperFigure(ctx, q.x, q.y, k * 1.08, this.keeperLook, pose, kp.dir, this.t, kp.st);
  }

  private drawBallNow(ctx: CanvasRenderingContext2D, v: View): void {
    const sim = this.sim;
    const b = sim.ball;
    const id = this.app.save.kick.selected;
    const def = findBall(id);
    const k = kAt(v, b.y);
    let r = KICK.ballR * k;
    let alpha = 1;
    let drop = 0;
    if (b.gone) {
      // sinks or falls
      const e = Math.min(1, sim.endT / 0.5);
      r *= 1 - e * 0.6;
      alpha = 1 - e;
      drop = e * 14;
    }
    this.drawTrail(ctx, v, def.trail, def.trailColor);
    const g = project(v, b.x, b.y);
    const c = project(v, b.x, b.y, b.z + KICK.ballR - drop);
    ctx.save();
    ctx.globalAlpha = alpha;
    const fl = flatness(v, b.y);
    const sh = 1 / (1 + b.z / 60);
    ctx.fillStyle = `rgba(0,0,0,${0.35 * sh})`;
    ctx.beginPath();
    ctx.ellipse(g.x + 1.5 * k, g.y, r * 1.05 * (0.7 + 0.3 * sh), r * 1.05 * fl * (0.7 + 0.3 * sh), 0, 0, Math.PI * 2);
    ctx.fill();
    if (this.chargeT >= 0 && this.state === 'play') {
      // charging a Space shot: a ring that fills up, gold when it is a power shot
      const p = clamp((this.t - this.chargeT) / KICK.superHold, 0, 1);
      ctx.strokeStyle = p >= 1 ? '#ffd23f' : 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(2, r * 0.22);
      ctx.beginPath();
      ctx.arc(c.x, c.y, r * 1.6, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      ctx.stroke();
    }
    if (this.superFx > 0 && b.shooting) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(c.x, c.y, r * 0.5, c.x, c.y, r * 3);
      glow.addColorStop(0, `rgba(255,220,90,${0.6 * this.superFx})`);
      glow.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(c.x - r * 3, c.y - r * 3, r * 6, r * 6);
      ctx.restore();
    }
    drawBall(ctx, id, c.x, c.y, r, this.spin, this.t);
    ctx.restore();
  }

  private drawTrail(ctx: CanvasRenderingContext2D, v: View, kind: string, color: string): void {
    const tr = this.trail;
    if (tr.length < 2) return;
    if (kind === 'none' && !this.superOn) return;
    const lim = v.y - NEAR;
    ctx.save();
    const n = tr.length;
    if (this.superFx > 0) {
      // power shot: a golden streak behind the ball
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const p = tr[i];
        if (p.y > lim) continue;
        const kk = Math.min(kAt(v, p.y), kAt(v, this.sim.ball.y) * 1.1);
        const q = project(v, p.x, p.y, p.z + KICK.ballR);
        const f = (i + 1) / n;
        ctx.fillStyle = `rgba(255,${Math.floor(150 + 90 * f)},60,${0.32 * f * this.superFx})`;
        ctx.beginPath();
        ctx.arc(q.x, q.y, KICK.ballR * kk * (0.3 + 0.9 * f), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (kind === 'fire' || kind === 'glow' || kind === 'comet' || kind === 'rainbow' || kind === 'ice') ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const p = tr[i];
      if (p.y > lim) continue;
      const k = (i + 1) / n;
      // never bigger than the ball itself (trail points near the camera)
      const kk = Math.min(kAt(v, p.y), kAt(v, this.sim.ball.y) * 1.1);
      const r = KICK.ballR * kk;
      const q = project(v, p.x, p.y, p.z + KICK.ballR);
      const x = q.x;
      const y = q.y;
      switch (kind) {
        case 'none':
          break;
        case 'fire':
          ctx.fillStyle = `rgba(255,${Math.floor(80 + 150 * k)},30,${0.5 * k})`;
          ctx.beginPath();
          ctx.arc(x + Math.sin(this.t * 30 + i) * 2 * kk, y, r * (0.4 + 0.8 * k), 0, Math.PI * 2);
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
            const o = Math.sin(i * 3) * 6 * kk;
            ctx.fillRect(x - 0.12 * r + o, y - 0.45 * r, 0.24 * r, 0.9 * r);
            ctx.fillRect(x - 0.45 * r + o, y - 0.12 * r, 0.9 * r, 0.24 * r);
          }
          break;
        case 'bubble':
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.7 * k;
          ctx.lineWidth = Math.max(0.8, 0.13 * r);
          ctx.beginPath();
          ctx.arc(x + Math.sin(i * 2) * 5 * kk, y, (0.2 + (1 - k) * 0.45) * r, 0, Math.PI * 2);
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

  private drawBossTag(ctx: CanvasRenderingContext2D, d: Def, x: number, y: number, k: number): void {
    if (d.state === 'down' && d.hp <= 0) return;
    const s = clamp(k, 0.55, 1.15);
    const name = this.spec.boss ?? 'Boss';
    const size = 12 * s;
    ctx.font = `900 ${size}px ui-rounded, system-ui, sans-serif`;
    const w = Math.max(70 * s, ctx.measureText(name).width + 18 * s);
    fillRoundRect(ctx, x - w / 2, y - 10 * s, w, 20 * s, 10 * s, 'rgba(20,4,8,0.75)');
    drawText(ctx, name, x, y + 1 * s, { size, weight: 900, color: '#ffd0d4' });
    const hp = d.spec.hp ?? 2;
    for (let i = 0; i < hp; i++) {
      drawText(ctx, i < d.hp ? '♥' : '♡', x + (i - (hp - 1) / 2) * 14 * s, y - 20 * s, { size: 13 * s, color: '#ff4d5e', outline: 'rgba(0,0,0,0.6)', outlineWidth: 3 });
    }
  }

  private drawBits(ctx: CanvasRenderingContext2D, v: View): void {
    const lim = v.y - NEAR;
    ctx.save();
    for (const p of this.bits) {
      if (p.y > lim) continue;
      const k = kAt(v, p.y);
      const q = project(v, p.x, p.y, p.z);
      const a = 1 - Math.max(0, p.age / p.life - 0.6) / 0.4;
      const s = Math.min(5, p.size * k) * (p.square ? 1 : 1 - (p.age / p.life) * 0.5);
      ctx.globalAlpha = a;
      ctx.globalCompositeOperation = p.glow ? 'lighter' : 'source-over';
      ctx.fillStyle = p.color;
      if (p.square) {
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-s, -s * 0.6 * Math.abs(Math.cos(p.rot * 1.3)), s * 2, s * 1.2 * Math.abs(Math.cos(p.rot * 1.3)) + 0.3);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(0.4, s), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawPopups(ctx: CanvasRenderingContext2D, v: View): void {
    const lim = v.y - NEAR;
    for (const p of this.popups) {
      if (p.age < 0 || p.y > lim) continue;
      const k = p.age / 1.3;
      const s = clamp(kAt(v, p.y), 0.7, 1.4);
      const q = project(v, p.x, p.y, p.z);
      const pop = p.age < 0.12 ? 0.6 + (p.age / 0.12) * 0.5 : 1.1 - Math.min(0.1, (p.age - 0.12) * 0.5);
      drawText(ctx, p.text, q.x, q.y - k * 40, {
        size: p.size * pop * s,
        weight: 900,
        color: p.color,
        outline: 'rgba(20,10,30,0.75)',
        outlineWidth: p.size > 30 ? 9 : 6,
        alpha: 1 - Math.max(0, k - 0.7) / 0.3,
      });
    }
  }

  /** The finger joystick (touch). */
  private drawControls(ctx: CanvasRenderingContext2D): void {
    if (!this.pointerDown || this.state !== 'play' || this.paused) return;
    const a = this.anchor;
    const f = this.finger;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(a.x, a.y, KICK.joyLeash, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(f.x, f.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** Slow motion of a power shot: dark edges, speed lines and a label. */
  private drawSuperFx(ctx: CanvasRenderingContext2D): void {
    const a = this.superFx;
    const g = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H * 0.45, H * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(10,4,0,${0.6 * a})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.strokeStyle = `rgba(255,230,160,${0.35 * a})`;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      const ang = hash(i * 7.3) * Math.PI * 2;
      const f = (hash(i * 3.1) + this.t * 0.9) % 1;
      const r0 = 200 + f * 260;
      const cx = W / 2;
      const cy = H * 0.5;
      ctx.globalAlpha = Math.sin(f * Math.PI);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0 * 1.3);
      ctx.lineTo(cx + Math.cos(ang) * (r0 + 60), cy + Math.sin(ang) * (r0 + 60) * 1.3);
      ctx.stroke();
    }
    ctx.restore();
    drawText(ctx, 'POWER-SCHUSS!', W / 2, 186, { size: 28, weight: 900, color: '#ffd23f', outline: '#5a2a00', outlineWidth: 8, glow: 'rgba(255,180,40,0.8)', alpha: a });
  }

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
      fillRoundRect(ctx, W / 2 - 78, 86, 156, 44, 22, 'rgba(10,4,24,0.72)');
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
    const touch = this.app.isTouch;
    const hint = this.spec.hint;
    let lines: string[] = [];
    let a = 0;
    if (hint) {
      const short = hint !== 'first' && hint !== 'break' && hint !== 'combo';
      a = Math.min(1, k / 0.4) * (1 - (short ? smoothstep(4.5, 5.5, k) : smoothstep(9, 10, k)));
      switch (hint) {
        case 'first':
          lines = touch
            ? ['Finger hinlegen und leicht schieben: der Ball läuft.', 'Schnell nach oben wischen = Schuss!']
            : ['Pfeiltasten: dribbeln.', 'Leertaste = Schuss aufs Tor!'];
          break;
        case 'break':
          lines = ['Lauf knapp an Rot vorbei, wenn er reagiert:', 'Knöchelbrecher! Das gibt Punkte.'];
          break;
        case 'combo':
          lines = ['Mehrere Knöchelbrecher schnell nacheinander', '= Combo! Berühren = Ball weg.'];
          break;
        default:
          lines = [hint];
      }
    }
    if (this.superTip && a <= 0) {
      // the power shot tip comes after the level hint
      const s = hint ? k - 10.5 : k - 0.5;
      a = Math.min(1, Math.max(0, s / 0.4)) * (1 - smoothstep(7, 8, s));
      lines = touch ? ['Langer, schneller Wisch nach oben =', 'POWER-SCHUSS in Zeitlupe!'] : ['Leertaste lange halten, dann loslassen =', 'POWER-SCHUSS in Zeitlupe!'];
    }
    if (a <= 0 || lines.length === 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    const top = 136;
    fillRoundRect(ctx, 24, top, W - 48, 26 + lines.length * 26, 20, 'rgba(4,14,26,0.82)');
    lines.forEach((l, i) => drawText(ctx, l, W / 2, top + 25 + i * 26, { size: 15, weight: 800, color: i === 1 ? '#ffe14d' : '#ffffff' }));
    if (hint === 'first' && touch && k < 10) {
      // a finger that shows the small push
      const p = (this.t % 1.6) / 1.6;
      const fx = W / 2;
      const fy = 690 - smoothstep(0.2, 0.6, p) * 26;
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fx, 690, KICK.joyLeash, 0, Math.PI * 2);
      ctx.stroke();
      drawText(ctx, '👆', fx, fy + 18, { size: 30, alpha: p > 0.85 ? (1 - p) / 0.15 : 1 });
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
      saved: 'Power-Schuss oder Ecke: dann wehrt er nur ab!',
      miss: 'Neben dem Tor ist Aus. Ziel genauer!',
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
