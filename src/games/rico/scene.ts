import { rgba } from '../../core/color';
import { hash } from '../../core/math';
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
  drawGlow,
  drawPanel,
  drawText,
  fillRoundRect,
  type Button,
  THEME,
} from '../../core/ui';
import { RICO } from './config';
import { BAND_COLORS, drawAmbient, drawBackground, drawBody, drawPlate, drawRope, drawWall, isStaticWall, makeLayer, paintBackground } from './draw';
import { CHAPTERS, LEVELS, getLevel } from './levels';
import { aimFromDrag, coinsFor, dirOf, keyTurnSign, normalizeDeg, starKey, starsFor, totalStars, unlockAfter } from './logic';
import { RicoLevelScene } from './levelSelect';
import { drawRico, findOutfit } from './rico';
import { World, isCharacter, isEnemy, type LevelSpec, type WorldEvent } from './world';

type State = 'play' | 'won' | 'lost';

const HIT_WORDS = ['ZACK!', 'BÄM!', 'PENG!', 'KLONK!', 'WUMMS!'];

interface Ring {
  x: number;
  y: number;
  age: number;
}

interface Popup {
  text: string;
  x: number;
  y: number;
  age: number;
  color: string;
}

interface Result {
  stars: number;
  coins: number;
  used: number;
  firstClear: boolean;
}

/** One Rico Shot level: aim, shoot, watch the chain reaction. */
export class RicoScene implements Scene {
  private readonly app: AppContext;
  private readonly spec: LevelSpec;
  private world: World;
  private aim: number;
  private t = 0;
  private simAcc = 0;
  private slowT = 0;
  private slowK = 0;
  private slowUsed = false;
  private readonly particles = new Particles();
  private rings: Ring[] = [];
  private popups: Popup[] = [];
  private shake = 0;
  private flash = 0;
  private recoil = 0;
  private muzzleT = 1;
  private hits = 0;
  private state: State = 'play';
  private stateT = 0;
  private endT = 0;
  private idleT = 0;
  private lostReason: 'shots' | 'hostage' = 'shots';
  private result: Result | null = null;
  private starsShown = 0;
  private readonly puffed = new Set<number>();
  private dragging = false;
  private last = { x: 0, y: 0 };
  private lastMoveT = 0;
  private dragDist = 0;
  private aimShowT = 0;
  private readonly keys: Record<Direction, number> = { left: -1, right: -1, up: -1, down: -1 };
  private layer: HTMLCanvasElement | null = null;
  private tapHintT = 0;

  constructor(app: AppContext, n: number) {
    this.app = app;
    this.spec = getLevel(n);
    this.aim = this.spec.aim ?? -10;
    this.world = new World(this.spec);
    app.audio.playMusic(CHAPTERS[this.spec.chapter].music);
    this.layer = makeLayer((ctx) => {
      paintBackground(ctx, this.spec.chapter);
      for (const w of this.world.walls) if (isStaticWall(w)) drawWall(ctx, w, this.spec.chapter);
      for (const p of this.world.plates) drawPlate(ctx, p);
    });
  }

  get level(): number {
    return this.spec.n;
  }

  private restart(): void {
    this.world = new World(this.spec);
    this.state = 'play';
    this.stateT = 0;
    this.endT = 0;
    this.idleT = 0;
    this.result = null;
    this.starsShown = 0;
    this.slowT = 0;
    this.slowK = 0;
    this.slowUsed = false;
    this.simAcc = 0;
    this.particles.clear();
    this.rings = [];
    this.popups = [];
    this.puffed.clear();
    this.hits = 0;
  }

  // ------------------------------------------------------------ input

  private shoot(): void {
    if (this.state !== 'play' || this.world.bullet) return;
    if (!this.world.fire(this.aim)) return;
    this.idleT = 0;
  }

  private nextLevel(): void {
    if (this.spec.n < LEVELS.length) this.app.setScene(new RicoScene(this.app, this.spec.n + 1));
    else this.toLevels();
  }

  private toLevels(): void {
    this.app.setScene(new RicoLevelScene(this.app, this.spec.chapter));
  }

  onAction(): void {
    if (this.state === 'play') this.shoot();
    else if (this.state === 'won' && this.stateT > 0.6) this.nextLevel();
    else if (this.state === 'lost' && this.stateT > 0.4) this.restart();
  }

  onPointerDown(x: number, y: number): void {
    if (clickButtons(this.buttons(), x, y, this.app.audio)) return;
    if (this.state !== 'play') return;
    this.dragging = true;
    this.last = { x, y };
    this.lastMoveT = this.t;
    this.dragDist = 0;
  }

  onPointerMove(x: number, y: number): void {
    if (!this.dragging || this.state !== 'play') return;
    const dx = x - this.last.x;
    const dy = y - this.last.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) return;
    const dt = Math.max(1 / 240, this.t - this.lastMoveT);
    this.aim = aimFromDrag(this.aim, dx, dy, dist / dt);
    this.dragDist += dist;
    this.last = { x, y };
    this.lastMoveT = this.t;
    this.aimShowT = 1.2;
  }

  onPointerUp(): void {
    if (!this.dragging) return;
    this.dragging = false;
    if (this.state !== 'play') return;
    if (this.dragDist >= 4) this.shoot();
    else this.tapHintT = 2.5;
  }

  onKey(dir: Direction, down: boolean): void {
    this.keys[dir] = down ? 0 : -1;
    if (down && this.state === 'play') {
      this.aim = normalizeDeg(this.aim + keyTurnSign(this.aim, dir) * 0.25);
      this.aimShowT = 1.2;
    }
  }

  onBack(): void {
    this.toLevels();
  }

  private buttons(): Button[] {
    const list: Button[] = [backButton(() => this.onBack())];
    if (this.state === 'play') {
      list.push({
        x: W - 68,
        y: 18,
        w: 52,
        h: 52,
        label: '↻',
        size: 26,
        color: THEME.surface,
        textColor: '#ffffff',
        onClick: () => this.restart(),
      });
      list.push({
        x: W - 100,
        y: 744,
        w: 90,
        h: 50,
        label: 'Feuer',
        onClick: () => this.shoot(),
        draw: (ctx, b) => this.drawFireButton(ctx, b),
      });
    } else if (this.state === 'won' && this.stateT > 0.3) {
      const last = this.spec.n >= LEVELS.length;
      list.push(
        {
          x: 75,
          y: 480,
          w: 300,
          h: 70,
          label: last ? 'Geschafft! ☰' : 'Weiter ▶',
          sub: this.app.isTouch ? undefined : 'Leertaste',
          size: 28,
          color: '#ff4d5e',
          onClick: () => this.nextLevel(),
        },
        { x: 75, y: 566, w: 145, h: 54, label: '↻ Nochmal', size: 19, color: '#ffffff', onClick: () => this.restart() },
        { x: 230, y: 566, w: 145, h: 54, label: '☰ Level', size: 19, color: '#ffffff', onClick: () => this.toLevels() },
      );
    } else if (this.state === 'lost' && this.stateT > 0.3) {
      list.push(
        {
          x: 75,
          y: 470,
          w: 300,
          h: 74,
          label: '↻ Nochmal',
          sub: this.app.isTouch ? undefined : 'Leertaste',
          size: 28,
          color: '#ffcc33',
          onClick: () => this.restart(),
        },
        { x: 75, y: 560, w: 300, h: 54, label: '☰ Level wählen', size: 19, color: '#ffffff', onClick: () => this.toLevels() },
      );
    }
    return list;
  }

  // ------------------------------------------------------------ update

  update(dt: number): void {
    this.t += dt;
    this.stateT += dt;
    this.aimShowT = Math.max(0, this.aimShowT - dt);
    this.tapHintT = Math.max(0, this.tapHintT - dt);
    this.recoil = Math.max(0, this.recoil - dt * 6);
    this.muzzleT += dt;
    this.shake *= Math.exp(-dt * 9);
    this.flash = Math.max(0, this.flash - dt * 2.5);

    if (this.state === 'play') {
      for (const dir of ['left', 'right', 'up', 'down'] as const) {
        if (this.keys[dir] < 0) continue;
        this.keys[dir] += dt;
        const hold = this.keys[dir];
        if (hold < 0.18) continue;
        const rate = Math.min(110, 14 + Math.max(0, hold - 0.5) * 150);
        this.aim = normalizeDeg(this.aim + keyTurnSign(this.aim, dir) * rate * dt);
        this.aimShowT = 1.2;
      }
    }

    // slow motion right before the last ninja goes down
    if (this.world.bullet && this.world.enemiesLeft === 1 && !this.slowUsed) {
      const target = this.world.bulletTarget(RICO.bulletSpeed * 0.1);
      if (target && isEnemy(target.kind)) {
        this.slowT = 0.75;
        this.slowUsed = true;
      }
    }
    this.slowT = Math.max(0, this.slowT - dt);
    const slowTarget = this.slowT > 0 ? 1 : 0;
    this.slowK += (slowTarget - this.slowK) * Math.min(1, dt * 10);
    const scale = 1 - this.slowK * 0.8;

    this.simAcc += dt * scale;
    while (this.simAcc >= RICO.dt - 1e-9) {
      this.simAcc -= RICO.dt;
      const before = this.world.enemiesLeft;
      this.world.step();
      this.handleEvents(this.world.events);
      this.world.events.length = 0;
      if (before > 0 && this.world.enemiesLeft === 0 && !this.slowUsed) {
        this.slowT = 0.6;
        this.slowUsed = true;
      }
    }
    this.particles.update(dt * scale);
    for (const r of this.rings) r.age += dt * scale;
    this.rings = this.rings.filter((r) => r.age < 0.6);
    for (const p of this.popups) p.age += dt;
    this.popups = this.popups.filter((p) => p.age < 0.9);

    for (const b of this.world.bodies) {
      if (b.out && b.outT >= RICO.ragdollTime && !this.puffed.has(b.id)) {
        this.puffed.add(b.id);
        this.puff(b.x, b.y);
      }
    }

    if (this.state === 'play') this.checkEnd(dt);
    else if (this.state === 'won' && this.result) {
      const shown = Math.min(this.result.stars, Math.floor((this.stateT - 0.35) / 0.32) + 1);
      while (this.starsShown < shown) {
        this.app.audio.sfx('star', this.starsShown);
        this.starBurst(W / 2 + (this.starsShown - 1) * 86, 338);
        this.starsShown++;
      }
    }
  }

  private checkEnd(dt: number): void {
    const w = this.world;
    if (w.failed) {
      this.endT += dt;
      if (this.endT > 0.9) this.lose('hostage');
      return;
    }
    if (w.cleared) {
      this.endT += dt;
      if (this.endT > 1.4) this.win();
      return;
    }
    if (!w.bullet) this.idleT += dt;
    if (w.shotsLeft === 0 && !w.bullet && (w.isSettled() || this.idleT > 3)) {
      this.endT += dt;
      if (this.endT > 0.7) this.lose('shots');
    }
  }

  private win(): void {
    const save = this.app.save.rico;
    const key = starKey(this.spec.n);
    const prev = save.progress[key] ?? 0;
    const used = this.world.shotsFired;
    const stars = starsFor(this.spec.par, used);
    const coins = coinsFor(prev, stars, this.world.shotsLeft);
    if (stars > prev) save.progress[key] = stars;
    save.coins += coins;
    const before = save.level;
    save.level = unlockAfter(save.level, this.spec.n, LEVELS.length);
    save.best = totalStars(save.progress);
    this.app.persist();
    this.result = { stars, coins, used, firstClear: prev === 0 };
    this.state = 'won';
    this.stateT = 0;
    this.starsShown = 0;
    this.app.audio.sfx('win');
    if (save.level > before && getLevel(save.level).chapter !== this.spec.chapter) this.app.audio.sfx('unlock');
    if (coins > 0) this.app.audio.sfx('coin');
  }

  private lose(reason: 'shots' | 'hostage'): void {
    this.state = 'lost';
    this.stateT = 0;
    this.lostReason = reason;
    this.app.audio.sfx('crash');
  }

  // ------------------------------------------------------------ effects

  private handleEvents(events: WorldEvent[]): void {
    const audio = this.app.audio;
    for (const e of events) {
      switch (e.type) {
        case 'shoot':
          audio.sfx('shoot');
          this.recoil = 1;
          this.muzzleT = 0;
          this.shake = Math.max(this.shake, 2.5);
          this.particles.emit({
            x: e.x - (e.nx ?? 0) * 18,
            y: e.y - (e.ny ?? 0) * 18,
            vx: -(e.nx ?? 1) * 60 + rand(-30, 30),
            vy: rand(-260, -180),
            gravity: 900,
            life: 0.7,
            size: 2.4,
            color: '#e8b33a',
            shape: 'square',
            spin: rand(-14, 14),
            shrink: false,
          });
          break;
        case 'ricochet':
          audio.sfx('ricochet', e.n ?? 0);
          this.particles.burst(e.x, e.y, 9, () => {
            const a = Math.atan2(e.ny ?? 0, e.nx ?? 0) + rand(-1.1, 1.1);
            const s = rand(120, 380);
            return { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.15, 0.35), size: rand(1.2, 2.4), color: '#ffe08a', glow: true, gravity: 500 };
          });
          this.particles.emit({ x: e.x, y: e.y, life: 0.12, size: 9, color: 'rgba(255,240,200,0.9)', glow: true });
          break;
        case 'hit':
          this.hits++;
          this.popups.push({ text: HIT_WORDS[(this.hits + this.spec.n) % HIT_WORDS.length], x: e.x, y: e.y - 30, age: 0, color: '#ffd23f' });
          this.shake = Math.max(this.shake, 4);
          break;
        case 'ko':
          audio.sfx('hit');
          this.particles.burst(e.x, e.y - 10, 8, () => ({
            vx: rand(-160, 160),
            vy: rand(-260, -60),
            gravity: 500,
            life: rand(0.4, 0.7),
            size: rand(2.5, 4),
            color: e.kind === 'hostage' ? '#7cffb2' : '#ffd23f',
            shape: 'spark',
            glow: true,
            spin: rand(-6, 6),
          }));
          if (e.kind === 'hostage') this.popups.push({ text: 'OH NEIN!', x: e.x, y: e.y - 40, age: 0, color: '#7cffb2' });
          break;
        case 'boom':
          this.explosion(e.x, e.y);
          break;
        case 'shatter': {
          audio.sfx('shatter');
          const wall = this.world.walls.find((w) => w.broken && Math.abs(w.x + w.w / 2 - e.x) < 1 && Math.abs(w.y + w.h / 2 - e.y) < 1);
          const ww = wall ? wall.w : 30;
          const hh = wall ? wall.h : 30;
          const n = Math.min(26, 8 + Math.floor((ww * hh) / 300));
          for (let i = 0; i < n; i++) {
            this.particles.emit({
              x: e.x + rand(-ww / 2, ww / 2),
              y: e.y + rand(-hh / 2, hh / 2),
              vx: rand(-160, 160),
              vy: rand(-200, 40),
              gravity: 1100,
              life: rand(0.6, 1.1),
              size: rand(2.5, 5),
              color: i % 3 ? 'rgba(190,240,255,0.85)' : '#ffffff',
              shape: 'shard',
              spin: rand(-12, 12),
              shrink: false,
            });
          }
          break;
        }
        case 'splinter':
        case 'thud': {
          audio.sfx(e.type === 'splinter' ? 'crash' : 'place');
          const wood = e.kind === 'wood' || e.kind === 'crate' || e.kind === 'barrel' || e.kind === 'plank';
          const n = e.type === 'splinter' ? 14 : 5;
          this.particles.burst(e.x, e.y, n, () => ({
            vx: (e.nx ?? 0) * 120 + rand(-140, 140),
            vy: rand(-240, -40),
            gravity: 1000,
            life: rand(0.4, 0.8),
            size: rand(1.8, 3.6),
            color: wood ? (Math.random() < 0.5 ? '#c4854b' : '#8a5528') : '#9aa3ad',
            shape: 'square',
            spin: rand(-10, 10),
          }));
          break;
        }
        case 'cut':
          audio.sfx('cut');
          this.particles.burst(e.x, e.y, 6, () => ({ vx: rand(-80, 80), vy: rand(-120, 20), gravity: 400, life: 0.5, size: 1.6, color: '#c9a26b', shape: 'square', spin: rand(-8, 8) }));
          break;
        case 'land': {
          const impact = e.n ?? 0;
          if (impact > 520) {
            audio.sfx('crash');
            this.shake = Math.max(this.shake, Math.min(6, impact / 200));
          } else {
            audio.sfx('place');
          }
          for (let i = 0; i < 5; i++) {
            this.particles.emit({ x: e.x + rand(-18, 18), y: e.y - 3, vx: rand(-90, 90), vy: rand(-50, -10), drag: 3, life: rand(0.4, 0.7), size: rand(4, 7), color: 'rgba(230,220,210,0.35)', shrink: false });
          }
          break;
        }
        case 'fizzle':
          break;
      }
    }
  }

  private explosion(x: number, y: number): void {
    this.app.audio.sfx('boom');
    this.shake = 16;
    this.flash = 0.55;
    this.rings.push({ x, y, age: 0 });
    for (let i = 0; i < 18; i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(60, 320);
      this.particles.emit({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, drag: 4, life: rand(0.35, 0.65), size: rand(14, 30), color: i % 3 === 0 ? '#ff6a2b' : i % 3 === 1 ? '#ffb02e' : '#fff0a0', glow: true });
    }
    for (let i = 0; i < 10; i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(300, 600);
      this.particles.emit({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 2, gravity: 400, life: rand(0.3, 0.6), size: rand(2, 3.5), color: '#ffe08a', shape: 'spark', glow: true, spin: rand(-8, 8) });
    }
    for (let i = 0; i < 12; i++) {
      this.particles.emit({
        x,
        y,
        vx: rand(-420, 420),
        vy: rand(-620, -120),
        gravity: 1200,
        life: rand(0.8, 1.3),
        size: rand(2.5, 5),
        color: i % 3 === 0 ? '#c41d1d' : i % 3 === 1 ? '#8a5528' : '#1c1c1c',
        shape: 'square',
        spin: rand(-14, 14),
        shrink: false,
      });
    }
    for (let i = 0; i < 9; i++) {
      this.particles.emit({ x: x + rand(-30, 30), y: y + rand(-30, 20), vx: rand(-50, 50), vy: rand(-110, -40), drag: 1.5, life: rand(0.9, 1.4), size: rand(12, 20), color: 'rgba(60,50,60,0.55)', shrink: false });
    }
  }

  private puff(x: number, y: number): void {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      this.particles.emit({ x, y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 70 - 30, drag: 4, life: rand(0.5, 0.75), size: rand(8, 13), color: 'rgba(235,235,245,0.75)', shrink: false });
    }
    for (let i = 0; i < 5; i++) {
      this.particles.emit({ x, y, vx: rand(-140, 140), vy: rand(-200, -60), gravity: 300, life: 0.7, size: 3.5, color: '#ffd23f', shape: 'spark', glow: true, spin: rand(-6, 6) });
    }
  }

  private starBurst(x: number, y: number): void {
    this.particles.burst(x, y, 16, () => {
      const a = rand(0, Math.PI * 2);
      const s = rand(80, 260);
      return { vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 3, life: rand(0.4, 0.8), size: rand(2, 4), color: Math.random() < 0.5 ? '#ffd23f' : '#ffffff', shape: 'spark', glow: true, spin: rand(-6, 6) };
    });
  }

  // ------------------------------------------------------------ render

  render(ctx: CanvasRenderingContext2D): void {
    const chapter = this.spec.chapter;
    const w = this.world;
    ctx.save();
    if (this.shake > 0.3) ctx.translate((hash(this.t * 97) - 0.5) * this.shake, (hash(this.t * 131 + 7) - 0.5) * this.shake);
    if (this.layer) {
      ctx.drawImage(this.layer, 0, 0, W, H);
    } else {
      drawBackground(ctx, chapter);
      for (const wall of w.walls) if (isStaticWall(wall)) drawWall(ctx, wall, chapter);
      for (const p of w.plates) drawPlate(ctx, p);
    }
    drawAmbient(ctx, chapter, this.t);
    for (const wall of w.walls) if (!isStaticWall(wall)) drawWall(ctx, wall, chapter, this.t);
    for (const b of w.bodies) drawRope(ctx, b);
    const band = BAND_COLORS[chapter] ?? BAND_COLORS[0];
    for (const b of w.bodies) if (!isCharacter(b.kind)) drawBody(ctx, b, this.t, band);
    for (const b of w.bodies) if (isCharacter(b.kind)) drawBody(ctx, b, this.t, band);

    const outfit = findOutfit(this.app.save.rico.selected);
    const rico = this.spec.rico;
    if (this.state === 'play' && !w.bullet && w.shotsLeft > 0 && !w.cleared && !w.failed) this.drawLaser(ctx, outfit.laser);
    drawRico(ctx, outfit.id, rico.x, rico.y, this.t, { aim: this.aim, recoil: this.recoil });
    this.drawMuzzle(ctx);
    this.drawBullet(ctx);
    this.particles.render(ctx);
    for (const r of this.rings) {
      const k = r.age / 0.6;
      ctx.strokeStyle = `rgba(255,240,200,${0.8 * (1 - k)})`;
      ctx.lineWidth = 8 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 20 + k * RICO.explosionRadius * 1.1, 0, Math.PI * 2);
      ctx.stroke();
      if (k < 0.4) {
        const f = 1 - k / 0.4;
        drawGlow(ctx, r.x, r.y, 170 * (0.6 + k), `rgba(255,170,70,${0.8 * f})`);
        const g = ctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, 30 + k * 120);
        g.addColorStop(0, `rgba(255,255,235,${f})`);
        g.addColorStop(0.45, `rgba(255,200,90,${0.9 * f})`);
        g.addColorStop(1, 'rgba(255,90,30,0)');
        drawCircle(ctx, r.x, r.y, 30 + k * 120, g);
      }
    }
    for (const p of this.popups) {
      const k = p.age / 0.9;
      const s = k < 0.15 ? 0.6 + (k / 0.15) * 0.6 : 1.2 - (k - 0.15) * 0.3;
      ctx.save();
      ctx.translate(p.x, p.y - k * 30);
      ctx.rotate(-0.12);
      ctx.scale(s, s);
      drawText(ctx, p.text, 0, 0, { size: 24, weight: 900, color: p.color, outline: '#2a0a14', outlineWidth: 6, alpha: 1 - Math.max(0, k - 0.7) / 0.3 });
      ctx.restore();
    }
    ctx.restore();

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,244,220,${this.flash * 0.6})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (this.slowK > 0.02) {
      const k = this.slowK;
      const g = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 520);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(20,0,10,${0.55 * k})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = `rgba(0,0,0,${0.85 * k})`;
      ctx.fillRect(0, 0, W, 34 * k);
      ctx.fillRect(0, H - 34 * k, W, 34 * k);
    }
    this.drawHud(ctx);
    if (this.state === 'won') this.drawWon(ctx);
    if (this.state === 'lost') this.drawLost(ctx);
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  private drawLaser(ctx: CanvasRenderingContext2D, color: string): void {
    const bounces = RICO.laserBounces[this.spec.chapter] ?? 1;
    const trace = this.world.traceLaser(this.aim, bounces);
    const pts = trace.points;
    if (pts.length < 2) return;
    const d = dirOf(this.aim);
    const start = { x: pts[0].x + d.x * RICO.muzzle, y: pts[0].y + d.y * RICO.muzzle };
    const flick = 0.85 + 0.15 * Math.sin(this.t * 40);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const path = (): void => {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    };
    ctx.strokeStyle = rgba(color, 0.22 * flick);
    ctx.lineWidth = 7;
    path();
    ctx.stroke();
    ctx.strokeStyle = rgba(color, 0.9 * flick);
    ctx.lineWidth = 2;
    path();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 0.8;
    path();
    ctx.stroke();
    // moving light dots along the beam
    let along = 0;
    const off = (this.t * 160) % 40;
    for (let i = 1; i < pts.length; i++) {
      const a = i === 1 ? start : pts[i - 1];
      const b = pts[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      for (let s = (off - along + 4000) % 40; s < len; s += 40) {
        drawCircle(ctx, a.x + ((b.x - a.x) * s) / len, a.y + ((b.y - a.y) * s) / len, 1.8, 'rgba(255,255,255,0.8)');
      }
      along += len;
    }
    // bounce points and end
    for (let i = 1; i < pts.length - 1; i++) drawGlow(ctx, pts[i].x, pts[i].y, 10, rgba(color, 0.8));
    const end = pts[pts.length - 1];
    drawGlow(ctx, end.x, end.y, 14, rgba(color, 0.9));
    ctx.restore();
    if (trace.end === 'enemy' || trace.end === 'hostage' || trace.end === 'tnt') {
      const c = trace.end === 'hostage' ? '#7cffb2' : '#ffffff';
      const r = 9 + Math.sin(this.t * 8) * 1.5;
      ctx.strokeStyle = c;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(end.x, end.y, r, 0, Math.PI * 2);
      ctx.moveTo(end.x - r - 4, end.y);
      ctx.lineTo(end.x - r + 3, end.y);
      ctx.moveTo(end.x + r - 3, end.y);
      ctx.lineTo(end.x + r + 4, end.y);
      ctx.moveTo(end.x, end.y - r - 4);
      ctx.lineTo(end.x, end.y - r + 3);
      ctx.moveTo(end.x, end.y + r - 3);
      ctx.lineTo(end.x, end.y + r + 4);
      ctx.stroke();
    }
    if (this.aimShowT > 0) {
      const elev = (Math.atan2(-d.y, Math.abs(d.x)) * 180) / Math.PI;
      const text = `${elev.toFixed(1).replace('.', ',')}°`;
      const rx = this.spec.rico.x;
      const ry = this.spec.rico.y - 96;
      drawText(ctx, text, Math.max(40, Math.min(W - 40, rx)), ry, { size: 14, weight: 800, color: '#ffffff', outline: 'rgba(0,0,0,0.6)', outlineWidth: 4, alpha: Math.min(1, this.aimShowT * 3) });
    }
  }

  private drawMuzzle(ctx: CanvasRenderingContext2D): void {
    if (this.muzzleT > 0.07) return;
    const d = dirOf(this.aim);
    const s = this.world.shoulder;
    const x = s.x + d.x * (RICO.muzzle + 4);
    const y = s.y + d.y * (RICO.muzzle + 4);
    const k = 1 - this.muzzleT / 0.07;
    drawGlow(ctx, x, y, 40 * k, 'rgba(255,220,120,0.9)');
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(d.y, d.x));
    ctx.fillStyle = `rgba(255,250,210,${k})`;
    ctx.beginPath();
    ctx.moveTo(0, -6 * k);
    ctx.lineTo(24 * k, 0);
    ctx.lineTo(0, 6 * k);
    ctx.lineTo(6 * k, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawBullet(ctx: CanvasRenderingContext2D): void {
    const b = this.world.bullet;
    if (!b) return;
    const pts = b.path.slice(-12);
    pts.push({ x: b.x, y: b.y });
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 1; i < pts.length; i++) {
      const k = i / (pts.length - 1);
      ctx.strokeStyle = `rgba(255,${Math.floor(160 + 80 * k)},90,${0.75 * k})`;
      ctx.lineWidth = 1 + 4 * k;
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
    ctx.restore();
    drawGlow(ctx, b.x, b.y, 14, 'rgba(255,210,120,0.9)');
    drawCircle(ctx, b.x, b.y, 3.2, '#fff6d8');
  }

  private drawFireButton(ctx: CanvasRenderingContext2D, b: Button): void {
    const ready = !this.world.bullet && this.world.shotsLeft > 0;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    fillRoundRect(ctx, b.x, b.y + 4, b.w, b.h, 25, 'rgba(60,0,10,0.6)');
    fillRoundRect(ctx, b.x, b.y, b.w, b.h, 25, ready ? '#e8233a' : '#6b4a52');
    fillRoundRect(ctx, b.x + 6, b.y + 4, b.w - 12, b.h * 0.38, 18, 'rgba(255,255,255,0.22)');
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx - 22, cy, 8, 0, Math.PI * 2);
    ctx.moveTo(cx - 33, cy);
    ctx.lineTo(cx - 11, cy);
    ctx.moveTo(cx - 22, cy - 11);
    ctx.lineTo(cx - 22, cy + 11);
    ctx.stroke();
    drawText(ctx, 'Feuer', cx + 12, cy + 1, { size: 16, weight: 900, color: '#ffffff' });
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    const g = ctx.createLinearGradient(0, 0, 0, 100);
    g.addColorStop(0, 'rgba(4,8,16,0.75)');
    g.addColorStop(1, 'rgba(4,8,16,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 100);
    const ch = CHAPTERS[this.spec.chapter];
    drawText(ctx, `Level ${this.spec.n}`, W / 2, 30, { size: 24, weight: 900, outline: 'rgba(0,0,0,0.5)', outlineWidth: 5 });
    drawText(ctx, this.spec.name, W / 2, 52, { size: 13, weight: 800, color: ch.accent, outline: 'rgba(0,0,0,0.5)', outlineWidth: 4 });
    // bullets left
    const n = RICO.shots;
    for (let i = 0; i < n; i++) {
      const x = W / 2 + (i - (n - 1) / 2) * 17;
      const y = 74;
      const full = i < this.world.shotsLeft;
      ctx.save();
      ctx.globalAlpha = full ? 1 : 0.28;
      const bg = ctx.createLinearGradient(x - 4, 0, x + 4, 0);
      bg.addColorStop(0, '#9a6a1a');
      bg.addColorStop(0.5, '#ffd36b');
      bg.addColorStop(1, '#9a6a1a');
      fillRoundRect(ctx, x - 4, y - 4, 8, 14, 1.5, bg);
      ctx.fillStyle = '#c97b4a';
      ctx.beginPath();
      ctx.moveTo(x - 4, y - 3);
      ctx.quadraticCurveTo(x, y - 14, x + 4, y - 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    drawText(ctx, `⭐⭐⭐ ≤ ${this.spec.par}`, W - 22, 86, { size: 11, weight: 800, align: 'right', color: 'rgba(255,233,168,0.85)' });

    if (this.state === 'play') {
      const showHint = this.spec.hint && this.t < 6 && this.world.shotsFired === 0;
      if (showHint) {
        const a = Math.min(1, this.t * 2, (6 - this.t) * 2);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = '800 15px sans-serif';
        const tw = Math.min(400, ctx.measureText(this.spec.hint!).width + 36);
        fillRoundRect(ctx, W / 2 - tw / 2, 104, tw, 30, 15, 'rgba(6,16,28,0.75)');
        ctx.restore();
        drawText(ctx, this.spec.hint!, W / 2, 120, { size: 15, weight: 800, color: '#ffe9a8', alpha: a });
      }
      const intro = this.spec.n <= 2 && this.world.shotsFired === 0;
      if (intro || this.tapHintT > 0) {
        const text = this.app.isTouch ? 'Ziehen = zielen · Loslassen = Schuss' : 'Pfeiltasten/Maus = zielen · Leertaste = Schuss';
        const pulse = 0.7 + 0.3 * Math.sin(this.t * 4);
        drawText(ctx, text, (W - 104) / 2 + 4, 769, { size: this.app.isTouch ? 14 : 12.5, weight: 800, color: '#ffffff', outline: 'rgba(0,0,0,0.65)', outlineWidth: 4, alpha: pulse });
      }
    }
  }

  private drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke?: string): void {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.48 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  private drawWon(ctx: CanvasRenderingContext2D): void {
    const r = this.result;
    if (!r) return;
    const k = Math.min(1, this.stateT / 0.3);
    ctx.fillStyle = `rgba(4,8,16,${0.55 * k})`;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    const s = 0.85 + 0.15 * k;
    ctx.translate(W / 2, 420);
    ctx.scale(s, s);
    ctx.translate(-W / 2, -420);
    ctx.globalAlpha = k;
    drawPanel(ctx, 45, 220, 360, 420);
    const title = r.stars === 3 ? 'Perfekt!' : 'Geschafft!';
    drawText(ctx, title, W / 2, 268, { size: 40, weight: 900, color: '#ffffff', outline: '#5a0a18', outlineWidth: 8 });
    for (let i = 0; i < 3; i++) {
      const x = W / 2 + (i - 1) * 86;
      const y = 338 - (i === 1 ? 12 : 0);
      this.drawStar(ctx, x, y, 34, 'rgba(0,0,0,0.35)', 'rgba(255,255,255,0.15)');
      if (i < this.starsShown) {
        const age = this.stateT - 0.35 - i * 0.32;
        const pop = age < 0.18 ? 0.4 + (age / 0.18) * 0.8 : Math.max(1, 1.2 - (age - 0.18) * 1.5);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(pop, pop);
        ctx.rotate(Math.max(0, 0.18 - age) * 4);
        drawGlow(ctx, 0, 0, 50, 'rgba(255,210,60,0.45)');
        this.drawStar(ctx, 0, 0, 34, '#ffd23f', '#b86a0a');
        this.drawStar(ctx, -4, -5, 14, 'rgba(255,255,255,0.45)');
        ctx.restore();
      }
    }
    const shotWord = r.used === 1 ? 'Schuss' : 'Schüsse';
    drawText(ctx, `${r.used} ${shotWord} · Ziel: ${this.spec.par}`, W / 2, 400, { size: 18, weight: 800, color: THEME.textSoft });
    if (r.coins > 0) {
      const shown = Math.min(r.coins, Math.floor(Math.max(0, this.stateT - 1.2) * 40));
      drawCoin(ctx, W / 2 - 34, 440, 14, this.t, 'red');
      drawText(ctx, `+${shown}`, W / 2 - 14, 441, { size: 26, weight: 900, align: 'left', color: '#ffb1b9' });
    } else {
      drawText(ctx, 'Schaffst du es mit weniger Schüssen?', W / 2, 440, { size: 15, weight: 700, color: THEME.textSoft });
    }
    ctx.restore();
  }

  private drawLost(ctx: CanvasRenderingContext2D): void {
    const k = Math.min(1, this.stateT / 0.3);
    ctx.fillStyle = `rgba(4,8,16,${0.55 * k})`;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = k;
    drawPanel(ctx, 45, 250, 360, 390);
    const hostage = this.lostReason === 'hostage';
    drawText(ctx, hostage ? 'Oh nein!' : 'Keine Schüsse mehr!', W / 2, 300, { size: hostage ? 40 : 30, weight: 900, color: '#ffffff', outline: '#3a0a18', outlineWidth: 8 });
    const lines = hostage
      ? ['Die Leute mit dem grünen Ring', 'darfst du nicht treffen.']
      : [`Noch ${this.world.enemiesLeft} Ninja${this.world.enemiesLeft === 1 ? '' : 's'} übrig.`, 'Probier einen anderen Winkel!'];
    lines.forEach((l, i) => drawText(ctx, l, W / 2, 360 + i * 26, { size: 17, weight: 700, color: THEME.textSoft }));
    if (!hostage) {
      drawText(ctx, 'Tipp: Kugeln prallen ab!', W / 2, 428, { size: 14, weight: 700, color: '#ffe9a8' });
    }
    ctx.restore();
  }
}
