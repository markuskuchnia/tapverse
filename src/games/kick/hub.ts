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
  fillRoundRect,
  roundRect,
  type Button,
} from '../../core/ui';
import { audioButtons } from '../../scenes/common';
import { GameSelectScene } from '../../scenes/gameSelect';
import { findBall } from './balls';
import { KickMapScene } from './levelSelect';
import { LEVELS } from './levels';
import { firstLevelOf, nextOpenLevel, starsMissing, syncWorlds, totalStars, worldOpen } from './logic';
import { drawKickPreview } from './preview';
import { KickScene } from './scene';
import { kickShop } from './shop';
import { WORLDS } from './worlds';

const ACCENT = '#4ff0e0';

/** Kick Flick start screen: stars, a live preview, play, map and the ball shop. */
export class KickHubScene implements Scene {
  private readonly app: AppContext;
  private t = 0;

  constructor(app: AppContext) {
    this.app = app;
    const s = app.save.kick;
    if (syncWorlds(s.progress, s.level, WORLDS.length)) app.persist();
    app.audio.playMusic(WORLDS[LEVELS[this.nextLevel - 1].world].music);
  }

  private get nextLevel(): number {
    const s = this.app.save.kick;
    return nextOpenLevel(s.progress, s.level, LEVELS.length);
  }

  /** A world whose boss is beaten but that still needs stars, or -1. */
  private get starLocked(): number {
    const s = this.app.save.kick;
    for (let w = 1; w < WORLDS.length; w++) {
      if (s.level >= firstLevelOf(w) && !worldOpen(w, s.progress, s.level)) return w;
    }
    return -1;
  }

  private start(): void {
    this.app.setScene(new KickScene(this.app, this.nextLevel));
  }

  private buttons(): Button[] {
    return [
      backButton(() => this.onBack()),
      ...audioButtons(this.app, 78, 18),
      {
        x: 34,
        y: 560,
        w: 184,
        h: 62,
        label: '🗺 Karte',
        size: 24,
        color: '#ffffff',
        onClick: () => this.app.setScene(new KickMapScene(this.app)),
      },
      {
        x: 232,
        y: 560,
        w: 184,
        h: 62,
        label: '⚽ Bälle',
        size: 24,
        color: '#ffd23f',
        onClick: () => this.app.setScene(kickShop(this.app)),
      },
      {
        x: 60,
        y: 640,
        w: 330,
        h: 86,
        label: 'Spielen',
        sub: `Level ${this.nextLevel}${this.app.isTouch ? '' : ' · Leertaste'}`,
        size: 32,
        color: ACCENT,
        onClick: () => this.start(),
      },
    ];
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    const save = this.app.save.kick;
    drawText(ctx, 'KICK FLICK', W / 2, 114, {
      size: 52,
      weight: 900,
      outline: THEME.ink,
      outlineWidth: 10,
      glow: 'rgba(79,240,224,0.85)',
    });
    fillRoundRect(ctx, 85, 140, W - 170, 44, 16, 'rgba(6,16,28,0.55)');
    drawText(ctx, `⭐ ${totalStars(save.progress)} / ${LEVELS.length * 3} Sterne`, W / 2, 163, { size: 21, weight: 900, color: '#ffe27a' });
    const card = { x: 30, y: 200, w: W - 60, h: 300 };
    const world = LEVELS[this.nextLevel - 1].world;
    drawGlassCard(ctx, card.x, card.y, card.w, card.h, 26, WORLDS[world].accent, true);
    ctx.save();
    roundRect(ctx, card.x + 10, card.y + 10, card.w - 20, card.h - 20, 18);
    ctx.clip();
    drawKickPreview(ctx, { x: card.x + 10, y: card.y + 10, w: card.w - 20, h: card.h - 20 }, this.t, save.selected, world);
    ctx.restore();
    const locked = this.starLocked;
    if (locked > 0) {
      fillRoundRect(ctx, card.x + 24, card.y + card.h - 56, card.w - 48, 40, 18, 'rgba(4,10,20,0.85)');
      drawText(ctx, `🔒 Noch ${starsMissing(locked, save.progress)} ⭐ für Welt ${locked + 1}`, W / 2, card.y + card.h - 35, { size: 18, weight: 900, color: '#ffe27a' });
    }
    drawText(ctx, `Ball: ${findBall(save.selected).name}`, W / 2, 522, { size: 18, weight: 900, outline: 'rgba(0,0,0,0.5)', outlineWidth: 5 });
    drawText(ctx, `Welt ${world + 1}: ${WORLDS[world].name}`, W / 2, 544, { size: 14, weight: 700, color: '#9fe8ff' });
    drawCoinCounter(ctx, save.coins, W - 16, 44, 'cyan');
    for (const b of this.buttons()) drawButton(ctx, b);
    drawText(
      ctx,
      this.app.isTouch ? 'Schieben = dribbeln · wischen = Schuss · lang = Power' : 'Pfeile = dribbeln · Leertaste = Schuss (halten = Power)',
      W / 2,
      764,
      { size: 14, weight: 700, color: THEME.textSoft },
    );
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
