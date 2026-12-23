import { shade } from '../core/color';
import type { AppContext, Scene } from '../core/scene';
import {
  W,
  clickButtons,
  drawButton,
  drawCoinCounter,
  drawLogo,
  drawMenuBackground,
  drawText,
  fillRoundRect,
  type Button,
} from '../core/ui';
import { PilotHubScene } from '../games/pilot/hub';
import { drawSkin } from '../games/pilot/skins';
import { findWorld } from '../games/pilot/worlds';
import { StackScene } from '../games/stack/scene';
import { blockHue } from '../games/stack/theme';
import { DeviceSelectScene } from './deviceSelect';

type Preview = (ctx: CanvasRenderingContext2D, cx: number, cy: number) => void;

export class GameSelectScene implements Scene {
  private readonly app: AppContext;
  private t = 0;

  constructor(app: AppContext) {
    this.app = app;
  }

  private card(
    y: number,
    title: string,
    subtitle: string,
    best: number,
    accent: string,
    preview: Preview,
    onClick: () => void,
  ): Button {
    return {
      x: 30,
      y,
      w: 390,
      h: 190,
      label: title,
      onClick,
      draw: (ctx, b) => {
        fillRoundRect(ctx, b.x, b.y + 7, b.w, b.h, 26, 'rgba(0,0,0,0.35)');
        const g = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
        g.addColorStop(0, accent);
        g.addColorStop(1, shade(accent, -0.4));
        fillRoundRect(ctx, b.x, b.y, b.w, b.h, 26, g);
        fillRoundRect(ctx, b.x + 8, b.y + 8, b.w - 16, 50, 20, 'rgba(255,255,255,0.12)');
        preview(ctx, b.x + 88, b.y + b.h / 2);
        drawText(ctx, title, b.x + 172, b.y + 62, { size: 30, weight: 900, align: 'left' });
        drawText(ctx, subtitle, b.x + 172, b.y + 100, {
          size: 17,
          weight: 700,
          align: 'left',
          color: 'rgba(255,255,255,0.88)',
        });
        drawText(ctx, `🏆 ${best}`, b.x + 172, b.y + 146, { size: 24, align: 'left', color: '#ffe27a' });
      },
    };
  }

  private buttons(): Button[] {
    const save = this.app.save;
    return [
      this.card(
        245,
        'SKY STACK',
        'Staple bis ins All',
        save.stackBest,
        '#ff7a59',
        (ctx, cx, cy) => this.stackPreview(ctx, cx, cy),
        () => this.app.setScene(new StackScene(this.app)),
      ),
      this.card(
        465,
        'PIXEL PILOT',
        'Flieg durch die Lücken',
        save.pilotBest,
        '#3fb6ff',
        (ctx, cx, cy) => this.pilotPreview(ctx, cx, cy),
        () => this.app.setScene(new PilotHubScene(this.app)),
      ),
      {
        x: 85,
        y: 702,
        w: 280,
        h: 52,
        label: this.app.isTouch ? '📱 Tablet/Handy · ändern' : '💻 Computer · ändern',
        size: 18,
        color: '#3a3360',
        textColor: '#ffffff',
        onClick: () => this.onBack(),
      },
    ];
  }

  private stackPreview(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    const widths = [104, 92, 92, 80, 80, 68];
    widths.forEach((w, i) => {
      const y = cy + 58 - (i + 1) * 20;
      const sway = i === widths.length - 1 ? Math.sin(this.t * 2.5) * 22 : (i % 2) * 4 - 2;
      fillRoundRect(ctx, cx - w / 2 + sway, y, w, 18, 4, `hsl(${blockHue(i)}, 72%, 58%)`);
    });
  }

  private pilotPreview(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    const world = findWorld(this.app.save.selectedWorld);
    fillRoundRect(ctx, cx + 22, cy - 80, 34, 54, 8, world.pillar);
    fillRoundRect(ctx, cx + 22, cy + 30, 34, 54, 8, world.pillar);
    drawSkin(ctx, this.app.save.selectedSkin, cx - 18, cy + Math.sin(this.t * 3) * 12, 44, Math.sin(this.t * 3) * 0.2, this.t);
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    drawLogo(ctx, 150, this.t, 56);
    drawText(ctx, 'Wähle dein Spiel', W / 2, 205, { size: 20, weight: 700, color: '#d8d2ff' });
    drawCoinCounter(ctx, this.app.save.coins, W - 16, 44);
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  onPointerDown(x: number, y: number): void {
    clickButtons(this.buttons(), x, y);
  }

  onBack(): void {
    this.app.setScene(new DeviceSelectScene(this.app));
  }
}
