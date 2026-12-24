import type { AppContext, Scene } from '../../core/scene';
import {
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCoinCounter,
  drawMenuBackground,
  drawText,
  type Button,
} from '../../core/ui';
import { audioButtons } from '../../scenes/common';
import { GameSelectScene } from '../../scenes/gameSelect';
import { findCharacter } from './characters';
import { drawIsland } from './preview';
import { HopScene } from './scene';
import { hopShop } from './shop';

/** Hop Town start screen: record, character preview, shop and start. */
export class HopHubScene implements Scene {
  private readonly app: AppContext;
  private t = 0;

  constructor(app: AppContext) {
    this.app = app;
    app.audio.playMusic('hop-1');
  }

  private start(): void {
    this.app.setScene(new HopScene(this.app));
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
        label: '🎨 Figuren',
        color: '#4dd8ff',
        onClick: () => this.app.setScene(hopShop(this.app)),
      },
      {
        x: 75,
        y: 650,
        w: 300,
        h: 84,
        label: "Los geht's!",
        sub: this.app.isTouch ? undefined : 'Leertaste',
        size: 32,
        color: '#3ddc6b',
        onClick: () => this.start(),
      },
    ];
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    drawText(ctx, 'HOP TOWN', W / 2, 125, {
      size: 54,
      weight: 900,
      outline: '#06101c',
      outlineWidth: 10,
      glow: 'rgba(90,240,140,0.8)',
    });
    drawText(ctx, `🏆 Rekord: ${this.app.save.hop.best}`, W / 2, 178, {
      size: 20,
      color: '#ffe27a',
      outline: 'rgba(0,0,0,0.4)',
    });
    const id = this.app.save.hop.selected;
    drawIsland(ctx, id, W / 2, 350, this.t);
    drawText(ctx, findCharacter(id).name, W / 2, 500, {
      size: 26,
      weight: 900,
      outline: 'rgba(0,0,0,0.5)',
      outlineWidth: 7,
    });
    drawText(ctx, this.app.isTouch ? 'Tippen = vor · Wischen = zur Seite' : 'Leertaste/↑ = vor · ← → = zur Seite', W / 2, 532, {
      size: 15,
      weight: 700,
      color: '#9fb8cc',
    });
    drawCoinCounter(ctx, this.app.save.hop.coins, W - 16, 44, 'green');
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
