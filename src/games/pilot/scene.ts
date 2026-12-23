import { clamp, smoothstep } from '../../core/math';
import type { AppContext, Scene } from '../../core/scene';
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
  tapHint,
  type Button,
} from '../../core/ui';
import { PILOT } from './config';
import { PilotHubScene } from './hub';
import {
  difficulty,
  groundTop,
  hitsGround,
  hitsPillar,
  nextGapY,
  touchesCoin,
  type Pillar,
} from './logic';
import { drawSkin } from './skins';
import { WORLDS, drawBackdrop, drawGround, drawPillar, type World } from './worlds';

type State = 'ready' | 'playing' | 'dead' | 'over';

const START_Y = 360;

interface Popup {
  text: string;
  x: number;
  y: number;
  age: number;
}

export class PilotScene implements Scene {
  private readonly app: AppContext;
  private readonly world: World;
  private y = START_Y;
  private vy = 0;
  private rot = 0;
  private t = 0;
  private scroll = 0;
  private pillars: Pillar[] = [];
  private score = 0;
  private coinsRun = 0;
  private state: State = 'ready';
  private timer = 0;
  private flash = 0;
  private bestBefore = 0;
  private newBest = false;
  private unlocked: World[] = [];
  private popups: Popup[] = [];
  private toast: { text: string; age: number } | null = null;

  constructor(app: AppContext, world: World) {
    this.app = app;
    this.world = world;
    this.reset();
  }

  private reset(): void {
    this.y = START_Y;
    this.vy = 0;
    this.rot = 0;
    this.pillars = [];
    this.score = 0;
    this.coinsRun = 0;
    this.state = 'ready';
    this.timer = 0;
    this.flash = 0;
    this.bestBefore = this.app.save.pilotBest;
    this.newBest = false;
    this.unlocked = [];
    this.popups = [];
    this.toast = null;
  }

  // ------------------------------------------------------------ input

  onAction(): void {
    if (this.state === 'ready') {
      this.state = 'playing';
      this.vy = PILOT.flapVelocity;
    } else if (this.state === 'playing') {
      this.vy = PILOT.flapVelocity;
    } else if (this.state === 'over' && this.timer > 0.5) {
      this.reset();
    }
  }

  onPointerDown(x: number, y: number): void {
    if (!clickButtons(this.buttons(), x, y)) this.onAction();
  }

  onBack(): void {
    if (this.state === 'playing' || this.state === 'dead') this.finish();
    this.app.setScene(new PilotHubScene(this.app));
  }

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
          color: '#ffcc33',
          onClick: () => this.reset(),
        },
        {
          x: 75,
          y: 608,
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

  // ------------------------------------------------------------ game logic

  private spawnPillars(): void {
    let last = this.pillars[this.pillars.length - 1];
    while (!last || last.x + PILOT.pillarSpacing < W + 80) {
      const x = last ? last.x + PILOT.pillarSpacing : W + 80;
      const { gap } = difficulty(this.score);
      const gapY = nextGapY(last ? last.gapY : null, gap, Math.random);
      const coinY =
        Math.random() < PILOT.coinChance
          ? gapY + (Math.random() - 0.5) * (gap - PILOT.coinSize - 30)
          : null;
      last = { x, gapY, gapH: gap, scored: false, coinY, coinTaken: false };
      this.pillars.push(last);
    }
  }

  private die(): void {
    this.state = 'dead';
    this.flash = 1;
    this.vy = Math.min(this.vy, -220);
    this.timer = 0;
  }

  private finish(): void {
    if (this.score > this.app.save.pilotBest) {
      this.app.save.pilotBest = this.score;
      this.newBest = true;
    }
    this.unlocked = WORLDS.filter((w) => w.unlockAt > this.bestBefore && w.unlockAt <= this.score);
    this.app.persist();
  }

  update(dt: number): void {
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt * 3);
    for (const p of this.popups) p.age += dt;
    this.popups = this.popups.filter((p) => p.age < 0.8);
    if (this.toast) {
      this.toast.age += dt;
      if (this.toast.age > 2.6) this.toast = null;
    }

    const half = PILOT.playerSize / 2;

    switch (this.state) {
      case 'ready':
        this.y = START_Y + Math.sin(this.t * 3.5) * 10;
        this.scroll += PILOT.speedStart * dt;
        break;

      case 'playing': {
        const { speed } = difficulty(this.score);
        this.vy = Math.min(this.vy + PILOT.gravity * dt, PILOT.maxFallSpeed);
        this.y += this.vy * dt;
        if (this.y < half) {
          this.y = half;
          this.vy = 0;
        }
        const targetRot = this.vy < 0 ? -0.35 : clamp(this.vy / 600, -0.35, 1.2);
        this.rot += (targetRot - this.rot) * Math.min(1, dt * 10);

        this.scroll += speed * dt;
        for (const p of this.pillars) p.x -= speed * dt;
        this.pillars = this.pillars.filter((p) => p.x + PILOT.pillarWidth > -20);
        this.spawnPillars();

        for (const p of this.pillars) {
          if (!p.scored && p.x + PILOT.pillarWidth / 2 < PILOT.playerX) {
            p.scored = true;
            this.score += 1;
            const w = WORLDS.find((x) => x.unlockAt === this.score && x.unlockAt > this.bestBefore);
            if (w) this.toast = { text: `🔓 ${w.name} freigeschaltet!`, age: 0 };
          }
          if (touchesCoin(this.y, p)) {
            p.coinTaken = true;
            this.coinsRun += 1;
            this.app.save.coins += 1;
            this.app.persist();
            this.popups.push({ text: '+1', x: p.x + PILOT.pillarWidth / 2, y: p.coinY ?? this.y, age: 0 });
          }
          if (hitsPillar(this.y, p)) {
            this.die();
            break;
          }
        }
        if (this.state === 'playing' && hitsGround(this.y)) this.die();
        break;
      }

      case 'dead': {
        const floor = groundTop() - half;
        if (this.y < floor) {
          this.vy = Math.min(this.vy + PILOT.gravity * dt, PILOT.maxFallSpeed);
          this.y = Math.min(floor, this.y + this.vy * dt);
          this.rot += (1.6 - this.rot) * Math.min(1, dt * 6);
        } else {
          this.timer += dt;
          if (this.timer > 0.45) {
            this.state = 'over';
            this.timer = 0;
            this.finish();
          }
        }
        break;
      }

      case 'over':
        this.timer += dt;
        break;
    }
  }

  // ------------------------------------------------------------ drawing

  render(ctx: CanvasRenderingContext2D): void {
    drawBackdrop(ctx, this.world, this.scroll, this.t);

    const gy = groundTop();
    for (const p of this.pillars) {
      const gapTop = p.gapY - p.gapH / 2;
      const gapBottom = p.gapY + p.gapH / 2;
      drawPillar(ctx, this.world, p.x, -20, gapTop + 20, true);
      drawPillar(ctx, this.world, p.x, gapBottom, gy - gapBottom + 10, false);
      if (p.coinY !== null && !p.coinTaken) {
        drawCoin(ctx, p.x + PILOT.pillarWidth / 2, p.coinY, PILOT.coinSize / 2, this.t);
      }
    }
    drawGround(ctx, this.world, this.scroll);

    drawSkin(ctx, this.app.save.selectedSkin, PILOT.playerX, this.y, PILOT.playerSize, this.rot, this.t);

    for (const p of this.popups) {
      drawText(ctx, p.text, p.x, p.y - p.age * 50, {
        size: 22,
        color: '#ffe27a',
        outline: 'rgba(0,0,0,0.5)',
        alpha: 1 - p.age / 0.8,
      });
    }

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.flash * 0.7})`;
      ctx.fillRect(0, 0, W, H);
    }

    this.drawHud(ctx);
    if (this.state === 'over') this.drawGameOver(ctx);
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    drawCoinCounter(ctx, this.app.save.coins, W - 16, 44);

    if (this.state === 'ready') {
      drawText(ctx, this.world.name, W / 2, 190, {
        size: 34,
        weight: 900,
        outline: 'rgba(0,0,0,0.4)',
        outlineWidth: 8,
      });
      const pulse = 1 + Math.sin(this.t * 5) * 0.05;
      drawText(ctx, tapHint(this.app.isTouch), W / 2, 470, {
        size: 28 * pulse,
        outline: 'rgba(0,0,0,0.4)',
      });
      drawText(ctx, 'zum Fliegen', W / 2, 506, { size: 20, weight: 700, outline: 'rgba(0,0,0,0.4)' });
      return;
    }

    drawText(ctx, String(this.score), W / 2, 100, {
      size: 72,
      weight: 900,
      outline: 'rgba(0,0,0,0.4)',
      outlineWidth: 10,
    });

    if (this.toast) {
      const a = Math.min(1, this.toast.age * 4) * (1 - smoothstep(2, 2.6, this.toast.age));
      drawText(ctx, this.toast.text, W / 2, 170, {
        size: 26,
        color: '#7cffb2',
        outline: 'rgba(0,0,0,0.5)',
        outlineWidth: 7,
        alpha: a,
      });
    }
  }

  private drawGameOver(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.45, this.timer)})`;
    ctx.fillRect(0, 0, W, H);
    drawPanel(ctx, 45, 200, 360, 480);
    drawText(ctx, 'Abgestürzt!', W / 2, 250, { size: 32 });
    drawText(ctx, String(this.score), W / 2, 330, { size: 84, weight: 900, color: '#ffe27a' });
    drawText(ctx, this.score === 1 ? 'Punkt' : 'Punkte', W / 2, 382, { size: 20, color: '#cfc8ff' });
    drawText(
      ctx,
      this.newBest ? '🏆 Neuer Rekord!' : `Rekord: ${this.app.save.pilotBest}`,
      W / 2,
      422,
      { size: 22, color: this.newBest ? '#7cffb2' : '#ffffff' },
    );
    drawText(ctx, `+${this.coinsRun} Münzen`, W / 2, 456, { size: 20, color: '#ffe27a' });
    if (this.unlocked.length > 0) {
      drawText(ctx, `🔓 Neu: ${this.unlocked.map((w) => w.name).join(', ')}`, W / 2, 492, {
        size: 18,
        color: '#7cffb2',
      });
    }
  }
}
