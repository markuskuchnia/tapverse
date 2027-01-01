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
  | 'zone'
  // Beat Rush
  | 'jump'
  | 'orb'
  | 'portal'
  | 'win'
  // Spin Drop
  | 'bounce'
  | 'smash'
  | 'fire'
  // Hop Town
  | 'hop'
  | 'splash'
  | 'honk'
  | 'train'
  // Rico Shot
  | 'shoot'
  | 'ricochet'
  | 'boom'
  | 'hit'
  | 'star'
  // Street Dash
  | 'whoosh'
  | 'slide'
  | 'land'
  | 'powerup'
  // Slam Hop (beep = timer running out)
  | 'rim'
  | 'board'
  | 'swish'
  | 'dunk'
  | 'beep'
  // Kick Flick
  | 'kick'
  | 'whistle'
  | 'net'
  | 'cheer'
  | 'tackle'
  | 'ankle'
  | 'save'
  | 'zap'
  | 'boing'
  | 'post'
  // Nose Up
  | 'sneeze'
  | 'bigSneeze'
  | 'boop'
  | 'crumble'
  | 'puff'
  | 'stomp'
  | 'splat'
  | 'growl'
  | 'ohno'
  | 'fizz'
  | 'whirr'
  | 'gulp'
  | 'bubble'
  | 'tick';

export interface AudioApi {
  /** Must be called from a user gesture (browsers block sound before that). */
  unlock(): void;
  /** Crossfades to a track from TRACKS. Same id again does nothing; null fades out. */
  playMusic(id: string | null): void;
  /** Starts a track from its first beat right now, without crossfade (Beat Rush attempts). */
  restartMusic(id: string): void;
  /** Stops the music at once (e.g. on a crash in Beat Rush). */
  stopMusic(): void;
  /** Seconds since the current track started on the audio clock, or null without sound. */
  musicTime(): number | null;
  /** pitch: optional step, e.g. the perfect streak. */
  sfx(name: SfxName, pitch?: number): void;
  setMusicOn(on: boolean): void;
  setSfxOn(on: boolean): void;
}

/** Does nothing. Used in tests and when the browser has no Web Audio. */
export const silentAudio: AudioApi = {
  unlock: () => undefined,
  playMusic: () => undefined,
  restartMusic: () => undefined,
  stopMusic: () => undefined,
  musicTime: () => null,
  sfx: () => undefined,
  setMusicOn: () => undefined,
  setSfxOn: () => undefined,
};
