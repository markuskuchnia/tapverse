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
import { abilityInfo } from './abilities';
import { pickedBoardSkin } from './boards';
import { drawDrone, findDrone } from './drones';
import { hoverStock, migrateHoverboards } from './extras';
import { musicAt } from './logic';
import { drawPet, findPet } from './pets';
import { drawStreetPreview } from './preview';
import { QUESTS, questDone } from './quests';
import { findRunner } from './runners';
import { DashScene } from './scene';
import { dashShop, formatCoins } from './shop';

const ACCENT = '#ffc21a';

/** Street Dash start screen: record, runner preview, shop, start. */
export class DashHubScene implements Scene {
  private readonly app: AppContext;
  private t = 0;

  constructor(app: AppContext) {
    this.app = app;
    if (migrateHoverboards(app.save.dash)) app.persist();
    app.audio.playMusic(musicAt(0));
  }

  private start(): void {
    this.app.setScene(new DashScene(this.app));
  }

  private buttons(): Button[] {
    return [
      backButton(() => this.onBack()),
      ...audioButtons(this.app, 78, 18),
      {
        x: 40,
        y: 580,
        w: 178,
        h: 60,
        label: '🛒 Shop',
        size: 24,
        color: '#4dd8ff',
        onClick: () => this.app.setScene(dashShop(this.app)),
      },
      {
        x: 232,
        y: 580,
        w: 178,
        h: 60,
        label: '🎯 Aufgaben',
        size: 22,
        color: '#7cff4d',
        onClick: () => this.app.setScene(dashShop(this.app, 'quests')),
      },
      {
        x: 75,
        y: 656,
        w: 300,
        h: 80,
        label: "Los geht's!",
        sub: this.app.isTouch ? undefined : 'Leertaste',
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
    drawText(ctx, 'STREET DASH', W / 2, 112, {
      size: 48,
      weight: 900,
      outline: THEME.ink,
      outlineWidth: 10,
      glow: 'rgba(255,194,26,0.8)',
    });
    const save = this.app.save.dash;
    // the overall high score, big and clear before the start
    fillRoundRect(ctx, 80, 136, W - 160, 52, 18, 'rgba(6,16,28,0.55)');
    drawText(ctx, `🏆 Rekord: ${save.best}`, W / 2, 163, {
      size: 26,
      weight: 900,
      color: '#ffe27a',
      outline: 'rgba(0,0,0,0.4)',
    });

    const card = { x: 40, y: 200, w: 370, h: 300 };
    drawGlassCard(ctx, card.x, card.y, card.w, card.h, 26, ACCENT, true);
    const inner = { x: card.x + 10, y: card.y + 10, w: card.w - 20, h: card.h - 20 };
    ctx.save();
    roundRect(ctx, inner.x, inner.y, inner.w, inner.h, 18);
    ctx.clip();
    drawStreetPreview(ctx, inner, this.t, { runner: save.selected, facing: 'front', runnerScale: 0.62 });
    // the pet runs beside the runner, the drone hovers behind
    const pet = findPet(save.picks.pet ?? 'none');
    const groundY = inner.y + inner.h - 14;
    if (pet.id !== 'none') {
      const size = pet.fly ? 62 : Math.min(120, 66 / pet.height);
      drawPet(ctx, pet.id, inner.x + inner.w * 0.78, groundY, size, { facing: 'front', pose: 'run', phase: this.t * 10, t: this.t });
    }
    drawDrone(ctx, save.picks.drone ?? 'classic', inner.x + inner.w * 0.22, inner.y + 70 + Math.sin(this.t * 2) * 6, 48, {
      facing: 'front',
      t: this.t,
      alert: false,
      grab: 0,
      tilt: Math.sin(this.t * 1.1) * 0.1,
      pitch: 0,
    });
    // a hero runner: its special ability, right in the picture
    const info = abilityInfo(save.selected);
    if (info) {
      const y = inner.y + inner.h - 28;
      fillRoundRect(ctx, inner.x + 10, y - 20, inner.w - 20, 42, 16, 'rgba(6,10,30,0.74)');
      drawText(ctx, `★ Superkraft: ${info.name}`, inner.x + inner.w / 2, y - 7, { size: 13, weight: 900, color: info.color });
      drawText(ctx, `${info.lines[0]} ${info.lines[1]}`, inner.x + inner.w / 2, y + 10, { size: 11.5, weight: 800, color: '#ffffff' });
    }
    ctx.restore();
    const runner = findRunner(save.selected);
    drawText(ctx, runner.name, W / 2, 522, { size: 22, weight: 900, outline: 'rgba(0,0,0,0.5)', outlineWidth: 6 });
    const drone = findDrone(save.picks.drone ?? 'classic').name;
    drawText(ctx, pet.id === 'none' ? `Drohne: ${drone}` : `Drohne: ${drone} · Haustier: ${pet.name}`, W / 2, 545, {
      size: 13,
      weight: 700,
      color: THEME.textSoft,
    });
    const world = Math.min(11, Math.max(1, save.progress['best-world'] ?? 1));
    const quests = QUESTS.filter((q) => questDone(save, q.id)).length;
    drawText(ctx, `Weiteste Welt: ${world > 10 ? 'Endlos' : `${world}/10`} · Aufgaben: ${quests}/${QUESTS.length}`, W / 2, 563, {
      size: 13,
      weight: 700,
      color: '#9fe8ff',
    });

    drawCoinCounter(ctx, this.app.save.dash.coins, W - 16, 44, 'silver', formatCoins);
    for (const b of this.buttons()) drawButton(ctx, b);
    const skin = pickedBoardSkin(save);
    const stock = hoverStock(save);
    const boards = `🛹 Hoverboards: ${stock}${skin.id === 'basic' ? '' : ` (${skin.name})`}`;
    drawText(
      ctx,
      this.app.isTouch ? 'Wischen: ← → Spur · ↑ Springen · ↓ Rollen' : 'Pfeiltasten: ← → Spur · ↑ Springen · ↓ Rollen',
      W / 2,
      760,
      { size: 14, weight: 700, color: THEME.textSoft },
    );
    drawText(
      ctx,
      stock > 0
        ? this.app.isTouch
          ? `${boards} · im Lauf doppelt tippen`
          : `${boards} · Taste H oder Doppelklick`
        : '🛹 Hoverboards (800) im Shop unter „Extras"',
      W / 2,
      782,
      { size: 13, weight: 700, color: '#9fe8ff' },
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
