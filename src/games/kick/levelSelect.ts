/** Level map of Kick Flick: one page per world, a winding path of 10 levels, the boss at the top. */
import { shade } from '../../core/color';
import { hash } from '../../core/math';
import type { AppContext, Direction, Scene } from '../../core/scene';
import {
  THEME,
  W,
  backButton,
  clickButtons,
  drawButton,
  drawCoinCounter,
  drawMenuBackground,
  drawText,
  fillRoundRect,
  roundRect,
  type Button,
} from '../../core/ui';
import { PALETTES } from './draw/palette';
import { KickHubScene } from './hub';
import { LEVELS } from './levels';
import { firstLevelOf, levelPlayable, nextOpenLevel, starKey, starsMissing, starsOf, syncWorlds, worldOpen } from './logic';
import { KickScene } from './scene';
import { WORLDS } from './worlds';

/** Node positions of the path, from the first level (bottom) to the boss (top). */
export const MAP_NODES: ReadonlyArray<[number, number]> = [
  [118, 690],
  [244, 662],
  [352, 600],
  [262, 546],
  [128, 512],
  [150, 432],
  [282, 404],
  [356, 330],
  [236, 290],
  [225, 206],
];

const MAP = { x: 16, y: 146, w: W - 32, h: 586 };

export class KickMapScene implements Scene {
  private readonly app: AppContext;
  private page: number;
  private t = 0;

  constructor(app: AppContext, world?: number) {
    this.app = app;
    const save = app.save.kick;
    if (syncWorlds(save.progress, save.level, WORLDS.length)) app.persist();
    this.page = world ?? LEVELS[nextOpenLevel(save.progress, save.level, LEVELS.length) - 1].world;
    app.audio.playMusic(WORLDS[this.page].music);
  }

  private levels() {
    return LEVELS.filter((l) => l.world === this.page);
  }

  private open(n: number): void {
    this.app.setScene(new KickScene(this.app, n));
  }

  private turn(d: number): void {
    this.page = (this.page + d + WORLDS.length) % WORLDS.length;
    this.app.audio.playMusic(WORLDS[this.page].music);
  }

  private buttons(): Button[] {
    const save = this.app.save.kick;
    const nodes: Button[] = this.levels().map((l, i) => {
      const [x, y] = MAP_NODES[i];
      const boss = Boolean(l.boss);
      const r = boss ? 40 : 30;
      const locked = !levelPlayable(l.n, save.progress, save.level);
      return {
        x: x - r,
        y: y - r,
        w: r * 2,
        h: r * 2,
        label: String(l.n),
        disabled: locked,
        onClick: () => this.open(l.n),
        draw: (ctx) => this.drawNode(ctx, l.n, x, y, r, locked, boss),
      };
    });
    return [
      backButton(() => this.onBack()),
      ...nodes,
      { x: 24, y: 742, w: 64, h: 50, label: '◀', size: 22, color: '#ffffff', onClick: () => this.turn(-1) },
      { x: W - 88, y: 742, w: 64, h: 50, label: '▶', size: 22, color: '#ffffff', onClick: () => this.turn(1) },
    ];
  }

  private drawNode(ctx: CanvasRenderingContext2D, n: number, x: number, y: number, r: number, locked: boolean, boss: boolean): void {
    const save = this.app.save.kick;
    const accent = WORLDS[this.page].accent;
    const stars = save.progress[starKey(n)] ?? 0;
    const next = n === nextOpenLevel(save.progress, save.level, LEVELS.length);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.75, r * 0.95, r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    if (next && !locked) {
      const p = 1 + Math.sin(this.t * 5) * 0.08;
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, (r + 7) * p, 0, Math.PI * 2);
      ctx.stroke();
    }
    const base = locked ? '#4a5566' : boss ? '#e8303a' : accent;
    ctx.fillStyle = shade(base, -0.45);
    ctx.beginPath();
    ctx.arc(x, y + 4, r, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 2, x, y, r);
    g.addColorStop(0, shade(base, 0.35));
    g.addColorStop(1, base);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    if (locked) {
      drawText(ctx, '🔒', x, y + 1, { size: boss ? 26 : 20 });
    } else {
      if (boss) drawText(ctx, '👑', x, y - r - 6, { size: 22 });
      drawText(ctx, String(n), x, y + 1, { size: boss ? 30 : 24, weight: 900, color: '#ffffff', outline: 'rgba(0,0,0,0.45)', outlineWidth: 5 });
    }
    if (!locked) {
      for (let i = 0; i < 3; i++) {
        drawText(ctx, '★', x + (i - 1) * 17, y + r + 12 - (i === 1 ? 3 : 0), {
          size: 17,
          color: i < stars ? '#ffd23f' : 'rgba(255,255,255,0.25)',
          outline: 'rgba(0,0,0,0.6)',
          outlineWidth: 3,
        });
      }
    }
  }

  private drawMapGround(ctx: CanvasRenderingContext2D): void {
    const p = PALETTES[this.page];
    const { x, y, w, h } = MAP;
    ctx.save();
    roundRect(ctx, x, y, w, h, 24);
    ctx.clip();
    for (let yy = y; yy < y + h; yy += 40) {
      ctx.fillStyle = Math.floor((yy - y) / 40) % 2 ? p.fieldA : p.fieldB;
      ctx.fillRect(x, yy, w, 40);
    }
    // decoration per world
    for (let i = 0; i < 26; i++) {
      const dx = x + hash(i * 3 + this.page * 50) * w;
      const dy = y + hash(i * 7 + this.page * 50) * h;
      ctx.fillStyle = [
        'rgba(255,255,255,0.5)',
        'rgba(31,111,160,0.6)',
        'rgba(160,210,240,0.7)',
        'rgba(240,200,130,0.7)',
        'rgba(30,90,40,0.6)',
        'rgba(255,79,216,0.35)',
      ][this.page];
      ctx.beginPath();
      ctx.ellipse(dx, dy, 10 + hash(i) * 14, 5 + hash(i * 2) * 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(4,10,20,0.35)');
    g.addColorStop(0.3, 'rgba(4,10,20,0.05)');
    g.addColorStop(1, 'rgba(4,10,20,0.35)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    // the path
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 22;
    ctx.beginPath();
    MAP_NODES.forEach(([nx, ny], i) => (i === 0 ? ctx.moveTo(nx, ny + 4) : ctx.lineTo(nx, ny + 4)));
    ctx.stroke();
    ctx.strokeStyle = this.page === 5 ? 'rgba(80,240,255,0.55)' : 'rgba(255,248,225,0.85)';
    ctx.lineWidth = 16;
    ctx.beginPath();
    MAP_NODES.forEach(([nx, ny], i) => (i === 0 ? ctx.moveTo(nx, ny) : ctx.lineTo(nx, ny)));
    ctx.stroke();
    ctx.setLineDash([4, 10]);
    ctx.strokeStyle = 'rgba(120,90,50,0.5)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.strokeStyle = WORLDS[this.page].accent;
    ctx.lineWidth = 2;
    roundRect(ctx, x + 1, y + 1, w - 2, h - 2, 24);
    ctx.stroke();
  }

  update(dt: number): void {
    this.t += dt;
  }

  render(ctx: CanvasRenderingContext2D): void {
    drawMenuBackground(ctx, this.t);
    const save = this.app.save.kick;
    const world = WORLDS[this.page];
    drawCoinCounter(ctx, save.coins, W - 16, 44, 'cyan');
    drawText(ctx, `Welt ${this.page + 1}`, W / 2, 92, { size: 14, weight: 800, color: world.accent });
    drawText(ctx, world.name, W / 2, 118, { size: 30, weight: 900, outline: THEME.ink, outlineWidth: 7 });
    this.drawMapGround(ctx);
    const levels = this.levels();
    fillRoundRect(ctx, 30, 160, 130, 30, 15, 'rgba(4,10,20,0.6)');
    drawText(ctx, `⭐ ${starsOf(save.progress, levels)} / ${levels.length * 3}`, 95, 176, { size: 15, weight: 900, color: '#ffe9a8' });
    for (const b of this.buttons()) drawButton(ctx, b);
    const first = levels[0]?.n ?? firstLevelOf(this.page);
    const missing = starsMissing(this.page, save.progress);
    if (!worldOpen(this.page, save.progress, save.level)) {
      const bossFirst = first > save.level;
      fillRoundRect(ctx, 40, 372, W - 80, bossFirst && missing > 0 ? 122 : 100, 22, 'rgba(4,10,20,0.88)');
      if (bossFirst) {
        drawText(ctx, '🔒 Noch gesperrt', W / 2, 402, { size: 22, weight: 900 });
        drawText(ctx, `Besiege zuerst ${WORLDS[Math.max(0, this.page - 1)].boss}`, W / 2, 434, { size: 14, weight: 700, color: '#cfe6f5' });
        if (missing > 0) drawText(ctx, `und sammle noch ${missing} ⭐`, W / 2, 460, { size: 15, weight: 800, color: '#ffe27a' });
      } else {
        drawText(ctx, `🔒 Noch ${missing} ⭐ für Welt ${this.page + 1}`, W / 2, 404, { size: 21, weight: 900, color: '#ffe27a' });
        drawText(ctx, 'Hol mehr Sterne in den Welten davor!', W / 2, 438, { size: 14, weight: 700, color: '#cfe6f5' });
      }
    }
    for (let i = 0; i < WORLDS.length; i++) {
      const x = W / 2 + (i - (WORLDS.length - 1) / 2) * 20;
      ctx.fillStyle = i === this.page ? '#ffffff' : 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.arc(x, 760, i === this.page ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    drawText(ctx, world.tagline, W / 2, 784, { size: 13, weight: 700, color: THEME.textSoft });
  }

  onPointerDown(x: number, y: number): void {
    clickButtons(this.buttons(), x, y, this.app.audio);
  }

  onKey(dir: Direction, down: boolean): void {
    if (!down) return;
    if (dir === 'left') this.turn(-1);
    if (dir === 'right') this.turn(1);
  }

  /** Space plays the next level. */
  onAction(): void {
    const save = this.app.save.kick;
    this.open(nextOpenLevel(save.progress, save.level, LEVELS.length));
  }

  onBack(): void {
    this.app.setScene(new KickHubScene(this.app));
  }
}
