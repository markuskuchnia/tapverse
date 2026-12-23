import type { AppContext, Scene } from '../../core/scene';
import {
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCoin,
  drawCoinCounter,
  drawMenuBackground,
  drawText,
  fillRoundRect,
  roundRect,
  type Button,
} from '../../core/ui';
import { PilotHubScene } from './hub';
import { SKINS, drawSkin, type Skin } from './skins';

const COLS = 2;
const CARD_W = 190;
const CARD_H = 135;
const GAP_X = 20;
const GAP_Y = 15;
const TOP = 125;

/** Characters: buy with coins, then choose. */
export class ShopScene implements Scene {
  private readonly app: AppContext;
  private t = 0;
  private shake: { id: string; age: number } | null = null;
  private message: { text: string; age: number } | null = null;

  constructor(app: AppContext) {
    this.app = app;
  }

  private owns(skin: Skin): boolean {
    return this.app.save.ownedSkins.includes(skin.id);
  }

  private choose(skin: Skin): void {
    const save = this.app.save;
    if (this.owns(skin)) {
      save.selectedSkin = skin.id;
    } else if (save.coins >= skin.price) {
      save.coins -= skin.price;
      save.ownedSkins.push(skin.id);
      save.selectedSkin = skin.id;
      this.message = { text: `🎉 ${skin.name} gehört jetzt dir!`, age: 0 };
    } else {
      this.shake = { id: skin.id, age: 0 };
      this.message = { text: `Dir fehlen noch ${skin.price - save.coins} Münzen`, age: 0 };
      return;
    }
    this.app.persist();
  }

  private buttons(): Button[] {
    const cards: Button[] = SKINS.map((skin, i) => {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const x = (W - (COLS * CARD_W + GAP_X)) / 2 + col * (CARD_W + GAP_X);
      const y = TOP + row * (CARD_H + GAP_Y);
      return {
        x,
        y,
        w: CARD_W,
        h: CARD_H,
        label: skin.name,
        onClick: () => this.choose(skin),
        draw: (ctx) => this.drawCard(ctx, skin, x, y),
      };
    });
    return [backButton(() => this.onBack()), ...cards];
  }

  private drawCard(ctx: CanvasRenderingContext2D, skin: Skin, x0: number, y: number): void {
    const save = this.app.save;
    const selected = save.selectedSkin === skin.id;
    const owned = this.owns(skin);
    let x = x0;
    if (this.shake?.id === skin.id) x += Math.sin(this.shake.age * 60) * 8 * (1 - this.shake.age / 0.4);

    fillRoundRect(ctx, x, y + 4, CARD_W, CARD_H, 20, 'rgba(0,0,0,0.3)');
    fillRoundRect(ctx, x, y, CARD_W, CARD_H, 20, selected ? 'rgba(255,204,51,0.25)' : 'rgba(255,255,255,0.1)');
    if (selected) {
      ctx.strokeStyle = '#ffcc33';
      ctx.lineWidth = 3;
      roundRect(ctx, x, y, CARD_W, CARD_H, 20);
      ctx.stroke();
    }

    const bob = selected ? Math.sin(this.t * 4) * 4 : 0;
    ctx.save();
    if (!owned) ctx.globalAlpha = 0.75;
    drawSkin(ctx, skin.id, x + CARD_W / 2, y + 52 + bob, 52, 0, this.t);
    ctx.restore();

    drawText(ctx, skin.name, x + CARD_W / 2, y + 98, { size: 20 });
    if (selected) {
      drawText(ctx, '✓ Gewählt', x + CARD_W / 2, y + 121, { size: 16, color: '#7cffb2' });
    } else if (owned) {
      drawText(ctx, 'Wählen', x + CARD_W / 2, y + 121, { size: 16, color: '#d8d2ff' });
    } else {
      const affordable = save.coins >= skin.price;
      drawCoin(ctx, x + CARD_W / 2 - 22, y + 121, 9);
      drawText(ctx, String(skin.price), x + CARD_W / 2 - 8, y + 122, {
        size: 17,
        align: 'left',
        color: affordable ? '#ffe27a' : '#ff8a8a',
      });
    }
  }

  update(dt: number): void {
    this.t += dt;
    if (this.shake) {
      this.shake.age += dt;
      if (this.shake.age > 0.4) this.shake = null;
    }
    if (this.message) {
      this.message.age += dt;
      if (this.message.age > 2.2) this.message = null;
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    drawText(ctx, 'Figuren', W / 2, 78, { size: 40, weight: 900, outline: '#140b3a', outlineWidth: 8 });
    drawCoinCounter(ctx, this.app.save.coins, W - 16, 44);
    for (const b of this.buttons()) drawButton(ctx, b);
    if (this.message) {
      drawText(ctx, this.message.text, W / 2, 762, {
        size: 20,
        color: '#ffffff',
        outline: 'rgba(0,0,0,0.5)',
        alpha: 1 - Math.max(0, this.message.age - 1.7) / 0.5,
      });
    } else {
      drawText(ctx, 'Münzen sammelst du in beiden Spielen', W / 2, 762, {
        size: 16,
        weight: 700,
        color: 'rgba(255,255,255,0.6)',
      });
    }
  }

  onPointerDown(x: number, y: number): void {
    clickButtons(this.buttons(), x, y);
  }

  onBack(): void {
    this.app.setScene(new PilotHubScene(this.app));
  }
}
