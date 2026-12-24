export type SfxName =
  | 'click'
  | 'flap'
  | 'place'
  | 'placeGlass'
  | 'placeJelly'
  | 'placeMetal'
  | 'cut'
  | 'shatter'
  | 'perfect'
  | 'grow'
  | 'coin'
  | 'point'
  | 'crash'
  | 'buy'
  | 'denied'
  | 'unlock'
  | 'zone';

export interface AudioApi {
  /** Must be called from a user gesture (browsers block sound before that). */
  unlock(): void;
  /** Crossfades to a track from TRACKS. Same id again does nothing; null fades out. */
  playMusic(id: string | null): void;
  /** pitch: optional step, e.g. the perfect streak. */
  sfx(name: SfxName, pitch?: number): void;
  setMusicOn(on: boolean): void;
  setSfxOn(on: boolean): void;
}

/** Does nothing. Used in tests and when the browser has no Web Audio. */
export const silentAudio: AudioApi = {
  unlock: () => undefined,
  playMusic: () => undefined,
  sfx: () => undefined,
  setMusicOn: () => undefined,
  setSfxOn: () => undefined,
};
