import { shade } from '../core/color';
import type { AppContext, Scene } from '../core/scene';
import {
  W,
  clickButtons,
  drawButton,
  drawCoin,
  drawLogo,
  drawMenuBackground,
  drawText,
  fillRoundRect,
  roundRect,
  type Button,
  type CoinKind,
} from '../core/ui';
import { PilotHubScene } from '../games/pilot/hub';
import { drawSkin } from '../games/pilot/skins';
import { findWorld } from '../games/pilot/worlds';
import { StackHubScene } from '../games/stack/hub';
import { drawTowerPreview } from '../games/stack/materials';
import { audioButtons } from './common';
import { DeviceSelectScene } from './deviceSelect';

type Preview = (ctx: CanvasRenderingContext2D, cx: number, cy: number) => void;

interface CardInfo {
  y: number;
  title: string;
  subtitle: string;
  best: number;
  coins: number;
  coinKind: CoinKind;
  accent: string;
  preview: Preview;
  onClick: () => void;
}

export class GameSelectScene implements Scene {
  private readonly app: AppContext;
  private t = 0;

  constructor(app: AppContext) {
    this.app = app;
    app.audio.playMusic('menu');
  }

  private card(c: CardInfo): Button {
    return {
      x: 30,
      y: c.y,
      w: 390,
      h: 196,
      label: c.title,
      onClick: c.onClick,
      draw: (ctx, b) => {
        fillRoundRect(ctx, b.x, b.y + 8, b.w, b.h, 28, 'rgba(0,0,0,0.35)');
        const g = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
        g.addColorStop(0, shade(c.accent, 0.1));
        g.addColorStop(1, shade(c.accent, -0.45));
        fillRoundRect(ctx, b.x, b.y, b.w, b.h, 28, g);
        fillRoundRect(ctx, b.x + 8, b.y + 8, b.w - 16, 56, 22, 'rgba(255,255,255,0.12)');
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 2;
        roundRect(ctx, b.x, b.y, b.w, b.h, 28);
        ctx.stroke();
        c.preview(ctx, b.x + 88, b.y + b.h / 2);
        drawText(ctx, c.title, b.x + 172, b.y + 56, { size: 30, weight: 900, align: 'left' });
        drawText(ctx, c.subtitle, b.x + 172, b.y + 92, {
          size: 17,
          weight: 700,
          align: 'left',
          color: 'rgba(255,255,255,0.88)',
        });
        drawText(ctx, `🏆 ${c.best}`, b.x + 172, b.y + 136, { size: 22, align: 'left', color: '#ffe27a' });
        drawCoin(ctx, b.x + 184, b.y + 168, 11, 0, c.coinKind);
        drawText(ctx, String(c.coins), b.x + 202, b.y + 169, {
          size: 20,
          align: 'left',
          color: c.coinKind === 'gold' ? '#ffe27a' : '#a8e6ff',
        });
      },
    };
  }

  private buttons(): Button[] {
    const save = this.app.save;
    return [
      this.card({
        y: 232,
        title: 'SKY STACK',
        subtitle: 'Staple bis ins All',
        best: save.stackBest,
        coins: save.stackCoins,
        coinKind: 'blue',
        accent: '#ff7a59',
        preview: (ctx, cx, cy) => drawTowerPreview(ctx, save.selectedBlock, cx, cy + 52, this.t, 0.85, 14),
        onClick: () => this.app.setScene(new StackHubScene(this.app)),
      }),
      this.card({
        y: 450,
        title: 'PIXEL PILOT',
        subtitle: 'Flieg durch die Lücken',
        best: save.pilotBest,
        coins: save.pilotCoins,
        coinKind: 'gold',
        accent: '#3fb6ff',
        preview: (ctx, cx, cy) => this.pilotPreview(ctx, cx, cy),
        onClick: () => this.app.setScene(new PilotHubScene(this.app)),
      }),
      {
        x: 30,
        y: 712,
        w: 258,
        h: 52,
        label: this.app.isTouch ? '📱 Tablet · ändern' : '💻 Computer · ändern',
        size: 17,
        color: '#3a3360',
        textColor: '#ffffff',
        onClick: () => this.onBack(),
      },
      ...audioButtons(this.app, 308, 712),
    ];
  }

  private pilotPreview(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    const world = findWorld(this.app.save.selectedWorld);
    fillRoundRect(ctx, cx + 22, cy - 84, 34, 56, 10, world.pillar);
    fillRoundRect(ctx, cx + 22, cy + 30, 34, 56, 10, world.pillar);
    fillRoundRect(ctx, cx + 19, cy - 34, 40, 7, 3, world.pillarLight);
    fillRoundRect(ctx, cx + 19, cy + 30, 40, 7, 3, world.pillarLight);
    drawSkin(ctx, this.app.save.selectedSkin, cx - 18, cy + Math.sin(this.t * 3) * 12, 46, Math.sin(this.t * 3) * 0.2, this.t);
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    drawLogo(ctx, 130, this.t, 58);
    drawText(ctx, 'Wähle dein Spiel', W / 2, 190, { size: 20, weight: 700, color: '#d8d2ff' });
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  onPointerDown(x: number, y: number): void {
    clickButtons(this.buttons(), x, y, this.app.audio);
  }

  onBack(): void {
    this.app.setScene(new DeviceSelectScene(this.app));
  }
}
