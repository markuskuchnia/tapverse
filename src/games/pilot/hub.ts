import type { AppContext, Scene } from '../../core/scene';
import {
  H,
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCircle,
  drawCoinCounter,
  drawText,
  type Button,
} from '../../core/ui';
import { audioButtons } from '../../scenes/common';
import { GameSelectScene } from '../../scenes/gameSelect';
import { PilotScene } from './scene';
import { pilotShop } from './shop';
import { drawSkin } from './skins';
import { WORLDS, drawBackdrop, drawGround, isUnlocked } from './worlds';

/** Pixel Pilot start screen: choose a world, open the shop, start flying. */
export class PilotHubScene implements Scene {
  private readonly app: AppContext;
  private index: number;
  private t = 0;
  private scroll = 0;

  constructor(app: AppContext) {
    this.app = app;
    this.index = Math.max(
      0,
      WORLDS.findIndex((w) => w.id === app.save.selectedWorld),
    );
    app.audio.playMusic(this.world.music);
  }

  private get world() {
    return WORLDS[this.index];
  }

  private get unlocked(): boolean {
    return isUnlocked(this.world, this.app.save.pilotBest);
  }

  private step(delta: number): void {
    this.index = (this.index + delta + WORLDS.length) % WORLDS.length;
    // preview the music of every world, also locked ones
    this.app.audio.playMusic(this.world.music);
    if (this.unlocked) {
      this.app.save.selectedWorld = this.world.id;
      this.app.persist();
    }
  }

  private start(): void {
    if (!this.unlocked) {
      this.app.audio.sfx('denied');
      return;
    }
    this.app.save.selectedWorld = this.world.id;
    this.app.persist();
    this.app.setScene(new PilotScene(this.app, this.world));
  }

  private buttons(): Button[] {
    return [
      backButton(() => this.onBack()),
      ...audioButtons(this.app, 78, 18),
      { x: 24, y: 418, w: 64, h: 64, label: '◀', size: 26, color: '#ffffff', onClick: () => this.step(-1) },
      { x: 362, y: 418, w: 64, h: 64, label: '▶', size: 26, color: '#ffffff', onClick: () => this.step(1) },
      {
        x: 75,
        y: 560,
        w: 300,
        h: 66,
        label: '🎨 Figuren',
        color: '#4dd8ff',
        onClick: () => this.app.setScene(pilotShop(this.app)),
      },
      {
        x: 75,
        y: 650,
        w: 300,
        h: 84,
        label: "Los geht's!",
        sub: this.app.isTouch ? undefined : 'Leertaste',
        size: 32,
        color: '#ffcc33',
        disabled: !this.unlocked,
        onClick: () => this.start(),
      },
    ];
  }

  update(dt: number): void {
    this.t += dt;
    this.scroll += 60 * dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawBackdrop(ctx, this.world, this.scroll, this.t);
    drawGround(ctx, this.world, this.scroll);
    ctx.fillStyle = 'rgba(10,6,30,0.32)';
    ctx.fillRect(0, 0, W, H);

    drawText(ctx, 'PIXEL PILOT', W / 2, 125, {
      size: 50,
      weight: 900,
      outline: '#140b3a',
      outlineWidth: 10,
      glow: 'rgba(80,190,255,0.8)',
    });
    drawText(ctx, `🏆 Rekord: ${this.app.save.pilotBest}`, W / 2, 175, {
      size: 20,
      color: '#ffe27a',
      outline: 'rgba(0,0,0,0.4)',
    });

    drawSkin(ctx, this.app.save.selectedSkin, W / 2, 300 + Math.sin(this.t * 3) * 10, 84, Math.sin(this.t * 2) * 0.1, this.t);

    drawText(ctx, this.world.name, W / 2, 440, {
      size: 30,
      weight: 900,
      outline: 'rgba(0,0,0,0.5)',
      outlineWidth: 8,
    });
    drawText(
      ctx,
      this.unlocked ? `Landschaft ${this.index + 1} von ${WORLDS.length}` : `🔒 Ab ${this.world.unlockAt} Punkten Rekord`,
      W / 2,
      474,
      { size: 17, color: this.unlocked ? '#d8d2ff' : '#ffb4a8', outline: 'rgba(0,0,0,0.5)' },
    );
    WORLDS.forEach((w, i) => {
      const x = W / 2 + (i - (WORLDS.length - 1) / 2) * 18;
      const color =
        i === this.index
          ? '#ffffff'
          : isUnlocked(w, this.app.save.pilotBest)
            ? 'rgba(255,255,255,0.5)'
            : 'rgba(255,255,255,0.18)';
      drawCircle(ctx, x, 512, i === this.index ? 6 : 4.5, color);
    });

    drawCoinCounter(ctx, this.app.save.pilotCoins, W - 16, 44, 'gold');
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  onAction(): void {
    this.start();
  }

  onPointerDown(x: number, y: number): void {
    clickButtons(this.buttons(), x, y, this.app.audio);
  }

  onBack(): void {
    this.app.setScene(new GameSelectScene(this.app));
  }
}
