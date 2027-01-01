import type { AudioApi } from '../audio/types';
import type { SaveData } from './storage';

/** One screen of the game (menu, shop, a running game ...). */
export interface Scene {
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D): void;
  /** The one game action: space bar, or a tap/click that hit no button. */
  onAction?(): void;
  /** Pointer position in logical game coordinates (450 x 800). */
  onPointerDown?(x: number, y: number, id?: number): void;
  /** Escape key. */
  onBack?(): void;
  /** Space bar released (for "hold to fly"). Also sent when the window loses focus. */
  onRelease?(): void;
  /** Pointer moved while pressed (drag), in game coordinates. */
  onPointerMove?(x: number, y: number, id?: number): void;
  /** Pointer released or cancelled, in game coordinates. */
  onPointerUp?(x: number, y: number, id?: number): void;
  /**
   * Several fingers at once: every finger gets its own down/move/up with its pointer id
   * (e.g. steer with one finger and shoot with another). Without it only one press is tracked.
   */
  readonly multiTouch?: boolean;
  /** Arrow keys and W/A/S/D. down = pressed (no key repeat), false = released. */
  onKey?(dir: Direction, down: boolean): void;
  /** Any other key pressed (no key repeat), as KeyboardEvent.code, e.g. 'KeyH'. */
  onKeyCode?(code: string): void;
  /** A start/menu screen: a new version may be loaded here (never in the middle of a game). */
  readonly isMenu?: boolean;
}

export type Direction = 'left' | 'right' | 'up' | 'down';

/** What scenes need from the app. Kept small so scenes can be tested without a browser. */
export interface AppContext {
  save: SaveData;
  readonly isTouch: boolean;
  readonly audio: AudioApi;
  persist(): void;
  setScene(scene: Scene): void;
}
