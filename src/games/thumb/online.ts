/** "Gegen Freund": create a game with a code, or type in the code of a friend. */
import type { AppContext, Scene } from '../../core/scene';
import {
  THEME,
  W,
  backButton,
  clickButtons,
  drawButton,
  drawGlassCard,
  drawMenuBackground,
  drawText,
  fillRoundRect,
  roundRect,
  type Button,
} from '../../core/ui';
import { P1_COLOR, P2_COLOR } from './arena';
import { GuestSession, HostSession, isValidCode, makeCode, type Closable, type HostError, type JoinError, type NetProvider, type Transport } from './net';
import { peerProvider } from './peer';
import { ThumbMatchScene } from './scene';
import { ThumbHubScene } from './hub';

let provider: NetProvider = peerProvider;

/** Tests swap in an in-memory network here. */
export function setNetProvider(p: NetProvider): void {
  provider = p;
}

type View =
  | { kind: 'menu' }
  | { kind: 'hosting'; code: string; ready: boolean }
  | { kind: 'entering'; code: string }
  | { kind: 'joining'; code: string }
  | { kind: 'error'; title: string; text: string; retry: 'host' | 'join' };

const KEYPAD_TOP = 330;
const KEY_W = 92;
const KEY_H = 66;
const KEY_GAP = 12;

export class ThumbOnlineScene implements Scene {
  private readonly app: AppContext;
  view: View = { kind: 'menu' };
  private t = 0;
  private handle: Closable | null = null;
  private tries = 0;

  constructor(app: AppContext) {
    this.app = app;
    app.audio.playMusic('thumb-menu');
  }

  // ------------------------------------------------------------------ flow

  host(): void {
    this.stop();
    const code = makeCode();
    this.view = { kind: 'hosting', code, ready: false };
    this.handle = provider.host(code, {
      onReady: () => {
        if (this.view.kind === 'hosting' && this.view.code === code) this.view = { ...this.view, ready: true };
      },
      onGuest: (t) => this.startMatch(new HostSession(t, this.app.save.thumb.selected)),
      onError: (e) => this.hostFailed(e),
    });
  }

  private hostFailed(e: HostError): void {
    if (e === 'taken' && this.tries < 5) {
      // somebody uses this code right now: take another one
      this.tries++;
      this.host();
      return;
    }
    this.stop();
    this.app.audio.sfx('denied');
    this.view = {
      kind: 'error',
      title: 'Das hat nicht geklappt',
      text: e === 'other' ? 'Dieser Browser kann leider nicht online spielen.' : 'Keine Verbindung. Bist du im Internet?',
      retry: 'host',
    };
  }

  join(code: string): void {
    this.stop();
    this.view = { kind: 'joining', code };
    this.handle = provider.join(code, {
      onConnected: (t: Transport) => this.startMatch(new GuestSession(t, this.app.save.thumb.selected)),
      onError: (e) => this.joinFailed(e),
    });
  }

  private joinFailed(e: JoinError): void {
    this.stop();
    this.app.audio.sfx('denied');
    const texts: Record<JoinError, [string, string]> = {
      'not-found': ['Code nicht gefunden', 'Stimmt der Code? Dein Freund muss das Spiel offen lassen.'],
      timeout: ['Keine Antwort', 'Das hat zu lange gedauert. Versuch es nochmal.'],
      network: ['Keine Verbindung', 'Bist du im Internet?'],
      other: ['Geht leider nicht', 'Dieser Browser kann nicht online spielen.'],
    };
    const [title, text] = texts[e];
    this.view = { kind: 'error', title, text, retry: 'join' };
  }

  private startMatch(session: HostSession | GuestSession): void {
    const closer = this.handle ?? { close: () => undefined };
    this.handle = null;
    this.app.audio.sfx('unlock');
    this.app.setScene(new ThumbMatchScene(this.app, { kind: 'online', session, closer }));
  }

  private stop(): void {
    this.handle?.close();
    this.handle = null;
  }

  private typeDigit(d: string): void {
    if (this.view.kind !== 'entering' || this.view.code.length >= 5) return;
    if (this.view.code.length === 0 && d === '0') {
      this.app.audio.sfx('denied');
      return;
    }
    this.view = { kind: 'entering', code: this.view.code + d };
  }

  // ------------------------------------------------------------------ buttons

  private buttons(): Button[] {
    const list: Button[] = [backButton(() => this.onBack())];
    const v = this.view;
    switch (v.kind) {
      case 'menu':
        list.push(
          { x: 60, y: 330, w: 330, h: 86, label: 'Spiel erstellen', sub: 'Du bekommst einen Code', size: 28, color: P1_COLOR, onClick: () => this.host() },
          {
            x: 60,
            y: 440,
            w: 330,
            h: 86,
            label: 'Code eingeben',
            sub: 'Code von deinem Freund',
            size: 28,
            color: P2_COLOR,
            onClick: () => {
              this.view = { kind: 'entering', code: '' };
            },
          },
        );
        break;
      case 'hosting':
        list.push({ x: 100, y: 640, w: 250, h: 60, label: 'Abbrechen', size: 22, color: THEME.surface, textColor: '#ffffff', onClick: () => this.cancel() });
        break;
      case 'joining':
        list.push({ x: 100, y: 560, w: 250, h: 60, label: 'Abbrechen', size: 22, color: THEME.surface, textColor: '#ffffff', onClick: () => this.cancel() });
        break;
      case 'entering': {
        const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'];
        const left = (W - (3 * KEY_W + 2 * KEY_GAP)) / 2;
        keys.forEach((k, i) => {
          const x = left + (i % 3) * (KEY_W + KEY_GAP);
          const y = KEYPAD_TOP + Math.floor(i / 3) * (KEY_H + KEY_GAP);
          const ok = k === 'OK';
          list.push({
            x,
            y,
            w: KEY_W,
            h: KEY_H,
            label: k,
            size: ok ? 24 : 30,
            color: ok ? '#7cffb2' : k === '⌫' ? '#ff9a8a' : '#eaf6ff',
            disabled: ok && !isValidCode(v.code),
            onClick: () => {
              if (ok) this.join(v.code);
              else if (k === '⌫') this.view = { kind: 'entering', code: v.code.slice(0, -1) };
              else this.typeDigit(k);
            },
          });
        });
        break;
      }
      case 'error':
        list.push(
          { x: 75, y: 470, w: 300, h: 70, label: 'Nochmal', size: 28, color: '#ffcc33', onClick: () => (v.retry === 'host' ? this.host() : (this.view = { kind: 'entering', code: '' })) },
          { x: 75, y: 556, w: 300, h: 56, label: 'Zurück', size: 22, color: THEME.surface, textColor: '#ffffff', onClick: () => this.cancel() },
        );
        break;
    }
    return list;
  }

  private cancel(): void {
    this.stop();
    this.tries = 0;
    this.view = { kind: 'menu' };
  }

  // ------------------------------------------------------------------ scene

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    drawText(ctx, 'GEGEN FREUND', W / 2, 110, { size: 40, weight: 900, outline: THEME.ink, outlineWidth: 8, glow: 'rgba(255,138,61,0.8)' });
    drawText(ctx, 'Jeder spielt auf seinem Gerät', W / 2, 150, { size: 17, color: THEME.textSoft });
    const v = this.view;
    switch (v.kind) {
      case 'menu':
        drawGlassCard(ctx, 40, 200, W - 80, 100, 22, '#ff8a3d');
        drawText(ctx, '1. Einer erstellt ein Spiel', W / 2, 232, { size: 18 });
        drawText(ctx, '2. Der andere tippt den Code ein', W / 2, 266, { size: 18 });
        break;
      case 'hosting':
        drawGlassCard(ctx, 40, 200, W - 80, 400, 26, P1_COLOR, true);
        drawText(ctx, 'Dein Code', W / 2, 250, { size: 22, color: THEME.textSoft });
        this.drawCode(ctx, v.ready ? v.code : '·····', 300, P1_COLOR);
        if (v.ready) {
          drawText(ctx, 'Sag deinem Freund diesen Code.', W / 2, 400, { size: 18 });
          drawText(ctx, 'Er wählt „Code eingeben".', W / 2, 428, { size: 18 });
          drawText(ctx, 'Warte auf deinen Freund …', W / 2, 480, { size: 20, color: '#7cffb2' });
          this.spinner(ctx, W / 2, 540);
        } else {
          drawText(ctx, 'Code wird erstellt …', W / 2, 420, { size: 20 });
          this.spinner(ctx, W / 2, 500);
        }
        break;
      case 'entering':
        drawText(ctx, 'Code von deinem Freund:', W / 2, 205, { size: 20 });
        this.drawCode(ctx, v.code.padEnd(5, '_'), 262, P2_COLOR);
        break;
      case 'joining':
        drawGlassCard(ctx, 40, 220, W - 80, 300, 26, P2_COLOR, true);
        drawText(ctx, 'Verbinde mit', W / 2, 270, { size: 22, color: THEME.textSoft });
        this.drawCode(ctx, v.code, 320, P2_COLOR);
        this.spinner(ctx, W / 2, 440);
        break;
      case 'error':
        drawGlassCard(ctx, 40, 240, W - 80, 200, 26, '#ff5d73', true);
        drawText(ctx, v.title, W / 2, 300, { size: 28, weight: 900, color: '#ff8a8a' });
        this.wrap(ctx, v.text, 350);
        break;
    }
    for (const b of this.buttons()) drawButton(ctx, b);
    drawText(ctx, '🔒 Teile den Code nur mit Freunden.', W / 2, 768, { size: 15, weight: 700, color: 'rgba(255,255,255,0.7)' });
  }

  private drawCode(ctx: CanvasRenderingContext2D, code: string, y: number, color: string): void {
    const box = 60;
    const gap = 10;
    const left = (W - (5 * box + 4 * gap)) / 2;
    for (let i = 0; i < 5; i++) {
      const x = left + i * (box + gap);
      fillRoundRect(ctx, x, y - box / 2, box, box, 14, 'rgba(0,0,0,0.4)');
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      roundRect(ctx, x, y - box / 2, box, box, 14);
      ctx.stroke();
      const ch = code[i] ?? '';
      drawText(ctx, ch, x + box / 2, y + 2, { size: 38, weight: 900, color: ch === '_' ? 'rgba(255,255,255,0.25)' : '#ffffff' });
    }
  }

  private wrap(ctx: CanvasRenderingContext2D, text: string, y: number): void {
    const words = text.split(' ');
    const lines: string[] = [];
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (next.length > 30) {
        lines.push(line);
        line = w;
      } else line = next;
    }
    if (line) lines.push(line);
    lines.forEach((l, i) => drawText(ctx, l, W / 2, y + i * 28, { size: 18, color: THEME.text }));
  }

  private spinner(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + this.t * 5;
      ctx.fillStyle = `rgba(255,255,255,${0.2 + 0.8 * (i / 8)})`;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 22, y + Math.sin(a) * 22, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  onPointerDown(x: number, y: number): void {
    clickButtons(this.buttons(), x, y, this.app.audio);
  }

  onBack(): void {
    if (this.view.kind !== 'menu') {
      this.cancel();
      return;
    }
    this.stop();
    this.app.setScene(new ThumbHubScene(this.app));
  }
}
