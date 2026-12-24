import { rgba } from '../../core/color';
import type { AppContext, Scene } from '../../core/scene';
import {
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCoinCounter,
  drawGlassCard,
  drawGlow,
  drawMenuBackground,
  drawText,
  roundRect,
  THEME,
  type Button,
} from '../../core/ui';
import { audioButtons } from '../../scenes/common';
import { GameSelectScene } from '../../scenes/gameSelect';
import { BAND_COLORS, drawBackground, drawNinja } from './draw';
import { RicoLevelScene } from './levelSelect';
import { CHAPTERS, LEVELS, getLevel } from './levels';
import { dirOf, nextLevelToPlay, totalStars } from './logic';
import { drawRico, findOutfit } from './rico';
import { RicoScene } from './scene';
import { ricoShop } from './shop';
import type { Body } from './world';

const STAGE = { x: 24, y: 196, w: W - 48, h: 272 };

/** Rico Shot start screen: stars, a live preview, level select, outfits and "Los geht's!". */
export class RicoHubScene implements Scene {
  private readonly app: AppContext;
  private t = 0;
  private readonly dummy: Body = {
    id: 1,
    kind: 'ninja',
    x: 0,
    y: 0,
    w: 26,
    h: 46,
    vx: 0,
    vy: 0,
    out: false,
    outT: 0,
    gone: false,
    rot: 0,
    spin: 0,
    flip: true,
    hang: null,
    ground: true,
    carrier: null,
    fuse: -1,
  };

  constructor(app: AppContext) {
    this.app = app;
    app.audio.playMusic(CHAPTERS[getLevel(this.nextLevel).chapter].music);
  }

  private get nextLevel(): number {
    const s = this.app.save.rico;
    return nextLevelToPlay(s.progress, s.level, LEVELS.length);
  }

  private start(): void {
    this.app.setScene(new RicoScene(this.app, this.nextLevel));
  }

  private buttons(): Button[] {
    return [
      backButton(() => this.onBack()),
      ...audioButtons(this.app, 78, 18),
      {
        x: 34,
        y: 494,
        w: 184,
        h: 64,
        label: '☰ Level',
        size: 24,
        color: '#ffffff',
        onClick: () => this.app.setScene(new RicoLevelScene(this.app)),
      },
      {
        x: 232,
        y: 494,
        w: 184,
        h: 64,
        label: '🎨 Outfits',
        size: 24,
        color: '#4dd8ff',
        onClick: () => this.app.setScene(ricoShop(this.app)),
      },
      {
        x: 60,
        y: 586,
        w: 330,
        h: 88,
        label: "Los geht's!",
        sub: `Level ${this.nextLevel}${this.app.isTouch ? '' : ' · Leertaste'}`,
        size: 32,
        color: '#ff4d5e',
        onClick: () => this.start(),
      },
    ];
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    const save = this.app.save.rico;
    drawText(ctx, 'RICO SHOT', W / 2, 116, {
      size: 52,
      weight: 900,
      outline: THEME.ink,
      outlineWidth: 10,
      glow: 'rgba(255,59,78,0.85)',
    });
    drawText(ctx, `⭐ ${totalStars(save.progress)} / ${LEVELS.length * 3} Sterne`, W / 2, 162, {
      size: 19,
      color: '#ffe27a',
      outline: 'rgba(0,0,0,0.4)',
    });
    this.drawStage(ctx);
    drawCoinCounter(ctx, save.coins, W - 16, 44, 'red');
    for (const b of this.buttons()) drawButton(ctx, b);
    const ch = CHAPTERS[getLevel(this.nextLevel).chapter];
    drawText(ctx, `${ch.sub}: ${ch.name}`, W / 2, 712, { size: 15, weight: 700, color: THEME.textSoft });
    drawText(ctx, '5 Schüsse pro Level · Kugeln prallen ab', W / 2, 740, { size: 13, weight: 700, color: 'rgba(255,255,255,0.45)' });
  }

  /** Rico aims, shoots over a bounce and knocks the dummy ninja off its crate, again and again. */
  private drawStage(ctx: CanvasRenderingContext2D): void {
    const { x, y, w, h } = STAGE;
    const chapter = getLevel(this.nextLevel).chapter;
    drawGlassCard(ctx, x, y, w, h, 24, CHAPTERS[chapter].accent, true);
    ctx.save();
    roundRect(ctx, x + 6, y + 6, w - 12, h - 12, 18);
    ctx.clip();
    ctx.save();
    ctx.translate(x, y);
    const k = w / W;
    ctx.scale(k, k);
    ctx.translate(0, -470);
    drawBackground(ctx, chapter);
    ctx.restore();
    ctx.fillStyle = 'rgba(4,8,16,0.25)';
    ctx.fillRect(x, y, w, h);
    const ground = y + h - 34;
    ctx.fillStyle = 'rgba(10,6,20,0.75)';
    ctx.fillRect(x, ground, w, 40);
    ctx.fillStyle = rgba(CHAPTERS[chapter].accent, 0.8);
    ctx.fillRect(x, ground, w, 2);

    const cycle = 3.2;
    const c = this.t % cycle;
    const rx = x + 80;
    const shoulderY = ground - 44 * 1.5;
    // the dummy on a ledge to the right; the shot bounces off the stage top
    const nx = x + w - 70;
    const ny = ground;
    const top = y + 18;
    const target = { x: nx, y: ny - 34 };
    // aim at the mirrored target to bounce once off the top
    const mirrorY = 2 * top - target.y;
    const aim = (Math.atan2(mirrorY - shoulderY, target.x - rx) * 180) / Math.PI;
    const wobble = c < 1.2 ? Math.sin(c * 5) * 6 * (1.2 - c) : 0;
    const a = aim + wobble;
    const d = dirOf(a);
    const muzzle = { x: rx + d.x * 50, y: shoulderY + d.y * 50 };
    const bounceX = muzzle.x + ((top - muzzle.y) / d.y) * d.x;
    const outfit = findOutfit(this.app.save.rico.selected);
    if (c < 1.4) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(outfit.laser, 0.85);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(muzzle.x, muzzle.y);
      ctx.lineTo(bounceX, top);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.restore();
      drawGlow(ctx, bounceX, top, 10, rgba(outfit.laser, 0.8));
    }
    const fly = (c - 1.4) / 0.45;
    if (fly >= 0 && fly <= 1) {
      const l1 = Math.hypot(bounceX - muzzle.x, top - muzzle.y);
      const l2 = Math.hypot(target.x - bounceX, target.y - top);
      const s = fly * (l1 + l2);
      const p = s < l1 ? { x: muzzle.x + ((bounceX - muzzle.x) * s) / l1, y: muzzle.y + ((top - muzzle.y) * s) / l1 } : { x: bounceX + ((target.x - bounceX) * (s - l1)) / l2, y: top + ((target.y - top) * (s - l1)) / l2 };
      drawGlow(ctx, p.x, p.y, 16, 'rgba(255,210,120,0.9)');
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    const hit = c - 1.85;
    const dummy = this.dummy;
    dummy.out = hit > 0;
    dummy.outT = Math.max(0, hit);
    dummy.x = nx + (hit > 0 ? hit * 160 : 0);
    dummy.y = ny - 23 * 1.4 - (hit > 0 ? Math.sin(Math.min(1, hit) * Math.PI) * 50 : 0);
    dummy.rot = hit > 0 ? hit * 9 : 0;
    ctx.save();
    ctx.translate(dummy.x, dummy.y);
    ctx.scale(1.4, 1.4);
    ctx.translate(-dummy.x, -dummy.y);
    if (hit < 1.1) drawNinja(ctx, dummy, this.t, BAND_COLORS[chapter]);
    ctx.restore();
    drawRico(ctx, outfit.id, rx, ground, this.t, { aim: a, recoil: c > 1.4 && c < 1.6 ? 1 - (c - 1.4) / 0.2 : 0, scale: 1.5 });
    ctx.restore();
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
