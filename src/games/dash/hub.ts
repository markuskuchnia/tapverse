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
  roundRect,
  type Button,
} from '../../core/ui';
import { audioButtons } from '../../scenes/common';
import { GameSelectScene } from '../../scenes/gameSelect';
import { musicAt } from './logic';
import { drawStreetPreview } from './preview';
import { findRunner } from './runners';
import { DashScene } from './scene';
import { dashShop } from './shop';

const ACCENT = '#ffc21a';

/** Street Dash start screen: record, runner preview, shop, start. */
export class DashHubScene implements Scene {
  private readonly app: AppContext;
  private t = 0;

  constructor(app: AppContext) {
    this.app = app;
    app.audio.playMusic(musicAt(0));
  }

  private start(): void {
    this.app.setScene(new DashScene(this.app));
  }

  private buttons(): Button[] {
    return [
      backButton(() => this.onBack()),
      ...audioButtons(this.app, 78, 18),
      {
        x: 75,
        y: 566,
        w: 300,
        h: 62,
        label: '🎨 Läufer',
        color: '#4dd8ff',
        onClick: () => this.app.setScene(dashShop(this.app)),
      },
      {
        x: 75,
        y: 648,
        w: 300,
        h: 84,
        label: "Los geht's!",
        sub: this.app.isTouch ? undefined : 'Leertaste',
        size: 32,
        color: ACCENT,
        onClick: () => this.start(),
      },
    ];
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    drawText(ctx, 'STREET DASH', W / 2, 112, {
      size: 48,
      weight: 900,
      outline: THEME.ink,
      outlineWidth: 10,
      glow: 'rgba(255,194,26,0.8)',
    });
    drawText(ctx, `🏆 Rekord: ${this.app.save.dash.best}`, W / 2, 158, {
      size: 20,
      color: '#ffe27a',
      outline: 'rgba(0,0,0,0.4)',
    });

    const card = { x: 40, y: 186, w: 370, h: 330 };
    drawGlassCard(ctx, card.x, card.y, card.w, card.h, 26, ACCENT, true);
    const inner = { x: card.x + 10, y: card.y + 10, w: card.w - 20, h: card.h - 20 };
    ctx.save();
    roundRect(ctx, inner.x, inner.y, inner.w, inner.h, 18);
    ctx.clip();
    drawStreetPreview(ctx, inner, this.t, { runner: this.app.save.dash.selected, facing: 'front', runnerScale: 0.62 });
    ctx.restore();
    const runner = findRunner(this.app.save.dash.selected);
    drawText(ctx, runner.name, W / 2, 540, { size: 22, weight: 900, outline: 'rgba(0,0,0,0.5)', outlineWidth: 6 });

    drawCoinCounter(ctx, this.app.save.dash.coins, W - 16, 44, 'silver');
    for (const b of this.buttons()) drawButton(ctx, b);
    drawText(
      ctx,
      this.app.isTouch ? 'Wischen: ← → Spur · ↑ Springen · ↓ Rollen' : 'Pfeiltasten: ← → Spur · ↑ Springen · ↓ Rollen',
      W / 2,
      766,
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
