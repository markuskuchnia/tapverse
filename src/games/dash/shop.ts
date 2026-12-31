/** Street Dash shop: runners, drones, pets and extras (hoverboard) in tabs, plus the quest list. */
import { Particles, rand } from '../../core/particles';
import type { AppContext, Scene } from '../../core/scene';
import type { GameSave } from '../../core/storage';
import {
  THEME,
  W,
  backButton,
  clickButtons,
  coinTextColor,
  drawButton,
  drawCircle,
  drawCoin,
  drawCoinCounter,
  drawMenuBackground,
  drawText,
  fillRoundRect,
  roundRect,
  type Button,
} from '../../core/ui';
import { abilityInfo } from './abilities';
import { BOARD_SKINS, drawBoardSkin, ownsBoardSkin, pickedBoardSkin, sideProjector, type BoardSkin } from './boards';
import { POWER_COLORS } from './draw';
import { DRONES, drawDrone } from './drones';
import { HOVERBOARD, ownsHoverboard, type ExtraDef } from './extras';
import { DashHubScene } from './hub';
import { PETS, drawPet } from './pets';
import { QUESTS, checkQuests, findQuest, questDone, questProgress, questRewards, questValue } from './quests';
import { RUNNERS, drawRunner, findRunner } from './runners';

export type ShopTab = 'runner' | 'drone' | 'pet' | 'extra' | 'quests';
type ItemTab = Exclude<ShopTab, 'quests' | 'extra'>;

const TABS: Array<{ id: ShopTab; label: string; color: string }> = [
  { id: 'runner', label: 'Läufer', color: '#4dd8ff' },
  { id: 'drone', label: 'Drohnen', color: '#ff8a7a' },
  { id: 'pet', label: 'Haustiere', color: '#7cff4d' },
  { id: 'extra', label: 'Extras', color: '#3df5ff' },
  { id: 'quests', label: 'Aufgaben', color: '#ffc21a' },
];

/** Coin amounts with dots between the thousands: 1.000.000 */
export function formatCoins(n: number): string {
  return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Buys an extra (once). */
export function buyExtra(save: GameSave, extra: ExtraDef): 'owned' | 'bought' | 'poor' {
  if (save.owned.includes(extra.owned)) return 'owned';
  if (save.coins < extra.price) return 'poor';
  save.coins -= extra.price;
  save.owned.push(extra.owned);
  return 'bought';
}

/** Picks a hoverboard skin, or buys it (only after the hoverboard itself). */
export function chooseBoardSkin(save: GameSave, skin: BoardSkin): 'selected' | 'bought' | 'poor' | 'needBoard' {
  if (!ownsHoverboard(save)) return 'needBoard';
  if (!ownsBoardSkin(save, skin)) {
    if (save.coins < skin.price) return 'poor';
    save.coins -= skin.price;
    save.owned.push(skin.owned);
    save.picks.board = skin.id;
    return 'bought';
  }
  save.picks.board = skin.id;
  return 'selected';
}

/** One thing that can be bought or unlocked. */
export interface DashItem {
  /** Id inside its category. */
  id: string;
  /** Id in save.owned ('mila', 'drone:owl', 'pet:fox'). */
  owned: string;
  name: string;
  price: number;
  quest?: string;
}

export function shopItems(tab: ItemTab): DashItem[] {
  switch (tab) {
    case 'runner':
      return RUNNERS.map((r) => ({ id: r.id, owned: r.id, name: r.name, price: r.price, quest: r.quest }));
    case 'drone':
      return DRONES.map((d) => ({ id: d.id, owned: `drone:${d.id}`, name: d.name, price: d.price, quest: d.quest }));
    case 'pet':
      return PETS.map((p) => ({ id: p.id, owned: `pet:${p.id}`, name: p.name, price: p.price, quest: p.quest }));
  }
}

/** Free items without a quest (the classic runner and drone, no pet) are always owned. */
export function isOwned(save: GameSave, item: DashItem): boolean {
  return (item.price === 0 && !item.quest) || save.owned.includes(item.owned);
}

export function selectedId(save: GameSave, tab: ItemTab): string {
  if (tab === 'runner') return save.selected;
  if (tab === 'drone') return save.picks.drone ?? 'classic';
  return save.picks.pet ?? 'none';
}

export function selectItem(save: GameSave, tab: ItemTab, id: string): void {
  if (tab === 'runner') save.selected = id;
  else save.picks[tab] = id;
}

export type BuyResult = 'selected' | 'bought' | 'quest' | 'poor';

/** Select an owned item or buy it. Quest items cannot be bought. */
export function chooseItem(save: GameSave, tab: ItemTab, item: DashItem): BuyResult {
  if (isOwned(save, item)) {
    selectItem(save, tab, item.id);
    return 'selected';
  }
  if (item.quest) return 'quest';
  if (save.coins < item.price) return 'poor';
  save.coins -= item.price;
  save.owned.push(item.owned);
  selectItem(save, tab, item.id);
  return 'bought';
}

const COLS = 2;
const ROWS = 3;
const PER_PAGE = COLS * ROWS;
const CARD_W = 196;
const CARD_H = 166;
const GAP = 12;
const TOP = 160;
const QUESTS_PER_PAGE = 7;
/** Extras tab: the hoverboard and 4 skins on the first page, 6 skins on each further page. */
const SKINS_FIRST = 4;
/** First page of the runner tab with a hero runner. */
const HERO_PAGE = Math.floor(RUNNERS.findIndex((r) => r.hero) / PER_PAGE);

export class DashShopScene implements Scene {
  private readonly app: AppContext;
  private tab: ShopTab;
  private page = 0;
  private t = 0;
  private shake: { id: string; age: number } | null = null;
  private message: { text: string; age: number } | null = null;
  private readonly particles = new Particles();

  constructor(app: AppContext, tab: ShopTab = 'runner') {
    this.app = app;
    this.tab = tab;
    // old saves: quests that are already reached unlock their rewards now
    const done = checkQuests(app.save.dash);
    if (done.length > 0) {
      app.persist();
      this.message = { text: `✅ ${done.length === 1 ? 'Aufgabe' : `${done.length} Aufgaben`} geschafft!`, age: 0 };
    }
    this.openTab(tab);
  }

  private openTab(tab: ShopTab): void {
    this.tab = tab;
    if (tab === 'quests') {
      const firstOpen = QUESTS.findIndex((q) => !questDone(this.app.save.dash, q.id));
      this.page = Math.max(0, Math.floor(Math.max(0, firstOpen) / QUESTS_PER_PAGE));
      return;
    }
    if (tab === 'extra') {
      // open on the page of the picked skin
      const index = BOARD_SKINS.indexOf(pickedBoardSkin(this.app.save.dash));
      this.page = index < SKINS_FIRST ? 0 : 1 + Math.floor((index - SKINS_FIRST) / PER_PAGE);
      return;
    }
    const index = shopItems(tab).findIndex((i) => i.id === selectedId(this.app.save.dash, tab));
    this.page = Math.max(0, Math.floor(index / PER_PAGE));
  }

  private get pages(): number {
    if (this.tab === 'quests') return Math.ceil(QUESTS.length / QUESTS_PER_PAGE);
    if (this.tab === 'extra') return 1 + Math.ceil((BOARD_SKINS.length - SKINS_FIRST) / PER_PAGE);
    return Math.ceil(shopItems(this.tab).length / PER_PAGE);
  }

  private chooseExtra(extra: ExtraDef, cx: number, cy: number): void {
    const save = this.app.save.dash;
    const result = buyExtra(save, extra);
    if (result === 'owned') {
      this.message = { text: `✓ ${extra.name} gehört dir schon`, age: 0 };
      return;
    }
    if (result === 'poor') {
      this.shake = { id: extra.id, age: 0 };
      this.message = { text: `Dir fehlen noch ${formatCoins(extra.price - save.coins)} Münzen`, age: 0 };
      this.app.audio.sfx('denied');
      return;
    }
    this.message = { text: `🎉 ${extra.name} gehört jetzt dir!`, age: 0 };
    this.app.audio.sfx('buy');
    this.confetti(cx, cy);
    this.app.persist();
  }

  private chooseSkin(skin: BoardSkin, cx: number, cy: number): void {
    const save = this.app.save.dash;
    const result = chooseBoardSkin(save, skin);
    switch (result) {
      case 'needBoard':
        this.shake = { id: `board:${skin.id}`, age: 0 };
        this.message = { text: 'Kauf zuerst das Hoverboard!', age: 0 };
        this.app.audio.sfx('denied');
        return;
      case 'poor':
        this.shake = { id: `board:${skin.id}`, age: 0 };
        this.message = { text: `Dir fehlen noch ${formatCoins(skin.price - save.coins)} Münzen`, age: 0 };
        this.app.audio.sfx('denied');
        return;
      case 'bought':
        this.message = { text: `🎉 ${skin.name} gehört jetzt dir!`, age: 0 };
        this.app.audio.sfx('buy');
        this.confetti(cx, cy);
        break;
      case 'selected':
        this.message = { text: `🛹 ${skin.name} gewählt`, age: 0 };
        break;
    }
    this.app.persist();
  }

  private confetti(cx: number, cy: number): void {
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
  }

  private choose(item: DashItem, cx: number, cy: number): void {
    if (this.tab === 'quests' || this.tab === 'extra') return;
    const save = this.app.save.dash;
    const result = chooseItem(save, this.tab, item);
    const info = this.tab === 'runner' ? abilityInfo(item.id) : null;
    switch (result) {
      case 'selected':
        if (info) this.message = { text: `★ ${info.text}`, age: 0 };
        break;
      case 'bought':
        this.message = { text: `🎉 ${item.name} gehört jetzt dir!`, age: 0 };
        this.app.audio.sfx('buy');
        this.confetti(cx, cy);
        break;
      case 'quest': {
        const q = findQuest(item.quest ?? '');
        this.shake = { id: item.id, age: 0 };
        this.message = { text: `🔒 Aufgabe: ${q?.text ?? '?'}`, age: 0 };
        this.app.audio.sfx('denied');
        return;
      }
      case 'poor':
        this.shake = { id: item.id, age: 0 };
        this.message = { text: info ? `★ ${info.text}` : `Dir fehlen noch ${formatCoins(item.price - save.coins)} Münzen`, age: 0 };
        this.app.audio.sfx('denied');
        return;
    }
    this.app.persist();
  }

  private buttons(): Button[] {
    const list: Button[] = [backButton(() => this.onBack())];
    const tw = (W - 32 - (TABS.length - 1) * 6) / TABS.length;
    TABS.forEach((tab, i) => {
      const x = 16 + i * (tw + 6);
      list.push({
        x,
        y: 96,
        w: tw,
        h: 46,
        label: tab.label,
        onClick: () => this.openTab(tab.id),
        draw: (ctx) => {
          const on = this.tab === tab.id;
          fillRoundRect(ctx, x, 96, tw, 46, 14, on ? tab.color : 'rgba(255,255,255,0.1)');
          drawText(ctx, tab.label, x + tw / 2, 120, { size: tab.label.length > 8 ? 13 : tab.label.length > 6 ? 14 : 16, weight: 900, color: on ? '#0b1a2a' : '#ffffff' });
          if (tab.id === 'quests') {
            const ready = QUESTS.filter((q) => questDone(this.app.save.dash, q.id)).length;
            drawText(ctx, `${ready}/${QUESTS.length}`, x + tw / 2, 152, { size: 11, weight: 800, color: THEME.textSoft });
          }
          if (tab.id === 'runner' || tab.id === 'extra') {
            // new things inside
            fillRoundRect(ctx, x + tw - 30, 89, 34, 16, 8, '#ff3d7f');
            drawText(ctx, 'NEU', x + tw - 13, 97.5, { size: 10, weight: 900, color: '#ffffff' });
          }
        },
      });
    });
    if (this.tab === 'extra') {
      const left = (W - (COLS * CARD_W + GAP)) / 2;
      let skins: readonly BoardSkin[];
      let top = TOP;
      if (this.page === 0) {
        const x = left;
        const y = TOP;
        list.push({ x, y, w: W - 2 * left, h: CARD_H, label: HOVERBOARD.name, onClick: () => this.chooseExtra(HOVERBOARD, W / 2, y + 80), draw: (ctx) => this.drawExtra(ctx, HOVERBOARD, x, y) });
        skins = BOARD_SKINS.slice(0, SKINS_FIRST);
        top = TOP + CARD_H + GAP;
      } else {
        const from = SKINS_FIRST + (this.page - 1) * PER_PAGE;
        skins = BOARD_SKINS.slice(from, from + PER_PAGE);
      }
      skins.forEach((skin, i) => {
        const x = left + (i % COLS) * (CARD_W + GAP);
        const y = top + Math.floor(i / COLS) * (CARD_H + GAP);
        list.push({ x, y, w: CARD_W, h: CARD_H, label: skin.name, onClick: () => this.chooseSkin(skin, x + CARD_W / 2, y + 60), draw: (ctx) => this.drawSkinCard(ctx, skin, x, y) });
      });
    } else if (this.tab !== 'quests') {
      const tab = this.tab;
      const items = shopItems(tab).slice(this.page * PER_PAGE, this.page * PER_PAGE + PER_PAGE);
      const left = (W - (COLS * CARD_W + GAP)) / 2;
      items.forEach((item, i) => {
        const x = left + (i % COLS) * (CARD_W + GAP);
        const y = TOP + Math.floor(i / COLS) * (CARD_H + GAP);
        list.push({
          x,
          y,
          w: CARD_W,
          h: CARD_H,
          label: item.name,
          onClick: () => this.choose(item, x + CARD_W / 2, y + 60),
          draw: (ctx) => this.drawCard(ctx, tab, item, x, y),
        });
      });
    }
    if (this.pages > 1) {
      list.push(
        { x: 40, y: 706, w: 60, h: 48, label: '◀', size: 22, color: '#ffffff', onClick: () => this.turn(-1) },
        { x: W - 100, y: 706, w: 60, h: 48, label: '▶', size: 22, color: '#ffffff', onClick: () => this.turn(1) },
      );
    }
    if (this.tab === 'runner') {
      // the hero runners are on the last pages: one tap brings you there
      const onHeroes = this.page >= HERO_PAGE;
      list.push({
        x: 112,
        y: 688,
        w: W - 224,
        h: 30,
        label: 'Helden',
        onClick: () => {
          this.page = onHeroes ? 0 : HERO_PAGE;
        },
        draw: (ctx) => {
          const pulse = onHeroes ? 0 : 0.5 + 0.5 * Math.sin(this.t * 5);
          fillRoundRect(ctx, 112, 688, W - 224, 30, 15, onHeroes ? 'rgba(255,255,255,0.12)' : `rgba(255,61,127,${0.75 + pulse * 0.25})`);
          drawText(ctx, onHeroes ? '◀ zurück zum Anfang' : '★ NEU: Helden mit Superkraft', W / 2, 703.5, { size: 13, weight: 900, color: '#ffffff' });
        },
      });
    }
    return list;
  }

  private turn(delta: number): void {
    this.page = (this.page + delta + this.pages) % this.pages;
  }

  private drawPreview(ctx: CanvasRenderingContext2D, tab: ItemTab, id: string, cx: number, cy: number, active: boolean): void {
    const t = this.t;
    if (tab === 'runner') {
      if (findRunner(id).hero) drawRunner(ctx, id, cx, cy + 34, 74, { phase: t * (active ? 11 : 4), pose: active ? 'run' : 'idle', facing: 'front', t });
      else drawRunner(ctx, id, cx, cy + 44, 86, { phase: active ? t * 11 : 0, pose: active ? 'run' : 'idle', facing: 'front', t });
    } else if (tab === 'drone') {
      drawDrone(ctx, id, cx, cy - 2, 62, { facing: 'front', t, alert: false, grab: 0, tilt: Math.sin(t * 1.3) * 0.08, pitch: 0 });
    } else {
      const pet = PETS.find((p) => p.id === id);
      if (!pet || pet.id === 'none') {
        drawCircle(ctx, cx, cy + 6, 30, 'rgba(255,255,255,0.08)');
        drawText(ctx, '—', cx, cy + 8, { size: 40, weight: 900, color: 'rgba(255,255,255,0.5)' });
        return;
      }
      const size = pet.fly ? 78 : Math.min(118, 62 / pet.height);
      drawPet(ctx, id, cx, cy + 42, size, { facing: 'front', pose: active ? 'run' : 'idle', phase: active ? t * 10 : t * 2, t });
    }
  }

  private drawCard(ctx: CanvasRenderingContext2D, tab: ItemTab, item: DashItem, x0: number, y: number): void {
    const save = this.app.save.dash;
    const selected = selectedId(save, tab) === item.id;
    const owned = isOwned(save, item);
    let x = x0;
    if (this.shake?.id === item.id) x += Math.sin(this.shake.age * 60) * 8 * (1 - this.shake.age / 0.4);

    fillRoundRect(ctx, x, y + 5, CARD_W, CARD_H, 22, 'rgba(0,0,0,0.3)');
    const g = ctx.createLinearGradient(0, y, 0, y + CARD_H);
    g.addColorStop(0, selected ? 'rgba(255,214,90,0.32)' : 'rgba(255,255,255,0.14)');
    g.addColorStop(1, selected ? 'rgba(255,170,40,0.14)' : 'rgba(255,255,255,0.05)');
    fillRoundRect(ctx, x, y, CARD_W, CARD_H, 22, g);
    ctx.strokeStyle = selected ? '#ffcc33' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = selected ? 3 : 1.5;
    roundRect(ctx, x, y, CARD_W, CARD_H, 22);
    ctx.stroke();

    ctx.save();
    roundRect(ctx, x + 2, y + 2, CARD_W - 4, CARD_H - 4, 20);
    ctx.clip();
    if (!owned) ctx.globalAlpha = 0.72;
    this.drawPreview(ctx, tab, item.id, x + CARD_W / 2, y + 56, selected);
    ctx.restore();

    const info = tab === 'runner' ? abilityInfo(item.id) : null;
    if (info) {
      drawText(ctx, item.name, x + CARD_W / 2, y + 102, { size: item.name.length > 12 ? 15 : 18 });
      drawText(ctx, info.lines[0], x + CARD_W / 2, y + 120, { size: 11.5, weight: 800, color: info.color });
      drawText(ctx, info.lines[1], x + CARD_W / 2, y + 134, { size: 11.5, weight: 800, color: info.color });
      if (!owned) {
        fillRoundRect(ctx, x + 10, y + 10, 40, 20, 10, '#ff3d7f');
        drawText(ctx, 'NEU', x + 30, y + 20.5, { size: 12, weight: 900, color: '#ffffff' });
      } else {
        drawText(ctx, '★', x + 22, y + 22, { size: 18, color: info.color });
      }
    } else {
      drawText(ctx, item.name, x + CARD_W / 2, y + 116, { size: item.name.length > 12 ? 15 : 19 });
    }
    const sy = info ? y + 153 : y + 143;
    if (selected) {
      drawText(ctx, '✓ Gewählt', x + CARD_W / 2, sy, { size: 16, color: '#7cffb2' });
    } else if (owned) {
      drawText(ctx, 'Wählen', x + CARD_W / 2, sy, { size: 16, color: THEME.textSoft });
    } else if (item.quest) {
      const q = findQuest(item.quest);
      if (q) {
        drawText(ctx, q.text, x + CARD_W / 2, sy - 7, { size: q.text.length > 26 ? 10 : 11, weight: 800, color: '#ffe27a' });
        const p = questProgress(save, q);
        fillRoundRect(ctx, x + 18, sy + 3, CARD_W - 36, 9, 4.5, 'rgba(0,0,0,0.4)');
        if (p > 0) fillRoundRect(ctx, x + 18, sy + 3, Math.max(9, (CARD_W - 36) * p), 9, 4.5, '#ffc21a');
      }
      drawText(ctx, '🎯', x + CARD_W - 22, y + 22, { size: 16 });
    } else {
      const affordable = save.coins >= item.price;
      const text = formatCoins(item.price);
      const w = 18 + text.length * 9;
      drawCoin(ctx, x + CARD_W / 2 - w / 2 + 2, sy, 9, 0, 'silver');
      drawText(ctx, text, x + CARD_W / 2 - w / 2 + 16, sy + 1, {
        size: 17,
        align: 'left',
        color: affordable ? coinTextColor('silver') : '#ff8a8a',
      });
      drawText(ctx, '🔒', x + CARD_W - 22, y + 22, { size: 16 });
    }
  }

  /** The hoverboard as a wide card: the runner riding the picked skin, what it does, price or "yours". */
  private drawExtra(ctx: CanvasRenderingContext2D, extra: ExtraDef, x0: number, y: number): void {
    const save = this.app.save.dash;
    const owned = save.owned.includes(extra.owned);
    const w = W - 2 * ((W - (COLS * CARD_W + GAP)) / 2);
    const h = CARD_H;
    let x = x0;
    if (this.shake?.id === extra.id) x += Math.sin(this.shake.age * 60) * 8 * (1 - this.shake.age / 0.4);
    fillRoundRect(ctx, x, y + 5, w, h, 22, 'rgba(0,0,0,0.3)');
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, owned ? 'rgba(61,245,255,0.26)' : 'rgba(255,255,255,0.14)');
    g.addColorStop(1, owned ? 'rgba(61,245,255,0.08)' : 'rgba(255,255,255,0.05)');
    fillRoundRect(ctx, x, y, w, h, 22, g);
    ctx.strokeStyle = owned ? POWER_COLORS.hover : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = owned ? 3 : 1.5;
    roundRect(ctx, x, y, w, h, 22);
    ctx.stroke();
    // the selected runner riding the picked skin
    const skin = pickedBoardSkin(save);
    const cx = x + 82;
    const bob = Math.sin(this.t * 3) * 4;
    ctx.save();
    roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 20);
    ctx.clip();
    drawBoardSkin(ctx, skin.id, sideProjector(cx, y + 128 + bob, 62), { t: this.t, fading: false });
    drawRunner(ctx, save.selected, cx, y + 128 + bob, 84, { phase: 0, pose: 'board', facing: 'front', t: this.t });
    ctx.restore();
    const tx = x + 165 + (w - 165) / 2;
    drawText(ctx, extra.name, tx, y + 28, { size: 24, weight: 900 });
    drawText(ctx, this.app.isTouch ? 'Im Lauf doppelt tippen' : 'Im Lauf Taste H drücken', tx, y + 56, { size: 13, weight: 800, color: '#9fe8ff' });
    drawText(ctx, '30 s fahren, fängt einen', tx, y + 76, { size: 13, weight: 700, color: THEME.textSoft });
    drawText(ctx, 'Zusammenstoß ab · 1× pro Lauf', tx, y + 94, { size: 13, weight: 700, color: THEME.textSoft });
    drawText(ctx, owned ? `Skin: ${skin.name}` : 'Danach: coole Board-Skins!', tx, y + 116, { size: 13, weight: 800, color: skin.color });
    const sy = y + 145;
    if (owned) {
      drawText(ctx, '✓ Gekauft', tx, sy, { size: 18, color: '#7cffb2' });
    } else {
      const affordable = save.coins >= extra.price;
      const text = formatCoins(extra.price);
      const tw = 20 + text.length * 10;
      drawCoin(ctx, tx - tw / 2 + 2, sy, 10, 0, 'silver');
      drawText(ctx, text, tx - tw / 2 + 18, sy + 1, { size: 19, align: 'left', color: affordable ? coinTextColor('silver') : '#ff8a8a' });
      drawText(ctx, '🔒', x + w - 24, y + 24, { size: 16 });
    }
  }

  /** One hoverboard skin: the board (with the runner on it), name, price or "picked". */
  private drawSkinCard(ctx: CanvasRenderingContext2D, skin: BoardSkin, x0: number, y: number): void {
    const save = this.app.save.dash;
    const hasBoard = ownsHoverboard(save);
    const owned = ownsBoardSkin(save, skin);
    const selected = hasBoard && pickedBoardSkin(save).id === skin.id;
    let x = x0;
    if (this.shake?.id === `board:${skin.id}`) x += Math.sin(this.shake.age * 60) * 8 * (1 - this.shake.age / 0.4);
    fillRoundRect(ctx, x, y + 5, CARD_W, CARD_H, 22, 'rgba(0,0,0,0.3)');
    const g = ctx.createLinearGradient(0, y, 0, y + CARD_H);
    g.addColorStop(0, selected ? 'rgba(255,214,90,0.32)' : 'rgba(255,255,255,0.14)');
    g.addColorStop(1, selected ? 'rgba(255,170,40,0.14)' : 'rgba(255,255,255,0.05)');
    fillRoundRect(ctx, x, y, CARD_W, CARD_H, 22, g);
    ctx.strokeStyle = selected ? '#ffcc33' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = selected ? 3 : 1.5;
    roundRect(ctx, x, y, CARD_W, CARD_H, 22);
    ctx.stroke();
    ctx.save();
    roundRect(ctx, x + 2, y + 2, CARD_W - 4, CARD_H - 4, 20);
    ctx.clip();
    if (!owned || !hasBoard) ctx.globalAlpha = 0.8;
    const cx = x + CARD_W / 2 - 6;
    const cy = y + 74 + Math.sin(this.t * 3 + x) * 3;
    drawBoardSkin(ctx, skin.id, sideProjector(cx, cy, 50), { t: this.t, fading: false });
    drawRunner(ctx, save.selected, cx, cy, 58, { phase: 0, pose: 'board', facing: 'front', t: this.t });
    ctx.restore();
    drawText(ctx, skin.name, x + CARD_W / 2, y + 112, { size: skin.name.length > 13 ? 14 : 17 });
    drawText(ctx, skin.text, x + CARD_W / 2, y + 130, { size: 11.5, weight: 800, color: skin.color });
    const sy = y + 151;
    if (selected) drawText(ctx, '✓ Gewählt', x + CARD_W / 2, sy, { size: 15, color: '#7cffb2' });
    else if (owned && hasBoard) drawText(ctx, 'Wählen', x + CARD_W / 2, sy, { size: 15, color: THEME.textSoft });
    else if (!hasBoard) drawText(ctx, '🔒 Erst Hoverboard kaufen', x + CARD_W / 2, sy, { size: 12, weight: 800, color: '#ffb4a8' });
    else {
      const affordable = save.coins >= skin.price;
      const text = formatCoins(skin.price);
      const w = 18 + text.length * 9;
      drawCoin(ctx, x + CARD_W / 2 - w / 2 + 2, sy, 9, 0, 'silver');
      drawText(ctx, text, x + CARD_W / 2 - w / 2 + 16, sy + 1, { size: 16, align: 'left', color: affordable ? coinTextColor('silver') : '#ff8a8a' });
    }
    if (!owned) drawText(ctx, '🔒', x + CARD_W - 22, y + 22, { size: 15 });
  }

  private drawQuests(ctx: CanvasRenderingContext2D): void {
    const save = this.app.save.dash;
    const list = QUESTS.slice(this.page * QUESTS_PER_PAGE, this.page * QUESTS_PER_PAGE + QUESTS_PER_PAGE);
    const rowH = 74;
    list.forEach((q, i) => {
      const y = 166 + i * (rowH + 4);
      const done = questDone(save, q.id);
      fillRoundRect(ctx, 22, y, W - 44, rowH, 16, done ? 'rgba(124,255,178,0.16)' : 'rgba(255,255,255,0.1)');
      drawText(ctx, done ? '✅' : '🎯', 46, y + 24, { size: 20 });
      drawText(ctx, q.text, 68, y + 22, { size: 15, weight: 800, align: 'left', color: done ? '#7cffb2' : '#ffffff' });
      const rewards = questRewards(q.id);
      const reward = rewards.length > 0 ? `${rewards[0].kind} ${rewards[0].name} + ${q.coins} Münzen` : `${q.coins} Münzen`;
      drawText(ctx, `Belohnung: ${reward}`, 68, y + 44, { size: 12, weight: 700, align: 'left', color: '#ffe27a' });
      // progress bar
      const p = questProgress(save, q);
      const bx = 68;
      const bw = W - 44 - (bx - 22) - 16;
      fillRoundRect(ctx, bx, y + 54, bw, 10, 5, 'rgba(0,0,0,0.4)');
      if (p > 0) fillRoundRect(ctx, bx, y + 54, Math.max(10, bw * p), 10, 5, done ? '#7cffb2' : '#ffc21a');
      const value = Math.min(q.target, Math.floor(questValue(save, q)));
      drawText(ctx, done ? 'Geschafft!' : `${value} / ${q.target}`, W - 38, y + 22, {
        size: 12,
        weight: 800,
        align: 'right',
        color: THEME.textSoft,
      });
    });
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
      if (this.message.age > 2.6) this.message = null;
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    drawText(ctx, 'Shop', W / 2, 52, { size: 36, weight: 900, outline: THEME.ink, outlineWidth: 8 });
    drawCoinCounter(ctx, this.app.save.dash.coins, W - 16, 44, 'silver', formatCoins);
    if (this.tab === 'quests') this.drawQuests(ctx);
    for (const b of this.buttons()) drawButton(ctx, b);
    if (this.pages > 1) {
      const dotsY = this.tab === 'runner' ? 738 : 730;
      for (let i = 0; i < this.pages; i++) {
        const x = W / 2 + (i - (this.pages - 1) / 2) * 20;
        drawCircle(ctx, x, dotsY, i === this.page ? 6 : 4.5, i === this.page ? '#ffffff' : 'rgba(255,255,255,0.35)');
      }
    }
    this.particles.render(ctx);
    if (this.message) {
      drawText(ctx, this.message.text, W / 2, 778, {
        size: this.message.text.length > 34 ? 15 : 18,
        outline: 'rgba(0,0,0,0.5)',
        alpha: 1 - Math.max(0, this.message.age - 2.1) / 0.5,
      });
    } else {
      const hint =
        this.tab === 'quests'
          ? 'Aufgaben schalten besondere Figuren frei'
          : this.tab === 'extra'
            ? this.page === 0
              ? 'Mehr Board-Skins auf der nächsten Seite ▶'
              : 'Skins sehen anders aus, fahren gleich'
            : 'Silbermünzen sammelst du in Street Dash';
      drawText(ctx, hint, W / 2, 778, { size: 15, weight: 700, color: 'rgba(255,255,255,0.6)' });
    }
  }

  onPointerDown(x: number, y: number): void {
    clickButtons(this.buttons(), x, y, this.app.audio);
  }

  onBack(): void {
    this.app.setScene(new DashHubScene(this.app));
  }
}

export function dashShop(app: AppContext, tab: ShopTab = 'runner'): DashShopScene {
  return new DashShopScene(app, tab);
}
