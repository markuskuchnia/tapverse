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
import { findSkin } from './hero';
import { drawPreview } from './preview';
import { NoseScene } from './scene';
import { noseShop } from './shop';
import { requestTilt, type Steering } from './tilt';
import { ZONES } from './zones';

export const NOSE_ACCENT = '#b88cff';

/** Nose Up start screen: record, live demo, steering choice (touch), shop and play. */
export class NoseHubScene implements Scene {
  readonly isMenu = true;
  private readonly app: AppContext;
  private t = 0;
  private note: { text: string; age: number } | null = null;
  private starting = false;

  constructor(app: AppContext) {
    this.app = app;
    app.audio.playMusic('nose-menu');
  }

  private get steering(): Steering {
    return this.app.save.nose.picks.steer === 'touch' ? 'touch' : 'tilt';
  }

  private setSteering(s: Steering): void {
    this.app.save.nose.picks.steer = s;
    this.app.persist();
  }

  /** Starts a run. With tilt steering the browser may ask for permission first (iOS). */
  private start(): void {
    if (this.starting) return;
    if (!this.app.isTouch || this.steering === 'touch') {
      this.app.setScene(new NoseScene(this.app));
      return;
    }
    this.starting = true;
    void requestTilt().then((r) => {
      this.starting = false;
      if (r === 'granted') {
        this.app.setScene(new NoseScene(this.app, undefined, 'tilt'));
        return;
      }
      // no tilt: switch to holding left/right and say so; the next tap on "Spielen" starts
      this.setSteering('touch');
      this.note = { text: r === 'denied' ? 'Neigen nicht erlaubt – jetzt lenkst du mit Tippen' : 'Neigen geht hier nicht – jetzt lenkst du mit Tippen', age: 0 };
    });
  }

  private buttons(): Button[] {
    const list: Button[] = [
      backButton(() => this.onBack()),
      ...audioButtons(this.app, 78, 18),
      { x: 75, y: this.app.isTouch ? 540 : 566, w: 300, h: 60, label: '🤧 Figuren', size: 25, color: '#ffd23f', onClick: () => this.app.setScene(noseShop(this.app)) },
      {
        x: 60,
        y: 660,
        w: 330,
        h: 84,
        label: 'Spielen',
        sub: this.app.isTouch ? undefined : 'Leertaste',
        size: 32,
        color: NOSE_ACCENT,
        onClick: () => this.start(),
      },
    ];
    if (this.app.isTouch) {
      const opts: Array<[Steering, string]> = [
        ['tilt', '📱 Neigen'],
        ['touch', '👆 Tippen'],
      ];
      opts.forEach(([s, label], i) => {
        list.push({
          x: 75 + i * 154,
          y: 606,
          w: 146,
          h: 44,
          label,
          onClick: () => this.setSteering(s),
          draw: (ctx, b) => {
            const on = this.steering === s;
            fillRoundRect(ctx, b.x, b.y, b.w, b.h, 22, on ? NOSE_ACCENT : 'rgba(255,255,255,0.08)');
            ctx.strokeStyle = on ? '#ffffff' : 'rgba(255,255,255,0.25)';
            ctx.lineWidth = 2;
            roundRect(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 21);
            ctx.stroke();
            drawText(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, { size: 18, weight: 900, color: on ? THEME.ink : '#ffffff' });
          },
        });
      });
    }
    return list;
  }

  update(dt: number): void {
    this.t += dt;
    if (this.note) {
      this.note.age += dt;
      if (this.note.age > 5) this.note = null;
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    const save = this.app.save.nose;
    drawText(ctx, 'NOSE UP', W / 2, 114, { size: 58, weight: 900, outline: THEME.ink, outlineWidth: 10, glow: 'rgba(184,140,255,0.9)' });
    fillRoundRect(ctx, 80, 142, W - 160, 44, 16, 'rgba(6,16,28,0.55)');
    const zone = ZONES[save.progress.bestZone ?? 0] ?? ZONES[0];
    drawText(ctx, `🏆 Rekord: ${save.best}`, W / 2, 165, { size: 21, weight: 900, color: '#ffe27a' });
    const card = { x: 30, y: 198, w: W - 60, h: 294 };
    drawGlassCard(ctx, card.x, card.y, card.w, card.h, 26, NOSE_ACCENT, true);
    ctx.save();
    roundRect(ctx, card.x + 10, card.y + 10, card.w - 20, card.h - 20, 18);
    ctx.clip();
    drawPreview(ctx, { x: card.x + 10, y: card.y + 10, w: card.w - 20, h: card.h - 20 }, this.t, save.selected);
    ctx.restore();
    drawText(ctx, `${findSkin(save.selected).name} · höchste Zone: ${zone.name}`, W / 2, 514, { size: 16, weight: 900, outline: 'rgba(0,0,0,0.5)', outlineWidth: 5 });
    drawCoinCounter(ctx, save.coins, W - 16, 44, 'violet');
    for (const b of this.buttons()) drawButton(ctx, b);
    const hint = this.app.isTouch
      ? this.steering === 'tilt'
        ? 'Neigen = lenken · Tippen = niesen'
        : 'Links/rechts halten = lenken · Nies-Knopf'
      : '← → lenken · Leertaste oder Klick = niesen';
    drawText(ctx, hint, W / 2, 770, { size: 14, weight: 700, color: THEME.textSoft });
    if (this.note) drawText(ctx, this.note.text, W / 2, 530, { size: 15, weight: 800, color: '#ffd23f' });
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
