import { rgba } from '../../core/color';
import { mod } from '../../core/math';
import type { AppContext, Direction, Scene } from '../../core/scene';
import {
  THEME,
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCircle,
  drawCoin,
  drawCoinCounter,
  drawGlassCard,
  drawGlow,
  drawMenuBackground,
  drawText,
  fillRoundRect,
  roundRect,
  type Button,
} from '../../core/ui';
import { audioButtons } from '../../scenes/common';
import { GameSelectScene } from '../../scenes/gameSelect';
import { drawSpike } from './draw';
import { LEVELS, levelSeconds, type LevelSpec } from './levels';
import { completedCount, isUnlocked, levelKey, secretCoinsFound } from './logic';
import { BeatScene } from './scene';
import { beatShop } from './shop';
import { drawJet, drawSkin } from './skins';

/** Practice mode stays on while the game is open. */
let practiceMode = false;

const CARD = { x: 78, y: 268, w: 294, h: 250 };

/** Beat Rush start screen: choose a level, open the shop, start. */
export class BeatHubScene implements Scene {
  private readonly app: AppContext;
  private index: number;
  private t = 0;
  private slide = 0;

  constructor(app: AppContext) {
    this.app = app;
    const p = app.save.beat.progress;
    const saved = (p.sel ?? 1) - 1;
    this.index = Math.max(0, Math.min(LEVELS.length - 1, saved));
    if (!isUnlocked(p, this.index + 1)) this.index = 0;
    app.audio.playMusic(this.spec.track);
  }

  private get spec(): LevelSpec {
    return LEVELS[this.index];
  }

  private get unlocked(): boolean {
    return isUnlocked(this.app.save.beat.progress, this.spec.n);
  }

  private step(delta: number): void {
    this.index = (this.index + delta + LEVELS.length) % LEVELS.length;
    this.slide = delta * 40;
    this.app.audio.playMusic(this.spec.track);
    if (this.unlocked) {
      this.app.save.beat.progress.sel = this.spec.n;
      this.app.persist();
    }
  }

  private start(): void {
    if (!this.unlocked) {
      this.app.audio.sfx('denied');
      return;
    }
    this.app.save.beat.progress.sel = this.spec.n;
    this.app.persist();
    this.app.setScene(new BeatScene(this.app, this.spec.n, practiceMode));
  }

  private buttons(): Button[] {
    return [
      backButton(() => this.onBack()),
      ...audioButtons(this.app, 78, 18),
      { x: 10, y: 361, w: 58, h: 64, label: '◀', size: 24, color: '#ffffff', onClick: () => this.step(-1) },
      { x: 382, y: 361, w: 58, h: 64, label: '▶', size: 24, color: '#ffffff', onClick: () => this.step(1) },
      {
        x: 40,
        y: 562,
        w: 178,
        h: 60,
        label: '🎨 Figuren',
        size: 22,
        color: '#4dd8ff',
        onClick: () => this.app.setScene(beatShop(this.app)),
      },
      {
        x: 232,
        y: 562,
        w: 178,
        h: 60,
        label: practiceMode ? '🎯 Üben: An' : '🎯 Üben: Aus',
        size: 20,
        color: practiceMode ? '#7cffb2' : THEME.surface,
        textColor: practiceMode ? '#0b1a2a' : '#ffffff',
        onClick: () => {
          practiceMode = !practiceMode;
        },
      },
      {
        x: 75,
        y: 652,
        w: 300,
        h: 84,
        label: "Los geht's!",
        sub: this.app.isTouch ? undefined : 'Leertaste',
        size: 32,
        color: '#ff6bcf',
        disabled: !this.unlocked,
        onClick: () => this.start(),
      },
    ];
  }

  update(dt: number): void {
    this.t += dt;
    this.slide *= Math.max(0, 1 - dt * 12);
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    const save = this.app.save.beat;
    const beat = (this.t * this.spec.bpm) / 60;
    const pulse = Math.exp(-mod(beat, 1) * 5);

    drawText(ctx, 'BEAT RUSH', W / 2, 100, {
      size: 50 * (1 + pulse * 0.03),
      weight: 900,
      outline: THEME.ink,
      outlineWidth: 10,
      glow: 'rgba(255,63,164,0.9)',
    });
    drawText(ctx, `⭐ ${completedCount(save.progress, LEVELS.length)} / ${LEVELS.length} Level geschafft`, W / 2, 142, {
      size: 18,
      color: '#ffb8ea',
      outline: 'rgba(0,0,0,0.4)',
    });

    this.drawPreview(ctx, beat, pulse);

    ctx.save();
    ctx.translate(this.slide, 0);
    this.drawLevelCard(ctx, pulse);
    ctx.restore();

    LEVELS.forEach((l, i) => {
      const x = W / 2 + (i - (LEVELS.length - 1) / 2) * 20;
      const open = isUnlocked(save.progress, l.n);
      const color = i === this.index ? '#ffffff' : open ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.18)';
      drawCircle(ctx, x, 540, i === this.index ? 6 : 4.5, color);
    });

    drawCoinCounter(ctx, save.coins, W - 16, 44, 'pink');
    for (const b of this.buttons()) drawButton(ctx, b);
    if (practiceMode) {
      drawText(ctx, 'Übungsmodus: mit Zwischenständen, ohne Münzen', W / 2, 760, { size: 14, weight: 700, color: '#7cffb2' });
    } else {
      drawText(ctx, '◀ ▶ Level wählen', W / 2, 760, { size: 14, weight: 700, color: 'rgba(255,255,255,0.5)' });
    }
  }

  /** The selected design hopping on the beat, and its jet flying next to it. */
  private drawPreview(ctx: CanvasRenderingContext2D, beat: number, pulse: number): void {
    const id = this.app.save.beat.selected;
    const k = mod(beat, 1);
    const hop = Math.sin(k * Math.PI);
    const baseY = 246;
    const pal = this.spec.palette;
    drawGlow(ctx, W / 2 - 40, baseY - 30, 80, rgba(pal.line, 0.25 + pulse * 0.2));
    fillRoundRect(ctx, W / 2 - 110, baseY, 140, 5, 2.5, pal.line);
    drawGlow(ctx, W / 2 - 40, baseY + 2, 60, rgba(pal.line, 0.4));
    const squash = k < 0.12 ? -0.6 * (1 - k / 0.12) : 0;
    drawSkin(ctx, id, W / 2 - 40, baseY - 26 - hop * 36, 52, (Math.floor(beat) + k) * (Math.PI / 2), this.t, squash, pulse);
    drawJet(ctx, id, W / 2 + 90, 206 + Math.sin(this.t * 2.2) * 12, 54, Math.cos(this.t * 2.2) * -0.25, this.t, 0.8, pulse);
  }

  private drawLevelCard(ctx: CanvasRenderingContext2D, pulse: number): void {
    const { x, y, w, h } = CARD;
    const spec = this.spec;
    const pal = spec.palette;
    const save = this.app.save.beat;
    const open = this.unlocked;
    drawGlassCard(ctx, x, y, w, h, 24, pal.line, open);

    // mini picture of the level
    const px = x + 12;
    const py = y + 12;
    const pw = w - 24;
    const ph = 92;
    ctx.save();
    roundRect(ctx, px, py, pw, ph, 16);
    ctx.clip();
    const sky = ctx.createLinearGradient(0, py, 0, py + ph);
    sky.addColorStop(0, pal.skyTop);
    sky.addColorStop(1, pal.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(px, py, pw, ph);
    drawGlow(ctx, px + pw * 0.75, py + 34, 60, rgba(pal.far, 0.5));
    const ground = py + ph - 20;
    const scroll = mod(this.t * 90, 64);
    for (let i = 0; i < 12; i++) {
      const bx = px + i * 22 - mod(this.t * 30, 22);
      const bh = 10 + ((i * 37) % 23) + pulse * 10;
      fillRoundRect(ctx, bx, ground - bh, 16, bh, 4, rgba(pal.far, 0.35));
    }
    ctx.fillStyle = pal.ground;
    ctx.fillRect(px, ground, pw, 20);
    ctx.fillStyle = pal.line;
    ctx.fillRect(px, ground - 1, pw, 2.5);
    ctx.save();
    ctx.translate(px, ground);
    ctx.scale(0.7, 0.7);
    for (let i = 0; i < 6; i++) {
      const sxp = i * 92 - scroll / 0.7 + 40;
      drawSpike(ctx, pal, sxp, 0, 1, i % 3 === 2 ? 0.5 : 1, pulse);
    }
    ctx.restore();
    if (!open) {
      ctx.fillStyle = 'rgba(4,8,16,0.6)';
      ctx.fillRect(px, py, pw, ph);
      drawText(ctx, '🔒', px + pw / 2, py + ph / 2, { size: 34 });
    }
    ctx.restore();

    drawText(ctx, `Level ${spec.n}`, x + w / 2, y + 126, { size: 15, weight: 700, color: THEME.textSoft });
    drawText(ctx, spec.name, x + w / 2, y + 152, { size: 27, weight: 900, color: open ? '#ffffff' : '#b8c4d0' });
    // difficulty: filled bars
    const dx = x + w / 2 - 58;
    for (let i = 0; i < 6; i++) {
      const on = i < spec.n;
      fillRoundRect(ctx, dx + i * 20, y + 172, 16, 8, 4, on ? pal.line : 'rgba(255,255,255,0.14)');
    }
    drawText(ctx, `${spec.difficulty} · ${Math.round(levelSeconds(spec))} s`, x + w / 2, y + 194, {
      size: 14,
      weight: 700,
      color: THEME.textSoft,
    });

    if (open) {
      const best = save.progress[levelKey(spec.n)] ?? 0;
      const bx = x + 22;
      const bw = w - 176;
      const by = y + 222;
      fillRoundRect(ctx, bx, by - 7, bw, 14, 7, 'rgba(0,0,0,0.4)');
      if (best > 0) fillRoundRect(ctx, bx + 2, by - 5, Math.max(10, ((bw - 4) * best) / 100), 10, 5, best >= 100 ? '#7cffb2' : pal.line);
      drawText(ctx, best >= 100 ? '✓ 100 %' : `${best} %`, bx + bw + 8, by + 1, {
        size: 16,
        align: 'left',
        color: best >= 100 ? '#7cffb2' : '#ffffff',
      });
      const found = secretCoinsFound(save.progress, spec.n);
      for (let i = 0; i < 3; i++) {
        const cx = x + w - 70 + i * 22;
        if (i < found) drawCoin(ctx, cx, by, 9, 0, 'pink');
        else drawCircle(ctx, cx, by, 9, 'rgba(255,255,255,0.14)');
      }
    } else {
      const prev = LEVELS[spec.n - 2];
      drawText(ctx, `Schaffe zuerst „${prev.name}“`, x + w / 2, y + 222, { size: 16, color: '#ffb4a8' });
    }
  }

  onAction(): void {
    this.start();
  }

  onKey(dir: Direction, down: boolean): void {
    if (!down) return;
    if (dir === 'left') this.step(-1);
    if (dir === 'right') this.step(1);
  }

  onPointerDown(x: number, y: number): void {
    clickButtons(this.buttons(), x, y, this.app.audio);
  }

  onBack(): void {
    this.app.setScene(new GameSelectScene(this.app));
  }
}
