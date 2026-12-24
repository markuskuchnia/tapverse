/** A Daumen-Duell match: against the bot, two players on one device, or online. */
import { Particles, rand } from '../../core/particles';
import { clamp01, lerp } from '../../core/math';
import type { AppContext, Direction, Scene } from '../../core/scene';
import {
  H,
  THEME,
  W,
  clickButtons,
  drawButton,
  drawCoin,
  drawGlassCard,
  drawText,
  type Button,
} from '../../core/ui';
import { P1_COLOR, P2_COLOR, drawArena } from './arena';
import { Bot } from './bot';
import { REWARDS, THUMB, type BotLevel } from './config';
import { HAND, drawFingers, drawHandBody, drawThumb, flipFrame, glow, thumbPose, type ThumbDrawPose } from './hands';
import { BTN, drawPanel, drawThumbButton, type ButtonLook } from './hud';
import { Duel, other, type DuelEvent, type Player } from './logic';
import type { Closable, GuestSession, HostSession } from './net';
import { getSkin } from './skins';
import { ThumbHubScene } from './hub';

export type MatchMode =
  | { kind: 'bot'; level: BotLevel }
  | { kind: 'local' }
  | { kind: 'online'; session: HostSession | GuestSession; closer: Closable };

interface Popup {
  text: string;
  sub?: string;
  age: number;
  life: number;
  color: string;
  size: number;
  /** Small text next to one thumb instead of the big center text. */
  side?: 'me' | 'other';
}

interface Wave {
  x: number;
  y: number;
  age: number;
  color: string;
  max: number;
}

const BACK = { x: 6, y: 378, w: 44, h: 44 };

export class ThumbMatchScene implements Scene {
  private readonly app: AppContext;
  readonly mode: MatchMode;
  readonly duel: Duel;
  /** The player shown at the bottom. */
  readonly me: Player;
  readonly bot: Bot | null;
  private t = 0;
  /** Effect clock: slower during the slow motion after a pin. */
  private fx = 0;
  private slowmo = 0;
  private pinFx = -10;
  private shake = 0;
  private flash = 0;
  private zoom = 0;
  private zoomAt = { x: W / 2, y: H / 2 };
  private readonly particles = new Particles();
  private popups: Popup[] = [];
  private waves: Wave[] = [];
  private smoothX: [number, number];
  private press: [number, number] = [0, 0];
  private popAge: [number, number] = [9, 9];
  private overAge = 0;
  /** Coins of this match (shown on the end screen). */
  earned = 0;
  private rewarded = false;
  private confettiLeft = 0;

  constructor(app: AppContext, mode: MatchMode) {
    this.app = app;
    this.mode = mode;
    if (mode.kind === 'online') {
      this.duel = mode.session.duel;
      this.me = mode.session.me;
    } else {
      this.duel = new Duel();
      this.me = 0;
    }
    this.bot = mode.kind === 'bot' ? new Bot(mode.level, 1) : null;
    this.smoothX = [this.duel.thumbX(0), this.duel.thumbX(1)];
    app.audio.playMusic('thumb-battle');
  }

  // ------------------------------------------------------------------ names and looks

  private skinOf(p: Player): string {
    const save = this.app.save.thumb;
    if (this.mode.kind === 'online') return p === this.me ? save.selected : getSkin(this.mode.session.friendSkin).id;
    if (this.mode.kind === 'bot') return p === 0 ? save.selected : botSkin(this.mode.level.id);
    // local: player 2 gets a contrasting design
    return p === 0 ? save.selected : save.selected === 'classic' ? 'tattoo' : 'classic';
  }

  private nameOf(p: Player): string {
    switch (this.mode.kind) {
      case 'bot':
        return p === 0 ? 'Du' : 'Bot';
      case 'local':
        return p === 0 ? 'Spieler 1' : 'Spieler 2';
      case 'online':
        return p === this.me ? 'Du' : 'Freund';
    }
  }

  private colorOf(p: Player): string {
    return p === this.me ? P1_COLOR : P2_COLOR;
  }

  // ------------------------------------------------------------------ input

  private strike(p: Player): void {
    if (this.duel.phase !== 'fight') return;
    if (this.mode.kind === 'online') {
      if (p === this.me) this.mode.session.press();
    } else if (this.mode.kind === 'local' || p === 0) {
      this.duel.press(p);
    }
  }

  private buttons(): Button[] {
    const list: Button[] = [
      {
        ...BACK,
        label: '✕',
        size: 20,
        color: THEME.surface,
        textColor: '#ffffff',
        onClick: () => this.onBack(),
      },
    ];
    if (this.duel.phase === 'over') {
      // the end card has its own buttons
      list.length = 0;
      if (this.overAge > 0.6) list.push(...this.endButtons());
    }
    const status = this.mode.kind === 'online' ? this.mode.session.status : 'playing';
    if (status === 'left' || status === 'lost') {
      return [
        {
          x: 95,
          y: 470,
          w: 260,
          h: 66,
          label: 'Zurück',
          color: '#ffcc33',
          onClick: () => this.leave(),
        },
      ];
    }
    return list;
  }

  private endButtons(): Button[] {
    if (this.mode.kind === 'online') {
      const s = this.mode.session;
      return [
        {
          x: 75,
          y: 486,
          w: 300,
          h: 70,
          label: s.wantRematch ? 'Warte auf Freund …' : 'Nochmal?',
          size: s.wantRematch ? 22 : 28,
          color: s.wantRematch ? '#5a5f78' : '#ffcc33',
          textColor: s.wantRematch ? '#ffffff' : undefined,
          onClick: () => s.requestRematch(),
        },
        { x: 75, y: 570, w: 300, h: 56, label: 'Verlassen', size: 22, color: THEME.surface, textColor: '#ffffff', onClick: () => this.leave() },
      ];
    }
    return [
      {
        x: 75,
        y: 486,
        w: 300,
        h: 70,
        label: 'Nochmal',
        sub: this.app.isTouch ? undefined : 'Leertaste',
        size: 28,
        color: '#ffcc33',
        onClick: () => this.again(),
      },
      { x: 75, y: 570, w: 300, h: 56, label: 'Menü', size: 22, color: THEME.surface, textColor: '#ffffff', onClick: () => this.leave() },
    ];
  }

  private again(): void {
    this.app.setScene(new ThumbMatchScene(this.app, this.mode));
  }

  onAction(): void {
    if (this.duel.phase === 'over' && this.overAge > 0.6) {
      if (this.mode.kind === 'online') this.mode.session.requestRematch();
      else this.again();
      return;
    }
    this.strike(this.me);
  }

  onKey(_dir: Direction, down: boolean): void {
    if (!down) return;
    // two players on one device: player 2 uses the arrow keys (also W/A/S/D)
    this.strike(this.mode.kind === 'local' ? 1 : this.me);
  }

  onPointerDown(x: number, y: number): void {
    if (clickButtons(this.buttons(), x, y, this.app.audio)) return;
    if (this.duel.phase === 'over') return;
    if (this.mode.kind === 'local') this.strike(y >= H / 2 ? 0 : 1);
    else this.strike(this.me);
  }

  onBack(): void {
    this.leave();
  }

  private leave(): void {
    if (this.mode.kind === 'online') {
      this.mode.session.leave();
      this.mode.closer.close();
    }
    this.app.setScene(new ThumbHubScene(this.app));
  }

  // ------------------------------------------------------------------ update

  update(dt: number): void {
    this.t += dt;
    if (this.mode.kind === 'online') {
      this.mode.session.update(dt);
    } else {
      this.bot?.update(this.duel, dt);
      this.duel.update(dt);
    }
    for (const e of this.duel.drain()) this.onEvent(e);

    const scale = this.slowmo > 0 ? 0.25 : 1;
    this.slowmo = Math.max(0, this.slowmo - dt);
    const fdt = dt * scale;
    this.fx += fdt;
    this.particles.update(fdt);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    this.flash = Math.max(0, this.flash - dt * 3);
    const zoomTarget = this.duel.phase === 'point' && this.duel.phaseTime < THUMB.pointTime - 0.5 ? 1 : 0;
    this.zoom += (zoomTarget - this.zoom) * Math.min(1, dt * (zoomTarget ? 6 : 3));
    for (const p of [0, 1] as const) {
      const target = this.duel.thumbX(p);
      this.smoothX[p] += (target - this.smoothX[p]) * Math.min(1, dt * 22);
      const pose = this.duel.pose(p).pose;
      const pressed = pose === 'windup' || pose === 'down' ? 1 : 0;
      this.press[p] += (pressed - this.press[p]) * Math.min(1, dt * 20);
      this.popAge[p] += dt;
    }
    for (const w of this.waves) w.age += fdt;
    this.waves = this.waves.filter((w) => w.age < 0.7);
    for (const p of this.popups) p.age += dt;
    this.popups = this.popups.filter((p) => p.age < p.life);
    if (this.duel.phase === 'over') {
      this.overAge += dt;
      if (this.confettiLeft > 0) {
        this.confettiLeft -= dt;
        this.confetti(3);
      }
    } else {
      this.overAge = 0;
    }
  }

  /** Screen position of a thumb tip. */
  private tipScreen(p: Player, local: ThumbDrawPose): { x: number; y: number } {
    return p === this.me ? { x: local.x, y: local.y } : { x: W - local.x, y: H - local.y };
  }

  private localX(p: Player): number {
    return p === 0 ? this.smoothX[p] : W - this.smoothX[p];
  }

  private onEvent(e: DuelEvent): void {
    const audio = this.app.audio;
    switch (e.type) {
      case 'round':
        if (e.round === 1) {
          this.rewarded = false;
          this.earned = 0;
          this.confettiLeft = 0;
        }
        break;
      case 'count':
        audio.sfx('beep');
        this.popup(String(e.n), undefined, '#ffffff', 96, 0.5);
        break;
      case 'go':
        audio.sfx('go');
        this.popup('LOS!', undefined, '#ffcc33', 90, 0.7);
        break;
      case 'strike':
        audio.sfx('thumb', e.p === this.me ? 0 : 2);
        if (e.auto) this.popupAt(e.p, 'Zuck!', '#ffcc33');
        break;
      case 'land': {
        const s = this.screenFromLogic(e.p, e.x, HAND.downTipY);
        audio.sfx('hit');
        this.shake = Math.max(this.shake, 0.12);
        this.particles.burst(s.x, s.y, 8, () => ({
          vx: rand(-90, 90),
          vy: rand(-60, 60),
          life: rand(0.25, 0.45),
          size: rand(2, 4),
          color: 'rgba(220,210,255,0.6)',
          drag: 4,
        }));
        break;
      }
      case 'safe':
        this.popupAt(other(e.p), 'Druck!', '#ff8a3d');
        break;
      case 'clash': {
        audio.sfx('crash');
        this.shake = 0.5;
        this.flash = 0.35;
        const y = H / 2;
        const x = this.me === 0 ? e.x : W - e.x;
        this.waves.push({ x, y, age: 0, color: '#ffffff', max: 120 });
        this.particles.burst(x, y, 30, () => ({
          vx: rand(-320, 320),
          vy: rand(-320, 320),
          life: rand(0.3, 0.6),
          size: rand(2, 4),
          color: Math.random() < 0.5 ? '#ffe08a' : '#ffffff',
          shape: 'spark',
          glow: true,
          drag: 3,
          spin: rand(-10, 10),
        }));
        this.popup('Gleichzeitig!', 'Keiner bekommt den Punkt', '#ffffff', 40, 1.1);
        break;
      }
      case 'pin': {
        audio.sfx('pin');
        this.slowmo = 0.9;
        this.pinFx = this.fx;
        this.shake = 0.9;
        this.flash = 0.7;
        this.popAge[e.p] = 0;
        const loser = other(e.p);
        const pos = this.screenFromLogic(loser, e.x, HAND.downTipY - 6);
        this.zoomAt = pos;
        const color = this.colorOf(e.p);
        this.waves.push({ x: pos.x, y: pos.y, age: 0, color, max: 200 }, { x: pos.x, y: pos.y, age: -0.12, color: '#ffffff', max: 140 });
        this.particles.burst(pos.x, pos.y, 46, (i) => ({
          vx: rand(-420, 420),
          vy: rand(-420, 420),
          life: rand(0.5, 1.0),
          size: rand(2.5, 6),
          color: i % 3 === 0 ? '#ffffff' : color,
          shape: i % 2 ? 'spark' : 'shard',
          glow: true,
          drag: 2.5,
          spin: rand(-12, 12),
        }));
        const who = this.nameOf(e.p);
        this.popup('GEPINNT!', this.mode.kind === 'local' ? `Punkt für ${who}` : e.p === this.me ? 'Punkt für dich!' : `Punkt für ${who}`, color, 64, THUMB.pointTime - 0.2);
        break;
      }
      case 'win':
        this.onWin(e.p);
        break;
    }
  }

  private screenFromLogic(p: Player, logicX: number, localY: number): { x: number; y: number } {
    const lx = p === 0 ? logicX : W - logicX;
    return this.tipScreen(p, { x: lx, y: localY, lift: 0, squash: 1, shake: 0 });
  }

  private onWin(p: Player): void {
    const mine = this.mode.kind === 'local' || p === this.me;
    this.app.audio.sfx(mine ? 'win' : 'crash');
    if (mine) this.confettiLeft = 1.6;
    if (this.rewarded) return;
    this.rewarded = true;
    const save = this.app.save.thumb;
    let coins = 0;
    if (this.mode.kind === 'bot') {
      if (p === 0) {
        coins = this.mode.level.coins;
        save.best++;
        const key = `bot-${this.mode.level.id}`;
        save.progress[key] = (save.progress[key] ?? 0) + 1;
      } else {
        coins = this.duel.score[0] * REWARDS.pointOnLoss;
      }
    } else if (this.mode.kind === 'local') {
      coins = REWARDS.localWin;
    } else if (p === this.me) {
      coins = REWARDS.onlineWin;
      save.best++;
      save.progress.online = (save.progress.online ?? 0) + 1;
    }
    save.coins += coins;
    this.earned = coins;
    this.app.persist();
  }

  private popup(text: string, sub: string | undefined, color: string, size: number, life: number): void {
    this.popups.push({ text, sub, age: 0, life, color, size });
  }

  private popupAt(p: Player, text: string, color: string): void {
    this.popups.push({ text, age: 0, life: 0.7, color, size: 26, side: p === this.me ? 'me' : 'other' });
  }

  private confetti(n: number): void {
    for (let i = 0; i < n; i++) {
      this.particles.emit({
        x: rand(0, W),
        y: -10,
        vx: rand(-60, 60),
        vy: rand(80, 220),
        gravity: 260,
        life: rand(1.6, 2.6),
        size: rand(3, 6),
        color: `hsl(${Math.floor(rand(0, 360))}, 95%, 62%)`,
        shape: Math.random() < 0.5 ? 'square' : 'shard',
        spin: rand(-9, 9),
        shrink: false,
      });
    }
  }

  // ------------------------------------------------------------------ render

  render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    if (this.shake > 0) {
      const s = this.shake * this.shake * 14;
      ctx.translate(Math.sin(this.t * 71) * s, Math.cos(this.t * 57) * s);
    }
    if (this.zoom > 0.001) {
      const z = 1 + 0.14 * this.zoom;
      const zx = lerp(W / 2, this.zoomAt.x, 0.7);
      const zy = lerp(H / 2, this.zoomAt.y, 0.7);
      ctx.translate(zx, zy);
      ctx.scale(z, z);
      ctx.translate(-zx, -zy);
    }
    const heat = Math.max(this.duel.thumbs[0].tension, this.duel.thumbs[1].tension);
    drawArena(ctx, this.t, (this.t * 140) / 60, heat > THUMB.tensionWarn ? (heat - THUMB.tensionWarn) * 2 : 0);
    this.drawHands(ctx);
    this.drawWaves(ctx);
    this.particles.render(ctx);
    ctx.restore();

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.flash * 0.35})`;
      ctx.fillRect(0, 0, W, H);
    }
    this.drawHud(ctx);
    this.drawPopups(ctx);
    if (this.duel.phase === 'over') this.drawEnd(ctx);
    for (const b of this.buttons()) drawButton(ctx, b);
    this.drawStatus(ctx);
  }

  private poseFor(p: Player): ThumbDrawPose {
    const d = this.duel;
    let { pose, k } = d.pose(p);
    if (pose === 'pinned' || pose === 'pinning') k = clamp01((this.fx - this.pinFx) / 0.5);
    return thumbPose(pose, k, this.localX(p), this.t, p * 2.7, d.phase === 'fight' ? d.thumbs[p].tension : 0);
  }

  private drawHands(ctx: CanvasRenderingContext2D): void {
    const top = other(this.me);
    const bottom = this.me;
    const push = (p: Player): number => this.press[p] * 4;
    ctx.save();
    flipFrame(ctx);
    ctx.translate(0, -push(top));
    drawHandBody(ctx, this.skinOf(top), true, this.t);
    ctx.restore();
    ctx.save();
    ctx.translate(0, -push(bottom));
    drawHandBody(ctx, this.skinOf(bottom), true, this.t);
    ctx.restore();
    // the fingers hook over the other hand
    ctx.save();
    flipFrame(ctx);
    drawFingers(ctx, this.skinOf(top));
    ctx.restore();
    drawFingers(ctx, this.skinOf(bottom));

    const poses: [ThumbDrawPose, ThumbDrawPose] = [this.poseFor(0), this.poseFor(1)];
    const states = [this.duel.pose(0).pose, this.duel.pose(1).pose];
    const order: Player[] = [top, bottom];
    const z = (p: Player): number => (states[p] === 'pinning' ? 9 : poses[p].lift);
    order.sort((a, b) => z(a) - z(b));

    // aim help: ring on a thumb that is down, red when the other thumb is lined up and ready
    for (const p of [0, 1] as const) {
      if (states[p] !== 'down') continue;
      const o = other(p);
      const lined = Math.abs(this.duel.thumbX(p) - this.duel.thumbX(o)) <= THUMB.pinRange && this.duel.canStrike(o);
      const s = this.tipScreen(p, poses[p]);
      ctx.strokeStyle = lined ? 'rgba(255,77,94,0.9)' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(s.x, s.y, 30 + Math.sin(this.t * 14) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (lined) glow(ctx, s.x, s.y, 46, '#ff4d5e', 0.35);
    }

    for (const p of order) {
      ctx.save();
      if (p === top) flipFrame(ctx);
      ctx.translate(0, -push(p));
      drawThumb(ctx, this.skinOf(p), poses[p], this.t);
      ctx.restore();
    }
  }

  private drawWaves(ctx: CanvasRenderingContext2D): void {
    for (const w of this.waves) {
      if (w.age < 0) continue;
      const k = w.age / 0.7;
      ctx.strokeStyle = w.color;
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.lineWidth = 8 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(w.x, w.y, 10 + w.max * (1 - (1 - k) * (1 - k)), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    const top = other(this.me);
    const bottom = this.me;
    const local = this.mode.kind === 'local';
    const isTouch = this.app.isTouch;
    const hintBottom = local ? (isTouch ? 'Unten tippen' : 'Leertaste') : isTouch ? 'Tippen' : 'Leertaste';
    const hintTop = local ? (isTouch ? 'Oben tippen' : 'Pfeiltaste') : undefined;
    const sub = (p: Player): string | undefined => (this.mode.kind === 'bot' && p === 1 ? this.mode.level.name : undefined);

    // lower player
    drawPanel(ctx, 12, 640, {
      name: this.nameOf(bottom),
      sub: sub(bottom),
      score: this.duel.score[bottom],
      color: this.colorOf(bottom),
      t: this.t,
      popAge: this.popAge[bottom],
      hint: hintBottom,
    });
    drawThumbButton(ctx, BTN.x, BTN.y, this.buttonLook(bottom));

    // upper player: turned for player 2 on the same device
    ctx.save();
    if (local) flipFrame(ctx);
    const px = local ? 12 : W - 12 - 132;
    const py = local ? 640 : 14;
    drawPanel(ctx, px, py, {
      name: this.nameOf(top),
      sub: sub(top),
      score: this.duel.score[top],
      color: this.colorOf(top),
      t: this.t,
      popAge: this.popAge[top],
      hint: hintTop,
    });
    const bx = local ? BTN.x : W - BTN.x;
    const by = local ? BTN.y : H - BTN.y;
    drawThumbButton(ctx, bx, by, this.buttonLook(top));
    ctx.restore();
  }

  private buttonLook(p: Player): ButtonLook {
    const d = this.duel;
    const icon = this.mode.kind === 'bot' && p === 1 ? '🤖' : '👍';
    return {
      color: this.colorOf(p),
      tension: d.phase === 'fight' ? d.thumbs[p].tension : 0,
      pressed: this.press[p],
      ready: d.phase === 'fight' && d.canStrike(p),
      icon,
      t: this.t,
    };
  }

  private drawPopups(ctx: CanvasRenderingContext2D): void {
    const local = this.mode.kind === 'local';
    for (const p of this.popups) {
      const k = p.age / p.life;
      const inK = Math.min(1, p.age / 0.12);
      const scale = (0.6 + 0.4 * inK) * (1 + 0.15 * Math.max(0, 1 - p.age / 0.25));
      const alpha = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
      if (p.side) {
        // small "Zuck!" next to a twitching thumb
        const y = p.side === 'me' ? 520 - p.age * 30 : 280 + p.age * 30;
        drawText(ctx, p.text, p.text === 'Druck!' ? 112 : 338, y, { size: p.size, color: p.color, outline: 'rgba(0,0,0,0.6)', outlineWidth: 6, alpha });
        continue;
      }
      const draw = (y: number): void => {
        ctx.save();
        ctx.translate(W / 2, y);
        ctx.scale(scale, scale);
        drawText(ctx, p.text, 0, 0, { size: p.size, weight: 900, color: p.color, outline: 'rgba(10,6,30,0.85)', outlineWidth: 10, alpha });
        if (p.sub) drawText(ctx, p.sub, 0, p.size * 0.62, { size: 20, color: '#ffffff', outline: 'rgba(10,6,30,0.85)', outlineWidth: 6, alpha });
        ctx.restore();
      };
      if (local) {
        draw(H / 2 + 128);
        ctx.save();
        flipFrame(ctx);
        draw(H / 2 + 128);
        ctx.restore();
      } else {
        draw(H / 2 + (p.size > 80 ? 0 : 140));
      }
    }
  }

  private drawEnd(ctx: CanvasRenderingContext2D): void {
    const k = Math.min(1, this.overAge / 0.4);
    ctx.fillStyle = `rgba(4,8,20,${0.6 * k})`;
    ctx.fillRect(0, 0, W, H);
    if (this.overAge < 0.3) return;
    const w = this.duel.winner ?? 0;
    const mine = w === this.me;
    let title: string;
    if (this.mode.kind === 'local') title = `${this.nameOf(w).toUpperCase()} GEWINNT!`;
    else title = mine ? 'GEWONNEN!' : this.mode.kind === 'bot' ? 'BOT GEWINNT' : 'FREUND GEWINNT';
    const color = this.mode.kind === 'local' ? this.colorOf(w) : mine ? '#ffcc33' : '#ff7a6b';
    drawGlassCard(ctx, 40, 220, W - 80, 430, 28, color, true);
    drawText(ctx, mine || this.mode.kind === 'local' ? '🏆' : '😤', W / 2, 282, { size: 54 });
    drawText(ctx, title, W / 2, 346, { size: title.length > 14 ? 30 : 40, weight: 900, color, outline: THEME.ink, outlineWidth: 8 });
    const [a, b] = [this.duel.score[this.me], this.duel.score[other(this.me)]];
    drawText(ctx, `${this.nameOf(this.me)} ${a} : ${b} ${this.nameOf(other(this.me))}`, W / 2, 394, { size: 22, color: '#ffffff' });
    if (this.earned > 0) {
      drawCoin(ctx, W / 2 - 40, 438, 15, this.t, 'bronze');
      drawText(ctx, `+${this.earned}`, W / 2 - 18, 439, { size: 26, align: 'left', color: '#f5c9a0' });
    } else if (this.mode.kind === 'online' && this.mode.session.friendWantsRematch && !this.mode.session.wantRematch) {
      drawText(ctx, 'Dein Freund will nochmal!', W / 2, 438, { size: 20, color: '#7cffb2' });
    }
    if (this.mode.kind === 'online' && this.mode.session.friendWantsRematch && !this.mode.session.wantRematch && this.earned > 0) {
      drawText(ctx, 'Dein Freund will nochmal!', W / 2, 466, { size: 18, color: '#7cffb2' });
    }
  }

  private drawStatus(ctx: CanvasRenderingContext2D): void {
    if (this.mode.kind !== 'online') return;
    const s = this.mode.session;
    if (s.status === 'playing') return;
    ctx.fillStyle = 'rgba(4,8,20,0.75)';
    ctx.fillRect(0, 0, W, H);
    drawGlassCard(ctx, 40, 300, W - 80, 260, 28, '#ff7a6b', true);
    if (s.status === 'hello') {
      drawText(ctx, 'Verbinde …', W / 2, 380, { size: 30, weight: 900 });
      this.spinner(ctx, W / 2, 440);
    } else {
      drawText(ctx, s.status === 'left' ? 'Dein Freund ist weg' : 'Verbindung verloren', W / 2, 360, { size: 28, weight: 900, color: '#ff7a6b' });
      drawText(ctx, s.status === 'left' ? 'Er hat das Spiel verlassen.' : 'Prüft euer Internet.', W / 2, 410, { size: 18, color: THEME.textSoft });
      for (const b of this.buttons()) drawButton(ctx, b);
    }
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
}

/** Every bot level has its own look. */
export function botSkin(level: string): string {
  return level === 'easy' ? 'bandage' : level === 'medium' ? 'robot' : 'lava';
}
