import { clamp01, lerp, smoothstep } from '../../core/math';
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
import { DASH } from './config';
import {
  POWER_KINDS,
  frontAt,
  laneX,
  musicAt,
  zoneCount,
  type Action,
  type Coin,
  type Obstacle,
  type PowerItem,
} from './logic';
import {
  POWER_COLORS,
  POWER_NAMES,
  drawCoinAt,
  drawDrone,
  drawGround,
  drawObstacle,
  drawPowerAt,
  drawPowerIcon,
  drawShadow,
  kAt,
  nearZ,
  px,
  py,
  type View,
} from './draw';
import { DashHubScene } from './hub';
import { drawRunner, findRunner } from './runners';
import { SceneryGen, drawProp, drawTunnelInside, drawTunnelPortal, propKey, propVisible, type Prop } from './scenery';
import { DashSim } from './sim';
import { ZONES, drawHaze, drawSky, drawWeather, lookIndex } from './zones';

type State = 'ready' | 'playing' | 'dying' | 'over';

/** Finger movement that counts as a swipe (logical pixels). */
const SWIPE_DIST = 25;

type Drawable =
  | { key: number; kind: 'obstacle'; o: Obstacle; front: number }
  | { key: number; kind: 'coin'; c: Coin }
  | { key: number; kind: 'power'; p: PowerItem }
  | { key: number; kind: 'prop'; p: Prop }
  | { key: number; kind: 'tunnelIn'; p: Prop }
  | { key: number; kind: 'tunnelOut'; p: Prop }
  | { key: number; kind: 'runner' }
  | { key: number; kind: 'drone'; x: number; y: number; z: number };

interface Toast {
  text: string;
  color: string;
  age: number;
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
  private camX = 0;
  private camY: number = DASH.camHeight;
  private flash = 0;
  private flashColor = '255,255,255';
  private shake = 0;
  private chase = 1;
  /** The drone flies on the side away from the runner: 1 = right, -1 = left. */
  private droneSide = 1;
  private grab = 0;
  private coinStreak = 0;
  private coinStreakTimer = 0;
  private toast: Toast | null = null;
  private swipe: { x: number; y: number; done: boolean } | null = null;
  private bestBefore = 0;
  private newBest = false;
  private passedBest = false;
  private finished = false;
  private unsaved = 0;
  private pruneTimer = 0;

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
    this.sim = new DashSim(seed, this.startZ);
    this.scenery = new SceneryGen(seed + 1, this.startZ);
    this.props = [];
    this.scenery.fill(this.startZ + DASH.far + 20, this.props);
    this.state = 'ready';
    this.timer = 0;
    this.camX = 0;
    this.camY = DASH.camHeight;
    this.flash = 0;
    this.shake = 0;
    this.chase = 1;
    this.droneSide = 1;
    this.grab = 0;
    this.toast = null;
    this.swipe = null;
    this.bestBefore = this.app.save.dash.best;
    this.newBest = false;
    this.passedBest = false;
    this.finished = false;
    this.unsaved = 0;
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
    if (this.state === 'playing') this.sim.input(a);
  }

  onAction(): void {
    if (this.state === 'over') {
      if (this.timer > 0.4) this.reset();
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
    if (this.state === 'over') return;
    const map: Record<Direction, Action> = { left: 'left', right: 'right', up: 'jump', down: 'roll' };
    this.act(map[dir]);
  }

  onPointerDown(x: number, y: number): void {
    if (clickButtons(this.buttons(), x, y, this.app.audio)) return;
    if (this.state === 'over') return;
    if (this.state === 'ready') this.start();
    this.swipe = { x, y, done: false };
  }

  onPointerMove(x: number, y: number): void {
    const s = this.swipe;
    if (!s || s.done) return;
    const dx = x - s.x;
    const dy = y - s.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_DIST) return;
    s.done = true;
    if (Math.abs(dx) > Math.abs(dy)) this.act(dx < 0 ? 'left' : 'right');
    else this.act(dy < 0 ? 'jump' : 'roll');
  }

  onPointerUp(x: number, y: number): void {
    if (this.swipe && !this.swipe.done) this.onPointerMove(x, y);
    this.swipe = null;
  }

  onBack(): void {
    if (this.state === 'playing' || this.state === 'dying') this.finish();
    else this.app.persist();
    this.app.setScene(new DashHubScene(this.app));
  }

  private buttons(): Button[] {
    const list: Button[] = [backButton(() => this.onBack())];
    if (this.state === 'over') {
      list.push(
        {
          x: 75,
          y: 556,
          w: 300,
          h: 70,
          label: 'Nochmal',
          sub: this.app.isTouch ? undefined : 'Leertaste',
          color: '#ffc21a',
          onClick: () => this.reset(),
        },
        {
          x: 75,
          y: 642,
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

  // ------------------------------------------------------------ game flow

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    const save = this.app.save.dash;
    const score = Math.floor(this.sim.score);
    if (score > save.best) {
      save.best = score;
      this.newBest = this.bestBefore > 0 || score > 0;
    }
    save.progress.runs = (save.progress.runs ?? 0) + 1;
    save.progress.distance = Math.max(save.progress.distance ?? 0, Math.floor(this.sim.runner.z));
    this.app.persist();
  }

  update(dt: number): void {
    this.t += dt;
    this.particles.update(dt);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.shake = Math.max(0, this.shake - dt);
    this.coinStreakTimer -= dt;
    if (this.coinStreakTimer < 0) this.coinStreak = 0;
    if (this.toast) {
      this.toast.age += dt;
      if (this.toast.age > 2.4) this.toast = null;
    }

    const sim = this.sim;
    const r = sim.runner;
    switch (this.state) {
      case 'ready':
        break;
      case 'playing':
        sim.step(dt);
        this.handleEvents();
        if (sim.over) {
          this.state = 'dying';
          this.timer = 0;
        }
        break;
      case 'dying':
        this.timer += dt;
        if (sim.over === 'caught') this.grab = Math.min(1, this.grab + dt * 2.5);
        if (this.timer > 1.1) {
          this.state = 'over';
          this.timer = 0;
          this.finish();
          if (this.newBest) this.app.audio.sfx('win');
        }
        break;
      case 'over':
        this.timer += dt;
        break;
    }

    // drone distance
    const close = this.state === 'ready' || sim.chaserClose || sim.over === 'caught';
    this.chase += ((close ? 1 : 0) - this.chase) * Math.min(1, dt * (close ? 4 : 0.8));

    const side = r.lane > 0 ? -1 : r.lane < 0 ? 1 : this.droneSide;
    this.droneSide += (side - this.droneSide) * Math.min(1, dt * 3);

    // camera
    const tx = r.x * DASH.camFollowX;
    const ty = DASH.camHeight + r.y * DASH.camFollowY;
    this.camX += (tx - this.camX) * Math.min(1, dt * 9);
    this.camY += (ty - this.camY) * Math.min(1, dt * 6);

    // scenery
    this.scenery.fill(r.z + DASH.far + 20, this.props);
    if (--this.pruneTimer <= 0) {
      this.pruneTimer = 30;
      const behind = r.z - DASH.camBack - 5;
      this.props = this.props.filter((p) => p.z + p.len > behind);
    }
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

  private say(text: string, color: string): void {
    this.toast = { text, color, age: 0 };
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
          break;
        case 'land':
          if (e.speed > 4) {
            audio.sfx('land');
            this.particles.burst(px(this.view(), r.x, r.z), py(this.view(), r.y, r.z), 8, () => ({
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
          this.flashColor = '157,139,255';
          this.shake = 0.3;
          const o = e.obstacle;
          this.emitAt(laneX(o.lane), 1.2, Math.max(frontAt(o, r.z), r.z + 0.5), 30, POWER_COLORS.shield, { up: 340, spread: 280, size: 5 });
          this.say('Schutzblase geplatzt!', POWER_COLORS.shield);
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
          this.emitAt(laneX(c.lane), c.y, Math.max(c.z, r.z), 5, '#e8f1fb', { up: 160, spread: 120, size: 3 });
          break;
        }
        case 'power':
          audio.sfx('powerup');
          this.say(`${POWER_NAMES[e.kind]}!`, POWER_COLORS[e.kind]);
          this.emitAt(r.x, r.y + 1, r.z + 0.5, 24, POWER_COLORS[e.kind], { up: 260, spread: 220, size: 4 });
          break;
        case 'zone': {
          const z = ZONES[e.zone % ZONES.length];
          audio.sfx('unlock');
          audio.playMusic(musicAt(r.z));
          this.say(`${z.icon} ${z.name}`, '#ffffff');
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
    const r = this.sim.runner;
    if (r.grounded) return r.y;
    let best = 0;
    for (const o of this.sim.obstacles) {
      if (o.lane !== Math.round(r.x / DASH.laneW) || this.sim.broken.has(o)) continue;
      const f = frontAt(o, r.z);
      if (r.z < f || r.z > f + o.len) continue;
      if (o.kind !== 'vehicle' && o.kind !== 'ramp' && o.kind !== 'barrier' && o.kind !== 'block') continue;
      const top = o.kind === 'ramp' ? (DASH.vehicleH * (r.z - f)) / o.len : o.kind === 'vehicle' ? DASH.vehicleH : o.kind === 'block' ? DASH.blockH : DASH.barrierH;
      if (top <= r.y + 0.01) best = Math.max(best, top);
    }
    return best;
  }

  render(ctx: CanvasRenderingContext2D): void {
    const sim = this.sim;
    const r = sim.runner;
    ctx.save();
    if (this.shake > 0) {
      const s = this.shake * 14;
      ctx.translate(rand(-s, s), rand(-s, s));
    }
    const v = this.view();

    // sky with a soft change to the next world
    const here = lookIndex(r.z);
    const boundary = (zoneCount(r.z) + 1) * DASH.zoneLength;
    const blend = smoothstep(boundary - 110, boundary - 5, r.z);
    drawSky(ctx, here, this.t, this.camX);
    if (blend > 0) drawSky(ctx, lookIndex(boundary + 1), this.t, this.camX, blend);
    drawGround(ctx, v, this.t);
    drawHaze(ctx, blend > 0.5 ? lookIndex(boundary + 1) : here);

    this.drawWorld(ctx, v);

    drawWeather(ctx, blend > 0.5 ? lookIndex(boundary + 1) : here, this.t, sim.speed);
    this.drawSpeedLines(ctx);
    ctx.restore();

    if (sim.chaserClose && this.state === 'playing') {
      const pulse = 0.5 + 0.5 * Math.sin(this.t * 8);
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.62);
      g.addColorStop(0, 'rgba(255,0,0,0)');
      g.addColorStop(1, `rgba(255,30,30,${0.18 + pulse * 0.14})`);
      if (sim.sinceStumble < DASH.stumbleWindow) {
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
    }
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(${this.flashColor},${this.flash * 0.6})`;
      ctx.fillRect(0, 0, W, H);
    }
    this.particles.render(ctx);
    this.drawHud(ctx);
    if (this.state === 'ready') this.drawReady(ctx);
    if (this.state === 'over') this.drawGameOver(ctx);
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  private drawWorld(ctx: CanvasRenderingContext2D, v: View): void {
    const sim = this.sim;
    const r = sim.runner;
    const list: Drawable[] = [];
    const farZ = v.z + DASH.far;
    const n = nearZ(v);
    const portals: number[] = [];

    for (const p of this.props) {
      if (!propVisible(v, p)) continue;
      if (p.kind === 'tunnel') {
        list.push({ key: p.z + p.len, kind: 'tunnelIn', p });
        if (p.z > n) {
          list.push({ key: p.z, kind: 'tunnelOut', p });
          portals.push(p.z);
        }
      } else {
        list.push({ key: propKey(p), kind: 'prop', p });
      }
    }
    for (const o of sim.obstacles) {
      const front = frontAt(o, r.z);
      if (front > farZ || front + o.len < n) continue;
      let key = front + o.len;
      for (const pz of portals) if (front < pz && key > pz) key = pz - 0.01;
      list.push({ key, kind: 'obstacle', o, front });
    }
    for (const c of sim.coins) {
      if (c.taken || c.z > farZ) continue;
      const z = c.pull > 0 ? lerp(c.z, r.z + 0.3, c.pull * c.pull) : c.z;
      if (z < n) continue;
      list.push({ key: z, kind: 'coin', c });
    }
    for (const p of sim.powers) {
      if (p.taken || p.z > farZ || p.z < n) continue;
      list.push({ key: p.z, kind: 'power', p });
    }
    list.push({ key: r.z, kind: 'runner' });
    const droneZ = r.z - lerp(9.5, sim.over === 'caught' ? 0.9 : 2.6, this.chase);
    if (droneZ > n + 0.4) {
      const caught = sim.over === 'caught' ? this.grab : 0;
      const x = lerp(r.x * 0.6 + 0.95 * this.droneSide, r.x, caught);
      const y = lerp(r.y * 0.6 + 2.8 + Math.sin(this.t * 2.2) * 0.15, r.y + 2.3, caught);
      list.push({ key: droneZ, kind: 'drone', x, y, z: droneZ });
    }
    list.sort((a, b) => b.key - a.key);

    const fadeStart = DASH.far - 35;
    for (const d of list) {
      const dist = d.key - v.z;
      const alpha = 1 - clamp01((dist - fadeStart) / 35);
      if (alpha <= 0) continue;
      ctx.globalAlpha = alpha;
      switch (d.kind) {
        case 'prop':
          drawProp(ctx, v, d.p, this.t);
          break;
        case 'tunnelIn':
          drawTunnelInside(ctx, v, d.p, this.t);
          break;
        case 'tunnelOut':
          drawTunnelPortal(ctx, v, d.p);
          break;
        case 'obstacle': {
          const broken = sim.broken.get(d.o);
          if (d.o.kind === 'vehicle' || d.o.kind === 'block' || d.o.kind === 'barrier') {
            this.drawContactShadow(ctx, v, d.o, d.front);
          }
          drawObstacle(ctx, v, d.o, d.front, this.t, broken === undefined ? undefined : sim.time - broken);
          break;
        }
        case 'coin': {
          const c = d.c;
          if (c.pull > 0) {
            const k = c.pull * c.pull;
            drawCoinAt(ctx, v, lerp(laneX(c.lane), r.x, k), lerp(c.y, r.y + 1, k), d.key, this.t);
          } else {
            drawCoinAt(ctx, v, laneX(c.lane), c.y, c.z, this.t);
          }
          break;
        }
        case 'power':
          drawPowerAt(ctx, v, d.p.kind, laneX(d.p.lane), d.p.y, d.p.z, this.t);
          break;
        case 'runner':
          this.drawRunner(ctx, v);
          break;
        case 'drone': {
          const k = kAt(v, d.z);
          const alert = sim.sinceStumble < DASH.stumbleWindow || sim.over === 'caught';
          drawDrone(ctx, px(v, d.x, d.z), py(v, d.y, d.z), k * 0.85, this.t, alert, this.grab);
          break;
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawContactShadow(ctx: CanvasRenderingContext2D, v: View, o: Obstacle, front: number): void {
    const x = laneX(o.lane);
    const z0 = Math.max(front - 0.25, nearZ(v));
    const z1 = front + o.len + 0.25;
    if (z1 <= z0) return;
    const k1 = kAt(v, z1);
    const w = 1.08;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.moveTo(px(v, x - w, z0), py(v, 0, z0));
    ctx.lineTo(px(v, x + w, z0), py(v, 0, z0));
    ctx.lineTo(W / 2 + (x + w - v.x) * k1, DASH.horizonY + v.y * k1);
    ctx.lineTo(W / 2 + (x - w - v.x) * k1, DASH.horizonY + v.y * k1);
    ctx.closePath();
    ctx.fill();
  }

  private drawRunner(ctx: CanvasRenderingContext2D, v: View): void {
    const sim = this.sim;
    const r = sim.runner;
    const id = this.app.save.dash.selected;
    const k = kAt(v, r.z);
    const sx = px(v, r.x, r.z);
    const sy = py(v, r.y, r.z);
    const ground = this.groundBelow();
    drawShadow(ctx, v, r.x, ground, r.z, 1.1, 1 - clamp01((r.y - ground) / 4));
    const height = DASH.runnerH * k;
    const dir = r.lane - r.fromLane;
    const lean = dir * Math.sin(r.switchT * Math.PI) * 0.9;
    const pose = this.state === 'ready' ? 'idle' : r.roll > 0 ? 'roll' : !r.grounded ? 'jump' : 'run';
    const dead = sim.over !== null;
    ctx.save();
    if (dead && sim.over === 'crash') {
      const fall = clamp01(this.timer * 3);
      ctx.translate(sx, sy);
      ctx.rotate(-fall * 1.2);
      ctx.translate(-sx, -sy);
    }
    if (sim.active.jump > 0 && pose !== 'roll') {
      // spring shoes
      ctx.strokeStyle = POWER_COLORS.jump;
      ctx.lineWidth = Math.max(1, k * 0.04);
      for (const side of [-1, 1]) {
        const fx = sx + side * height * 0.08;
        ctx.beginPath();
        for (let i = 0; i <= 4; i++) ctx.lineTo(fx + (i % 2 === 0 ? -1 : 1) * height * 0.04, sy - height * 0.01 + i * height * 0.012);
        ctx.stroke();
      }
    }
    drawRunner(ctx, id, sx, sy, height, {
      phase: this.state === 'ready' ? this.t * 4 : r.z * 1.15,
      pose,
      facing: 'back',
      lean,
      spin: r.z * 1.3,
      t: this.t,
    });
    ctx.restore();
    const cy = sy - height * (pose === 'roll' ? 0.25 : 0.5);
    if (sim.active.shield > 0) {
      const rr = height * (pose === 'roll' ? 0.42 : 0.66);
      const fade = sim.active.shield < 2 && Math.sin(this.t * 20) > 0 ? 0.4 : 1;
      ctx.save();
      ctx.globalAlpha *= fade;
      const g = ctx.createRadialGradient(sx - rr * 0.3, cy - rr * 0.3, rr * 0.1, sx, cy, rr);
      g.addColorStop(0, 'rgba(255,255,255,0.05)');
      g.addColorStop(0.8, 'rgba(157,139,255,0.18)');
      g.addColorStop(1, 'rgba(157,139,255,0.5)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, cy, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(220,210,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, cy, rr, this.t * 2, this.t * 2 + 1.2);
      ctx.stroke();
      ctx.restore();
    }
    if (sim.active.magnet > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(46,242,255,0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const a = this.t * 5 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.ellipse(sx, cy, height * 0.42, height * 0.12, 0, a, a + 1.4);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (sim.active.double > 0 && Math.random() < 0.3) {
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

  private drawSpeedLines(ctx: CanvasRenderingContext2D): void {
    const speed = this.sim.speed;
    if (this.state !== 'playing' || speed < 19) return;
    const a = clamp01((speed - 19) / 10) * 0.35;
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
      fillRoundRect(ctx, W / 2 - 26, 76, 52, 26, 13, POWER_COLORS.double);
      drawText(ctx, 'x2', W / 2, 90, { size: 18, weight: 900, color: '#3a2400' });
    }
    // power-up timers
    let y = 112;
    for (const k of POWER_KINDS) {
      const left = sim.active[k];
      if (left <= 0) continue;
      const total = DASH.powerTime[k];
      const x = 42;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, Math.PI * 2);
      ctx.stroke();
      const blink = left < 2 && Math.sin(this.t * 18) > 0;
      ctx.strokeStyle = blink ? '#ffffff' : POWER_COLORS[k];
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y, 24, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * left) / total);
      ctx.stroke();
      drawPowerIcon(ctx, k, x, y, 15, this.t);
      y += 60;
    }
    if (this.toast) {
      const a = Math.min(1, this.toast.age * 5) * (1 - smoothstep(1.9, 2.4, this.toast.age));
      drawText(ctx, this.toast.text, W / 2, 150, {
        size: this.toast.text.length > 22 ? 20 : 28,
        weight: 900,
        color: this.toast.color,
        outline: 'rgba(0,0,0,0.55)',
        outlineWidth: 7,
        alpha: a,
      });
    }
  }

  private drawReady(ctx: CanvasRenderingContext2D): void {
    const look = ZONES[lookIndex(this.sim.runner.z)];
    drawText(ctx, `${look.icon} ${look.name}`, W / 2, 140, {
      size: 30,
      weight: 900,
      outline: 'rgba(0,0,0,0.5)',
      outlineWidth: 8,
    });
    const pulse = 1 + Math.sin(this.t * 5) * 0.05;
    fillRoundRect(ctx, 40, 176, W - 80, 168, 24, 'rgba(6,16,28,0.62)');
    drawText(ctx, this.app.isTouch ? 'Wischen zum Loslaufen' : 'Taste drücken zum Loslaufen', W / 2, 206, {
      size: 22 * pulse,
      weight: 900,
      color: '#ffe27a',
    });
    const rows: Array<[string, string]> = this.app.isTouch
      ? [
          ['← →', 'Spur wechseln'],
          ['↑', 'Springen'],
          ['↓', 'Rollen (auch in der Luft)'],
        ]
      : [
          ['← → / A D', 'Spur wechseln'],
          ['↑ / W / Leertaste', 'Springen'],
          ['↓ / S', 'Rollen (auch in der Luft)'],
        ];
    rows.forEach(([key, what], i) => {
      drawText(ctx, key, 150, 246 + i * 30, { size: 16, weight: 900, align: 'right', color: '#9fe8ff' });
      drawText(ctx, what, 164, 246 + i * 30, { size: 16, weight: 700, align: 'left' });
    });
    drawText(ctx, 'Hinter dir: die Wach-Drohne!', W / 2, 330, { size: 14, weight: 700, color: '#ffb4a8' });
  }

  private drawGameOver(ctx: CanvasRenderingContext2D): void {
    const sim = this.sim;
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.5, this.timer)})`;
    ctx.fillRect(0, 0, W, H);
    const slide = (1 - smoothstep(0, 0.35, this.timer)) * 60;
    ctx.save();
    ctx.translate(0, slide);
    drawPanel(ctx, 45, 190, 360, 520);
    drawText(ctx, sim.over === 'caught' ? 'Die Drohne hat dich!' : 'Zusammengestoßen!', W / 2, 238, { size: 28 });
    drawText(ctx, String(Math.floor(sim.score)), W / 2, 318, {
      size: 76,
      weight: 900,
      color: '#ffe27a',
      glow: 'rgba(255,200,60,0.7)',
    });
    drawText(ctx, 'Punkte', W / 2, 368, { size: 19, color: '#cfc8ff' });
    drawText(ctx, this.newBest ? '🏆 Neuer Rekord!' : `Rekord: ${this.app.save.dash.best}`, W / 2, 408, {
      size: 22,
      color: this.newBest ? '#7cffb2' : '#ffffff',
    });
    drawText(ctx, `Strecke: ${Math.floor(sim.runner.z)} m`, W / 2, 444, { size: 18, color: '#cfe6f5' });
    drawCoin(ctx, W / 2 - 70, 484, 13, this.t, 'silver');
    drawText(ctx, `+${sim.coinsRun} Silbermünzen`, W / 2 - 50, 485, { size: 20, align: 'left', color: '#e8f1fb' });
    drawText(ctx, findRunner(this.app.save.dash.selected).name, W / 2, 522, { size: 15, weight: 700, color: '#9fb8cc' });
    ctx.restore();
  }
}
