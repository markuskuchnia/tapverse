import type { AppContext, Scene } from '../core/scene';
import type { Device } from '../core/storage';
import {
  W,
  clickButtons,
  drawButton,
  drawLogo,
  drawMenuBackground,
  drawText,
  fillRoundRect,
  type Button,
} from '../core/ui';
import { GameSelectScene } from './gameSelect';

/** First screen on every start: how are you playing today? */
export class DeviceSelectScene implements Scene {
  private readonly app: AppContext;
  private t = 0;

  constructor(app: AppContext) {
    this.app = app;
    // starts as soon as the browser allows sound (first tap or key)
    app.audio.playMusic('menu');
  }

  private choose(device: Device): void {
    this.app.save.device = device;
    this.app.persist();
    this.app.setScene(new GameSelectScene(this.app));
  }

  private buttons(): Button[] {
    return [
      {
        x: 55,
        y: 390,
        w: 340,
        h: 100,
        label: '💻  Computer',
        sub: 'Leertaste & Klicken',
        color: '#ffcc33',
        onClick: () => this.choose('computer'),
      },
      {
        x: 55,
        y: 520,
        w: 340,
        h: 100,
        label: '📱  Tablet / Handy',
        sub: 'Tippen',
        color: '#4dd8ff',
        onClick: () => this.choose('touch'),
      },
    ];
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    drawLogo(ctx, 190, this.t);
    drawText(ctx, 'Ein Tipp. Zwei Spiele.', W / 2, 250, { size: 20, weight: 700, color: '#d8d2ff' });
    drawText(ctx, 'Wie spielst du?', W / 2, 340, { size: 28 });

    const buttons = this.buttons();
    for (const b of buttons) drawButton(ctx, b);

    const lastIndex = this.app.save.device === 'computer' ? 0 : this.app.save.device === 'touch' ? 1 : -1;
    if (lastIndex >= 0) {
      const b = buttons[lastIndex];
      fillRoundRect(ctx, b.x + b.w - 92, b.y - 12, 84, 26, 13, '#7cffb2');
      drawText(ctx, 'zuletzt', b.x + b.w - 50, b.y + 1, { size: 15, color: '#14402a' });
    }
  }

  /** Pressing space proves there is a keyboard. */
  onAction(): void {
    this.choose('computer');
  }

  onPointerDown(x: number, y: number): void {
    clickButtons(this.buttons(), x, y, this.app.audio);
  }
}
