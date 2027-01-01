import type { AppContext, Scene } from '../core/scene';
import type { Device } from '../core/storage';
import {
  THEME,
  W,
  clickButtons,
  drawButton,
  drawGlassCard,
  drawLogo,
  drawMenuBackground,
  drawText,
  fillRoundRect,
  type Button,
} from '../core/ui';
import { BUILD_ID } from '../core/update';
import { CHEAT_HOTSPOT_START, CheatScene, inHotspot } from './cheat';
import { GameSelectScene } from './gameSelect';

interface Option {
  device: Device;
  icon: string;
  title: string;
  sub: string;
  accent: string;
  y: number;
}

const OPTIONS: Option[] = [
  { device: 'computer', icon: '💻', title: 'Computer', sub: 'Tastatur & Maus', accent: THEME.teal, y: 400 },
  { device: 'touch', icon: '📱', title: 'Tablet / Handy', sub: 'Tippen & Wischen', accent: THEME.sky, y: 530 },
];

/** First screen on every start: how are you playing today? */
export class DeviceSelectScene implements Scene {
  readonly isMenu = true;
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
    return OPTIONS.map((o) => ({
      x: 40,
      y: o.y,
      w: 370,
      h: 104,
      label: o.title,
      onClick: () => this.choose(o.device),
      draw: (ctx, b) => {
        const last = this.app.save.device === o.device;
        drawGlassCard(ctx, b.x, b.y, b.w, b.h, 26, o.accent, last);
        fillRoundRect(ctx, b.x + 16, b.y + 16, 72, 72, 20, `${o.accent}33`);
        drawText(ctx, o.icon, b.x + 52, b.y + 54, { size: 38 });
        drawText(ctx, o.title, b.x + 108, b.y + 42, { size: 26, weight: 900, align: 'left' });
        drawText(ctx, o.sub, b.x + 108, b.y + 72, { size: 16, weight: 700, align: 'left', color: THEME.textSoft });
        drawText(ctx, '›', b.x + b.w - 30, b.y + 50, { size: 40, weight: 700, color: o.accent });
        if (last) {
          fillRoundRect(ctx, b.x + b.w - 96, b.y - 11, 84, 24, 12, THEME.lime);
          drawText(ctx, 'zuletzt', b.x + b.w - 54, b.y + 1.5, { size: 14, weight: 900, color: THEME.ink });
        }
      },
    }));
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    drawLogo(ctx, 200, this.t, 66);
    drawText(ctx, 'Zehn Spiele. Ein Universum.', W / 2, 254, { size: 19, weight: 700, color: THEME.textSoft });
    drawText(ctx, 'Wie spielst du?', W / 2, 352, { size: 26, weight: 900 });
    for (const b of this.buttons()) drawButton(ctx, b);
    // which version is running (helps to check that a home-screen app got the new one)
    drawText(ctx, `Version ${BUILD_ID}`, W / 2, 780, { size: 12, weight: 700, color: THEME.textSoft });
  }

  /** Pressing space proves there is a keyboard. */
  onAction(): void {
    this.choose('computer');
  }

  onPointerDown(x: number, y: number): void {
    // the secret, invisible cheat button on the "T" of the logo (no sound, nothing drawn)
    if (inHotspot(CHEAT_HOTSPOT_START, x, y)) {
      this.app.setScene(new CheatScene(this.app, () => this.app.setScene(new DeviceSelectScene(this.app))));
      return;
    }
    clickButtons(this.buttons(), x, y, this.app.audio);
  }
}
