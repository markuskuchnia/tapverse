import { Particles, rand } from '../core/particles';
import type { AppContext, Direction, Scene } from '../core/scene';
import {
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCircle,
  drawCoin,
  drawCoinCounter,
  coinTextColor,
  drawMenuBackground,
  drawText,
  fillRoundRect,
  roundRect,
  type Button,
  THEME,
  type CoinKind,
} from '../core/ui';

export interface ShopItem {
  id: string;
  name: string;
  price: number;
  /** Special items get a colored frame and a label on their card. */
  rarity?: 'epic' | 'legendary';
  /** Draws a preview centered at cx/cy. */
  preview(ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number, selected: boolean): void;
}

/** Everything that differs between the two shops. */
export interface ShopConfig {
  title: string;
  coinKind: CoinKind;
  items: ShopItem[];
  coins(save: AppContext['save']): number;
  spend(save: AppContext['save'], amount: number): void;
  owned(save: AppContext['save']): string[];
  selected(save: AppContext['save']): string;
  select(save: AppContext['save'], id: string): void;
  hint: string;
  back(app: AppContext): Scene;
}

const COLS = 2;
const ROWS = 3;
const PER_PAGE = COLS * ROWS;
const CARD_W = 196;
const CARD_H = 172;
const GAP = 14;
const TOP = 122;
const DOT_GAP = 26;

const RARITY = {
  epic: { label: 'EPISCH', color: '#c77dff' },
  legendary: { label: 'LEGENDÄR', color: '#ffcc33' },
} as const;

export class ShopScene implements Scene {
  private readonly app: AppContext;
  private readonly cfg: ShopConfig;
  private page: number;
  private t = 0;
  private shake: { id: string; age: number } | null = null;
  private message: { text: string; age: number } | null = null;
  private readonly particles = new Particles();

  constructor(app: AppContext, cfg: ShopConfig) {
    this.app = app;
    this.cfg = cfg;
    const index = cfg.items.findIndex((i) => i.id === cfg.selected(app.save));
    this.page = Math.max(0, Math.floor(index / PER_PAGE));
  }

  private get pages(): number {
    return Math.ceil(this.cfg.items.length / PER_PAGE);
  }

  private choose(item: ShopItem, cx: number, cy: number): void {
    const save = this.app.save;
    const cfg = this.cfg;
    if (cfg.owned(save).includes(item.id)) {
      cfg.select(save, item.id);
    } else if (cfg.coins(save) >= item.price) {
      cfg.spend(save, item.price);
      cfg.owned(save).push(item.id);
      cfg.select(save, item.id);
      this.message = { text: `🎉 ${item.name} gehört jetzt dir!`, age: 0 };
      this.app.audio.sfx('buy');
      this.particles.burst(cx, cy, 30, () => ({
        vx: rand(-220, 220),
        vy: rand(-320, -60),
        gravity: 600,
        life: rand(0.6, 1.1),
        size: rand(3, 6),
        color: `hsl(${Math.floor(rand(0, 360))}, 95%, 65%)`,
        shape: Math.random() < 0.5 ? 'square' : 'spark',
        spin: rand(-8, 8),
        glow: true,
      }));
    } else {
      this.shake = { id: item.id, age: 0 };
      this.message = { text: `Dir fehlen noch ${item.price - cfg.coins(save)} Münzen`, age: 0 };
      this.app.audio.sfx('denied');
      return;
    }
    this.app.persist();
  }

  private buttons(): Button[] {
    const start = this.page * PER_PAGE;
    const items = this.cfg.items.slice(start, start + PER_PAGE);
    const left = (W - (COLS * CARD_W + GAP)) / 2;
    const cards: Button[] = items.map((item, i) => {
      const x = left + (i % COLS) * (CARD_W + GAP);
      const y = TOP + Math.floor(i / COLS) * (CARD_H + GAP);
      return {
        x,
        y,
        w: CARD_W,
        h: CARD_H,
        label: item.name,
        onClick: () => this.choose(item, x + CARD_W / 2, y + 66),
        draw: (ctx) => this.drawCard(ctx, item, x, y),
      };
    });
    const list: Button[] = [backButton(() => this.onBack()), ...cards];
    if (this.pages > 1) {
      list.push(
        { x: 40, y: 700, w: 60, h: 52, label: '◀', size: 22, color: '#ffffff', onClick: () => this.turn(-1) },
        { x: W - 100, y: 700, w: 60, h: 52, label: '▶', size: 22, color: '#ffffff', onClick: () => this.turn(1) },
      );
      // the page dots can be tapped to jump straight to a page
      for (let i = 0; i < this.pages; i++) {
        const cx = this.dotX(i);
        list.push({
          x: cx - DOT_GAP / 2,
          y: 702,
          w: DOT_GAP,
          h: 48,
          label: `Seite ${i + 1}`,
          onClick: () => {
            this.page = i;
          },
          draw: (ctx) => drawCircle(ctx, cx, 726, i === this.page ? 6 : 4.5, i === this.page ? '#ffffff' : 'rgba(255,255,255,0.35)'),
        });
      }
    }
    return list;
  }

  private dotX(i: number): number {
    return W / 2 + (i - (this.pages - 1) / 2) * DOT_GAP;
  }

  private turn(delta: number): void {
    this.page = (this.page + delta + this.pages) % this.pages;
  }

  private drawCard(ctx: CanvasRenderingContext2D, item: ShopItem, x0: number, y: number): void {
    const save = this.app.save;
    const selected = this.cfg.selected(save) === item.id;
    const owned = this.cfg.owned(save).includes(item.id);
    const affordable = owned || this.cfg.coins(save) >= item.price;
    const rarity = item.rarity ? RARITY[item.rarity] : null;
    let x = x0;
    if (this.shake?.id === item.id) x += Math.sin(this.shake.age * 60) * 8 * (1 - this.shake.age / 0.4);

    fillRoundRect(ctx, x, y + 5, CARD_W, CARD_H, 22, 'rgba(0,0,0,0.3)');
    const g = ctx.createLinearGradient(0, y, 0, y + CARD_H);
    g.addColorStop(0, selected ? 'rgba(255,214,90,0.32)' : 'rgba(255,255,255,0.14)');
    g.addColorStop(1, selected ? 'rgba(255,170,40,0.14)' : 'rgba(255,255,255,0.05)');
    fillRoundRect(ctx, x, y, CARD_W, CARD_H, 22, g);
    if (rarity && !selected) {
      ctx.save();
      ctx.globalAlpha = item.rarity === 'legendary' ? 0.55 + 0.35 * Math.sin(this.t * 3) : 0.7;
      ctx.strokeStyle = rarity.color;
      ctx.lineWidth = 2.5;
      roundRect(ctx, x, y, CARD_W, CARD_H, 22);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = selected ? '#ffcc33' : 'rgba(255,255,255,0.16)';
      ctx.lineWidth = selected ? 3 : 1.5;
      roundRect(ctx, x, y, CARD_W, CARD_H, 22);
      ctx.stroke();
    }
    if (rarity) drawText(ctx, rarity.label, x + 16, y + 20, { size: 11, weight: 900, align: 'left', color: rarity.color });

    ctx.save();
    // not yet affordable: clearly dimmed, so the reachable ones stand out
    if (!owned) ctx.globalAlpha = affordable ? 0.9 : 0.5;
    item.preview(ctx, x + CARD_W / 2, y + 66, this.t, selected);
    ctx.restore();

    drawText(ctx, item.name, x + CARD_W / 2, y + 126, { size: item.name.length > 11 ? 17 : 20 });
    const sy = y + 152;
    if (selected) {
      drawText(ctx, '✓ Gewählt', x + CARD_W / 2, sy, { size: 16, color: '#7cffb2' });
    } else if (owned) {
      drawText(ctx, 'Wählen', x + CARD_W / 2, sy, { size: 16, color: THEME.textSoft });
    } else {
      const label = String(item.price);
      const cx = x + CARD_W / 2 - (label.length - 2) * 5;
      drawCoin(ctx, cx - 24, sy, 9, 0, this.cfg.coinKind);
      drawText(ctx, label, cx - 10, sy + 1, {
        size: 17,
        align: 'left',
        color: affordable ? coinTextColor(this.cfg.coinKind) : '#ff8a8a',
      });
      if (affordable) {
        drawText(ctx, '✨', x + CARD_W - 22, y + 22, { size: 15 });
      } else {
        drawText(ctx, '🔒', x + CARD_W - 22, y + 22, { size: 16 });
        // how close you are: a thin bar that fills up with your coins
        const share = Math.max(0, Math.min(1, this.cfg.coins(save) / item.price));
        fillRoundRect(ctx, x + 38, y + CARD_H - 10, CARD_W - 76, 4, 2, 'rgba(255,255,255,0.14)');
        fillRoundRect(ctx, x + 38, y + CARD_H - 10, (CARD_W - 76) * share, 4, 2, coinTextColor(this.cfg.coinKind));
      }
    }
  }

  update(dt: number): void {
    this.t += dt;
    this.particles.update(dt);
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
    drawText(ctx, this.cfg.title, W / 2, 80, { size: 38, weight: 900, outline: THEME.ink, outlineWidth: 8 });
    drawCoinCounter(ctx, this.cfg.coins(this.app.save), W - 16, 44, this.cfg.coinKind);
    for (const b of this.buttons()) drawButton(ctx, b);
    if (this.pages > 1) {
      drawText(ctx, `Seite ${this.page + 1} von ${this.pages}`, W / 2, 700, { size: 13, weight: 700, color: 'rgba(255,255,255,0.55)' });
    }
    this.particles.render(ctx);
    if (this.message) {
      drawText(ctx, this.message.text, W / 2, 776, {
        size: 19,
        outline: 'rgba(0,0,0,0.5)',
        alpha: 1 - Math.max(0, this.message.age - 1.7) / 0.5,
      });
    } else {
      drawText(ctx, this.cfg.hint, W / 2, 776, { size: 15, weight: 700, color: 'rgba(255,255,255,0.6)' });
    }
  }

  onPointerDown(x: number, y: number): void {
    clickButtons(this.buttons(), x, y, this.app.audio);
  }

  onKey(dir: Direction, down: boolean): void {
    if (!down || this.pages <= 1) return;
    if (dir === 'left') this.turn(-1);
    if (dir === 'right') this.turn(1);
  }

  onBack(): void {
    this.app.setScene(this.cfg.back(this.app));
  }
}
