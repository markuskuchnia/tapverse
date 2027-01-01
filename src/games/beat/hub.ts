import { rgba, shade } from '../../core/color';
import { hash, mod } from '../../core/math';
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
  drawText,
  H,
  fillRoundRect,
  roundRect,
  type Button,
} from '../../core/ui';
import { audioButtons } from '../../scenes/common';
import { GameSelectScene } from '../../scenes/gameSelect';
import { getBackdrop } from './backdrop';
import { vgrad } from './fx';
import { drawBlock, drawGround, drawSaw, drawSpike } from './draw';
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
    this.select((this.index + delta + LEVELS.length) % LEVELS.length, delta);
  }

  /** Jumps to a level (arrows or the number row). */
  private select(index: number, dir = index > this.index ? 1 : -1): void {
    if (index === this.index) return;
    this.index = index;
    this.slide = dir * 40;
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
    const save = this.app.save.beat;
    const beat = (this.t * this.spec.bpm) / 60;
    const pulse = Math.exp(-mod(beat, 1) * 5);
    this.drawBackground(ctx, beat);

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

    this.drawLevelRow(ctx);

    drawCoinCounter(ctx, save.coins, W - 16, 44, 'pink');
    for (const b of this.buttons()) drawButton(ctx, b);
    if (practiceMode) {
      drawText(ctx, 'Übungsmodus: mit Zwischenständen, ohne Münzen', W / 2, 760, { size: 14, weight: 700, color: '#7cffb2' });
    } else {
      drawText(ctx, '◀ ▶ Level wählen', W / 2, 760, { size: 14, weight: 700, color: 'rgba(255,255,255,0.5)' });
    }
  }

  /** Tap area of the number chip of level index i (one row of 16 under the card). */
  private chip(i: number): { x: number; y: number; w: number; h: number } {
    const step = 26.5;
    const x = W / 2 + (i - (LEVELS.length - 1) / 2) * step;
    return { x: x - step / 2, y: 522, w: step, h: 38 };
  }

  /** Row of level numbers: done = green, open = white, locked = dim, the selected one is big. */
  private drawLevelRow(ctx: CanvasRenderingContext2D): void {
    const p = this.app.save.beat.progress;
    LEVELS.forEach((l, i) => {
      const c = this.chip(i);
      const x = c.x + c.w / 2;
      const y = 541;
      const open = isUnlocked(p, l.n);
      const done = (p[levelKey(l.n)] ?? 0) >= 100;
      const sel = i === this.index;
      const r = sel ? 12.5 : 10;
      if (sel) drawGlow(ctx, x, y, 26, rgba(l.palette.line, 0.6));
      drawCircle(ctx, x, y, r, sel ? '#ffffff' : done ? 'rgba(124,255,178,0.9)' : open ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.08)');
      drawText(ctx, `${l.n}`, x, y + 1, {
        size: sel ? 13 : 11,
        weight: 900,
        color: sel ? '#1a1030' : done ? '#0b2a1a' : open ? '#ffffff' : 'rgba(255,255,255,0.35)',
      });
    });
  }

  /** The selected level's scenery scrolls by behind the menu, a little darker so the text stays readable. */
  private drawBackground(ctx: CanvasRenderingContext2D, beat: number): void {
    const spec = this.spec;
    const view = { camX: this.t * 45, camY: 0, groundY: 690 };
    getBackdrop(spec.scenery, spec.palette).back(ctx, view, this.t, beat);
    drawGround(ctx, spec.palette, view, beat, spec.scenery);
    vgrad(ctx, 0, 0, W, H, [
      [0, 'rgba(4,8,18,0.62)'],
      [0.35, 'rgba(4,8,18,0.3)'],
      [0.7, 'rgba(4,8,18,0.42)'],
      [1, 'rgba(4,8,18,0.7)'],
    ]);
  }

  /** The selected design hopping on the beat, and its jet flying next to it. */
  private drawPreview(ctx: CanvasRenderingContext2D, beat: number, pulse: number): void {
    const id = this.app.save.beat.selected;
    const k = mod(beat, 1);
    const hop = Math.sin(k * Math.PI);
    const baseY = 246;
    const pal = this.spec.palette;
    drawGlow(ctx, W / 2 - 40, baseY - 30, 80, rgba(pal.line, 0.25 + pulse * 0.2));
    // floating platform
    drawBlock(ctx, pal, W / 2 - 104, baseY, 128, 16, pulse);
    drawGlow(ctx, W / 2 - 40, baseY + 2, 70, rgba(pal.line, 0.4));
    for (let i = 0; i < 5; i++) {
      const k = mod(this.t * 0.8 + i / 5, 1);
      ctx.fillStyle = rgba(pal.line, 0.7 * (1 - k));
      ctx.fillRect(W / 2 - 96 + hash(i * 3.3) * 110, baseY + 18 + k * 26, 2, 2);
    }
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
    this.drawMiniTrack(ctx, px, py, pw, ph, pulse);
    if (!open) {
      ctx.fillStyle = 'rgba(4,8,16,0.6)';
      ctx.fillRect(px, py, pw, ph);
      drawText(ctx, '🔒', px + pw / 2, py + ph / 2, { size: 34 });
    }
    ctx.restore();
    // what is new in this level, as a little badge on the picture
    if (spec.news) {
      ctx.font = '900 12px system-ui, sans-serif';
      const tw = Math.min(pw - 16, (ctx.measureText?.(spec.news)?.width ?? spec.news.length * 7) + 18);
      fillRoundRect(ctx, px + 8, py + 8, tw, 20, 10, pal.accent);
      drawText(ctx, spec.news, px + 8 + tw / 2, py + 18.5, { size: 12, weight: 900, color: '#140a1e' });
    }

    drawText(ctx, `Level ${spec.n}`, x + w / 2, y + 126, { size: 15, weight: 700, color: THEME.textSoft });
    drawText(ctx, spec.name, x + w / 2, y + 152, { size: 27, weight: 900, color: open ? '#ffffff' : '#b8c4d0' });
    // difficulty: filled bars (1..10)
    const dx = x + w / 2 - 59;
    for (let i = 0; i < 10; i++) {
      const on = i < spec.stars;
      fillRoundRect(ctx, dx + i * 12, y + 172, 10, 8, 4, on ? (i >= 8 ? '#ff5a8a' : pal.line) : 'rgba(255,255,255,0.14)');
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

  /** A little piece of track in the level's style: blocks and spikes scroll by, the cube hops over them. */
  private drawMiniTrack(ctx: CanvasRenderingContext2D, px: number, py: number, pw: number, ph: number, pulse: number): void {
    const spec = this.spec;
    const pal = spec.palette;
    const sky = ctx.createLinearGradient(0, py, 0, py + ph);
    sky.addColorStop(0, shade(pal.skyTop, -0.2));
    sky.addColorStop(1, pal.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(px, py, pw, ph);
    drawGlow(ctx, px + pw * 0.75, py + 30, 70, rgba(pal.far, 0.45));
    const k = 0.62;
    const beat = (this.t * spec.bpm) / 60;
    const pxPerBeat = 64 / k;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(k, k);
    const groundY = (ph - 18) / k;
    const camX = beat * pxPerBeat;
    drawGround(ctx, pal, { camX, camY: 0, groundY }, beat, spec.scenery);
    // a floating platform high up, and spikes or a saw on every beat below the jumping cube
    const w = pw / k;
    drawBlock(ctx, pal, mod(-camX * 0.5, w + 200) - 100, groundY - 100, 96, 16, pulse);
    for (let b = Math.floor(beat) - 2; b < beat + w / pxPerBeat + 2; b++) {
      const x = b * pxPerBeat - camX + 100;
      const kind = mod(b, 4);
      if (kind === 3) drawSaw(ctx, pal, x, groundY, 22, this.t);
      else if (kind === 1) {
        drawSpike(ctx, pal, x - 32, groundY, 1, 1, pulse);
        drawSpike(ctx, pal, x, groundY, 1, 1, pulse);
      } else drawSpike(ctx, pal, x - 16, groundY, 1, kind === 2 ? 0.5 : 1, pulse);
    }
    // the cube jumps on every beat
    const local = mod(beat + 0.5, 1);
    const hop = Math.sin(local * Math.PI) * 52;
    drawSkin(ctx, this.app.save.beat.selected, 100, groundY - 16 - hop, 32, (beat + 0.5) * (Math.PI / 2), this.t, 0, pulse);
    ctx.restore();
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
    if (clickButtons(this.buttons(), x, y, this.app.audio)) return;
    // the number row under the card
    for (let i = 0; i < LEVELS.length; i++) {
      const c = this.chip(i);
      if (x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h) {
        this.app.audio.sfx('click');
        this.select(i);
        return;
      }
    }
  }

  onBack(): void {
    this.app.setScene(new GameSelectScene(this.app));
  }
}
