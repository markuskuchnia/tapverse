import { clamp, lerp, smoothstep } from '../../core/math';
import { Particles, rand } from '../../core/particles';
import type { AppContext, Direction, Scene } from '../../core/scene';
import {
  H,
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCoinCounter,
  drawPanel,
  drawText,
  fillRoundRect,
  type Button,
} from '../../core/ui';
import { drawCharacter, findCharacter, type Facing } from './characters';
import { HOP } from './config';
import { AmbientFx } from './ambient';
import { updateCacheScale } from './cache';
import { drawFloaters, drawGround, drawLights, drawObjects, drawRecordLine, drawStorm, rowY } from './draw';
import { HopHubScene } from './hub';
import {
  carry,
  hazardAt,
  itemX,
  landsSafely,
  musicFor,
  planMove,
  scrollSpeed,
  snapCol,
  sunkAt,
  trainState,
  type Death,
  type MoveDir,
} from './logic';
import { ZONES, lightAt, zoneIndex } from './palette';
import { World } from './world';

type State = 'ready' | 'playing' | 'dead' | 'over';

interface Hop {
  fromRow: number;
  toRow: number;
  fromX: number;
  toX: number;
  p: number;
}

interface Popup {
  text: string;
  x: number;
  /** World y. */
  y: number;
  age: number;
}

const DEATH_TEXT: Record<Death, string> = {
  car: 'Platt gefahren!',
  train: 'Vom Zug erwischt!',
  water: 'Platsch! Ins Wasser',
  edge: 'Abgetrieben!',
  storm: 'Der Pixelsturm war schneller!',
  sink: 'Das Nilpferd ist abgetaucht!',
};

function easeOut(p: number): number {
  return 1 - (1 - p) * (1 - p);
}

export class HopScene implements Scene {
  private readonly app: AppContext;
  private readonly fixedSeed: number | undefined;
  private readonly particles = new Particles();
  private readonly ambient = new AmbientFx();
  private lastCam = 0;
  /** World x and row where the player died (for skid marks and drifting away). */
  private deathX = 0;
  private world!: World;
  /** Animation clock. */
  private t = 0;
  /** World clock: positions of cars, logs and trains. */
  private time = 0;
  /** Seconds since the first hop (the storm speeds up with it). */
  private playTime = 0;
  private cam = 0;
  private row = 0;
  private x = 0;
  private hop: Hop | null = null;
  private queued: MoveDir | null = null;
  private facing: Facing = 'up';
  private landSquash = 0;
  private bump: { dir: MoveDir; age: number } | null = null;
  private streak = 0;
  private lastHopAt = -10;
  private score = 0;
  private coinsRun = 0;
  private state: State = 'ready';
  private timer = 0;
  private death: Death | null = null;
  private deathDir = 1;
  private shake = 0;
  private flash = 0;
  private scorePop = 0;
  private honkCooldown = 2;
  private bestBefore = 0;
  private newBest = false;
  private musicId = 'hop-1';
  private trainWarned = new Map<number, number>();
  private trainShook = new Map<number, number>();
  private popups: Popup[] = [];
  private toast: { text: string; color: string; age: number } | null = null;
  private pointer: { x: number; y: number; done: boolean } | null = null;

  constructor(app: AppContext, seed?: number) {
    this.app = app;
    this.fixedSeed = seed;
    this.reset();
  }

  // ------------------------------------------------------------ read-only state (for tests)

  get playerRow(): number {
    return this.row;
  }

  get playerX(): number {
    return this.x;
  }

  get currentScore(): number {
    return this.score;
  }

  get phase(): State {
    return this.state;
  }

  get hopping(): boolean {
    return this.hop !== null;
  }

  // ------------------------------------------------------------ setup

  private reset(): void {
    this.world = new World(this.fixedSeed ?? Math.floor(Math.random() * 1e9));
    this.t = 0;
    this.time = 0;
    this.playTime = 0;
    this.cam = 0;
    this.row = 0;
    this.x = 4 * HOP.tile + HOP.tile / 2;
    this.hop = null;
    this.queued = null;
    this.facing = 'up';
    this.landSquash = 0;
    this.bump = null;
    this.streak = 0;
    this.score = 0;
    this.coinsRun = 0;
    this.state = 'ready';
    this.timer = 0;
    this.death = null;
    this.shake = 0;
    this.flash = 0;
    this.scorePop = 0;
    this.bestBefore = this.app.save.hop.best;
    this.newBest = false;
    this.trainWarned.clear();
    this.trainShook.clear();
    this.popups = [];
    this.toast = null;
    this.pointer = null;
    this.particles.clear();
    this.ambient.clear();
    this.lastCam = 0;
    this.world.ensure(HOP.rowsAhead);
    this.musicId = musicFor(0);
    this.app.audio.playMusic(this.musicId);
  }

  // ------------------------------------------------------------ input

  private buttons(): Button[] {
    const list: Button[] = [backButton(() => this.onBack())];
    if (this.state === 'over') {
      list.push(
        {
          x: 75,
          y: 520,
          w: 300,
          h: 70,
          label: 'Nochmal',
          sub: this.app.isTouch ? undefined : 'Leertaste',
          color: '#3ddc6b',
          onClick: () => this.reset(),
        },
        { x: 75, y: 608, w: 300, h: 50, label: 'Menü', size: 22, color: '#5fb8ff', onClick: () => this.onBack() },
      );
    }
    return list;
  }

  onAction(): void {
    if (this.state === 'over') {
      if (this.timer > 0.4) this.reset();
      return;
    }
    this.move('up');
  }

  onKey(dir: Direction, down: boolean): void {
    if (!down || dir === 'down') return; // there is no way back
    this.move(dir);
  }

  onPointerDown(x: number, y: number): void {
    if (clickButtons(this.buttons(), x, y, this.app.audio)) {
      this.pointer = null;
      return;
    }
    if (this.state === 'dead' || this.state === 'over') return;
    this.pointer = { x, y, done: false };
  }

  onPointerMove(x: number, y: number): void {
    const p = this.pointer;
    if (!p || p.done) return;
    const dx = x - p.x;
    const dy = y - p.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= HOP.swipeThreshold) {
      p.done = true;
      this.swipe(dx, dy);
    }
  }

  onPointerUp(x: number, y: number): void {
    const p = this.pointer;
    this.pointer = null;
    if (!p || p.done) return;
    const dx = x - p.x;
    const dy = y - p.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= HOP.swipeThreshold) this.swipe(dx, dy);
    else this.move('up');
  }

  private swipe(dx: number, dy: number): void {
    if (Math.abs(dx) > Math.abs(dy)) this.move(dx < 0 ? 'left' : 'right');
    else if (dy < 0) this.move('up');
    // swiping down does nothing: no way back
  }

  onBack(): void {
    if (this.state === 'playing' || this.state === 'dead') this.finish();
    this.app.setScene(new HopHubScene(this.app));
  }

  // ------------------------------------------------------------ moving

  private move(dir: MoveDir): void {
    if (this.state === 'dead' || this.state === 'over') return;
    if (this.hop) {
      this.queued = dir; // one move is remembered, so fast tapping feels direct
      return;
    }
    this.facing = dir;
    const target = planMove(this.world.get(this.row), this.world.get(this.row + 1), this.x, dir);
    if (!target) {
      this.bump = { dir, age: 0 };
      this.queued = null;
      return;
    }
    if (this.state === 'ready') this.state = 'playing';
    this.hop = { fromRow: this.row, toRow: target.row, fromX: this.x, toX: target.x, p: 0 };
    this.streak = this.time - this.lastHopAt < 0.35 ? Math.min(6, this.streak + 1) : 0;
    this.lastHopAt = this.time;
    this.app.audio.sfx('hop', this.streak);
    this.dust(this.x, this.row, 4);
  }

  private dust(x: number, row: number, n: number, ring = false): void {
    const r = this.world.get(row);
    const snowy = zoneIndex(row) === 3;
    const color =
      r.kind === 'river' ? '#e8f8ff' : r.kind === 'grass' ? (snowy ? '#ffffff' : '#f4ffe0') : r.kind === 'rail' ? '#d8c8b0' : '#d9d9d9';
    const wy = -row * HOP.tile + 12;
    this.particles.burst(x, wy, n, (i) => {
      const a = ring ? (i / n) * Math.PI * 2 : rand(0, Math.PI * 2);
      const sp = ring ? rand(55, 85) : rand(20, 60);
      return {
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.45 - (ring ? 8 : 20),
        drag: 5,
        life: rand(0.25, 0.45),
        size: rand(2, 3.5),
        color,
        shape: 'square',
      };
    });
    if (ring && r.kind === 'river') {
      this.particles.burst(x, wy - 4, 6, () => ({
        vx: rand(-50, 50),
        vy: rand(-120, -50),
        gravity: 500,
        life: rand(0.3, 0.5),
        size: rand(1.5, 2.5),
        color: '#9fe2ff',
      }));
    }
  }

  private land(h: Hop): void {
    this.row = h.toRow;
    this.x = h.toX;
    this.hop = null;
    this.landSquash = 1;
    this.dust(this.x, this.row, 8, true);
    const row = this.world.get(this.row);
    if (!landsSafely(row, this.x, this.time)) {
      this.die(this.sunk(row) ? 'sink' : 'water');
      return;
    }
    if (row.kind === 'grass') {
      const c = snapCol(this.x);
      if (row.coins[c]) {
        row.coins[c] = false;
        this.collectCoin(this.x, this.row);
      }
    }
    if (this.row > this.score) this.reachRow(this.row);
    const q = this.queued;
    this.queued = null;
    if (q) this.move(q);
  }

  private sunk(row: ReturnType<World['get']>): boolean {
    return row.kind === 'river' && sunkAt(row.lane, this.time, this.x);
  }

  private reachRow(row: number): void {
    this.score = row;
    this.scorePop = 1;
    if (this.bestBefore > 0 && row === this.bestBefore + 1) {
      this.toast = { text: '🏆 Neuer Rekord!', color: '#ffe27a', age: 0 };
      this.app.audio.sfx('unlock');
    }
    const zone = ZONES.find((z) => z.from > 0 && z.from === row);
    if (zone) {
      this.toast = { text: zone.name, color: '#7cffb2', age: 0 };
      this.app.audio.sfx('zone');
    }
    const music = musicFor(row);
    if (music !== this.musicId) {
      this.musicId = music;
      this.app.audio.playMusic(music);
    }
  }

  private collectCoin(x: number, row: number): void {
    this.coinsRun += 1;
    this.app.save.hop.coins += 1;
    this.app.persist();
    this.app.audio.sfx('coin');
    const wy = -row * HOP.tile - 12;
    this.popups.push({ text: '+1', x, y: wy, age: 0 });
    this.particles.burst(x, wy, 14, () => ({
      vx: rand(-150, 150),
      vy: rand(-170, 120),
      drag: 3,
      life: rand(0.3, 0.6),
      size: rand(2, 3.5),
      color: Math.random() < 0.5 ? '#9dffb4' : '#ffffff',
      shape: 'spark',
      glow: true,
      spin: rand(-6, 6),
    }));
  }

  private die(cause: Death): void {
    if (this.hop) {
      const h = this.hop;
      this.x = lerp(h.fromX, h.toX, easeOut(h.p));
      this.row = h.p < 0.5 ? h.fromRow : h.toRow;
      this.hop = null;
    }
    this.state = 'dead';
    this.death = cause;
    this.timer = 0;
    this.queued = null;
    this.pointer = null;
    const wy = -this.row * HOP.tile;
    const color = findCharacter(this.app.save.hop.selected).color;
    this.deathX = this.x;
    const here = this.world.get(this.row);
    if (here.kind === 'river') this.deathDir = here.lane.dir;
    if (cause === 'water' || cause === 'edge' || cause === 'sink') {
      this.app.audio.sfx('splash');
      this.shake = 0.15;
      this.particles.burst(this.x, wy, 26, (i) => ({
        vx: rand(-120, 120),
        vy: rand(-260, -60),
        gravity: 700,
        life: rand(0.5, 0.9),
        size: rand(2, 4.5),
        color: i % 3 === 0 ? '#ffffff' : '#8fdcff',
      }));
      return;
    }
    this.app.audio.sfx('crash');
    if (cause === 'car') {
      // stars for the dizzy pancake
      this.particles.burst(this.x, wy - 6, 8, (i) => ({
        vx: Math.cos((i / 8) * Math.PI * 2) * 90,
        vy: Math.sin((i / 8) * Math.PI * 2) * 50 - 60,
        drag: 3,
        life: 0.9,
        size: 3,
        color: i % 2 ? '#ffe27a' : '#ffffff',
        shape: 'spark',
        spin: 6,
      }));
    }
    if (cause === 'storm') {
      this.shake = 0.3;
      this.particles.burst(this.x, wy, 34, (i) => ({
        vx: rand(-200, 200),
        vy: rand(-260, 40),
        drag: 1.5,
        life: rand(0.6, 1.1),
        size: rand(2.5, 5),
        color: i % 3 === 0 ? '#5af0ff' : i % 3 === 1 ? '#ff5adc' : color,
        shape: 'square',
        glow: i % 2 === 0,
        spin: rand(-8, 8),
      }));
      return;
    }
    // hit by a car or a train: pieces fly
    let dir = 1;
    const r = this.world.get(this.row);
    if (r.kind === 'road') dir = r.lane.dir;
    if (r.kind === 'rail') dir = r.train.dir;
    this.deathDir = dir;
    const strong = cause === 'train';
    this.shake = strong ? 0.6 : 0.35;
    this.flash = strong ? 0.9 : 0.4;
    this.particles.burst(this.x, wy - 8, strong ? 34 : 22, (i) => ({
      vx: dir * rand(60, strong ? 520 : 280) + rand(-80, 80),
      vy: rand(-320, -40),
      gravity: 900,
      life: rand(0.6, 1.1),
      size: rand(2.5, 5),
      color: i % 3 === 0 ? '#ffffff' : color,
      shape: 'square',
      spin: rand(-10, 10),
    }));
  }

  private finish(): void {
    if (this.score > this.app.save.hop.best) {
      this.app.save.hop.best = this.score;
      this.newBest = true;
    }
    this.app.persist();
  }

  // ------------------------------------------------------------ update

  private visualRow(): number {
    const h = this.hop;
    return h ? lerp(h.fromRow, h.toRow, easeOut(h.p)) : this.row;
  }

  private visualX(): number {
    const h = this.hop;
    return h ? lerp(h.fromX, h.toX, easeOut(h.p)) : this.x;
  }

  update(dt: number): void {
    this.t += dt;
    this.time += dt;
    this.flash = Math.max(0, this.flash - dt * 3);
    this.shake = Math.max(0, this.shake - dt);
    this.scorePop = Math.max(0, this.scorePop - dt * 4);
    this.landSquash = Math.max(0, this.landSquash - dt * 7);
    this.honkCooldown -= dt;
    if (this.bump) {
      this.bump.age += dt;
      if (this.bump.age > 0.16) this.bump = null;
    }
    for (const p of this.popups) p.age += dt;
    this.popups = this.popups.filter((p) => p.age < 0.8);
    if (this.toast) {
      this.toast.age += dt;
      if (this.toast.age > 2.4) this.toast = null;
    }
    this.particles.update(dt);
    const camMove = (this.cam - this.lastCam) * HOP.tile;
    this.lastCam = this.cam;
    this.ambient.update(dt, ZONES[zoneIndex(Math.floor(this.cam + 6))].ambient, Math.max(0, camMove));
    this.world.ensure(Math.ceil(this.cam) + HOP.rowsAhead);
    this.world.prune(Math.floor(this.cam) - HOP.rowsBehind);

    if (this.state === 'ready' || this.state === 'playing') this.updateAlive(dt);
    else if (this.state === 'dead') {
      this.timer += dt;
      if (this.timer > 1.0) {
        this.state = 'over';
        this.timer = 0;
        this.finish();
      }
    } else {
      this.timer += dt;
    }
  }

  private updateAlive(dt: number): void {
    const h = this.hop;
    if (h) {
      // a side hop on a log keeps drifting with it
      if (h.fromRow === h.toRow) {
        const r = this.world.get(h.fromRow);
        if (r.kind === 'river' && !r.still) {
          const drift = r.lane.dir * r.lane.speed * dt;
          h.fromX += drift;
          h.toX += drift;
        }
      }
      h.p += dt / HOP.hopTime;
      if (h.p >= 1) {
        this.land(h);
        if (this.state !== 'playing' && this.state !== 'ready') return;
      }
    } else {
      const nx = carry(this.world.get(this.row), this.x, dt);
      if (nx === null) {
        this.die('edge');
        return;
      }
      this.x = nx;
      const here = this.world.get(this.row);
      if (!landsSafely(here, this.x, this.time)) {
        this.die(this.sunk(here) ? 'sink' : 'water');
        return;
      }
    }

    const hp = this.hop;
    const occupied = hp ? (hp.p < 0.5 ? hp.fromRow : hp.toRow) : this.row;
    const hazard = hazardAt(this.world.get(occupied), this.visualX(), this.time);
    if (hazard) {
      this.die(hazard);
      return;
    }

    // camera: follows forward, and the storm pushes it on
    const vr = this.visualRow();
    if (this.state === 'playing') {
      this.playTime += dt;
      this.cam += scrollSpeed(this.playTime) * dt;
    }
    if (vr > this.cam) this.cam += (vr - this.cam) * Math.min(1, dt * HOP.camFollow);
    if (this.state === 'playing' && rowY(vr, this.cam) > HOP.stormY) {
      this.die('storm');
      return;
    }

    this.updateTrains();
    this.updateHonk();
  }

  private updateTrains(): void {
    const first = Math.floor(this.cam) - 5;
    const last = Math.ceil(this.cam) + 11;
    for (let r = first; r <= last; r++) {
      const row = this.world.get(r);
      if (row.kind !== 'rail') continue;
      const s = trainState(row.train, this.time);
      if (s.sinceWarn < HOP.trainWarn && this.trainWarned.get(r) !== s.cycle) {
        this.trainWarned.set(r, s.cycle);
        this.app.audio.sfx('train');
      }
      if (s.span && Math.abs(r - this.row) <= 1 && this.trainShook.get(r) !== s.cycle) {
        this.trainShook.set(r, s.cycle);
        this.shake = Math.max(this.shake, 0.18);
      }
    }
  }

  private updateHonk(): void {
    if (this.honkCooldown > 0 || this.state !== 'playing') return;
    for (const r of [this.row, this.row + 1]) {
      const row = this.world.get(r);
      if (row.kind !== 'road') continue;
      for (const it of row.lane.items) {
        const center = itemX(row.lane, it, this.time) + it.len / 2;
        const approaching = row.lane.dir > 0 ? center < this.x : center > this.x;
        if (approaching && Math.abs(center - this.x) < it.len / 2 + 40) {
          this.honkCooldown = 3;
          if (Math.random() < 0.55) this.app.audio.sfx('honk');
          return;
        }
      }
    }
  }

  // ------------------------------------------------------------ drawing

  render(ctx: CanvasRenderingContext2D): void {
    updateCacheScale(ctx);
    ctx.save();
    if (this.shake > 0) {
      const s = this.shake * 16;
      ctx.translate(rand(-s, s), rand(-s, s));
    }
    ctx.fillStyle = '#1b2a3a';
    ctx.fillRect(-20, -20, W + 40, H + 40);

    const cam = this.cam;
    const light = lightAt(cam + 4);
    const lit = light.lamps > 0.45;
    const first = Math.floor(cam - (H - HOP.focusY) / HOP.tile) - 1;
    const last = Math.ceil(cam + HOP.focusY / HOP.tile) + 2;
    const w = this.world;
    for (let r = last; r >= first; r--) drawGround(ctx, w.get(r), rowY(r, cam), this.time, w.get(r + 1), w.get(r - 1));
    if (this.state !== 'ready' && (this.death === 'car' || this.death === 'train')) this.drawSkid(ctx);
    for (let r = last; r >= first; r--) drawFloaters(ctx, w.get(r), rowY(r, cam), this.time);
    const best = this.app.save.hop.best;
    if (best > 0 && best >= first && best <= last + 1) drawRecordLine(ctx, rowY(best, cam), this.t);

    const playerRow = Math.round(this.visualRow());
    for (let r = last; r >= first; r--) {
      drawObjects(ctx, w.get(r), rowY(r, cam), this.time, lit);
      if (r === playerRow) this.drawPlayer(ctx);
    }
    const offY = -(HOP.focusY + cam * HOP.tile);
    this.particles.render(ctx, offY);
    for (const p of this.popups) {
      drawText(ctx, p.text, p.x, p.y - offY - p.age * 50, {
        size: 22,
        color: '#b8ffca',
        outline: 'rgba(0,0,0,0.5)',
        alpha: 1 - p.age / 0.8,
      });
    }

    this.drawLighting(ctx, light);
    for (let r = last; r >= first; r--) drawLights(ctx, w.get(r), rowY(r, cam), this.time, light.lamps);
    this.ambient.render(ctx, light.lamps);

    const py = rowY(this.visualRow(), cam);
    const danger = this.state === 'playing' ? smoothstep(HOP.stormY - 160, HOP.stormY, py) : 0;
    drawStorm(ctx, HOP.stormY, this.t, danger);
    ctx.restore();

    if (danger > 0) {
      const g = ctx.createLinearGradient(0, H * 0.45, 0, H);
      g.addColorStop(0, 'rgba(255,60,200,0)');
      g.addColorStop(1, `rgba(255,60,200,${0.28 * danger * (0.7 + 0.3 * Math.sin(this.t * 10))})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.flash * 0.6})`;
      ctx.fillRect(0, 0, W, H);
    }
    this.drawHud(ctx);
    if (this.state === 'over') this.drawGameOver(ctx);
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  /** Dusk and night: multiply the world with a tint, darken the corners, polar lights in the snow. */
  private drawLighting(ctx: CanvasRenderingContext2D, light: ReturnType<typeof lightAt>): void {
    const [r, g, b] = light.tint;
    if (r + g + b < 762) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
      ctx.fillRect(-20, -20, W + 40, H + 40);
      ctx.restore();
    }
    if (light.lamps > 0.05) {
      const v = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.3, W / 2, H * 0.55, H * 0.75);
      v.addColorStop(0, 'rgba(5,8,30,0)');
      v.addColorStop(1, `rgba(5,8,30,${0.45 * light.lamps})`);
      ctx.fillStyle = v;
      ctx.fillRect(-20, -20, W + 40, H + 40);
    }
    if (light.aurora > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let band = 0; band < 2; band++) {
        const col = band === 0 ? '80,255,170' : '170,110,255';
        ctx.fillStyle = `rgba(${col},${0.09 * light.aurora})`;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (let x = 0; x <= W; x += 15) {
          const y = 120 + band * 50 + Math.sin(x * 0.012 + this.t * 0.6 + band * 2) * 40 + Math.sin(x * 0.03 - this.t * 0.9) * 12;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /** Dark skid marks where the player was run over. */
  private drawSkid(ctx: CanvasRenderingContext2D): void {
    if (this.death !== 'car') return;
    const y = rowY(this.row, this.cam);
    const len = 70 * Math.min(1, this.state === 'over' ? 1 : this.timer * 4);
    const x0 = this.deathDir > 0 ? this.deathX - len : this.deathX;
    ctx.fillStyle = 'rgba(20,20,26,0.35)';
    ctx.fillRect(x0, y + 4, len, 3);
    ctx.fillRect(x0, y + 14, len, 3);
  }

  private drawPlayer(ctx: CanvasRenderingContext2D): void {
    const id = this.app.save.hop.selected;
    let x = this.visualX();
    let y = rowY(this.visualRow(), this.cam) + 4;
    let lift = 0;
    // idle: breathe softly; after landing: squash
    let squash = this.landSquash * 0.7 + (this.landSquash === 0 ? Math.sin(this.t * 4) * 0.05 : 0);
    if (this.hop) {
      const p = this.hop.p;
      lift = Math.sin(p * Math.PI) * HOP.hopLift;
      // anticipation: squash first, then stretch in the air
      squash = p < 0.18 ? 0.5 * Math.sin((p / 0.18) * Math.PI) : -0.6 * Math.sin(((p - 0.18) / 0.82) * Math.PI);
    }
    if (this.bump) {
      const k = Math.sin((this.bump.age / 0.16) * Math.PI) * 5;
      if (this.bump.dir === 'left') x -= k;
      else if (this.bump.dir === 'right') x += k;
      else y -= k;
    }
    const blink = this.hop === null && this.t % 3.3 < 0.12;
    if (this.state === 'dead' || this.state === 'over') {
      const k = this.state === 'over' ? 1 : this.timer;
      switch (this.death) {
        case 'car':
          drawCharacter(ctx, id, x, y, 1, { t: this.t, facing: this.facing, flat: true });
          return;
        case 'train':
          if (k > 0.6) return;
          drawCharacter(ctx, id, x + this.deathDir * k * 700, y, 1, { t: this.t, lift: k * 220, alpha: 1 - k / 0.6 });
          return;
        case 'edge': {
          // swept away by the current, spinning
          const a = clamp(1 - k * 1.3, 0, 1);
          if (a <= 0) return;
          ctx.save();
          ctx.translate(x + this.deathDir * k * 90, y + k * 6);
          ctx.rotate(this.deathDir * k * 5);
          drawCharacter(ctx, id, 0, 0, 1 - k * 0.3, { t: this.t, facing: this.facing, alpha: a, blink: true });
          ctx.restore();
          return;
        }
        case 'water':
        case 'sink': {
          const a = clamp(1 - k * 2.2, 0, 1);
          ctx.save();
          ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - k)})`;
          ctx.lineWidth = 2;
          for (let i = 0; i < 3; i++) {
            const rr = (k * 40 + i * 12) % 52;
            ctx.beginPath();
            ctx.ellipse(x, y + 2, rr, rr * 0.45, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          for (let i = 0; i < 4; i++) {
            const bk = (k * 1.5 + i * 0.25) % 1;
            ctx.beginPath();
            ctx.arc(x - 8 + i * 5, y - bk * 26, 1.5 + bk * 2, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
          if (a > 0) drawCharacter(ctx, id, x, y + k * 18, 1, { t: this.t, facing: this.facing, alpha: a, squash: -k });
          return;
        }
        case 'storm':
          if (k < 0.5) drawCharacter(ctx, id, x, y, 1, { t: this.t, alpha: 1 - k * 2, squash: -k });
          return;
        default:
          return;
      }
    }
    drawCharacter(ctx, id, x, y, 1, { t: this.t, facing: this.facing, lift, squash, blink });
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    drawCoinCounter(ctx, this.app.save.hop.coins, W - 16, 44, 'green');
    if (this.state === 'ready') {
      drawText(ctx, 'HOP TOWN', W / 2, 150, {
        size: 46,
        weight: 900,
        outline: 'rgba(10,30,20,0.55)',
        outlineWidth: 10,
        glow: 'rgba(120,255,160,0.7)',
      });
      const pulse = 1 + Math.sin(this.t * 5) * 0.04;
      fillRoundRect(ctx, 40, 618, W - 80, 86, 24, 'rgba(6,16,28,0.62)');
      drawText(ctx, this.app.isTouch ? 'Tippen = vor' : 'Leertaste / ↑ = vor', W / 2, 646, { size: 23 * pulse });
      drawText(ctx, this.app.isTouch ? 'Wischen = zur Seite' : '← → = zur Seite', W / 2, 680, {
        size: 19,
        weight: 700,
        color: '#cfe8ff',
      });
      return;
    }
    drawText(ctx, String(this.score), W / 2, 92, {
      size: 72 * (1 + this.scorePop * 0.18),
      weight: 900,
      outline: 'rgba(0,0,0,0.42)',
      outlineWidth: 10,
    });
    if (this.app.save.hop.best > 0) {
      drawText(ctx, `🏆 ${Math.max(this.app.save.hop.best, this.score)}`, W / 2, 140, {
        size: 17,
        color: '#ffe27a',
        outline: 'rgba(0,0,0,0.45)',
        outlineWidth: 5,
      });
    }
    if (this.toast) {
      const a = Math.min(1, this.toast.age * 4) * (1 - smoothstep(1.9, 2.4, this.toast.age));
      drawText(ctx, this.toast.text, W / 2, 190, {
        size: 28,
        color: this.toast.color,
        outline: 'rgba(0,0,0,0.5)',
        outlineWidth: 7,
        alpha: a,
      });
    }
  }

  private drawGameOver(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.45, this.timer)})`;
    ctx.fillRect(0, 0, W, H);
    const slide = (1 - smoothstep(0, 0.35, this.timer)) * 60;
    ctx.save();
    ctx.translate(0, slide);
    drawPanel(ctx, 45, 200, 360, 480);
    const title = DEATH_TEXT[this.death ?? 'car'];
    drawText(ctx, title, W / 2, 250, { size: title.length > 20 ? 23 : 30 });
    drawText(ctx, String(this.score), W / 2, 330, { size: 84, weight: 900, color: '#9dffb4', glow: 'rgba(80,240,140,0.6)' });
    drawText(ctx, this.score === 1 ? 'Punkt' : 'Punkte', W / 2, 382, { size: 20, color: '#cfe8ff' });
    drawText(ctx, this.newBest ? '🏆 Neuer Rekord!' : `Rekord: ${this.app.save.hop.best}`, W / 2, 422, {
      size: 22,
      color: this.newBest ? '#ffe27a' : '#ffffff',
    });
    drawText(ctx, `+${this.coinsRun} grüne Münzen`, W / 2, 458, { size: 20, color: '#b8ffca' });
    ctx.restore();
  }
}
