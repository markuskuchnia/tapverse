import type { AppContext, Scene } from '../../core/scene';
import {
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCoinCounter,
  drawGlassCard,
  drawMenuBackground,
  drawText,
  roundRect,
  type Button,
} from '../../core/ui';
import { audioButtons } from '../../scenes/common';
import { GameSelectScene } from '../../scenes/gameSelect';
import { findBall } from './balls';
import { paletteFor, trackFor } from './logic';
import { SpinScene } from './scene';
import { spinShop } from './shop';
import { drawDemoTower } from './tower';

const ACCENT = '#ff8a1f';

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
    drawMenuBackground(ctx, this.t);

    drawText(ctx, 'SPIN DROP', W / 2, 118, {
      size: 52,
      weight: 900,
      outline: '#06101c',
      outlineWidth: 10,
      glow: 'rgba(255,138,31,0.85)',
    });
    drawText(ctx, `🏁 Level ${save.level}   ·   🏆 Rekord: ${save.best}`, W / 2, 168, {
      size: 19,
      color: '#ffe0b8',
      outline: 'rgba(0,0,0,0.4)',
    });

    // preview: a small spinning tower in the colors of the current level
    const cx = 45;
    const cy = 200;
    const cw = 360;
    const ch = 330;
    drawGlassCard(ctx, cx, cy, cw, ch, 28, ACCENT, true);
    ctx.save();
    roundRect(ctx, cx + 4, cy + 4, cw - 8, ch - 8, 24);
    ctx.clip();
    drawDemoTower(ctx, W / 2, 330, 0.78, this.t, save.selected, paletteFor(save.level), 4, cy + ch);
    ctx.restore();
    drawText(ctx, findBall(save.selected).name, W / 2, 506, { size: 22, outline: 'rgba(0,0,0,0.55)', outlineWidth: 6 });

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
