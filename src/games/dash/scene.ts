import { clamp, clamp01, lerp, smoothstep } from '../../core/math';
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
  roundRect,
  type Button,
} from '../../core/ui';
import { abilitiesOf, abilityInfo } from './abilities';
import { drawBoardSkin, pickedBoardSkin, type BoardProjector } from './boards';
import { DASH } from './config';
import {
  POWER_COLORS,
  POWER_NAMES,
  drawCoinAt,
  drawGround,
  drawObstacle,
  drawPowerAt,
  drawPowerIcon,
  drawShadow,
  kAt,
  nearZ,
  obstacleBox,
  px,
  py,
  screenBox,
  type View,
} from './draw';
import { drawDrone } from './drones';
import { hoverStock, migrateHoverboards, takeHoverboard } from './extras';
import { DashHubScene } from './hub';
import {
  POWER_KINDS,
  coinZ,
  fogAlpha,
  frontAt,
  hasSurface,
  laneX,
  musicAt,
  nextZoneStart,
  runnerLane,
  topAt,
  worldAt,
  type Action,
} from './logic';
import { paintOrder, type Paintable } from './paint';
import { drawPet, findPet } from './pets';
import { checkQuests, questRewards, questsReachedLive, recordRun, type QuestDef, type RunResult } from './quests';
import { heroLook, type HeroLook } from './heroes';
import { drawRunner, findRunner } from './runners';
import { SceneryGen, drawProp, drawTunnelFloor, propBoxes, type Prop, type PropPart } from './scenery';
import { DashSim } from './sim';
import { ZONES, drawHaze, drawSky, drawWeather, lookIndex, worldTitle } from './zones';

type State = 'ready' | 'playing' | 'paused' | 'dying' | 'over';

/** Finger movement that counts as a swipe (logical pixels). */
const SWIPE_DIST = 25;
/** A tap: the finger moved less than this and was down for a short moment only. */
const TAP_DIST = 14;
const TAP_TIME = 0.3;
/** The hoverboard floats this high above the ground (looks only). */
const HOVER_LIFT = 0.22;
/**
 * The runner, its pet and its board are drawn a bit smaller than the runner's real height, so more of the
 * track and the gaps between the trains can be seen. Looks only: the rules use the real height.
 */
const RUNNER_SCALE = 0.85;
/** The board's trick on a jump (one full flip under the feet) takes this long. */
const BOARD_TRICK = 0.55;
/** The spin of a double jump takes this long. */
const DOUBLE_SPIN = 0.5;
/** How long the pet lags behind the runner's moves (seconds). */
const PET_DELAY = 0.13;
/** Countdown after a pause. */
const RESUME_TIME = 1.5;

interface Item extends Paintable {
  /** Distance of the nearest visible point (for the fog). */
  dist: number;
  draw: () => void;
}

interface Toast {
  text: string;
  color: string;
  age: number;
  big?: boolean;
}

/** A ring that grows out of the runner's feet (hero jump effect). */
interface Ring {
  x: number;
  y: number;
  size: number;
  color: string;
  age: number;
}

/** Big banner in the middle of the screen when a special ability starts. */
interface Banner {
  title: string;
  sub: string;
  color: string;
  age: number;
}

/** How long the ability banner stays. */
const BANNER_TIME = 2.2;

interface PetSample {
  t: number;
  x: number;
  y: number;
  roll: boolean;
  air: boolean;
}

export class DashScene implements Scene {
  private readonly app: AppContext;
  private readonly fixedSeed: number | null;
  private readonly startZ: number;
  sim: DashSim;
  state: State = 'ready';
  private scenery: SceneryGen;
  private props: Prop[] = [];
  private readonly particles = new Particles();
  private t = 0;
  private timer = 0;
  private resume = 0;
  private camX = 0;
  private camY: number = DASH.camHeight;
  private flash = 0;
  private flashColor = '255,255,255';
  private shake = 0;
  private chase = 1;
  private grab = 0;
  private drone = { x: 0, y: 3, side: 1, vx: 0 };
  private petX = 0;
  private petSide = 1;
  private petTrail: PetSample[] = [];
  /** 0..1: a walking pet stays behind on the ground while the runner flies with the jetpack. */
  private petAway = 0;
  private petGroundY = 0;
  private coinStreak = 0;
  private coinStreakTimer = 0;
  private toasts: Toast[] = [];
  private swipe: { x: number; y: number; done: boolean; t: number; moved: number; playing: boolean } | null = null;
  /** Time of the last tap (for the double tap that starts the hoverboard). */
  private lastTap = -Infinity;
  /** When the hoverboard broke (for the shards), -1 = not broken. */
  private boardBroke = -1;
  /** When the board's trick on a jump started (-inf = no trick). */
  private boardTrick = -Infinity;
  /** Flip the board the other way every second trick. */
  private trickDir = 1;
  /** When the last double jump started (for the spin). */
  private doubleAt = -Infinity;
  private bestBefore = 0;
  private bestWorldBefore = 0;
  private newBest = false;
  private passedBest = false;
  private newWorld = false;
  private finished = false;
  private unsaved = 0;
  private pruneTimer = 0;
  private questTimer = 0;
  private readonly questsShown = new Set<string>();
  private questsDone: QuestDef[] = [];
  private flameTimer = 0;
  /** The selected hero runner's look (null for the normal runners). */
  private hero: HeroLook | null = null;
  private heroTimer = 0;
  private rings: Ring[] = [];
  private banner: Banner | null = null;

  /** seed and startZ are for tests: same track every time, or start further into the run. */
  constructor(app: AppContext, seed?: number, startZ = 0) {
    this.app = app;
    this.fixedSeed = seed ?? null;
    this.startZ = startZ;
    this.sim = new DashSim(0, startZ);
    this.scenery = new SceneryGen(0, startZ);
    this.reset();
  }

  private newSeed(): number {
    return this.fixedSeed ?? Math.floor(Math.random() * 1e9);
  }

  private reset(): void {
    const seed = this.newSeed();
    const runner = findRunner(this.app.save.dash.selected);
    this.sim = new DashSim(seed, this.startZ, abilitiesOf(runner.id));
    this.hero = runner.hero ? heroLook(runner.id) : null;
    this.heroTimer = 0;
    this.rings = [];
    this.banner = null;
    this.scenery = new SceneryGen(seed + 1, this.startZ);
    this.props = [];
    this.scenery.fill(this.startZ + DASH.far + 30, this.props);
    this.state = 'ready';
    this.timer = 0;
    this.resume = 0;
    this.camX = 0;
    this.camY = DASH.camHeight;
    this.flash = 0;
    this.shake = 0;
    this.chase = 1;
    this.grab = 0;
    this.drone = { x: 0, y: 3, side: 1, vx: 0 };
    this.petX = 0;
    this.petSide = 1;
    this.petTrail = [];
    this.petAway = 0;
    this.petGroundY = 0;
    this.toasts = [];
    this.swipe = null;
    this.lastTap = -Infinity;
    this.boardBroke = -1;
    this.boardTrick = -Infinity;
    this.doubleAt = -Infinity;
    const save = this.app.save.dash;
    if (migrateHoverboards(save)) this.app.persist();
    this.bestBefore = save.best;
    this.bestWorldBefore = save.progress['best-world'] ?? 1;
    this.newBest = false;
    this.passedBest = false;
    this.newWorld = false;
    this.finished = false;
    this.unsaved = 0;
    this.questsShown.clear();
    this.questsDone = [];
    this.particles.clear();
    this.app.audio.playMusic(musicAt(this.startZ));
  }

  // ------------------------------------------------------------ input

  private start(): void {
    if (this.state !== 'ready') return;
    this.state = 'playing';
    this.app.audio.sfx('click');
  }

  private act(a: Action): void {
    if (this.state === 'ready') this.start();
    if (this.state === 'playing' && this.resume <= 0) this.sim.input(a);
  }

  onAction(): void {
    if (this.state === 'over') {
      if (this.timer > 0.4) this.reset();
      return;
    }
    if (this.state === 'paused') {
      this.unpause();
      return;
    }
    if (this.state === 'ready') {
      this.start();
      return;
    }
    this.act('jump');
  }

  onKey(dir: Direction, down: boolean): void {
    if (!down) return;
    if (this.state === 'over' || this.state === 'paused') return;
    const map: Record<Direction, Action> = { left: 'left', right: 'right', up: 'jump', down: 'roll' };
    this.act(map[dir]);
  }

  onPointerDown(x: number, y: number): void {
    if (clickButtons(this.buttons(), x, y, this.app.audio)) return;
    if (this.state === 'over' || this.state === 'paused') return;
    // the tap that starts the run does not count for a double tap
    const playing = this.state === 'playing';
    if (this.state === 'ready') this.start();
    this.swipe = { x, y, done: false, t: this.t, moved: 0, playing };
  }

  onPointerMove(x: number, y: number): void {
    const s = this.swipe;
    if (!s || s.done) return;
    const dx = x - s.x;
    const dy = y - s.y;
    s.moved = Math.max(s.moved, Math.abs(dx), Math.abs(dy));
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_DIST) return;
    s.done = true;
    if (Math.abs(dx) > Math.abs(dy)) this.act(dx < 0 ? 'left' : 'right');
    else this.act(dy < 0 ? 'jump' : 'roll');
  }

  onPointerUp(x: number, y: number): void {
    const s = this.swipe;
    if (s && !s.done) this.onPointerMove(x, y);
    // a tap: (almost) no movement, short, never part of a swipe. Two taps quickly = hoverboard.
    if (s && !s.done && s.playing && s.moved < TAP_DIST && this.t - s.t < TAP_TIME) {
      if (this.t - this.lastTap < DASH.doubleTap) {
        this.lastTap = -Infinity;
        this.useHoverboard(false);
      } else {
        this.lastTap = this.t;
      }
    }
    this.swipe = null;
  }

  /** H key: hoverboard. */
  onKeyCode(code: string): void {
    if (code === 'KeyH') this.useHoverboard(true);
  }

  /**
   * Starts a hoverboard from the stock (several per run, one at a time).
   * byKey: the player asked on purpose, so explain why not.
   */
  private useHoverboard(byKey: boolean): void {
    if (this.state !== 'playing' || this.resume > 0) return;
    const save = this.app.save.dash;
    const sim = this.sim;
    if (sim.active.hover > 0) return; // already riding one
    if (hoverStock(save) <= 0) {
      if (byKey || sim.stats.hovers > 0) this.say('Keine Hoverboards mehr · im Shop für 800', POWER_COLORS.hover);
      return;
    }
    if (sim.airRide) {
      if (byKey) this.say('Erst nach dem Flug', POWER_COLORS.hover);
      return;
    }
    if (!sim.canHover) return; // a moment after one broke
    if (sim.activateHover()) {
      takeHoverboard(save);
      this.app.persist();
    }
  }

  /** Escape / back: pauses a running game; in the pause it continues. */
  onBack(): void {
    if (this.state === 'playing') {
      this.pause();
      return;
    }
    if (this.state === 'paused') {
      this.unpause();
      return;
    }
    this.leave();
  }

  private pause(): void {
    this.state = 'paused';
    this.swipe = null;
    this.app.persist();
  }

  private unpause(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.resume = RESUME_TIME;
  }

  /** Back to the Street Dash menu (ends a running game). */
  private leave(): void {
    if (this.state === 'playing' || this.state === 'paused' || this.state === 'dying') this.finish();
    else this.app.persist();
    this.app.setScene(new DashHubScene(this.app));
  }

  private buttons(): Button[] {
    const list: Button[] = [];
    if (this.state === 'playing') {
      list.push({ ...backButton(() => this.pause()), label: 'II', size: 22 });
    } else if (this.state !== 'paused') {
      list.push(backButton(() => this.leave()));
    }
    if (this.state === 'paused') {
      list.push(
        { x: 75, y: 400, w: 300, h: 76, label: 'Weiter', sub: this.app.isTouch ? undefined : 'Leertaste', color: '#7cff4d', onClick: () => this.unpause() },
        { x: 75, y: 496, w: 300, h: 56, label: 'Lauf beenden', size: 22, color: '#ff8a7a', onClick: () => this.leave() },
      );
    }
    if (this.state === 'over') {
      list.push(
        {
          x: 75,
          y: 612,
          w: 300,
          h: 70,
          label: 'Nochmal',
          sub: this.app.isTouch ? undefined : 'Leertaste',
          color: '#ffc21a',
          onClick: () => this.reset(),
        },
        { x: 75, y: 698, w: 300, h: 50, label: 'Menü', size: 22, color: '#8f86c9', onClick: () => this.leave() },
      );
    }
    return list;
  }

  // ------------------------------------------------------------ game flow

  private runResult(): RunResult {
    const sim = this.sim;
    return {
      distance: Math.floor(sim.runner.z - this.startZ),
      coins: sim.coinsRun,
      score: Math.floor(sim.score),
      world: worldAt(sim.runner.z) + 1,
      stats: sim.stats,
    };
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    const save = this.app.save.dash;
    const run = this.runResult();
    // a test start further into the run does not count for the world quests
    if (this.startZ > 0) run.world = Math.min(run.world, worldAt(this.startZ) + 1);
    const before = save.best;
    recordRun(save, run);
    if (save.best > before) this.newBest = this.bestBefore > 0 || run.score > 0;
    this.questsDone = checkQuests(save);
    this.app.persist();
  }

  update(dt: number): void {
    this.t += dt;
    this.particles.update(dt);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.shake = Math.max(0, this.shake - dt);
    this.coinStreakTimer -= dt;
    if (this.coinStreakTimer < 0) this.coinStreak = 0;
    const toast = this.toasts[0];
    if (toast) {
      toast.age += dt;
      if (toast.age > (toast.big ? 3 : 2.4)) this.toasts.shift();
    }
    for (const ring of this.rings) ring.age += dt;
    this.rings = this.rings.filter((ring) => ring.age < 0.55);
    if (this.banner) {
      this.banner.age += dt;
      if (this.banner.age > BANNER_TIME) this.banner = null;
    }

    const sim = this.sim;
    const r = sim.runner;
    switch (this.state) {
      case 'ready':
      case 'paused':
        break;
      case 'playing':
        if (this.resume > 0) {
          this.resume -= dt;
          break;
        }
        sim.step(dt);
        this.handleEvents();
        this.liveQuests(dt);
        if (sim.over) {
          this.state = 'dying';
          this.timer = 0;
        }
        break;
      case 'dying':
        this.timer += dt;
        if (sim.over === 'caught') this.grab = Math.min(1, this.grab + dt * 2.2);
        if (this.timer > 1.2) {
          this.state = 'over';
          this.timer = 0;
          this.finish();
          if (this.newBest || this.questsDone.length > 0) this.app.audio.sfx('win');
        }
        break;
      case 'over':
        this.timer += dt;
        break;
    }
    if (this.state === 'paused') return;

    // the drone comes close at the start and after a stumble, otherwise it falls back out of view
    const close = this.state === 'ready' || sim.chaserClose || sim.over === 'caught';
    this.chase += ((close ? 1 : 0) - this.chase) * Math.min(1, dt * (close ? 3 : 0.7));
    if (r.x > 0.3) this.drone.side = -1;
    else if (r.x < -0.3) this.drone.side = 1;
    const caught = sim.over === 'caught' ? this.grab : 0;
    const dx = lerp(r.x + this.drone.side * 0.75, r.x, caught);
    const nx = this.drone.x + (dx - this.drone.x) * Math.min(1, dt * (caught > 0 ? 6 : 2.4));
    this.drone.vx = dt > 0 ? (nx - this.drone.x) / dt : 0;
    this.drone.x = nx;
    const dy = lerp(Math.min(7.2, r.y * 0.9 + 2.5 + (1 - this.chase) * 1.6) + Math.sin(this.t * 2.1) * 0.12, r.y + 2.05, caught);
    this.drone.y += (dy - this.drone.y) * Math.min(1, dt * 3);

    // pet: follows the runner's moves a moment later
    // a walking pet cannot follow a jetpack flight: it stays on the ground, falls back and fades
    const walker = !findPet(this.app.save.dash.picks.pet ?? 'none').fly;
    const airborne = sim.airRide || r.glide;
    const stayBehind = walker && airborne;
    if (!airborne) this.petGroundY = r.grounded ? r.y : this.petGroundY;
    this.petAway += ((stayBehind ? 1 : 0) - this.petAway) * Math.min(1, dt * (stayBehind ? 2.5 : 1.5));
    if (stayBehind) this.petTrail.push({ t: this.t, x: r.x, y: this.petGroundY, roll: false, air: false });
    else this.petTrail.push({ t: this.t, x: r.x, y: r.y, roll: r.roll > 0, air: !r.grounded });
    while (this.petTrail.length > 2 && this.petTrail[1].t < this.t - PET_DELAY) this.petTrail.shift();
    const lane = runnerLane(r);
    if (lane > 0) this.petSide = -1;
    else if (lane < 0) this.petSide = 1;
    const lag = this.petTrail[0];
    this.petX += (lag.x + this.petSide * 0.62 - this.petX) * Math.min(1, dt * 8);

    // camera
    const tx = r.x * DASH.camFollowX;
    const ty = Math.min(DASH.camMaxY, DASH.camHeight + r.y * DASH.camFollowY);
    this.camX += (tx - this.camX) * Math.min(1, dt * 9);
    this.camY += (ty - this.camY) * Math.min(1, dt * (r.y > DASH.vehicleH + 0.5 ? 3 : 6));

    // effects of the power-ups
    if (this.state === 'playing' && (sim.active.jetpack > 0 || (r.glide && sim.lastRide === 'jetpack'))) this.jetpackFlames(dt);
    if (this.state === 'playing' && sim.active.hover > 0 && Math.random() < 0.45) this.hoverSparks();
    if (this.state === 'playing' && this.resume <= 0) this.heroTrail(dt);

    // scenery
    this.scenery.fill(r.z + DASH.far + 30, this.props);
    if (--this.pruneTimer <= 0) {
      this.pruneTimer = 30;
      const behind = r.z - DASH.camBack - 5;
      this.props = this.props.filter((p) => p.z + p.len > behind);
    }
  }

  private liveQuests(dt: number): void {
    this.questTimer -= dt;
    if (this.questTimer > 0) return;
    this.questTimer = 0.5;
    const run = this.runResult();
    if (this.startZ > 0) run.world = Math.min(run.world, worldAt(this.startZ) + 1);
    for (const q of questsReachedLive(this.app.save.dash, run, this.questsShown)) {
      this.questsShown.add(q.id);
      this.app.audio.sfx('unlock');
      this.say(`✅ Aufgabe geschafft: ${q.text}`, '#7cffb2');
    }
  }

  /** Exhaust of the jetpack: fire, sparks and smoke out of both nozzles. */
  private jetpackFlames(dt: number): void {
    this.flameTimer -= dt;
    if (this.flameTimer > 0) return;
    this.flameTimer = 0.02;
    const v = this.view();
    const r = this.sim.runner;
    if (r.z < nearZ(v)) return;
    const k = kAt(v, r.z);
    const s = (DASH.runnerH * k) / 100;
    const on = this.sim.active.jetpack > 0;
    const sx = px(v, r.x, r.z);
    // flying: the nozzles are at the hips of the flat body; gliding down: on the back of the upright body
    const ny = py(v, r.y, r.z) + (on ? -20 : -46) * s;
    for (const side of [-1, 1]) {
      const nx = sx + side * (on ? 8 : 9) * s;
      for (let i = 0; i < (on ? 2 : 1); i++) {
        this.particles.emit({
          x: nx + rand(-2, 2) * s,
          y: ny,
          vx: rand(-45, 45),
          vy: rand(260, 420) * (on ? 1 : 0.6),
          life: rand(0.16, 0.3),
          size: rand(7, 12) * s * (on ? 1 : 0.6),
          color: Math.random() < 0.5 ? 'rgba(255,150,50,0.85)' : 'rgba(255,214,90,0.9)',
          glow: true,
        });
      }
      this.particles.emit({
        x: nx,
        y: ny + 30 * s,
        vx: rand(-70, 70),
        vy: rand(120, 220),
        life: rand(0.5, 0.9),
        size: rand(8, 14) * s * (on ? 1 : 0.7),
        color: on ? 'rgba(205,205,215,0.32)' : 'rgba(205,205,215,0.22)',
        drag: 2.2,
      });
      if (on && Math.random() < 0.35) {
        this.particles.emit({
          x: nx,
          y: ny + 10 * s,
          vx: rand(-170, 170),
          vy: rand(160, 360),
          life: rand(0.3, 0.5),
          size: rand(2, 3.2),
          color: '#fff3b0',
          shape: 'spark',
          glow: true,
          drag: 1.5,
        });
      }
    }
  }

  /** The hoverboard leaves a trail in the colors of its skin. */
  private hoverSparks(): void {
    const v = this.view();
    const r = this.sim.runner;
    if (r.z < nearZ(v)) return;
    const k = kAt(v, r.z);
    const skin = pickedBoardSkin(this.app.save.dash);
    const soft = skin.trailShape === 'circle';
    this.particles.emit({
      x: px(v, r.x, r.z) + rand(-0.3, 0.3) * k,
      y: py(v, r.y + 0.05, r.z),
      vx: rand(-40, 40),
      vy: rand(60, 160),
      life: rand(0.25, soft ? 0.7 : 0.45),
      size: soft ? rand(4, 8) : rand(2, 3.5),
      color: skin.trail[Math.floor(Math.random() * skin.trail.length)],
      shape: skin.trailShape,
      glow: !soft,
      drag: soft ? 2 : 0,
    });
  }

  /**
   * Particles of a hero runner: a trail while running (more for the expensive ones) and sparks
   * spraying off the ground while rolling. Capped: at most one particle every 25 ms.
   */
  private heroTrail(dt: number): void {
    const look = this.hero;
    const sim = this.sim;
    const r = sim.runner;
    if (!look || sim.over) return;
    this.heroTimer -= dt;
    if (this.heroTimer > 0) return;
    const rolling = r.roll > 0 && r.grounded;
    const every = look.tier === 4 ? 0.016 : look.tier === 3 ? 0.025 : look.tier === 2 ? 0.04 : 0.07;
    this.heroTimer = rolling ? Math.min(every, 0.03) : every;
    const v = this.view();
    if (r.z < nearZ(v)) return;
    const k = kAt(v, r.z);
    const height = DASH.runnerH * k * RUNNER_SCALE;
    const sx = px(v, r.x, r.z);
    const sy = py(v, r.y, r.z);
    const color = look.trail[Math.floor(Math.random() * look.trail.length)];
    if (rolling && look.tier >= 2) {
      // sparks spraying back from the ground
      this.particles.emit({
        x: sx + rand(-0.15, 0.15) * k,
        y: sy - 2,
        vx: rand(-300, 300) * (look.tier >= 3 ? 1.2 : 0.9),
        vy: rand(60, 260),
        gravity: 500,
        drag: 1.5,
        life: rand(0.25, 0.5),
        size: rand(2, look.tier >= 3 ? 4 : 3),
        color,
        shape: 'spark',
        glow: true,
      });
      return;
    }
    const soft = look.trailShape === 'circle';
    this.particles.emit({
      x: sx + rand(-0.28, 0.28) * k,
      y: sy - rand(0.05, look.tier >= 3 ? 1 : 0.6) * height,
      vx: rand(-30, 30),
      vy: rand(50, 150),
      drag: soft ? 2 : 0.5,
      life: rand(0.35, look.tier >= 3 ? 0.8 : 0.6),
      size: soft ? rand(2.5, 5) : rand(1.6, look.tier >= 3 ? 3.6 : 2.8),
      color,
      shape: look.trailShape,
      glow: !soft,
    });
  }

  private emitAt(x: number, y: number, z: number, count: number, color: string, opts: { up?: number; spread?: number; size?: number } = {}): void {
    const v = this.view();
    if (z < nearZ(v)) return;
    const sx = px(v, x, z);
    const sy = py(v, y, z);
    const spread = opts.spread ?? 160;
    this.particles.burst(sx, sy, count, () => ({
      vx: rand(-spread, spread),
      vy: rand(-(opts.up ?? 200), 60),
      gravity: 500,
      drag: 2,
      life: rand(0.3, 0.6),
      size: rand(1.5, opts.size ?? 3.5),
      color,
      shape: Math.random() < 0.5 ? 'spark' : 'circle',
      glow: true,
    }));
  }

  private say(text: string, color: string, big = false): void {
    if (this.toasts.length >= 4) this.toasts.splice(1, 1);
    this.toasts.push({ text, color, age: 0, big });
  }

  private handleEvents(): void {
    const sim = this.sim;
    const r = sim.runner;
    const audio = this.app.audio;
    const look = ZONES[lookIndex(r.z)];
    for (const e of sim.events) {
      switch (e.type) {
        case 'jump':
          audio.sfx('jump');
          this.emitAt(r.x, r.y, r.z, 6, 'rgba(255,255,255,0.8)', { up: 40, spread: 90 });
          if (sim.active.hover > 0) this.startBoardTrick();
          if (this.hero && this.hero.tier >= 2) {
            // a hero jumps with a ring of light (and a burst of sparks for the best ones)
            const v = this.view();
            this.rings.push({ x: px(v, r.x, r.z), y: py(v, r.y, r.z), size: kAt(v, r.z) * (this.hero.tier >= 3 ? 1.5 : 1), color: this.hero.glow, age: 0 });
            if (this.hero.tier >= 3) this.emitAt(r.x, r.y + 0.2, r.z, 16, this.hero.trail[0], { up: 260, spread: 260, size: 4 });
            if (this.hero.tier === 4) {
              // the most expensive hero: a second ring and a splash in all its colors
              this.rings.push({ x: px(v, r.x, r.z), y: py(v, r.y, r.z), size: kAt(v, r.z) * 2.2, color: this.hero.trail[1] ?? this.hero.glow, age: -0.08 });
              for (const c of this.hero.trail) this.emitAt(r.x, r.y + 0.3, r.z, 6, c, { up: 300, spread: 300, size: 4.5 });
            }
          }
          break;
        case 'doubleJump': {
          // a spin in the air and a puff of air below the feet
          audio.sfx('jump');
          audio.sfx('whoosh');
          this.doubleAt = this.t;
          const v = this.view();
          const k = kAt(v, r.z);
          this.rings.push({ x: px(v, r.x, r.z), y: py(v, r.y, r.z), size: k * 1.3, color: 'rgba(235,248,255,0.95)', age: 0 });
          this.emitAt(r.x, r.y, r.z, 14, 'rgba(255,255,255,0.85)', { up: -60, spread: 220, size: 4 });
          if (this.hero) this.emitAt(r.x, r.y + 0.3, r.z, 10, this.hero.glow, { up: 120, spread: 200, size: 3.5 });
          if (sim.active.hover > 0) this.startBoardTrick();
          break;
        }
        case 'land':
          if (e.speed > 4) {
            audio.sfx('land');
            const v = this.view();
            this.particles.burst(px(v, r.x, r.z), py(v, r.y, r.z), 8, () => ({
              vx: rand(-120, 120),
              vy: rand(-40, 10),
              drag: 4,
              life: rand(0.25, 0.45),
              size: rand(2, 4),
              color: look.night ? 'rgba(180,170,255,0.6)' : 'rgba(255,255,255,0.75)',
            }));
          }
          break;
        case 'roll':
          audio.sfx('slide');
          break;
        case 'switch':
          audio.sfx('whoosh');
          break;
        case 'bump':
          this.shake = Math.max(this.shake, 0.2);
          break;
        case 'stumble':
          audio.sfx('hit');
          this.flash = 0.45;
          this.flashColor = '255,80,80';
          this.shake = Math.max(this.shake, 0.25);
          this.say('Vorsicht! Die Drohne ist hinter dir!', '#ff8a7a');
          break;
        case 'caught':
          audio.sfx('crash');
          this.flash = 0.8;
          this.flashColor = '255,60,60';
          this.shake = 0.5;
          break;
        case 'crash':
          audio.sfx('crash');
          this.flash = 1;
          this.flashColor = '255,255,255';
          this.shake = 0.55;
          this.emitAt(r.x, r.y + 1, r.z + 0.5, 26, '#ffffff', { up: 320, spread: 260, size: 5 });
          break;
        case 'shield': {
          audio.sfx('hit');
          audio.sfx('powerup', 3);
          this.flash = 0.6;
          this.flashColor = '94,200,255';
          this.shake = 0.3;
          const o = e.obstacle;
          this.emitAt(laneX(o.lane), 1.2, Math.max(frontAt(o, r.z), r.z + 0.5), 30, POWER_COLORS.shield, { up: 340, spread: 280, size: 5 });
          this.say('Schutzblase geplatzt!', POWER_COLORS.shield);
          break;
        }
        case 'smash': {
          audio.sfx('hit');
          this.shake = Math.max(this.shake, 0.25);
          const o = e.obstacle;
          this.emitAt(laneX(o.lane), 1, Math.max(frontAt(o, r.z), r.z + 0.5), 20, '#ffd27a', { up: 300, spread: 240, size: 4 });
          break;
        }
        case 'coin': {
          this.coinStreak = Math.min(14, this.coinStreak + 1);
          this.coinStreakTimer = 0.6;
          audio.sfx('coin', this.coinStreak);
          this.app.save.dash.coins += 1;
          if (++this.unsaved >= 25) {
            this.unsaved = 0;
            this.app.persist();
          }
          const c = e.coin;
          this.emitAt(laneX(c.lane), c.y, Math.max(coinZ(c, r.z), r.z), 5, '#e8f1fb', { up: 160, spread: 120, size: 3 });
          break;
        }
        case 'power':
          audio.sfx('powerup');
          this.say(`${POWER_NAMES[e.kind]}!`, POWER_COLORS[e.kind]);
          this.emitAt(r.x, r.y + 1, r.z + 0.5, 24, POWER_COLORS[e.kind], { up: 260, spread: 220, size: 4 });
          if (e.kind === 'jetpack' || e.kind === 'pogo') audio.sfx('whoosh');
          if (e.kind === 'pogo') audio.sfx('jump');
          break;
        case 'jetpackEnd':
          this.say('Landeanflug …', POWER_COLORS.jetpack);
          break;
        case 'pogoEnd':
          this.say('Landeanflug …', POWER_COLORS.pogo);
          break;
        case 'gift': {
          audio.sfx('unlock');
          const it = e.item;
          this.say(`Geschenk: ${POWER_NAMES[it.kind]}!`, POWER_COLORS[it.kind]);
          this.emitAt(laneX(it.lane), it.y, it.z, 26, POWER_COLORS[it.kind], { up: 260, spread: 200, size: 4 });
          break;
        }
        case 'hover':
          audio.sfx('powerup');
          audio.sfx('whoosh');
          this.say('Hoverboard!', POWER_COLORS.hover);
          this.emitAt(r.x, r.y + 0.1, r.z + 0.3, 30, POWER_COLORS.hover, { up: 220, spread: 240, size: 4 });
          break;
        case 'hoverBreak': {
          this.boardTrick = -Infinity;
          audio.sfx('crash');
          audio.sfx('hit');
          this.flash = 0.6;
          this.flashColor = '61,245,255';
          this.shake = Math.max(this.shake, 0.4);
          this.boardBroke = this.t;
          const o = e.obstacle;
          this.emitAt(laneX(o.lane), 1, Math.max(frontAt(o, r.z), r.z + 0.5), 20, '#ffd27a', { up: 300, spread: 240, size: 4 });
          const skin = pickedBoardSkin(this.app.save.dash);
          this.emitAt(r.x, r.y + 0.15, r.z + 0.2, 26, skin.trail[0], { up: 340, spread: 300, size: 5 });
          this.emitAt(r.x, r.y + 0.15, r.z + 0.2, 16, skin.trail[skin.trail.length - 1], { up: 300, spread: 260, size: 4 });
          this.say(
            hoverStock(this.app.save.dash) > 0 ? `Hoverboard zerbrochen! Noch ${hoverStock(this.app.save.dash)} übrig` : 'Hoverboard zerbrochen!',
            POWER_COLORS.hover,
          );
          break;
        }
        case 'ability': {
          const info = abilityInfo(this.app.save.dash.selected);
          if (!info) break;
          audio.sfx('powerup', 4);
          audio.sfx('unlock');
          const parts: string[] = [];
          if (e.kinds.includes('score')) parts.push(`×${sim.boostMult} Punkte · ${Math.round(sim.boostTotal)} s`);
          if (e.kinds.includes('shield')) parts.push('Schutzblase');
          if (e.kinds.includes('jump')) parts.push('Sprungfedern · 10 s');
          const title = e.kinds.includes('score') ? info.banner : `${info.name.toUpperCase()}!`;
          this.banner = { title, sub: parts.join(' + '), color: info.color, age: 0 };
          this.flash = 0.45;
          this.flashColor = '255,255,255';
          const v = this.view();
          this.rings.push({ x: px(v, r.x, r.z), y: py(v, r.y, r.z) - DASH.runnerH * RUNNER_SCALE * kAt(v, r.z) * 0.5, size: kAt(v, r.z) * 2.2, color: info.color, age: 0 });
          this.emitAt(r.x, r.y + 1, r.z + 0.3, 30, info.color, { up: 320, spread: 300, size: 5 });
          break;
        }
        case 'revive': {
          const info = abilityInfo(this.app.save.dash.selected);
          const color = info?.color ?? '#ffffff';
          audio.sfx('powerup', 5);
          audio.sfx('hit');
          this.flash = 0.8;
          this.flashColor = '255,240,200';
          this.shake = Math.max(this.shake, 0.35);
          this.banner = { title: 'EXTRA-LEBEN!', sub: `${info?.name ?? ''} · noch ${sim.lives}`, color, age: 0 };
          const o = e.obstacle;
          if (o) this.emitAt(laneX(o.lane), 1, Math.max(frontAt(o, r.z), r.z + 0.5), 24, '#ffd27a', { up: 300, spread: 260, size: 4 });
          this.emitAt(r.x, r.y + 1, r.z + 0.3, 40, color, { up: 380, spread: 320, size: 6 });
          const v = this.view();
          this.rings.push({ x: px(v, r.x, r.z), y: py(v, r.y, r.z) - DASH.runnerH * RUNNER_SCALE * kAt(v, r.z) * 0.5, size: kAt(v, r.z) * 2.6, color, age: 0 });
          break;
        }
        case 'zone': {
          audio.sfx('unlock');
          audio.playMusic(musicAt(r.z));
          const world = worldAt(r.z) + 1;
          this.say(worldTitle(r.z), '#ffffff', true);
          if (!this.newWorld && world > this.bestWorldBefore && this.startZ === 0) {
            this.newWorld = true;
            this.say('🏅 Neue Welt entdeckt!', '#ffe27a');
          }
          this.flash = 0.5;
          this.flashColor = '255,255,255';
          break;
        }
      }
    }
    sim.events = [];
    if (!this.passedBest && this.bestBefore > 0 && sim.score > this.bestBefore) {
      this.passedBest = true;
      audio.sfx('unlock');
      this.say('🏆 Neuer Rekord!', '#ffe27a');
    }
  }

  // ------------------------------------------------------------ drawing

  private view(): View {
    return { x: this.camX, y: this.camY, z: this.sim.runner.z - DASH.camBack };
  }

  /** Height of the ground below the runner (for the shadow). */
  private groundBelow(): number {
    const sim = this.sim;
    const r = sim.runner;
    if (r.grounded) return r.y;
    const lane = runnerLane(r);
    let best = 0;
    for (const o of sim.obstacles) {
      if (o.lane !== lane || sim.broken.has(o) || !hasSurface(o)) continue;
      const f = frontAt(o, r.z);
      if (r.z < f || r.z > f + o.len) continue;
      const top = topAt(o, r.z - f);
      if (top <= r.y + 0.01) best = Math.max(best, top);
    }
    return best;
  }

  render(ctx: CanvasRenderingContext2D): void {
    const sim = this.sim;
    const r = sim.runner;
    ctx.save();
    if (this.shake > 0 && this.state !== 'paused') {
      const s = this.shake * 14;
      ctx.translate(rand(-s, s), rand(-s, s));
    }
    const v = this.view();

    // sky with a soft change to the next world
    const here = lookIndex(r.z);
    const boundary = nextZoneStart(r.z);
    const nextLook = lookIndex(boundary + 1);
    const blend = smoothstep(boundary - 120, boundary - 5, r.z);
    drawSky(ctx, here, this.t, this.camX);
    if (blend > 0) drawSky(ctx, nextLook, this.t, this.camX, blend);
    drawGround(ctx, v, this.t);
    for (const p of this.props) if (p.kind === 'tunnel' && p.z + p.len > nearZ(v) && p.z < v.z + DASH.far) drawTunnelFloor(ctx, v, p);
    drawHaze(ctx, here, 1 - blend);
    if (blend > 0) drawHaze(ctx, nextLook, blend);

    this.drawWorld(ctx, v);

    drawWeather(ctx, blend > 0.5 ? nextLook : here, this.t, sim.speed);
    this.drawSpeedLines(ctx);
    ctx.restore();

    if (sim.chaserClose && this.state === 'playing' && sim.sinceStumble < DASH.stumbleWindow) {
      const pulse = 0.5 + 0.5 * Math.sin(this.t * 8);
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.62);
      g.addColorStop(0, 'rgba(255,0,0,0)');
      g.addColorStop(1, `rgba(255,30,30,${0.18 + pulse * 0.14})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(${this.flashColor},${this.flash * 0.6})`;
      ctx.fillRect(0, 0, W, H);
    }
    this.drawRings(ctx);
    this.particles.render(ctx);
    this.drawHud(ctx);
    if (this.state === 'ready') this.drawReady(ctx);
    if (this.state === 'paused') this.drawPause(ctx);
    if (this.state === 'over') this.drawGameOver(ctx);
    if (this.state === 'playing' && this.resume > 0) this.drawCountdown(ctx);
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  /** Rings of light growing out of the runner (hero jumps, abilities). */
  private drawRings(ctx: CanvasRenderingContext2D): void {
    if (this.rings.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const ring of this.rings) {
      if (ring.age < 0) continue;
      const k = ring.age / 0.55;
      const rr = ring.size * (0.3 + k * 0.9);
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 6 * (1 - k) + 1;
      ctx.beginPath();
      ctx.ellipse(ring.x, ring.y, rr, rr * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 * (1 - k) + 0.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Collects everything that stands in the world and draws it in the painter's order. */
  private drawWorld(ctx: CanvasRenderingContext2D, v: View): void {
    const sim = this.sim;
    const r = sim.runner;
    const items: Item[] = [];
    const n = nearZ(v);
    const farZ = v.z + DASH.far;
    const add = (
      x0: number,
      x1: number,
      y0: number,
      y1: number,
      z0: number,
      z1: number,
      draw: () => void,
      sprite = false,
    ): void => {
      if (z1 < n || z0 > farZ) return;
      const s = screenBox(v, x0, x1, y0, y1, z0, z1);
      if (s.sx1 < 0 || s.sx0 > W || s.sy1 < 0 || s.sy0 > H) return;
      items.push({ x0, x1, y0, z0, z1, sprite, ...s, dist: Math.max(z0, n) - v.z, draw });
    };

    for (const p of this.props) {
      if (p.z + p.len + 0.5 < n || p.z - 0.5 > farZ) continue;
      for (const b of propBoxes(p)) {
        const part: PropPart = b.part;
        add(b.x0, b.x1, b.y0, b.y1, b.z0, b.z1, () => drawProp(ctx, v, p, this.t, part));
      }
    }
    for (const o of sim.obstacles) {
      const front = frontAt(o, r.z);
      const b = obstacleBox(o, front);
      const broken = sim.broken.get(o);
      add(b.x0, b.x1, b.y0, b.y1, b.z0, b.z1, () =>
        drawObstacle(ctx, v, o, front, this.t, broken === undefined ? undefined : sim.time - broken),
      );
    }
    for (const c of sim.coins) {
      if (c.taken) continue;
      const k = c.pull > 0 ? c.pull * c.pull : 0;
      const x = lerp(laneX(c.lane), r.x, k);
      const y = lerp(c.y, r.y + 1, k);
      const cz = coinZ(c, r.z);
      const z = k > 0 ? lerp(cz, r.z + 0.3, k) : cz;
      if (z < n + 0.2) continue;
      const fade = c.born !== undefined ? clamp01(c.born * 3) : 1;
      add(x - 0.35, x + 0.35, y - 0.35, y + 0.35, z - 0.05, z + 0.05, () => {
        if (fade < 1) ctx.globalAlpha *= fade;
        drawCoinAt(ctx, v, x, y, z, this.t);
      }, true);
    }
    for (const p of sim.powers) {
      if (p.taken) continue;
      const x = laneX(p.lane);
      const fade = p.born !== undefined ? clamp01(p.born * 4) : 1;
      add(x - 0.5, x + 0.5, p.y - 0.5, p.y + 0.5, p.z - 0.1, p.z + 0.1, () => {
        if (fade < 1) ctx.globalAlpha *= fade;
        drawPowerAt(ctx, v, p.kind, x, p.y, p.z, this.t);
      }, true);
    }
    add(r.x - 0.42, r.x + 0.42, r.y, r.y + DASH.runnerH, r.z - 0.25, r.z + 0.25, () => this.drawRunner(ctx, v), true);

    // pet
    const pet = findPet(this.app.save.dash.picks.pet ?? 'none');
    if (pet.id !== 'none') {
      const lag = this.petTrail[0] ?? { x: r.x, y: r.y, roll: false, air: false };
      const pz = r.z - 0.9 - this.petAway * 3.5;
      const px0 = this.petX;
      const py0 = lag.y;
      const petAlpha = 1 - this.petAway;
      if (petAlpha > 0.03) add(px0 - 0.35, px0 + 0.35, py0, py0 + pet.height, pz - 0.2, pz + 0.2, () => {
        const k = kAt(v, pz);
        ctx.save();
        ctx.globalAlpha *= petAlpha;
        drawPet(ctx, pet.id, px(v, px0, pz), py(v, py0, pz), k * RUNNER_SCALE, {
          facing: 'back',
          pose: this.state === 'ready' || this.state === 'over' ? 'idle' : lag.roll ? 'roll' : lag.air ? 'jump' : 'run',
          phase: this.state === 'ready' ? this.t * 4 : r.z * 1.6,
          t: this.t,
        });
        ctx.restore();
      }, true);
    }

    // drone
    const caught = sim.over === 'caught' ? this.grab : 0;
    const back = lerp(8.5, 2.4, this.chase);
    const dz = r.z - lerp(back, 0.75, caught);
    const droneAlpha = caught > 0 ? 1 : smoothstep(0.6, 0.92, this.chase);
    if (dz > n + 0.3 && droneAlpha > 0) {
      const d = this.drone;
      add(d.x - 0.7, d.x + 0.7, d.y - 0.5, d.y + 0.5, dz - 0.4, dz + 0.4, () => {
        ctx.globalAlpha *= droneAlpha;
        this.drawDroneAt(ctx, v, d.x, d.y, dz);
      }, true);
    }

    for (const it of paintOrder(items, v.x)) {
      const a = fogAlpha(it.dist);
      if (a <= 0) continue;
      ctx.globalAlpha = a;
      it.draw();
    }
    ctx.globalAlpha = 1;
  }

  private drawDroneAt(ctx: CanvasRenderingContext2D, v: View, x: number, y: number, z: number): void {
    const sim = this.sim;
    const r = sim.runner;
    const k = kAt(v, z);
    const sx = px(v, x, z);
    const sy = py(v, y, z);
    const alert = sim.sinceStumble < DASH.stumbleWindow || sim.over === 'caught';
    if (r.y < 0.05) drawShadow(ctx, v, x, 0, z, 1.1, clamp01(1 - (y - 1.5) / 4) * 0.8);
    // searchlight on the runner
    if (alert && this.state !== 'over') {
      const rx = px(v, r.x, r.z);
      const ry = py(v, r.y, r.z);
      const rk = kAt(v, r.z);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(sx, sy, rx, ry);
      g.addColorStop(0, 'rgba(255,90,90,0.35)');
      g.addColorStop(1, 'rgba(255,90,90,0.05)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sx - k * 0.1, sy + k * 0.2);
      ctx.lineTo(rx - rk * 0.7, ry);
      ctx.lineTo(rx + rk * 0.7, ry);
      ctx.lineTo(sx + k * 0.1, sy + k * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    drawDrone(ctx, this.app.save.dash.picks.drone ?? 'classic', sx, sy, k * 0.85, {
      facing: 'back',
      t: this.t,
      alert,
      grab: this.grab,
      tilt: clamp(this.drone.vx * 0.09, -0.4, 0.4),
      pitch: sim.over === 'caught' ? 1 : 0.55 + 0.3 * clamp01((sim.speed - 14) / 15),
    });
  }

  private drawRunner(ctx: CanvasRenderingContext2D, v: View): void {
    const sim = this.sim;
    const r = sim.runner;
    const id = this.app.save.dash.selected;
    const k = kAt(v, r.z);
    const sx = px(v, r.x, r.z);
    const ground = this.groundBelow();
    const board = sim.active.hover > 0;
    const jet = sim.active.jetpack > 0;
    const jetGlide = !jet && r.glide && sim.lastRide === 'jetpack';
    const pogo = sim.pogo || (r.glide && sim.lastRide === 'pogo');
    // the hoverboard floats a little above the ground (looks only)
    const floatY = board && !jet && !pogo ? HOVER_LIFT : 0;
    const sy = py(v, r.y + floatY, r.z);
    drawShadow(ctx, v, r.x, ground, r.z, 1.1 * RUNNER_SCALE, 1 - clamp01((r.y - ground) / 5));
    const height = DASH.runnerH * k * RUNNER_SCALE;
    const dir = r.lane - r.fromLane;
    const lean = dir * Math.sin(r.switchT * Math.PI) * 0.9;
    const flying = jet || jetGlide;
    const pose =
      this.state === 'ready'
        ? 'idle'
        : jet
          ? 'fly'
          : pogo
            ? 'pogo'
            : r.roll > 0
              ? 'roll'
              : !r.grounded
                ? 'jump'
                : board
                  ? 'board'
                  : 'run';
    const springs = sim.active.jump > 0 && (pose === 'run' || pose === 'jump' || pose === 'idle');
    const lift = springs ? height * 0.1 : 0;
    const phase = this.state === 'ready' ? this.t * 4 : r.z * 1.15;
    const dead = sim.over !== null;
    // a short blink while protected after a landing
    const blink = sim.safe > 0 && !flying && !pogo && !dead && Math.sin(this.t * 30) > 0.3;
    ctx.save();
    if (blink) ctx.globalAlpha *= 0.55;
    if (dead && sim.over === 'crash') {
      const fall = clamp01(this.timer * 3);
      ctx.translate(sx, sy);
      ctx.rotate(-fall * 1.2);
      ctx.translate(-sx, -sy);
    }
    // double jump: one full spin around the middle of the body
    const spinK = (this.t - this.doubleAt) / DOUBLE_SPIN;
    const spinning = !dead && spinK >= 0 && spinK < 1 && pose === 'jump';
    if (sim.active.double > 0) {
      const pulse = 0.75 + 0.25 * Math.sin(this.t * 6);
      drawGlow(ctx, sx, sy - height * 0.5, height * 0.75 * pulse, 'rgba(255,194,26,0.35)');
    }
    if (board && pose !== 'fly' && pose !== 'pogo') this.drawHoverboard(ctx, v, r.x, r.y + floatY, r.z);
    if (this.boardBroke >= 0 && this.t - this.boardBroke < 0.6) this.drawBoardShards(ctx, sx, sy, height, this.t - this.boardBroke);
    if (spinning) {
      const cy0 = sy - lift - height * 0.5;
      const e = spinK * spinK * (3 - 2 * spinK);
      ctx.translate(sx, cy0);
      ctx.rotate(e * Math.PI * 2 * (r.x >= 0 ? -1 : 1));
      ctx.translate(-sx, -cy0);
    }
    if (pose === 'pogo') this.drawPogoStick(ctx, sx, sy, height, lean, r.vy);
    if (springs) this.drawSprings(ctx, sx, sy, height, pose, phase, lean);
    drawRunner(ctx, id, sx, sy - lift, height, {
      phase,
      pose,
      facing: 'back',
      lean,
      spin: r.z * 1.3,
      t: this.t,
    });
    if (pose === 'pogo') this.drawPogoPegs(ctx, sx, sy, height, lean);
    if (jet) this.drawJetpackFly(ctx, sx, sy, height, lean);
    else if (jetGlide) this.drawJetpack(ctx, sx, sy - lift, height, lean);
    if (sim.active.magnet > 0) this.drawMagnetHands(ctx, sx, sy - lift, height, pose, phase, lean);
    ctx.restore();
    const cy = sy - lift - height * (pose === 'roll' ? 0.25 : 0.5);
    if (sim.active.shield > 0) {
      const rr = height * (pose === 'roll' ? 0.45 : 0.68);
      const fade = sim.active.shield < 2 && Math.sin(this.t * 20) > 0 ? 0.4 : 1;
      ctx.save();
      ctx.globalAlpha *= fade;
      // almost clear inside, so the runner stays easy to see; a thin rim and a running shimmer show it is on
      const g = ctx.createRadialGradient(sx, cy, rr * 0.55, sx, cy, rr);
      g.addColorStop(0, 'rgba(94,200,255,0)');
      g.addColorStop(0.8, 'rgba(94,200,255,0.05)');
      g.addColorStop(1, 'rgba(94,200,255,0.22)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, cy, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,225,255,0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(225,246,255,0.8)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(sx, cy, rr, this.t * 2, this.t * 2 + 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx, cy, rr, this.t * 2 + Math.PI, this.t * 2 + Math.PI + 0.5);
      ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(sx - rr * 0.45, cy - rr * 0.5, rr * 0.12, rr * 0.06, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (sim.active.double > 0) {
      // x2 badge over the head
      const bx = sx;
      const by = sy - lift - height * (pose === 'roll' ? 0.7 : 1.22) + Math.sin(this.t * 4) * 3;
      const s = Math.max(10, height * 0.13);
      fillRoundRect(ctx, bx - s * 1.3, by - s * 0.75, s * 2.6, s * 1.5, s * 0.7, POWER_COLORS.double);
      drawText(ctx, 'x2', bx, by + 1, { size: s * 1.1, weight: 900, color: '#3a2400' });
      if (Math.random() < 0.25) {
        this.particles.emit({
          x: sx + rand(-height * 0.3, height * 0.3),
          y: cy + rand(-height * 0.4, height * 0.3),
          vy: -60,
          life: 0.5,
          size: 2.5,
          color: POWER_COLORS.double,
          shape: 'spark',
          glow: true,
        });
      }
    }
  }

  /** Spring shoes: a coil under each foot that squashes with the steps. */
  private drawSprings(ctx: CanvasRenderingContext2D, sx: number, sy: number, height: number, pose: string, phase: number, lean: number): void {
    const s = height / 100;
    const a = Math.sin(phase);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(s, s);
    if (lean) ctx.rotate(lean * 0.22);
    const tucked = pose === 'jump';
    for (const side of [-1, 1]) {
      const lift = tucked ? (side < 0 ? 1 : 0.85) : pose === 'idle' ? 0 : Math.max(0, side < 0 ? a : -a);
      const footY = -10 - lift * (tucked ? 16 : 20);
      const len = tucked ? 12 : 10 - (1 - lift) * 3;
      const x = side * 8 + (tucked ? side : 0);
      // coil
      ctx.strokeStyle = POWER_COLORS.jump;
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const turns = 4;
      for (let i = 0; i <= turns * 2; i++) {
        const yy = footY + 4 + (len * i) / (turns * 2);
        const xx = x + (i % 2 === 0 ? -5 : 5);
        if (i === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // base plate
      fillRoundRect(ctx, x - 7, footY + 4 + len, 14, 3.5, 1.5, '#2f6b1a');
    }
    ctx.restore();
  }

  /** Magnet: purple glowing stripes around both hands. */
  private drawMagnetHands(ctx: CanvasRenderingContext2D, sx: number, sy: number, height: number, pose: string, phase: number, lean: number): void {
    const s = height / 100;
    const a = Math.sin(phase);
    const run = pose === 'run' || pose === 'idle';
    const speed = pose === 'idle' ? 0.35 : 1;
    const bob = run ? -Math.abs(Math.cos(phase)) * 4 * speed : pose === 'jump' ? -6 : 0;
    const tucked = pose === 'jump';
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(s, s);
    if (lean) ctx.rotate(lean * 0.22);
    ctx.translate(0, bob);
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      let hx: number;
      let hy: number;
      if (pose === 'fly') {
        hx = side * 10;
        hy = -72 - (side > 0 ? 2 : 0);
      } else if (pose === 'pogo') {
        hx = side * 21;
        hy = -53;
      } else if (pose === 'board') {
        hx = side * 37;
        hy = -61 + Math.sin(this.t * 3 + side) * 3;
      } else if (pose === 'roll') {
        hx = side * 14;
        hy = -22;
      } else if (tucked) {
        hx = side * 29;
        hy = -92;
      } else {
        const fwd = run ? side * a * speed : 0.9;
        const toward = -fwd;
        const ex = side * 16 + side * (3 + Math.max(0, toward) * 2);
        const ey = -73 + 13 - Math.max(0, -toward) * 3;
        hx = ex - side * (Math.max(0, -toward) * 5) + side * Math.max(0, toward) * 3;
        hy = ey + 12 - Math.max(0, -toward) * 9 + Math.max(0, toward) * 2;
      }
      const pulse = 0.7 + 0.3 * Math.sin(this.t * 10 + side);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, hx, hy, 18, `rgba(192,77,255,${0.6 * pulse})`);
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 2; i++) {
        ctx.strokeStyle = '#9b2be0';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.ellipse(hx, hy - 3 + i * 5, 7, 2.6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#e7b6ff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      // sparks that fly in
      ctx.fillStyle = '#f0c8ff';
      for (let i = 0; i < 3; i++) {
        const k = (this.t * 2 + i / 3 + (side > 0 ? 0.5 : 0)) % 1;
        const ang = i * 2.1 + side;
        const d = (1 - k) * 22;
        ctx.fillRect(hx + Math.cos(ang) * d - 1, hy + Math.sin(ang) * d - 1, 2.4, 2.4);
      }
    }
    ctx.restore();
  }

  /** Jetpack on the back: tanks in front of the back (we see the runner from behind), flames below. */
  private drawJetpack(ctx: CanvasRenderingContext2D, sx: number, sy: number, height: number, lean: number): void {
    const s = height / 100;
    const on = this.sim.active.jetpack > 0;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(s, s);
    if (lean) ctx.rotate(lean * 0.22);
    ctx.translate(0, -6);
    // straps and tanks
    for (const side of [-1, 1]) {
      const x = side * 9;
      const g = ctx.createLinearGradient(x - 6, 0, x + 6, 0);
      g.addColorStop(0, '#ff8a5a');
      g.addColorStop(0.5, '#ffb08a');
      g.addColorStop(1, '#c2401e');
      fillRoundRect(ctx, x - 6.5, -82, 13, 36, 6, g);
      fillRoundRect(ctx, x - 5, -48, 10, 6, 2, '#3a3f4a');
      fillRoundRect(ctx, x - 6.5, -72, 13, 3, 1.5, '#ffffff');
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x - 4.5, -79, 2.2, 26);
    }
    fillRoundRect(ctx, -4, -78, 8, 26, 3, '#3a3f4a');
    ctx.fillStyle = on ? (Math.sin(this.t * 8) > 0 ? '#7cff4d' : '#2f6b1a') : '#ff4d4d';
    ctx.fillRect(-1.5, -74, 3, 3);
    // flames out of the nozzles
    const f = 0.8 + Math.sin(this.t * 40) * 0.2;
    const len = (on ? 52 : 24) * f;
    for (const side of [-1, 1]) {
      const x = side * 9;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, x, -42 + len * 0.45, 20, on ? 'rgba(255,120,40,0.6)' : 'rgba(255,120,40,0.3)');
      ctx.restore();
      ctx.fillStyle = '#ff6a3a';
      ctx.beginPath();
      ctx.moveTo(x - 5, -42);
      ctx.quadraticCurveTo(x - 4.5, -42 + len * 0.6, x, -42 + len);
      ctx.quadraticCurveTo(x + 4.5, -42 + len * 0.6, x + 5, -42);
      ctx.fill();
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath();
      ctx.moveTo(x - 2.5, -42);
      ctx.quadraticCurveTo(x - 2, -42 + len * 0.35, x, -42 + len * 0.62);
      ctx.quadraticCurveTo(x + 2, -42 + len * 0.35, x + 2.5, -42);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Jetpack in the flight pose: the tanks lie on the flat back, the nozzles point back to the camera.
   * Two big flickering exhaust plumes with a white-hot core.
   */
  private drawJetpackFly(ctx: CanvasRenderingContext2D, sx: number, sy: number, height: number, lean: number): void {
    const s = height / 100;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(s, s);
    if (lean) ctx.rotate(lean * 0.22);
    // plumes first (they come towards us, below the hips on the screen), then the tanks over them
    for (const side of [-1, 1]) {
      const x = side * 8;
      const f = 0.85 + Math.sin(this.t * 37 + side * 1.9) * 0.1 + Math.sin(this.t * 61 + side) * 0.07;
      const len = 62 * f;
      const w = 8.5 + Math.sin(this.t * 23 + side) * 1.2;
      const y0 = -22;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, x, y0 + len * 0.4, 40, 'rgba(255,110,30,0.55)');
      drawGlow(ctx, x, y0 + 6, 18, 'rgba(255,230,160,0.8)');
      ctx.restore();
      const layers: Array<[string, number, number]> = [
        ['rgba(255,80,20,0.9)', 1, 1],
        ['#ffb02e', 0.66, 0.78],
        ['#fff3c4', 0.34, 0.5],
      ];
      for (const [color, wk, lk] of layers) {
        const ww = w * wk;
        const ll = len * lk;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x - ww * 0.65, y0);
        ctx.bezierCurveTo(x - ww * 1.25, y0 + ll * 0.35, x - ww * 0.7, y0 + ll * 0.75, x + Math.sin(this.t * 29 + side) * 2, y0 + ll);
        ctx.bezierCurveTo(x + ww * 0.7, y0 + ll * 0.75, x + ww * 1.25, y0 + ll * 0.35, x + ww * 0.65, y0);
        ctx.closePath();
        ctx.fill();
      }
    }
    // tanks on the back (seen from above: short and rounded), with a frame and the status light
    for (const side of [-1, 1]) {
      const x = side * 8;
      const g = ctx.createLinearGradient(x - 6, 0, x + 6, 0);
      g.addColorStop(0, '#ff8a5a');
      g.addColorStop(0.5, '#ffb08a');
      g.addColorStop(1, '#c2401e');
      fillRoundRect(ctx, x - 6, -42, 12, 17, 6, g);
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(x - 4, -39, 2, 10);
      fillRoundRect(ctx, x - 5, -27, 10, 5, 2, '#3a3f4a');
      drawCircle(ctx, x, -23, 3.2, '#1b1e24');
    }
    fillRoundRect(ctx, -3.5, -41, 7, 14, 3, '#3a3f4a');
    ctx.fillStyle = Math.sin(this.t * 8) > 0 ? '#7cff4d' : '#2f6b1a';
    ctx.fillRect(-1.5, -38, 3, 3);
    ctx.restore();
  }

  /** A jump on the hoverboard: the board does one flip under the feet. */
  private startBoardTrick(): void {
    if (this.t - this.boardTrick < BOARD_TRICK) return;
    this.boardTrick = this.t;
    this.trickDir = -this.trickDir;
  }

  /**
   * The hoverboard under the feet in its picked skin, drawn in the world (a little smaller, like the runner).
   * During a trick it drops a little below the feet, flips once around its long axis (a kickflip) and
   * comes back under the feet.
   */
  private drawHoverboard(ctx: CanvasRenderingContext2D, v: View, x: number, y: number, z: number): void {
    if (z - 0.6 < nearZ(v)) return;
    const left = this.sim.active.hover;
    const fading = left < 3 && Math.sin(this.t * 16) > 0;
    const bob = Math.sin(this.t * 5) * 0.03;
    const sc = RUNNER_SCALE;
    const trick = clamp01((this.t - this.boardTrick) / BOARD_TRICK);
    const tricking = trick > 0 && trick < 1;
    const ease = trick * trick * (3 - 2 * trick);
    const angle = tricking ? ease * Math.PI * 2 * this.trickDir : 0;
    const drop = tricking ? Math.sin(trick * Math.PI) * 0.45 : 0;
    const yy = y - 0.08 * sc + bob - drop;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const pivot = 0.06;
    const pr: BoardProjector = {
      P: (dx, dz, dy = 0) => {
        const ry = dy - pivot;
        const rx = dx * cos - ry * sin;
        const ny = dx * sin + ry * cos + pivot;
        return [px(v, x + rx * sc, z + dz * sc), py(v, yy + ny * sc, z + dz * sc)];
      },
      k: kAt(v, z) * sc,
      ground: -(yy - this.groundBelow()) / sc,
    };
    drawBoardSkin(ctx, pickedBoardSkin(this.app.save.dash).id, pr, { t: this.t, fading });
  }

  /** Pieces of the broken hoverboard flying away. */
  private drawBoardShards(ctx: CanvasRenderingContext2D, sx: number, sy: number, height: number, age: number): void {
    const s = height / 100;
    const a = 1 - age / 0.6;
    ctx.save();
    ctx.globalAlpha *= a;
    for (let i = 0; i < 6; i++) {
      const dir = (i / 6) * Math.PI * 2 + 0.4;
      const d = age * (90 + i * 14);
      const x = sx + Math.cos(dir) * d * s * 1.4;
      const y = sy + Math.sin(dir) * d * s * 0.5 - age * 60 * s + age * age * 300 * s;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(age * (8 + i));
      const shards = pickedBoardSkin(this.app.save.dash).shards;
      fillRoundRect(ctx, -9 * s, -2.5 * s, 18 * s, 5 * s, 2 * s, shards[i % shards.length]);
      ctx.restore();
    }
    ctx.restore();
  }

  /** The pogo stick behind the runner: handlebar, pole, spring and rubber foot. */
  private drawPogoStick(ctx: CanvasRenderingContext2D, sx: number, sy: number, height: number, lean: number, vy: number): void {
    const s = height / 100;
    // the spring squashes when the stick comes down and stretches on the way up
    const squash = clamp(1 - vy * 0.035, 0.6, 1.35);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(s, s);
    if (lean) ctx.rotate(lean * 0.22);
    ctx.lineCap = 'round';
    // handlebar with grips (the hands hold them)
    ctx.strokeStyle = '#c9ced8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-23, -56);
    ctx.lineTo(23, -56);
    ctx.moveTo(0, -56);
    ctx.lineTo(0, 4);
    ctx.stroke();
    for (const side of [-1, 1]) fillRoundRect(ctx, side * 21 - 4, -60, 8, 8, 3, POWER_COLORS.pogo);
    // spring and foot
    const top = 4;
    const len = 18 * squash;
    ctx.strokeStyle = POWER_COLORS.pogo;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) ctx.lineTo(i % 2 === 0 ? -5 : 5, top + (len * i) / 8);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = '#c9ced8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, top + len);
    ctx.lineTo(0, top + len + 8);
    ctx.stroke();
    fillRoundRect(ctx, -5, top + len + 7, 10, 6, 3, '#2a2e36');
    ctx.restore();
  }

  /** Foot pegs of the pogo stick, drawn over the shoes' edges. */
  private drawPogoPegs(ctx: CanvasRenderingContext2D, sx: number, sy: number, height: number, lean: number): void {
    const s = height / 100;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(s, s);
    if (lean) ctx.rotate(lean * 0.22);
    fillRoundRect(ctx, -19, 1, 38, 4.5, 2, '#3a3f4a');
    fillRoundRect(ctx, -19, 1, 38, 1.6, 0.8, '#9aa3b2');
    ctx.restore();
  }

  private drawSpeedLines(ctx: CanvasRenderingContext2D): void {
    const speed = this.sim.speed;
    const flying = this.sim.airRide;
    if (this.state !== 'playing' || (speed < 19 && !flying)) return;
    // the faster, the more visible (keeps growing a little beyond the old top speed)
    const a = flying ? 0.4 : clamp01((speed - 19) / 10) * 0.35 + clamp01((speed - 29) / 25) * 0.25;
    ctx.strokeStyle = `rgba(255,255,255,${a})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const cx = W / 2;
    const cy = DASH.horizonY;
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + 0.2;
      const k = (this.t * 2.2 + i * 0.37) % 1;
      const r0 = 260 + k * 300;
      const x = cx + Math.cos(ang) * r0;
      const y = cy + Math.sin(ang) * r0 * 0.9;
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * 40, y + Math.sin(ang) * 36);
    }
    ctx.stroke();
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    const sim = this.sim;
    drawCoinCounter(ctx, sim.coinsRun, W - 16, 44, 'silver');
    if (this.state === 'ready') return;
    drawText(ctx, String(Math.floor(sim.score)), W / 2, 50, {
      size: 40,
      weight: 900,
      outline: 'rgba(0,0,0,0.45)',
      outlineWidth: 8,
    });
    if (sim.multiplier > 1) {
      const boost = sim.boostT > 0;
      const color = boost ? (abilityInfo(this.app.save.dash.selected)?.color ?? POWER_COLORS.double) : POWER_COLORS.double;
      const pulse = boost ? 1 + Math.sin(this.t * 10) * 0.06 : 1;
      fillRoundRect(ctx, W / 2 - 30 * pulse, 76, 60 * pulse, 26, 13, color);
      drawText(ctx, `×${sim.multiplier}`, W / 2, 90, { size: 18 * pulse, weight: 900, color: '#2a1600' });
    }
    this.drawBanner(ctx);
    this.drawAbilityStatus(ctx);
    this.drawPowerTimers(ctx);
    this.drawHoverStock(ctx);
    const toast = this.toasts[0];
    if (toast) {
      const life = toast.big ? 3 : 2.4;
      const a = Math.min(1, toast.age * 5) * (1 - smoothstep(life - 0.5, life, toast.age));
      if (toast.big) {
        const y = 170;
        fillRoundRect(ctx, 30, y - 34, W - 60, 68, 22, `rgba(6,16,28,${0.6 * a})`);
        drawText(ctx, worldTitle(sim.runner.z).startsWith('Endlos') ? 'Neue Endlos-Welt' : 'Neue Welt', W / 2, y - 14, {
          size: 15,
          weight: 800,
          color: '#9fe8ff',
          alpha: a,
        });
        drawText(ctx, toast.text, W / 2, y + 12, {
          size: toast.text.length > 24 ? 22 : 26,
          weight: 900,
          color: toast.color,
          outline: 'rgba(0,0,0,0.55)',
          outlineWidth: 6,
          alpha: a,
        });
      } else {
        drawText(ctx, toast.text, W / 2, 150, {
          size: toast.text.length > 30 ? 17 : toast.text.length > 22 ? 20 : 28,
          weight: 900,
          color: toast.color,
          outline: 'rgba(0,0,0,0.55)',
          outlineWidth: 7,
          alpha: a,
        });
      }
    }
  }

  /** Big timers at the bottom left: a ring with the icon and the seconds left. */
  private drawPowerTimers(ctx: CanvasRenderingContext2D): void {
    const sim = this.sim;
    let x = 52;
    const y = H - 62;
    const R = 34;
    if (sim.boostT > 0) {
      // the points boost of the runner's ability, like a power-up
      const color = abilityInfo(this.app.save.dash.selected)?.color ?? '#ffd54a';
      ctx.fillStyle = 'rgba(6,12,24,0.62)';
      ctx.beginPath();
      ctx.arc(x, y, R + 6, 0, Math.PI * 2);
      ctx.fill();
      drawGlow(ctx, x, y, R + 18, `${color}55`);
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(x, y, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = sim.boostT < 2 && Math.sin(this.t * 18) > 0 ? '#ffffff' : color;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * sim.boostT) / Math.max(0.1, sim.boostTotal));
      ctx.stroke();
      ctx.lineCap = 'butt';
      drawText(ctx, `×${sim.boostMult}`, x, y - 6, { size: 22, weight: 900, color, outline: 'rgba(0,0,0,0.6)', outlineWidth: 4 });
      drawText(ctx, `${Math.ceil(sim.boostT)}s`, x, y + 20, { size: 15, weight: 900, outline: 'rgba(0,0,0,0.6)', outlineWidth: 4 });
      x += 2 * R + 20;
    }
    for (const k of POWER_KINDS) {
      const left = sim.active[k];
      if (left <= 0) continue;
      const total = DASH.powerTime[k];
      const color = POWER_COLORS[k];
      ctx.fillStyle = 'rgba(6,12,24,0.62)';
      ctx.beginPath();
      ctx.arc(x, y, R + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(x, y, R, 0, Math.PI * 2);
      ctx.stroke();
      const blink = left < 2 && Math.sin(this.t * 18) > 0;
      ctx.strokeStyle = blink ? '#ffffff' : color;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * left) / total);
      ctx.stroke();
      ctx.lineCap = 'butt';
      drawPowerIcon(ctx, k, x, y - 6, 17, this.t);
      drawText(ctx, `${Math.ceil(left)}s`, x, y + 20, { size: 15, weight: 900, outline: 'rgba(0,0,0,0.6)', outlineWidth: 4 });
      x += 2 * R + 20;
    }
  }

  /** Bottom right: how many hoverboards are left (and how to start one). */
  private drawHoverStock(ctx: CanvasRenderingContext2D): void {
    const stock = hoverStock(this.app.save.dash);
    if (this.state === 'over' || (stock <= 0 && this.sim.stats.hovers === 0)) return;
    const sim = this.sim;
    const ready = stock > 0 && sim.canHover;
    const x = W - 16;
    const y = H - 62;
    const w = 92;
    fillRoundRect(ctx, x - w, y - 24, w, 48, 24, 'rgba(6,12,24,0.62)');
    ctx.strokeStyle = ready ? POWER_COLORS.hover : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 2;
    roundRect(ctx, x - w, y - 24, w, 48, 24);
    ctx.stroke();
    ctx.save();
    if (!ready) ctx.globalAlpha *= 0.55;
    drawPowerIcon(ctx, 'hover', x - w + 26, y - 1, 15, this.t);
    ctx.restore();
    drawText(ctx, `×${stock}`, x - 30, y - 2, { size: 22, weight: 900, color: stock > 0 ? '#ffffff' : '#ff8a8a', outline: 'rgba(0,0,0,0.6)', outlineWidth: 4 });
    if (ready && sim.stats.hovers === 0 && sim.time < 8) {
      drawText(ctx, this.app.isTouch ? '2× tippen' : 'Taste H', x - w / 2, y - 34, { size: 12, weight: 900, color: POWER_COLORS.hover, outline: 'rgba(0,0,0,0.6)', outlineWidth: 4 });
    }
  }

  /** Big banner when a special ability starts: pops in, shines, fades out. */
  private drawBanner(ctx: CanvasRenderingContext2D): void {
    const b = this.banner;
    if (!b) return;
    const pop = b.age < 0.25 ? 0.6 + (b.age / 0.25) * 0.55 : b.age < 0.4 ? 1.15 - ((b.age - 0.25) / 0.15) * 0.15 : 1;
    const a = 1 - smoothstep(BANNER_TIME - 0.45, BANNER_TIME, b.age);
    const y = 236;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(W / 2, y);
    ctx.scale(pop, pop);
    const g = ctx.createLinearGradient(-200, 0, 200, 0);
    g.addColorStop(0, 'rgba(6,10,30,0)');
    g.addColorStop(0.2, 'rgba(6,10,30,0.78)');
    g.addColorStop(0.8, 'rgba(6,10,30,0.78)');
    g.addColorStop(1, 'rgba(6,10,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-225, -46, 450, 92);
    ctx.fillStyle = b.color;
    ctx.fillRect(-170, -46, 340, 3);
    ctx.fillRect(-170, 43, 340, 3);
    // a shine running over the banner
    const shine = ((b.age * 1.4) % 1) * 500 - 250;
    const sg = ctx.createLinearGradient(shine - 40, 0, shine + 40, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, 'rgba(255,255,255,0.18)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(-225, -43, 450, 86);
    drawText(ctx, b.title, 0, -10, {
      size: b.title.length > 15 ? 30 : 36,
      weight: 900,
      color: b.color,
      outline: 'rgba(0,0,0,0.6)',
      outlineWidth: 8,
      glow: `${b.color}cc`,
    });
    drawText(ctx, b.sub, 0, 26, { size: 17, weight: 800, color: '#ffffff', outline: 'rgba(0,0,0,0.55)', outlineWidth: 5 });
    ctx.restore();
  }

  /** Small badge above the power-up rings: how often the ability can still start, extra lives left. */
  private drawAbilityStatus(ctx: CanvasRenderingContext2D): void {
    const sim = this.sim;
    const info = abilityInfo(this.app.save.dash.selected);
    if (!info || sim.abilities.length === 0 || this.state === 'over') return;
    const items: string[] = [];
    for (const kind of ['score', 'shield', 'jump'] as const) {
      const left = sim.chargesLeft(kind);
      if (left <= 0 || left > 9) continue;
      const label = kind === 'score' ? `×${sim.abilities.find((p) => p.kind === 'score')?.mult ?? 2}` : kind === 'shield' ? '🛡' : '👟';
      items.push(`${label} ${'●'.repeat(left)}`);
    }
    if (sim.lives > 0) items.push(`❤ ${sim.lives}`);
    if (items.length === 0) return;
    const text = items.join('   ');
    const w = Math.max(120, text.length * 9 + 24);
    const x = 16;
    const y = H - 138;
    fillRoundRect(ctx, x, y - 15, w, 30, 15, 'rgba(6,12,24,0.62)');
    ctx.strokeStyle = info.color;
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y - 15, w, 30, 15);
    ctx.stroke();
    drawText(ctx, text, x + 14, y + 1, { size: 14, weight: 900, align: 'left', color: info.color });
  }

  private drawReady(ctx: CanvasRenderingContext2D): void {
    const save = this.app.save.dash;
    drawText(ctx, worldTitle(this.sim.runner.z), W / 2, 128, {
      size: 26,
      weight: 900,
      outline: 'rgba(0,0,0,0.5)',
      outlineWidth: 8,
    });
    // high score, big and clear
    fillRoundRect(ctx, 95, 150, W - 190, 56, 18, 'rgba(6,16,28,0.62)');
    drawText(ctx, `🏆 Rekord: ${save.best}`, W / 2, 179, { size: 26, weight: 900, color: '#ffe27a' });
    const pulse = 1 + Math.sin(this.t * 5) * 0.05;
    const stock = hoverStock(save);
    const board = stock > 0;
    fillRoundRect(ctx, 40, 218, W - 80, board ? 198 : 168, 24, 'rgba(6,16,28,0.62)');
    drawText(ctx, this.app.isTouch ? 'Wischen zum Loslaufen' : 'Taste drücken zum Loslaufen', W / 2, 248, {
      size: 22 * pulse,
      weight: 900,
      color: '#ffe27a',
    });
    const rows: Array<[string, string]> = this.app.isTouch
      ? [
          ['← →', 'Spur wechseln'],
          ['↑', 'Springen'],
          ['↓', 'Rollen (kurz, auch in der Luft)'],
        ]
      : [
          ['← → / A D', 'Spur wechseln'],
          ['↑ / W / Leertaste', 'Springen'],
          ['↓ / S', 'Rollen (kurz, auch in der Luft)'],
        ];
    if (board) rows.push([this.app.isTouch ? '2× tippen' : 'H', `Hoverboard · du hast ${stock}`]);
    rows.forEach(([key, what], i) => {
      drawText(ctx, key, 150, 288 + i * 30, { size: 16, weight: 900, align: 'right', color: '#9fe8ff' });
      drawText(ctx, what, 164, 288 + i * 30, { size: 16, weight: 700, align: 'left' });
    });
    drawText(ctx, 'Hinter dir: die Wach-Drohne!', W / 2, board ? 402 : 372, { size: 14, weight: 700, color: '#ffb4a8' });
    const info = abilityInfo(save.selected);
    if (info) {
      const y = board ? 436 : 406;
      fillRoundRect(ctx, 30, y - 17, W - 60, 34, 17, 'rgba(6,16,28,0.7)');
      drawText(ctx, `★ ${info.text}`, W / 2, y, { size: info.text.length > 52 ? 11 : 12.5, weight: 800, color: info.color });
    }
  }

  private drawPause(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, W, H);
    drawPanel(ctx, 45, 230, 360, 350);
    drawText(ctx, 'Pause', W / 2, 284, { size: 40, weight: 900 });
    drawText(ctx, `${Math.floor(this.sim.score)} Punkte · ${Math.floor(this.sim.runner.z - this.startZ)} m`, W / 2, 334, {
      size: 18,
      color: '#cfe6f5',
    });
    drawText(ctx, worldTitle(this.sim.runner.z), W / 2, 366, { size: 16, weight: 700, color: '#9fe8ff' });
  }

  private drawCountdown(ctx: CanvasRenderingContext2D): void {
    const n = Math.ceil((this.resume / RESUME_TIME) * 3);
    const k = (this.resume / RESUME_TIME) * 3 - (n - 1);
    drawText(ctx, String(n), W / 2, H / 2 - 60, {
      size: 70 + k * 30,
      weight: 900,
      color: '#ffe27a',
      outline: 'rgba(0,0,0,0.55)',
      outlineWidth: 10,
      alpha: clamp01(k * 2),
    });
  }

  private drawGameOver(ctx: CanvasRenderingContext2D): void {
    const sim = this.sim;
    const save = this.app.save.dash;
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.5, this.timer)})`;
    ctx.fillRect(0, 0, W, H);
    const slide = (1 - smoothstep(0, 0.35, this.timer)) * 60;
    ctx.save();
    ctx.translate(0, slide);
    drawPanel(ctx, 45, 150, 360, 600);
    drawText(ctx, sim.over === 'caught' ? 'Die Drohne hat dich!' : 'Zusammengestoßen!', W / 2, 196, { size: 28 });
    drawText(ctx, String(Math.floor(sim.score)), W / 2, 270, {
      size: 72,
      weight: 900,
      color: '#ffe27a',
      glow: 'rgba(255,200,60,0.7)',
    });
    drawText(ctx, 'Punkte', W / 2, 316, { size: 19, color: '#cfc8ff' });
    drawText(ctx, this.newBest ? '🏆 Neuer Rekord!' : `🏆 Rekord: ${save.best}`, W / 2, 352, {
      size: 22,
      color: this.newBest ? '#7cffb2' : '#ffffff',
    });
    drawText(ctx, `Strecke: ${Math.floor(sim.runner.z - this.startZ)} m · ${worldTitle(sim.runner.z)}`, W / 2, 386, {
      size: 15,
      color: '#cfe6f5',
    });
    drawCoin(ctx, W / 2 - 74, 420, 13, this.t, 'silver');
    drawText(ctx, `+${sim.coinsRun} Silbermünzen`, W / 2 - 54, 421, { size: 20, align: 'left', color: '#e8f1fb' });
    let y = 462;
    if (this.questsDone.length > 0) {
      for (const q of this.questsDone.slice(0, 3)) {
        fillRoundRect(ctx, 64, y - 18, W - 128, 40, 12, 'rgba(124,255,178,0.14)');
        const reward = questRewards(q.id)[0];
        drawText(ctx, `✅ ${q.text}`, W / 2, y - 4, { size: 14, weight: 800, color: '#7cffb2' });
        drawText(ctx, reward ? `Neu: ${reward.kind} ${reward.name}!` : `+${q.coins} Münzen`, W / 2, y + 12, {
          size: 12,
          weight: 800,
          color: '#ffe27a',
        });
        y += 46;
      }
    } else {
      drawText(ctx, findRunner(save.selected).name, W / 2, y + 4, { size: 15, weight: 700, color: '#9fb8cc' });
    }
    ctx.restore();
  }
}
