import { shade } from '../core/color';
import type { AppContext, Scene } from '../core/scene';
import {
  THEME,
  W,
  clickButtons,
  coinTextColor,
  drawButton,
  drawCoin,
  drawGlassCard,
  drawLogo,
  drawMenuBackground,
  drawText,
  fillRoundRect,
  font,
  roundRect,
  type Button,
} from '../core/ui';
import { GAMES } from '../games/registry';
import type { Box, GameCard } from '../games/types';
import { audioButtons } from './common';
import { DeviceSelectScene } from './deviceSelect';

const TILE_W = 197;
const TILE_H = 140;
const TOP = 126;
const GAP = 12;

/** Position of the n-th game tile (2 columns). */
export function tileBox(index: number): Box {
  return {
    x: 22 + (index % 2) * (TILE_W + 12),
    y: TOP + Math.floor(index / 2) * (TILE_H + GAP),
    w: TILE_W,
    h: TILE_H,
  };
}

/** Home screen: every game as a tile with a live preview; the last played one glows. */
export class GameSelectScene implements Scene {
  readonly isMenu = true;
  private readonly app: AppContext;
  private t = 0;

  constructor(app: AppContext) {
    this.app = app;
    app.audio.playMusic('menu');
  }

  private open(game: GameCard): void {
    this.app.save.lastGame = game.id;
    this.app.persist();
    this.app.setScene(game.open(this.app));
  }

  private get last(): GameCard {
    return GAMES.find((g) => g.id === this.app.save.lastGame) ?? GAMES[0];
  }

  private buttons(): Button[] {
    return [
      ...GAMES.map((g, i) => {
        const box = tileBox(i);
        return {
          ...box,
          label: g.title,
          onClick: () => this.open(g),
          draw: (ctx: CanvasRenderingContext2D) => this.drawTile(ctx, g, box),
        };
      }),
      {
        x: 22,
        y: 738,
        w: 280,
        h: 52,
        label: this.app.isTouch ? '📱  Tablet · ändern' : '💻  Computer · ändern',
        size: 17,
        color: THEME.surface,
        textColor: '#ffffff',
        onClick: () => this.onBack(),
      },
      ...audioButtons(this.app, 316, 738),
    ];
  }

  private drawPreview(ctx: CanvasRenderingContext2D, game: GameCard, box: Box, r: number): void {
    ctx.save();
    roundRect(ctx, box.x, box.y, box.w, box.h, r);
    ctx.clip();
    const g = ctx.createLinearGradient(0, box.y, 0, box.y + box.h);
    g.addColorStop(0, shade(game.accent, -0.7));
    g.addColorStop(1, shade(game.accent, -0.86));
    ctx.fillStyle = g;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.save();
    game.preview(ctx, this.app.save, box, this.t);
    ctx.restore();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    roundRect(ctx, box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1, r);
    ctx.stroke();
  }

  private badge(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
    ctx.font = font(11, 900);
    const w = ctx.measureText(text).width + 14;
    fillRoundRect(ctx, x, y, w, 19, 9.5, color);
    drawText(ctx, text, x + w / 2, y + 10, { size: 11, weight: 900, color: THEME.ink });
  }

  /** Coin icon and amount, right-aligned at x. */
  private coins(ctx: CanvasRenderingContext2D, game: GameCard, right: number, y: number): void {
    const text = String(game.coins(this.app.save));
    ctx.font = font(15);
    const start = right - ctx.measureText(text).width - 20;
    drawCoin(ctx, start + 7, y, 7, 0, game.coinKind);
    drawText(ctx, text, start + 18, y + 1, { size: 15, align: 'left', color: coinTextColor(game.coinKind) });
  }

  private drawTile(ctx: CanvasRenderingContext2D, game: GameCard, b: Box): void {
    const isLast = game === this.last;
    drawGlassCard(ctx, b.x, b.y, b.w, b.h, 22, game.accent, isLast);
    this.drawPreview(ctx, game, { x: b.x + 8, y: b.y + 8, w: b.w - 16, h: 70 }, 15);
    if (game.isNew(this.app.save)) this.badge(ctx, 'NEU', b.x + 14, b.y + 14, THEME.lime);
    else if (isLast) this.badge(ctx, 'ZULETZT', b.x + 14, b.y + 14, 'rgba(255,255,255,0.9)');
    const size = game.title.length > 10 ? 16 : 18;
    drawText(ctx, game.title, b.x + 12, b.y + 97, { size, weight: 900, align: 'left' });
    drawText(ctx, game.stat(this.app.save), b.x + 12, b.y + 122, { size: 14, align: 'left', color: '#ffe9a8' });
    this.coins(ctx, game, b.x + b.w - 12, b.y + 123);
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    drawLogo(ctx, 58, this.t, 46);
    drawText(ctx, 'Acht Spiele. Ein Universum.', W / 2, 98, { size: 15, weight: 700, color: THEME.textSoft });
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  onPointerDown(x: number, y: number): void {
    clickButtons(this.buttons(), x, y, this.app.audio);
  }

  /** Space opens the game played last. */
  onAction(): void {
    this.open(this.last);
  }

  onBack(): void {
    this.app.setScene(new DeviceSelectScene(this.app));
  }
}
