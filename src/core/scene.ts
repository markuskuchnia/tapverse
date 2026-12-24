import type { AudioApi } from '../audio/types';
import type { SaveData } from './storage';

/** One screen of the game (menu, shop, a running game ...). */
export interface Scene {
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D): void;
  /** The one game action: space bar, or a tap/click that hit no button. */
  onAction?(): void;
  /** Pointer position in logical game coordinates (450 x 800). */
  onPointerDown?(x: number, y: number): void;
  /** Escape key. */
  onBack?(): void;
}

/** What scenes need from the app. Kept small so scenes can be tested without a browser. */
export interface AppContext {
  save: SaveData;
  readonly isTouch: boolean;
  readonly audio: AudioApi;
  persist(): void;
  setScene(scene: Scene): void;
}
