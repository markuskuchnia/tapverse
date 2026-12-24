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

const HERO: Box = { x: 22, y: 136, w: 406, h: 200 };
const TILE_W = 197;
const TILE_H = 178;
const TILES: Box[] = [
  { x: 22, y: 352, w: TILE_W, h: TILE_H },
  { x: 231, y: 352, w: TILE_W, h: TILE_H },
  { x: 22, y: 544, w: TILE_W, h: TILE_H },
  { x: 231, y: 544, w: TILE_W, h: TILE_H },
];

/** Home screen: the last played game big on top, the other four as tiles. */
export class GameSelectScene implements Scene {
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

  private get hero(): GameCard {
    return GAMES.find((g) => g.id === this.app.save.lastGame) ?? GAMES[0];
  }

  private buttons(): Button[] {
    const hero = this.hero;
    const others = GAMES.filter((g) => g !== hero);
    return [
      { ...HERO, label: hero.title, onClick: () => this.open(hero), draw: (ctx) => this.drawHero(ctx, hero) },
      ...others.map((g, i) => ({
        ...TILES[i],
        label: g.title,
        onClick: () => this.open(g),
        draw: (ctx: CanvasRenderingContext2D) => this.drawTile(ctx, g, TILES[i]),
      })),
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
    ctx.font = font(12, 900);
    const w = ctx.measureText(text).width + 18;
    fillRoundRect(ctx, x, y, w, 22, 11, color);
    drawText(ctx, text, x + w / 2, y + 11.5, { size: 12, weight: 900, color: THEME.ink });
  }

  /** Coin icon and amount, right-aligned at x. */
  private coins(ctx: CanvasRenderingContext2D, game: GameCard, right: number, y: number): void {
    const text = String(game.coins(this.app.save));
    ctx.font = font(17);
    const start = right - ctx.measureText(text).width - 22;
    drawCoin(ctx, start + 8, y, 8, 0, game.coinKind);
    drawText(ctx, text, start + 21, y + 1, { size: 17, align: 'left', color: coinTextColor(game.coinKind) });
  }

  private drawHero(ctx: CanvasRenderingContext2D, game: GameCard): void {
    const b = HERO;
    drawGlassCard(ctx, b.x, b.y, b.w, b.h, 28, game.accent, true);
    this.drawPreview(ctx, game, { x: b.x + 10, y: b.y + 12, w: 186, h: 176 }, 20);
    const tx = b.x + 212;
    const right = b.x + b.w - 16;
    const isNew = game.isNew(this.app.save);
    this.badge(ctx, isNew ? 'NEU' : 'ZULETZT GESPIELT', tx, b.y + 18, isNew ? THEME.lime : 'rgba(255,255,255,0.88)');
    drawText(ctx, game.title, tx, b.y + 66, { size: game.title.length > 9 ? 24 : 27, weight: 900, align: 'left' });
    drawText(ctx, game.tagline, tx, b.y + 93, { size: 13, weight: 700, align: 'left', color: THEME.textSoft });
    drawText(ctx, game.stat(this.app.save), tx, b.y + 122, { size: 16, align: 'left', color: '#ffe9a8' });
    this.coins(ctx, game, right, b.y + 123);

    const pw = right - tx;
    const py = b.y + b.h - 32;
    const pulse = 1 + Math.sin(this.t * 4) * 0.025;
    ctx.save();
    ctx.translate(tx + pw / 2, py);
    ctx.scale(pulse, pulse);
    const g = ctx.createLinearGradient(-pw / 2, 0, pw / 2, 0);
    g.addColorStop(0, shade(game.accent, 0.2));
    g.addColorStop(1, shade(game.accent, -0.12));
    fillRoundRect(ctx, -pw / 2, -20, pw, 40, 20, g);
    fillRoundRect(ctx, -pw / 2 + 6, -17, pw - 12, 14, 7, 'rgba(255,255,255,0.22)');
    drawText(ctx, 'Spielen  ▶', 0, 1, { size: 19, weight: 900, outline: 'rgba(0,0,0,0.22)', outlineWidth: 4 });
    ctx.restore();
  }

  private drawTile(ctx: CanvasRenderingContext2D, game: GameCard, b: Box): void {
    drawGlassCard(ctx, b.x, b.y, b.w, b.h, 24, game.accent, false);
    this.drawPreview(ctx, game, { x: b.x + 10, y: b.y + 10, w: b.w - 20, h: 92 }, 16);
    if (game.isNew(this.app.save)) this.badge(ctx, 'NEU', b.x + 18, b.y + 18, THEME.lime);
    drawText(ctx, game.title, b.x + 14, b.y + 124, { size: 20, weight: 900, align: 'left' });
    drawText(ctx, game.stat(this.app.save), b.x + 14, b.y + 155, { size: 15, align: 'left', color: '#ffe9a8' });
    this.coins(ctx, game, b.x + b.w - 14, b.y + 156);
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    drawLogo(ctx, 66, this.t, 50);
    drawText(ctx, 'Fünf Spiele. Ein Universum.', W / 2, 108, { size: 16, weight: 700, color: THEME.textSoft });
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  onPointerDown(x: number, y: number): void {
    clickButtons(this.buttons(), x, y, this.app.audio);
  }

  /** Space starts the big game. */
  onAction(): void {
    this.open(this.hero);
  }

  onBack(): void {
    this.app.setScene(new DeviceSelectScene(this.app));
  }
}
