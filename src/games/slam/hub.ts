import type { AppContext, Scene } from '../../core/scene';
import {
  THEME,
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCoinCounter,
  drawGlassCard,
  drawMenuBackground,
  drawText,
  fillRoundRect,
  roundRect,
  type Button,
} from '../../core/ui';
import { audioButtons } from '../../scenes/common';
import { GameSelectScene } from '../../scenes/gameSelect';
import { findBall } from './balls';
import { drawDemo } from './preview';
import { SlamScene } from './scene';
import { slamShop } from './shop';

export const SLAM_ACCENT = '#ff8a3d';

/** Slam Hop start screen: record, a live demo with the chosen ball, ball shop and play. */
export class SlamHubScene implements Scene {
  private readonly app: AppContext;
  private t = 0;

  constructor(app: AppContext) {
    this.app = app;
    app.audio.playMusic('slam-menu');
  }

  private start(): void {
    this.app.setScene(new SlamScene(this.app));
  }

  private buttons(): Button[] {
    return [
      backButton(() => this.onBack()),
      ...audioButtons(this.app, 78, 18),
      {
        x: 75,
        y: 560,
        w: 300,
        h: 64,
        label: '🏀 Bälle',
        size: 26,
        color: '#ffd23f',
        onClick: () => this.app.setScene(slamShop(this.app)),
      },
      {
        x: 60,
        y: 646,
        w: 330,
        h: 86,
        label: 'Spielen',
        sub: this.app.isTouch ? undefined : 'Leertaste',
        size: 32,
        color: SLAM_ACCENT,
        onClick: () => this.start(),
      },
    ];
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    const save = this.app.save.slam;
    drawText(ctx, 'SLAM HOP', W / 2, 114, {
      size: 56,
      weight: 900,
      outline: THEME.ink,
      outlineWidth: 10,
      glow: 'rgba(255,138,61,0.85)',
    });
    fillRoundRect(ctx, 95, 140, W - 190, 44, 16, 'rgba(6,16,28,0.55)');
    drawText(ctx, `🏆 Rekord: ${save.best}`, W / 2, 163, { size: 21, weight: 900, color: '#ffe27a' });
    const card = { x: 30, y: 196, w: W - 60, h: 322 };
    drawGlassCard(ctx, card.x, card.y, card.w, card.h, 26, SLAM_ACCENT, true);
    ctx.save();
    roundRect(ctx, card.x + 10, card.y + 10, card.w - 20, card.h - 20, 18);
    ctx.clip();
    drawDemo(ctx, { x: card.x + 10, y: card.y + 10, w: card.w - 20, h: card.h - 20 }, this.t, save.selected, 0);
    ctx.restore();
    drawText(ctx, `Ball: ${findBall(save.selected).name}`, W / 2, 539, { size: 18, weight: 900, outline: 'rgba(0,0,0,0.5)', outlineWidth: 5 });
    drawCoinCounter(ctx, save.coins, W - 16, 44, 'bronze');
    for (const b of this.buttons()) drawButton(ctx, b);
    drawText(
      ctx,
      this.app.isTouch ? 'Tippen = hüpfen · von oben in den Korb' : 'Leertaste oder Klick = hüpfen · von oben in den Korb',
      W / 2,
      764,
      { size: 14, weight: 700, color: THEME.textSoft },
    );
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
