import type { AppContext, Scene } from '../../core/scene';
import {
  H,
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCoinCounter,
  drawText,
  type Button,
} from '../../core/ui';
import { audioButtons } from '../../scenes/common';
import { GameSelectScene } from '../../scenes/gameSelect';
import { StackBackdrop } from './backdrop';
import { drawTowerPreview, findMaterial } from './materials';
import { StackScene } from './scene';
import { stackShop } from './shop';
import { ZONES, zoneIndexAt } from './theme';

/** Sky Stack start screen: choose blocks, start building. */
export class StackHubScene implements Scene {
  private readonly app: AppContext;
  private readonly backdrop = new StackBackdrop();
  private t = 0;

  constructor(app: AppContext) {
    this.app = app;
    app.audio.playMusic('stack-meadow');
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
        label: '🧱 Blöcke',
        color: '#4dd8ff',
        onClick: () => this.app.setScene(stackShop(this.app)),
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
        onClick: () => this.start(),
      },
    ];
  }

  private start(): void {
    this.app.setScene(new StackScene(this.app));
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    const best = this.app.save.stackBest;
    // the sky shows how far the record reaches
    this.backdrop.render(ctx, Math.min(best, 140) + Math.sin(this.t * 0.3) * 2, 0, this.t, () => -1000);
    ctx.fillStyle = 'rgba(10,6,30,0.3)';
    ctx.fillRect(0, 0, W, H);

    drawText(ctx, 'SKY STACK', W / 2, 125, {
      size: 52,
      weight: 900,
      outline: '#140b3a',
      outlineWidth: 10,
      glow: 'rgba(255,140,90,0.8)',
    });
    drawText(ctx, `🏆 Rekord: ${best}`, W / 2, 178, { size: 20, color: '#ffe27a', outline: 'rgba(0,0,0,0.4)' });
    drawText(ctx, `Höchste Zone: ${ZONES[zoneIndexAt(best)].label}`, W / 2, 210, {
      size: 17,
      weight: 700,
      color: '#d8d2ff',
      outline: 'rgba(0,0,0,0.4)',
    });

    const mat = findMaterial(this.app.save.selectedBlock);
    drawTowerPreview(ctx, mat.id, W / 2, 470, this.t, 1.25, 22);
    drawText(ctx, mat.name, W / 2, 505, { size: 22, outline: 'rgba(0,0,0,0.5)' });

    drawCoinCounter(ctx, this.app.save.stackCoins, W - 16, 44, 'blue');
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
