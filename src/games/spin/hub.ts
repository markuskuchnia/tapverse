import type { AppContext, Scene } from '../../core/scene';
import {
  H,
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCoinCounter,
  drawText,
  fillRoundRect,
  font,
  roundRect,
  type Button,
} from '../../core/ui';
import { drawBackdrop } from './backdrop';
import { audioButtons } from '../../scenes/common';
import { GameSelectScene } from '../../scenes/gameSelect';
import { findBall } from './balls';
import { paletteFor, trackFor } from './logic';
import { PALETTES } from './palettes';
import { SpinScene } from './scene';
import { spinShop } from './shop';
import { drawDemoTower } from './tower';

/** Spin Drop start screen: level, record, ball preview, shop, start. */
export class SpinHubScene implements Scene {
  private readonly app: AppContext;
  private t = 0;

  constructor(app: AppContext) {
    this.app = app;
    app.audio.playMusic(trackFor(app.save.spin.level));
  }

  private buttons(): Button[] {
    return [
      backButton(() => this.onBack()),
      ...audioButtons(this.app, 78, 18),
      {
        x: 75,
        y: 560,
        w: 300,
        h: 66,
        label: '🎨 Kugeln',
        color: '#4dd8ff',
        onClick: () => this.app.setScene(spinShop(this.app)),
      },
      {
        x: 75,
        y: 650,
        w: 300,
        h: 84,
        label: "Los geht's!",
        sub: this.app.isTouch ? undefined : 'Leertaste',
        size: 32,
        color: '#ffa13d',
        onClick: () => this.start(),
      },
    ];
  }

  private start(): void {
    this.app.setScene(new SpinScene(this.app));
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    const save = this.app.save.spin;
    const paletteIndex = paletteFor(save.level);
    const pal = PALETTES[paletteIndex];
    // the world of the next level fills the screen
    drawBackdrop(ctx, pal, this.t * 30, this.t);
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, 'rgba(0,0,0,0.5)');
    shade.addColorStop(0.24, 'rgba(0,0,0,0.05)');
    shade.addColorStop(0.55, 'rgba(0,0,0,0)');
    shade.addColorStop(0.64, 'rgba(0,0,0,0.35)');
    shade.addColorStop(0.74, 'rgba(0,0,0,0.75)');
    shade.addColorStop(1, 'rgba(0,0,0,0.88)');

    drawDemoTower(ctx, W / 2, 330, 0.82, this.t, save.selected, paletteIndex, 4, H);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);

    drawText(ctx, 'SPIN DROP', W / 2, 118, {
      size: 54,
      weight: 900,
      outline: '#06101c',
      outlineWidth: 10,
      glow: 'rgba(255,138,31,0.85)',
    });
    drawText(ctx, `🏁 Level ${save.level}   ·   🏆 Rekord: ${save.best}`, W / 2, 168, {
      size: 19,
      color: '#ffe0b8',
      outline: 'rgba(0,0,0,0.55)',
    });

    // which world comes next, and the chosen ball
    const label = `Welt: ${pal.name}`;
    ctx.font = font(17, 900);
    const lw = ctx.measureText(label).width + 34;
    fillRoundRect(ctx, W / 2 - lw / 2, 482, lw, 32, 16, 'rgba(0,0,0,0.5)');
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.5;
    roundRect(ctx, W / 2 - lw / 2 + 0.75, 482.75, lw - 1.5, 30.5, 15);
    ctx.stroke();
    drawText(ctx, label, W / 2, 498, { size: 17, weight: 900, color: pal.accent });
    drawText(ctx, `Kugel: ${findBall(save.selected).name}`, W / 2, 534, { size: 17, color: '#ffffff', outline: 'rgba(0,0,0,0.6)', outlineWidth: 5 });

    drawCoinCounter(ctx, save.coins, W - 16, 44, 'orange');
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
