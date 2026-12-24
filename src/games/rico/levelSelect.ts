import { shade } from '../../core/color';
import type { AppContext, Direction, Scene } from '../../core/scene';
import {
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCoinCounter,
  drawGlassCard,
  drawMenuBackground,
  drawText,
  fillRoundRect,
  roundRect,
  THEME,
  type Button,
} from '../../core/ui';
import { drawBackground } from './draw';
import { RicoHubScene } from './hub';
import { CHAPTERS, LEVELS, getLevel } from './levels';
import { nextLevelToPlay, starKey } from './logic';
import { RicoScene } from './scene';

const COLS = 2;
const TILE_W = 192;
const TILE_H = 90;
const GAP = 12;
const TOP = 196;

/** Level grid, one page per chapter, with the best stars of every level. */
export class RicoLevelScene implements Scene {
  private readonly app: AppContext;
  private page: number;
  private t = 0;

  constructor(app: AppContext, chapter?: number) {
    this.app = app;
    const save = app.save.rico;
    this.page = chapter ?? getLevel(nextLevelToPlay(save.progress, save.level, LEVELS.length)).chapter;
    app.audio.playMusic(CHAPTERS[this.page].music);
  }

  private get levels() {
    return LEVELS.filter((l) => l.chapter === this.page);
  }

  private open(n: number): void {
    this.app.setScene(new RicoScene(this.app, n));
  }

  private turn(delta: number): void {
    this.page = (this.page + delta + CHAPTERS.length) % CHAPTERS.length;
    this.app.audio.playMusic(CHAPTERS[this.page].music);
  }

  private buttons(): Button[] {
    const save = this.app.save.rico;
    const left = (W - (COLS * TILE_W + GAP)) / 2;
    const tiles: Button[] = this.levels.map((l, i) => {
      const x = left + (i % COLS) * (TILE_W + GAP);
      const y = TOP + Math.floor(i / COLS) * (TILE_H + GAP);
      const locked = l.n > save.level;
      return {
        x,
        y,
        w: TILE_W,
        h: TILE_H,
        label: String(l.n),
        disabled: locked,
        onClick: () => this.open(l.n),
        draw: (ctx) => this.drawTile(ctx, l.n, x, y, locked),
      };
    });
    return [
      backButton(() => this.onBack()),
      ...tiles,
      { x: 24, y: 726, w: 64, h: 54, label: '◀', size: 22, color: '#ffffff', onClick: () => this.turn(-1) },
      { x: W - 88, y: 726, w: 64, h: 54, label: '▶', size: 22, color: '#ffffff', onClick: () => this.turn(1) },
    ];
  }

  private drawTile(ctx: CanvasRenderingContext2D, n: number, x: number, y: number, locked: boolean): void {
    const save = this.app.save.rico;
    const spec = getLevel(n);
    const accent = CHAPTERS[spec.chapter].accent;
    const stars = save.progress[starKey(n)] ?? 0;
    const next = n === nextLevelToPlay(save.progress, save.level, LEVELS.length);
    drawGlassCard(ctx, x, y, TILE_W, TILE_H, 18, locked ? '#3a4656' : accent, next && !locked);
    if (locked) {
      drawText(ctx, '🔒', x + 40, y + TILE_H / 2, { size: 26 });
      drawText(ctx, `Level ${n}`, x + 78, y + TILE_H / 2, { size: 17, align: 'left', color: 'rgba(255,255,255,0.4)' });
      return;
    }
    fillRoundRect(ctx, x + 12, y + 14, 54, 62, 14, shade(accent, -0.55));
    drawText(ctx, String(n), x + 39, y + 46, { size: 30, weight: 900, color: '#ffffff' });
    const name = spec.name;
    drawText(ctx, name, x + 76, y + 30, { size: name.length > 14 ? 13 : 15, weight: 800, align: 'left' });
    for (let i = 0; i < 3; i++) {
      drawText(ctx, '★', x + 88 + i * 26, y + 62, { size: 24, color: i < stars ? '#ffd23f' : 'rgba(255,255,255,0.18)', outline: i < stars ? '#8a4a0a' : undefined, outlineWidth: 3 });
    }
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    const save = this.app.save.rico;
    const ch = CHAPTERS[this.page];
    drawCoinCounter(ctx, save.coins, W - 16, 44, 'red');
    // chapter banner with a slice of its background
    const bx = 20;
    const by = 84;
    const bw = W - 40;
    const bh = 96;
    ctx.save();
    roundRect(ctx, bx, by, bw, bh, 20);
    ctx.clip();
    ctx.translate(bx, by);
    const k = bw / W;
    ctx.scale(k, k);
    ctx.translate(0, -430);
    drawBackground(ctx, this.page);
    ctx.restore();
    ctx.save();
    roundRect(ctx, bx, by, bw, bh, 20);
    ctx.clip();
    const g = ctx.createLinearGradient(0, by, 0, by + bh);
    g.addColorStop(0, 'rgba(4,8,16,0.1)');
    g.addColorStop(1, 'rgba(4,8,16,0.7)');
    ctx.fillStyle = g;
    ctx.fillRect(bx, by, bw, bh);
    ctx.restore();
    ctx.strokeStyle = ch.accent;
    ctx.lineWidth = 2;
    roundRect(ctx, bx + 1, by + 1, bw - 2, bh - 2, 20);
    ctx.stroke();
    drawText(ctx, ch.sub, W / 2, by + 30, { size: 14, weight: 800, color: '#ffffff', outline: 'rgba(0,0,0,0.6)', outlineWidth: 4 });
    drawText(ctx, ch.name, W / 2, by + 60, { size: 28, weight: 900, color: '#ffffff', outline: 'rgba(0,0,0,0.7)', outlineWidth: 7 });
    const levels = this.levels;
    const got = levels.reduce((s, l) => s + (save.progress[starKey(l.n)] ?? 0), 0);
    drawText(ctx, `⭐ ${got} / ${levels.length * 3}`, W / 2, by + 84, { size: 14, weight: 800, color: '#ffe9a8', outline: 'rgba(0,0,0,0.6)', outlineWidth: 4 });

    for (const b of this.buttons()) drawButton(ctx, b);
    for (let i = 0; i < CHAPTERS.length; i++) {
      const x = W / 2 + (i - 1) * 22;
      ctx.fillStyle = i === this.page ? '#ffffff' : 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.arc(x, 753, i === this.page ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    drawText(ctx, 'Kapitel', W / 2, 778, { size: 13, weight: 700, color: THEME.textSoft });
  }

  onPointerDown(x: number, y: number): void {
    clickButtons(this.buttons(), x, y, this.app.audio);
  }

  onKey(dir: Direction, down: boolean): void {
    if (!down) return;
    if (dir === 'left') this.turn(-1);
    if (dir === 'right') this.turn(1);
  }

  /** Space plays the next unsolved level. */
  onAction(): void {
    const save = this.app.save.rico;
    this.open(nextLevelToPlay(save.progress, save.level, LEVELS.length));
  }

  onBack(): void {
    this.app.setScene(new RicoHubScene(this.app));
  }
}
