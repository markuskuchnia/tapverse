import { AudioEngine } from '../audio/engine';
import type { AudioApi } from '../audio/types';
import type { AppContext, Scene } from './scene';
import { loadSave, writeSave, type SaveData } from './storage';
import { H, W, setUiClock } from './ui';

/** Fixed simulation step: same speed and difficulty on 60 Hz and 120 Hz screens. */
const STEP = 1 / 120;
/** Upper bound per frame, so a hidden tab does not cause a huge jump. */
const MAX_FRAME = 0.1;

export class App implements AppContext {
  save: SaveData;
  readonly audio: AudioApi;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private scene: Scene | null = null;
  private last = 0;
  private acc = 0;
  private clock = 0;
  /** Fade-in after a scene change, 1 = fully covered. */
  private fade = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D wird von diesem Browser nicht unterstützt.');
    this.ctx = ctx;
    this.save = loadSave(window.localStorage);
    const audio = new AudioEngine();
    audio.setMusicOn(this.save.musicOn);
    audio.setSfxOn(this.save.sfxOn);
    this.audio = audio;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.bindInput();
  }

  get isTouch(): boolean {
    return this.save.device === 'touch';
  }

  persist(): void {
    writeSave(window.localStorage, this.save);
  }

  setScene(scene: Scene): void {
    if (this.scene) this.fade = 1;
    this.scene = scene;
  }

  start(scene: Scene): void {
    this.setScene(scene);
    requestAnimationFrame((now) => {
      this.last = now;
      this.frame(now);
    });
  }

  private frame(now: number): void {
    const dt = Math.min(MAX_FRAME, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.clock += dt;
    setUiClock(this.clock);
    this.fade = Math.max(0, this.fade - dt * 4);
    this.acc += dt;
    while (this.acc >= STEP) {
      this.scene?.update(STEP);
      this.acc -= STEP;
    }
    const { ctx, canvas } = this;
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    this.scene?.render(ctx);
    ctx.restore();
    if (this.fade > 0) {
      ctx.fillStyle = `rgba(10,6,30,${this.fade})`;
      ctx.fillRect(0, 0, W, H);
    }
    requestAnimationFrame((t) => this.frame(t));
  }

  private resize(): void {
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cssW = Math.floor(W * scale);
    const cssH = Math.floor(H * scale);
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvas.width = Math.floor(cssW * dpr);
    this.canvas.height = Math.floor(cssH * dpr);
  }

  private bindInput(): void {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        this.audio.unlock();
        if (!e.repeat) this.scene?.onAction?.();
      } else if (e.code === 'Escape') {
        this.audio.unlock();
        this.scene?.onBack?.();
      }
    });

    // Listen on the whole window: a tap next to the canvas still counts as an action.
    window.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.audio.unlock();
      const r = this.canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * W;
      const y = ((e.clientY - r.top) / r.height) * H;
      this.scene?.onPointerDown?.(x, y);
    });

    // Stop scrolling, zooming and the long-press menu on tablets.
    document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => e.preventDefault());
  }
}
