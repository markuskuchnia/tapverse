import type { AppContext, Scene } from '../core/scene';
import type { GameId, SaveData } from '../core/storage';
import { hash } from '../core/math';
import { H, W, clickButtons, drawButton, drawCoin, fillRoundRect, roundRect, type Button } from '../core/ui';
import { GAMES } from '../games/registry';
import type { GameCard } from '../games/types';

/**
 * Secret cheat menu, opened by an invisible button on the last "E" of the logo on the home screen
 * or on the "T" of the logo on the first screen (device select).
 * Step 1: pick a game. Step 2: type a coin amount. Step 3: type the cheat code.
 * The right code sets that game's coins to the amount. Everything has a hacker look.
 */
export const CHEAT_CODE = '54321';
/** Largest amount that can be typed (9 digits). */
export const CHEAT_MAX_DIGITS = 9;

/**
 * Where the invisible button sits on the home screen: on the last "E" of the TAPVERSE logo
 * (the letter spans about x 313..343, y 34..70), with some room around it for a finger.
 */
export const CHEAT_HOTSPOT = { x: 300, y: 18, w: 60, h: 70 } as const;

/**
 * The same invisible button on the very first screen ("Wie spielst du?"): on the "T" of the big
 * TAPVERSE logo (the letter spans about x 56..97, y 177..223), with some room for a finger.
 */
export const CHEAT_HOTSPOT_START = { x: 42, y: 160, w: 70, h: 82 } as const;

/** Is the point inside the hotspot? */
export function inHotspot(h: { x: number; y: number; w: number; h: number }, x: number, y: number): boolean {
  return x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h;
}

type Step = 'game' | 'amount' | 'code' | 'done';

const GREEN = '#39ff6a';
const GREEN_DIM = 'rgba(57,255,106,0.35)';
const RED = '#ff3b5c';
const MATRIX = '01ABCDEF#$%&<>/\\=+*';

function mono(size: number, weight = 700): string {
  return `${weight} ${size}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
}

function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size: number,
  color = GREEN,
  align: CanvasTextAlign = 'center',
): void {
  ctx.save();
  ctx.font = mono(size);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
  ctx.restore();
}

/** Black screen with falling green characters, scanlines and a dark vignette. */
export function drawHackerBackground(ctx: CanvasRenderingContext2D, t: number): void {
  ctx.fillStyle = '#020805';
  ctx.fillRect(0, 0, W, H);
  const col = 18;
  ctx.font = mono(15, 700);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let c = 0; c < W / col; c++) {
    const speed = 60 + hash(c * 3.1) * 140;
    const len = 8 + Math.floor(hash(c * 7.3) * 18);
    const head = ((t * speed + hash(c * 1.7) * 1400) % (H + len * col)) - len * col * 0.2;
    for (let i = 0; i < len; i++) {
      const y = head - i * col;
      if (y < -col || y > H + col) continue;
      const k = i / len;
      const ch = MATRIX[Math.floor(hash(c * 13.1 + i * 5.7 + Math.floor(t * 8 + i) * 0.37) * MATRIX.length)];
      ctx.fillStyle = i === 0 ? 'rgba(210,255,220,0.95)' : `rgba(57,255,106,${0.55 * (1 - k)})`;
      ctx.fillText(ch, c * col + col / 2, y);
    }
  }
  // scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 2);
  // vignette
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.75)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

/** Sets a game's own coins. */
export function setGameCoins(save: SaveData, id: GameId, coins: number): void {
  const n = Math.max(0, Math.floor(coins));
  if (id === 'stack') save.stackCoins = n;
  else if (id === 'pilot') save.pilotCoins = n;
  else save[id].coins = n;
}

function formatNumber(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** A terminal-style button: dark box, green frame, glowing label. */
function hackButton(ctx: CanvasRenderingContext2D, b: Button, color = GREEN): void {
  fillRoundRect(ctx, b.x, b.y, b.w, b.h, 8, 'rgba(0,20,8,0.85)');
  ctx.save();
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.lineWidth = 2;
  roundRect(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 8);
  ctx.stroke();
  ctx.restore();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size ?? 26, color);
}

export class CheatScene implements Scene {
  readonly isMenu = true;
  private readonly app: AppContext;
  private readonly onExit: () => void;
  private t = 0;
  private step: Step = 'game';
  private game: GameCard | null = null;
  private amount = '';
  private code = '';
  private wrongFor = 0;

  constructor(app: AppContext, onExit: () => void) {
    this.app = app;
    this.onExit = onExit;
  }

  /** The current step, for tests. */
  get currentStep(): Step {
    return this.step;
  }

  private pickGame(g: GameCard): void {
    this.game = g;
    this.amount = '';
    this.step = 'amount';
  }

  private get field(): string {
    return this.step === 'code' ? this.code : this.amount;
  }

  private set field(v: string) {
    if (this.step === 'code') this.code = v;
    else this.amount = v;
  }

  /** Types one digit into the current field. */
  digit(d: string): void {
    if (this.step !== 'amount' && this.step !== 'code') return;
    const max = this.step === 'code' ? 12 : CHEAT_MAX_DIGITS;
    if (this.field.length >= max) return;
    if (this.step === 'amount' && this.field === '0') this.field = '';
    this.field += d;
    this.wrongFor = 0;
  }

  erase(): void {
    if (this.step !== 'amount' && this.step !== 'code') return;
    this.field = this.field.slice(0, -1);
  }

  confirm(): void {
    if (this.step === 'amount') {
      if (this.amount === '') return;
      this.code = '';
      this.step = 'code';
    } else if (this.step === 'code') {
      if (this.code === CHEAT_CODE && this.game) {
        setGameCoins(this.app.save, this.game.id, Number(this.amount));
        this.app.persist();
        this.app.audio.sfx('buy');
        this.step = 'done';
        this.t = 0;
      } else {
        this.app.audio.sfx('denied');
        this.code = '';
        this.wrongFor = 1.6;
      }
    } else if (this.step === 'done') {
      this.onExit();
    }
  }

  private buttons(): Button[] {
    const back: Button = {
      x: 16,
      y: 18,
      w: 52,
      h: 52,
      label: '✕',
      size: 24,
      onClick: () => this.onBack(),
      draw: (ctx, b) => hackButton(ctx, b),
    };
    if (this.step === 'game') {
      return [
        back,
        ...GAMES.map((g, i) => ({
          x: 40,
          y: 150 + i * 62,
          w: 370,
          h: 52,
          label: g.title,
          onClick: () => this.pickGame(g),
          draw: (ctx: CanvasRenderingContext2D, b: Button) => {
            hackButton(ctx, { ...b, label: '' });
            text(ctx, `> ${g.title}`, b.x + 18, b.y + b.h / 2 + 1, 19, GREEN, 'left');
            const coins = formatNumber(g.coins(this.app.save));
            text(ctx, coins, b.x + b.w - 18, b.y + b.h / 2 + 1, 16, GREEN_DIM.replace('0.35', '0.9'), 'right');
            ctx.save();
            ctx.font = mono(16);
            const w = ctx.measureText(coins).width;
            ctx.restore();
            drawCoin(ctx, b.x + b.w - 30 - w, b.y + b.h / 2, 8, 0, g.coinKind);
          },
        })),
      ];
    }
    if (this.step === 'done') {
      return [
        back,
        {
          x: 95,
          y: 560,
          w: 260,
          h: 64,
          label: 'FERTIG',
          onClick: () => this.onExit(),
          draw: (ctx, b) => hackButton(ctx, b),
        },
      ];
    }
    // keypad: 1-9, erase, 0, OK
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'];
    const kw = 104;
    const kh = 70;
    const gap = 14;
    const left = (W - 3 * kw - 2 * gap) / 2;
    const top = 372;
    return [
      back,
      ...keys.map((k, i) => ({
        x: left + (i % 3) * (kw + gap),
        y: top + Math.floor(i / 3) * (kh + gap),
        w: kw,
        h: kh,
        label: k,
        size: k === 'OK' ? 26 : 30,
        onClick: () => {
          if (k === '⌫') this.erase();
          else if (k === 'OK') this.confirm();
          else this.digit(k);
        },
        draw: (ctx: CanvasRenderingContext2D, b: Button) => hackButton(ctx, b, k === 'OK' ? '#b6ff3b' : GREEN),
      })),
    ];
  }

  update(dt: number): void {
    this.t += dt;
    this.wrongFor = Math.max(0, this.wrongFor - dt);
  }

  private header(ctx: CanvasRenderingContext2D, title: string, sub: string): void {
    const cursor = Math.floor(this.t * 2) % 2 === 0 ? '_' : ' ';
    text(ctx, `${title}${cursor}`, W / 2, 46, 22);
    text(ctx, sub, W / 2, 100, 15, 'rgba(160,255,185,0.85)');
  }

  private inputBox(ctx: CanvasRenderingContext2D, label: string, value: string, y: number): void {
    text(ctx, label, W / 2, y - 34, 16, 'rgba(160,255,185,0.9)');
    fillRoundRect(ctx, 50, y, 350, 74, 10, 'rgba(0,15,6,0.9)');
    ctx.save();
    ctx.strokeStyle = this.wrongFor > 0 ? RED : GREEN;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2;
    roundRect(ctx, 51, y + 1, 348, 72, 10);
    ctx.stroke();
    ctx.restore();
    const cursor = Math.floor(this.t * 2) % 2 === 0 ? '█' : ' ';
    text(ctx, `${value}${cursor}`, W / 2, y + 38, 34, this.wrongFor > 0 ? RED : GREEN);
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawHackerBackground(ctx, this.t);
    const g = this.game;
    if (this.step === 'game') {
      this.header(ctx, '> CHEAT_MODUS.exe', 'Wähle ein Spiel');
    } else if (this.step === 'amount' && g) {
      this.header(ctx, `> ${g.title}`, 'Wie viele Münzen willst du?');
      this.inputBox(ctx, 'MÜNZEN', this.amount === '' ? '' : formatNumber(Number(this.amount)), 200);
      drawCoin(ctx, 78, 237, 13, this.t * 2, g.coinKind);
    } else if (this.step === 'code' && g) {
      this.header(ctx, '> ZUGRIFF ANFORDERN', `${formatNumber(Number(this.amount))} Münzen für ${g.title}`);
      this.inputBox(ctx, this.wrongFor > 0 ? '!! FALSCHER CODE !!' : 'CHEATCODE EINGEBEN', '*'.repeat(this.code.length), 200);
      if (this.wrongFor > 0) text(ctx, 'ZUGRIFF VERWEIGERT', W / 2, 318, 22, RED);
    } else if (this.step === 'done' && g) {
      const pulse = 0.75 + 0.25 * Math.sin(this.t * 6);
      ctx.save();
      ctx.globalAlpha = pulse;
      text(ctx, 'ZUGRIFF GEWÄHRT', W / 2, 250, 32);
      ctx.restore();
      text(ctx, g.title, W / 2, 330, 24);
      drawCoin(ctx, W / 2, 400, 22, this.t * 3, g.coinKind);
      text(ctx, `${formatNumber(Number(this.amount))} Münzen`, W / 2, 460, 26);
    }
    for (const b of this.buttons()) drawButton(ctx, b);
  }

  onPointerDown(x: number, y: number): void {
    clickButtons(this.buttons(), x, y, this.app.audio);
  }

  onKeyCode(code: string): void {
    const m = /^(?:Digit|Numpad)([0-9])$/.exec(code);
    if (m) this.digit(m[1]);
    else if (code === 'Backspace') this.erase();
    else if (code === 'Enter' || code === 'NumpadEnter') this.confirm();
  }

  onBack(): void {
    if (this.step === 'code') this.step = 'amount';
    else if (this.step === 'amount') this.step = 'game';
    else this.onExit();
  }
}
