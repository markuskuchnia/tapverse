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
import { CHEAT_HOTSPOT, CheatScene, inHotspot } from './cheat';
import { audioButtons } from './common';
import { DeviceSelectScene } from './deviceSelect';

const COLS = 3;
const TILE_W = 132;
const TILE_H = 158;
const GAP = 10;
const ROW_GAP = 8;
const LEFT = (450 - COLS * TILE_W - (COLS - 1) * GAP) / 2;
/** The wide tile of the newest game on top, then the 3 x 3 grid. */
const FEATURE = { x: LEFT, y: 106, w: 450 - 2 * LEFT, h: 118 } as const;
const TOP = FEATURE.y + FEATURE.h + ROW_GAP;

/** Position of the n-th game tile: 0 = the wide featured tile, 1..9 = the 3 x 3 grid below. */
export function tileBox(index: number): Box {
  if (index === 0) return { ...FEATURE };
  const i = index - 1;
  return {
    x: LEFT + (i % COLS) * (TILE_W + GAP),
    y: TOP + Math.floor(i / COLS) * (TILE_H + ROW_GAP),
    w: TILE_W,
    h: TILE_H,
  };
}

/** Largest font size (down to min) at which text fits into width. */
function fitSize(ctx: CanvasRenderingContext2D, text: string, width: number, size: number, min: number, weight = 900): number {
  let s = size;
  while (s > min) {
    ctx.font = font(s, weight);
    if (ctx.measureText(text).width <= width) break;
    s -= 1;
  }
  return s;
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
          draw: (ctx: CanvasRenderingContext2D) => (i === 0 ? this.drawFeature(ctx, g, box) : this.drawTile(ctx, g, box)),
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

  /** Record on the left, coin icon and amount on the right, fitted into the tile. */
  private statRow(ctx: CanvasRenderingContext2D, game: GameCard, b: Box, y: number): void {
    const stat = game.stat(this.app.save);
    const coins = String(game.coins(this.app.save));
    const pad = 10;
    ctx.font = font(13);
    const coinW = ctx.measureText(coins).width + 17;
    const statW = ctx.measureText(stat).width;
    if (statW + coinW + 8 <= b.w - pad * 2) {
      drawText(ctx, stat, b.x + pad, y, { size: 13, align: 'left', color: '#ffe9a8' });
      const start = b.x + b.w - pad - coinW;
      drawCoin(ctx, start + 6, y, 6.5, 0, game.coinKind);
      drawText(ctx, coins, start + 16, y + 1, { size: 13, align: 'left', color: coinTextColor(game.coinKind) });
      return;
    }
    drawText(ctx, stat, b.x + b.w / 2, y - 9, { size: 13, color: '#ffe9a8' });
    const start = b.x + b.w / 2 - coinW / 2;
    drawCoin(ctx, start + 6, y + 9, 6.5, 0, game.coinKind);
    drawText(ctx, coins, start + 16, y + 10, { size: 13, align: 'left', color: coinTextColor(game.coinKind) });
  }

  private drawTile(ctx: CanvasRenderingContext2D, game: GameCard, b: Box): void {
    const isLast = game === this.last;
    drawGlassCard(ctx, b.x, b.y, b.w, b.h, 20, game.accent, isLast);
    this.drawPreview(ctx, game, { x: b.x + 7, y: b.y + 7, w: b.w - 14, h: 92 }, 14);
    if (game.isNew(this.app.save)) this.badge(ctx, 'NEU', b.x + 12, b.y + 12, THEME.lime);
    else if (isLast) this.badge(ctx, 'ZULETZT', b.x + 12, b.y + 12, 'rgba(255,255,255,0.9)');
    const size = fitSize(ctx, game.title, b.w - 16, 16, 11);
    drawText(ctx, game.title, b.x + b.w / 2, b.y + 113, { size, weight: 900 });
    drawText(ctx, game.tagline, b.x + b.w / 2, b.y + 129, {
      size: fitSize(ctx, game.tagline, b.w - 14, 10.5, 8, 700),
      weight: 700,
      color: THEME.textSoft,
    });
    this.statRow(ctx, game, b, b.y + 146);
  }

  /** The wide tile on top: big preview on the left, name and record on the right. */
  private drawFeature(ctx: CanvasRenderingContext2D, game: GameCard, b: Box): void {
    const isLast = game === this.last;
    drawGlassCard(ctx, b.x, b.y, b.w, b.h, 22, game.accent, true);
    const pw = 206;
    this.drawPreview(ctx, game, { x: b.x + 7, y: b.y + 7, w: pw, h: b.h - 14 }, 16);
    if (game.isNew(this.app.save)) this.badge(ctx, 'NEU', b.x + 13, b.y + 13, THEME.lime);
    else if (isLast) this.badge(ctx, 'ZULETZT', b.x + 13, b.y + 13, 'rgba(255,255,255,0.9)');
    const tx = b.x + pw + 14;
    const tw = b.w - pw - 24;
    const cx = tx + tw / 2;
    drawText(ctx, game.title, cx, b.y + 34, { size: fitSize(ctx, game.title, tw, 30, 16), weight: 900, glow: game.accent });
    drawText(ctx, game.tagline, cx, b.y + 60, { size: fitSize(ctx, game.tagline, tw, 13, 9, 700), weight: 700, color: THEME.textSoft });
    this.statRow(ctx, game, { x: tx - 6, y: b.y, w: tw + 12, h: b.h }, b.y + 92);
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    drawLogo(ctx, 52, this.t, 44);
    drawText(ctx, 'Zehn Spiele. Ein Universum.', W / 2, 90, { size: 15, weight: 700, color: THEME.textSoft });
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  onPointerDown(x: number, y: number): void {
    // the secret, invisible cheat button on the last "E" of the logo (no sound, nothing drawn)
    if (inHotspot(CHEAT_HOTSPOT, x, y)) {
      this.app.setScene(new CheatScene(this.app, () => this.app.setScene(new GameSelectScene(this.app))));
      return;
    }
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
