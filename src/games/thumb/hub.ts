/** Daumen-Duell start screen: choose a mode (bot, two players, online) or open the shop. */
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
import { BOT_LEVELS } from './config';
import { drawDuelPreview } from './hud';
import { ThumbOnlineScene } from './online';
import { ThumbMatchScene, botSkin } from './scene';
import { thumbShop } from './shop';

const PREVIEW = { x: 40, y: 172, w: W - 80, h: 236 };
const ACCENT = '#ff8a3d';

export class ThumbHubScene implements Scene {
  private readonly app: AppContext;
  private t = 0;

  constructor(app: AppContext) {
    this.app = app;
    app.audio.playMusic('thumb-menu');
  }

  private get levelIndex(): number {
    const i = this.app.save.thumb.progress.botLevel ?? 0;
    return Math.max(0, Math.min(BOT_LEVELS.length - 1, i));
  }

  private setLevel(i: number): void {
    this.app.save.thumb.progress.botLevel = i;
    this.app.persist();
  }

  startBot(): void {
    this.app.setScene(new ThumbMatchScene(this.app, { kind: 'bot', level: BOT_LEVELS[this.levelIndex] }));
  }

  startLocal(): void {
    this.app.setScene(new ThumbMatchScene(this.app, { kind: 'local' }));
  }

  private buttons(): Button[] {
    const chips: Button[] = BOT_LEVELS.map((l, i) => {
      const selected = i === this.levelIndex;
      const wins = this.app.save.thumb.progress[`bot-${l.id}`] ?? 0;
      return {
        x: 40 + i * 126,
        y: 428,
        w: 118,
        h: 48,
        label: l.name,
        sub: undefined,
        size: 19,
        color: selected ? l.color : THEME.surface,
        textColor: selected ? '#0b1a2a' : '#ffffff',
        onClick: () => this.setLevel(i),
        draw: (ctx, b) => {
          drawButton(ctx, { ...b, draw: undefined, label: wins > 0 ? `${l.name} ✓` : l.name });
        },
      };
    });
    return [
      backButton(() => this.onBack()),
      ...audioButtons(this.app, 78, 18),
      ...chips,
      {
        x: 40,
        y: 490,
        w: 370,
        h: 76,
        label: '🤖 Gegen Bot',
        sub: this.app.isTouch ? undefined : 'Leertaste',
        size: 30,
        color: ACCENT,
        onClick: () => this.startBot(),
      },
      { x: 40, y: 580, w: 180, h: 64, label: '👥 Zu zweit', size: 22, color: '#2ee6c5', onClick: () => this.startLocal() },
      {
        x: 230,
        y: 580,
        w: 180,
        h: 64,
        label: '🌐 Freund',
        size: 22,
        color: '#ff7a6b',
        onClick: () => this.app.setScene(new ThumbOnlineScene(this.app)),
      },
      { x: 40, y: 658, w: 370, h: 58, label: '🎨 Hände', size: 22, color: '#4dd8ff', onClick: () => this.app.setScene(thumbShop(this.app)) },
    ];
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    const save = this.app.save.thumb;
    drawText(ctx, 'DAUMEN-DUELL', W / 2, 104, { size: 44, weight: 900, outline: THEME.ink, outlineWidth: 10, glow: 'rgba(255,138,61,0.85)' });
    drawText(ctx, `🏆 ${save.best} ${save.best === 1 ? 'Sieg' : 'Siege'}`, W / 2, 146, { size: 19, color: '#f5c9a0', outline: 'rgba(0,0,0,0.4)' });

    // hands preview: own design against the chosen bot's design
    const { x, y, w, h } = PREVIEW;
    drawGlassCard(ctx, x, y, w, h, 24, ACCENT, true);
    ctx.save();
    roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 22);
    ctx.clip();
    const s = 0.74;
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.scale(s, s);
    ctx.translate(-W / 2, -400);
    drawDuelPreview(ctx, this.t, save.selected, botSkin(BOT_LEVELS[this.levelIndex].id));
    ctx.restore();
    drawText(ctx, 'Drück erst, wenn der andere gedrückt hat!', W / 2, y + h - 18, { size: 15, weight: 800, color: '#ffffff', outline: 'rgba(0,0,0,0.7)', outlineWidth: 5 });

    drawCoinCounter(ctx, save.coins, W - 16, 44, 'bronze');
    for (const b of this.buttons()) drawButton(ctx, b);
    drawText(ctx, 'Wer zuerst 5 Daumen pinnt, gewinnt', W / 2, 752, { size: 15, weight: 700, color: 'rgba(255,255,255,0.55)' });
  }

  onAction(): void {
    this.startBot();
  }

  onPointerDown(x: number, y: number): void {
    clickButtons(this.buttons(), x, y, this.app.audio);
  }

  onBack(): void {
    this.app.setScene(new GameSelectScene(this.app));
  }
}
