/**
 * Music as data: every track is a style (drums, bass, synths) plus key, tempo, chords
 * and a seed for the melody. stepEvents() turns that into notes, one 16th step at a
 * time. Pure code without Web Audio, so it can be tested.
 */
import { hash, mod } from '../core/math';

export type StyleId =
  | 'lofi'
  | 'house'
  | 'synthwave'
  | 'chiptune'
  | 'dnb'
  | 'ambient'
  | 'trap'
  | 'world'
  | 'electro'
  | 'futurebass'
  | 'phonk'
  | 'garage'
  | 'hardstyle';

interface SynthPart {
  /** 16 chars, 'x' = note on this 16th step. */
  pattern: string;
  wave: OscillatorType;
  /** Octave relative to the track root. */
  octave: number;
  cutoff: number;
  gain: number;
  /** Note length in 16th steps. */
  length: number;
  /** Share sent to delay/reverb. */
  fx: number;
}

interface Style {
  swing: number;
  kick: string;
  snare: string;
  clap: string;
  hat: string;
  openHat: string;
  perc: string;
  hatGain: number;
  bass: SynthPart & { octaveJump?: boolean };
  pad: { wave: OscillatorType; cutoff: number; gain: number } | null;
  arp: SynthPart | null;
  lead: SynthPart | null;
  /** Pads duck on every kick (the modern "pumping" sound). */
  pump: boolean;
}

const part = (p: Partial<SynthPart> & Pick<SynthPart, 'pattern' | 'wave'>): SynthPart => ({
  octave: 0,
  cutoff: 2000,
  gain: 0.1,
  length: 1,
  fx: 0,
  ...p,
});

const NONE = '';

export const STYLES: Record<StyleId, Style> = {
  lofi: {
    swing: 0.14,
    kick: 'x.....x...x.....',
    snare: '....x.......x...',
    clap: NONE,
    hat: 'x.x.x.x.x.x.x.x.',
    openHat: NONE,
    perc: NONE,
    hatGain: 0.22,
    bass: part({ pattern: 'x.......x..x....', wave: 'triangle', octave: -2, cutoff: 700, gain: 0.5, length: 6 }),
    pad: { wave: 'triangle', cutoff: 1500, gain: 0.11 },
    arp: null,
    lead: part({ pattern: 'x...x.x.....x...', wave: 'sine', octave: 1, cutoff: 3000, gain: 0.17, length: 3, fx: 0.5 }),
    pump: false,
  },
  house: {
    swing: 0,
    kick: 'x...x...x...x...',
    snare: NONE,
    clap: '....x.......x...',
    hat: NONE,
    openHat: '..x...x...x...x.',
    perc: NONE,
    hatGain: 0.2,
    bass: part({ pattern: '..x...x...x...x.', wave: 'sawtooth', octave: -2, cutoff: 900, gain: 0.32, length: 2 }),
    pad: { wave: 'sawtooth', cutoff: 1800, gain: 0.07 },
    arp: part({ pattern: 'x.xx.x.xx.x.x.xx', wave: 'square', octave: 1, cutoff: 2400, gain: 0.05, fx: 0.4 }),
    lead: part({ pattern: 'x..x..x...x.x...', wave: 'sawtooth', octave: 1, cutoff: 3200, gain: 0.08, length: 2, fx: 0.4 }),
    pump: true,
  },
  synthwave: {
    swing: 0,
    kick: 'x...x...x...x...',
    snare: '....x.......x...',
    clap: NONE,
    hat: 'x.x.x.x.x.x.x.x.',
    openHat: NONE,
    perc: NONE,
    hatGain: 0.16,
    bass: part({ pattern: 'x.x.x.x.x.x.x.x.', wave: 'sawtooth', octave: -2, cutoff: 700, gain: 0.3, length: 2 }),
    pad: { wave: 'sawtooth', cutoff: 1600, gain: 0.08 },
    arp: part({ pattern: 'xxxxxxxxxxxxxxxx', wave: 'square', octave: 0, cutoff: 2200, gain: 0.045, fx: 0.5 }),
    lead: part({ pattern: 'x.....x.x...x...', wave: 'sawtooth', octave: 1, cutoff: 3000, gain: 0.09, length: 4, fx: 0.5 }),
    pump: true,
  },
  chiptune: {
    swing: 0,
    kick: 'x.......x.......',
    snare: '....x.......x...',
    clap: NONE,
    hat: 'x.x.x.x.x.x.x.x.',
    openHat: NONE,
    perc: NONE,
    hatGain: 0.14,
    bass: {
      ...part({ pattern: 'x.x.x.x.x.x.x.x.', wave: 'square', octave: -1, cutoff: 3000, gain: 0.12, length: 1 }),
      octaveJump: true,
    },
    pad: null,
    arp: part({ pattern: 'xxxxxxxxxxxxxxxx', wave: 'square', octave: 1, cutoff: 5000, gain: 0.035 }),
    lead: part({ pattern: 'x.x.x...x.xxx...', wave: 'square', octave: 1, cutoff: 6000, gain: 0.075, length: 1, fx: 0.2 }),
    pump: false,
  },
  dnb: {
    swing: 0,
    kick: 'x.........x.....',
    snare: '....x.......x...',
    clap: NONE,
    hat: 'xxxxxxxxxxxxxxxx',
    openHat: NONE,
    perc: NONE,
    hatGain: 0.12,
    bass: part({ pattern: 'x.......x.......', wave: 'sawtooth', octave: -2, cutoff: 420, gain: 0.4, length: 7 }),
    pad: { wave: 'sawtooth', cutoff: 1200, gain: 0.07 },
    arp: null,
    lead: part({ pattern: 'x.......x...x...', wave: 'square', octave: 1, cutoff: 2500, gain: 0.08, length: 4, fx: 0.6 }),
    pump: false,
  },
  ambient: {
    swing: 0,
    kick: NONE,
    snare: NONE,
    clap: NONE,
    hat: '..x...x...x...x.',
    openHat: NONE,
    perc: NONE,
    hatGain: 0.07,
    bass: part({ pattern: 'x...............', wave: 'sine', octave: -2, cutoff: 500, gain: 0.35, length: 14 }),
    pad: { wave: 'sawtooth', cutoff: 900, gain: 0.11 },
    arp: part({ pattern: 'x..x..x..x..x...', wave: 'sine', octave: 1, cutoff: 3000, gain: 0.08, fx: 0.7, length: 2 }),
    lead: part({ pattern: 'x.......x.......', wave: 'triangle', octave: 1, cutoff: 4000, gain: 0.06, length: 8, fx: 0.8 }),
    pump: false,
  },
  trap: {
    swing: 0,
    kick: 'x......x..x.....',
    snare: '........x.......',
    clap: NONE,
    hat: 'x.x.x.x.x.xxx.x.',
    openHat: NONE,
    perc: NONE,
    hatGain: 0.16,
    bass: part({ pattern: 'x......x..x.....', wave: 'sine', octave: -2, cutoff: 320, gain: 0.55, length: 5 }),
    pad: { wave: 'triangle', cutoff: 1200, gain: 0.08 },
    arp: part({ pattern: 'x..x..x.x..x..x.', wave: 'triangle', octave: 1, cutoff: 4000, gain: 0.07, fx: 0.5, length: 2 }),
    lead: null,
    pump: false,
  },
  world: {
    swing: 0.06,
    kick: 'x.....x.x.......',
    snare: NONE,
    clap: NONE,
    hat: 'x.x.x.x.x.x.x.x.',
    openHat: NONE,
    perc: '...x..x....x.x..',
    hatGain: 0.11,
    bass: part({ pattern: 'x.....x.x.......', wave: 'triangle', octave: -2, cutoff: 800, gain: 0.45, length: 3 }),
    pad: { wave: 'sawtooth', cutoff: 1000, gain: 0.06 },
    arp: null,
    lead: part({ pattern: 'x.x.xx..x.x.x...', wave: 'sawtooth', octave: 1, cutoff: 2600, gain: 0.075, length: 1, fx: 0.4 }),
    pump: false,
  },
  electro: {
    swing: 0,
    kick: 'x...x...x...x...',
    snare: NONE,
    clap: '....x.......x...',
    hat: 'x.xxx.xxx.xxx.xx',
    openHat: '..x...x...x...x.',
    perc: NONE,
    hatGain: 0.13,
    bass: {
      ...part({ pattern: '..x.x.x...x.x.xx', wave: 'sawtooth', octave: -2, cutoff: 1300, gain: 0.26, length: 1 }),
      octaveJump: true,
    },
    pad: { wave: 'sawtooth', cutoff: 2200, gain: 0.06 },
    arp: part({ pattern: 'xxxxxxxxxxxxxxxx', wave: 'square', octave: 1, cutoff: 3200, gain: 0.04, fx: 0.35 }),
    lead: part({ pattern: 'x.x..x.x..x.x.x.', wave: 'sawtooth', octave: 1, cutoff: 3800, gain: 0.08, length: 2, fx: 0.35 }),
    pump: true,
  },
  // half-time drums, wide pumping chords and a chopped, bright lead
  futurebass: {
    swing: 0,
    kick: 'x.........x.....',
    snare: '........x.......',
    clap: '........x.......',
    hat: '..x...x...x...xx',
    openHat: NONE,
    perc: NONE,
    hatGain: 0.13,
    bass: part({ pattern: 'x.........x..x..', wave: 'sawtooth', octave: -2, cutoff: 650, gain: 0.32, length: 6 }),
    pad: { wave: 'sawtooth', cutoff: 2600, gain: 0.09 },
    arp: part({ pattern: 'x.x.x.x.x.x.x.x.', wave: 'square', octave: 1, cutoff: 3400, gain: 0.04, fx: 0.5 }),
    lead: part({ pattern: 'x..x..x...x.x...', wave: 'square', octave: 1, cutoff: 3600, gain: 0.08, length: 2, fx: 0.45 }),
    pump: true,
  },
  // dark, bouncy: 808 bass, rolling hats and a bell-like percussion
  phonk: {
    swing: 0.04,
    kick: 'x.....x...x.x...',
    snare: '....x.......x...',
    clap: NONE,
    hat: 'x.xxx.x.x.xxx.x.',
    openHat: NONE,
    perc: 'x..x..x...x..x..',
    hatGain: 0.12,
    bass: part({ pattern: 'x.....x...x.x...', wave: 'sine', octave: -2, cutoff: 360, gain: 0.55, length: 4 }),
    pad: { wave: 'triangle', cutoff: 1100, gain: 0.06 },
    arp: null,
    lead: part({ pattern: 'x...x.x.x...x.x.', wave: 'square', octave: 1, cutoff: 2200, gain: 0.07, length: 2, fx: 0.3 }),
    pump: false,
  },
  // shuffled two-step beat with a wobbly bass
  garage: {
    swing: 0.12,
    kick: 'x......x..x.....',
    snare: '....x.......x...',
    clap: NONE,
    hat: '..x...x...x..xx.',
    openHat: '......x.......x.',
    perc: NONE,
    hatGain: 0.15,
    bass: part({ pattern: 'x..x......x.x...', wave: 'sawtooth', octave: -2, cutoff: 800, gain: 0.3, length: 2 }),
    pad: { wave: 'triangle', cutoff: 1600, gain: 0.1 },
    arp: part({ pattern: 'x..x..x..x..x...', wave: 'sine', octave: 1, cutoff: 3000, gain: 0.07, fx: 0.6, length: 2 }),
    lead: part({ pattern: 'x.....x.x.....x.', wave: 'sine', octave: 1, cutoff: 4000, gain: 0.13, length: 3, fx: 0.5 }),
    pump: false,
  },
  // four-on-the-floor with an off-beat bass and a screaming lead: the finale sound
  hardstyle: {
    swing: 0,
    kick: 'x...x...x...x...',
    snare: NONE,
    clap: '....x.......x...',
    hat: 'x.x.x.x.x.x.x.x.',
    openHat: '..x...x...x...x.',
    perc: NONE,
    hatGain: 0.12,
    bass: part({ pattern: '..xx..xx..xx..xx', wave: 'sawtooth', octave: -2, cutoff: 1100, gain: 0.28, length: 1 }),
    pad: { wave: 'sawtooth', cutoff: 2400, gain: 0.07 },
    arp: part({ pattern: 'x.xxx.xxx.xxx.xx', wave: 'square', octave: 1, cutoff: 3000, gain: 0.035, fx: 0.35 }),
    lead: part({ pattern: 'x.x.x...x.x.xx..', wave: 'sawtooth', octave: 1, cutoff: 4200, gain: 0.085, length: 2, fx: 0.4 }),
    pump: true,
  },
};

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygianDominant: [0, 1, 4, 5, 7, 8, 10],
};

export interface Track {
  bpm: number;
  /** MIDI note of the key's root, around octave 4 (60 = C4). */
  root: number;
  scale: number[];
  /** Scale degree of the chord for each bar (0 = root chord), loops. */
  chords: number[];
  style: StyleId;
  seed: number;
}

const t = (style: StyleId, bpm: number, root: number, scale: number[], chords: number[], seed: number): Track => ({
  style,
  bpm,
  root,
  scale,
  chords,
  seed,
});

const { major, minor, dorian, phrygianDominant } = SCALES;

export const TRACKS: Record<string, Track> = {
  menu: t('house', 118, 60, major, [0, 4, 5, 3], 1),

  // Sky Stack: one track per height zone
  'stack-meadow': t('lofi', 84, 62, major, [0, 5, 3, 4], 11),
  'stack-sunset': t('house', 110, 65, dorian, [0, 3, 6, 4], 12),
  'stack-clouds': t('lofi', 90, 64, major, [3, 4, 2, 5], 13),
  'stack-aurora': t('ambient', 88, 57, minor, [0, 5, 2, 6], 14),
  'stack-strato': t('synthwave', 100, 59, minor, [0, 5, 3, 4], 15),
  'stack-orbit': t('synthwave', 108, 57, minor, [0, 3, 5, 4], 16),
  'stack-moon': t('ambient', 80, 62, dorian, [0, 3, 0, 4], 17),
  'stack-nebula': t('house', 122, 60, minor, [0, 5, 6, 4], 18),
  'stack-blackhole': t('trap', 140, 55, minor, [0, 0, 5, 6], 19),
  'stack-deep': t('ambient', 76, 57, minor, [0, 5, 3, 6], 20),

  // Pixel Pilot: one track per world
  'pilot-meadow': t('chiptune', 140, 60, major, [0, 4, 5, 3], 31),
  'pilot-desert': t('world', 108, 62, phrygianDominant, [0, 1, 0, 6], 32),
  'pilot-jungle': t('dnb', 172, 57, minor, [0, 5, 6, 4], 33),
  'pilot-ocean': t('lofi', 88, 60, dorian, [0, 3, 0, 4], 34),
  'pilot-candy': t('house', 124, 64, major, [0, 5, 3, 4], 35),
  'pilot-night': t('synthwave', 116, 57, minor, [0, 5, 3, 4], 36),
  'pilot-storm': t('dnb', 174, 53, minor, [0, 6, 5, 6], 37),
  'pilot-volcano': t('trap', 150, 52, phrygianDominant, [0, 1, 6, 1], 38),
  'pilot-aurora': t('ambient', 92, 64, major, [0, 4, 5, 3], 39),
  'pilot-space': t('synthwave', 104, 55, dorian, [0, 3, 6, 4], 40),

  // Beat Rush: one track per level. Level obstacles are placed on these beats.
  'beat-1': t('electro', 128, 60, minor, [0, 5, 3, 4], 51),
  'beat-2': t('chiptune', 140, 62, major, [0, 4, 5, 3], 52),
  'beat-3': t('house', 126, 57, dorian, [0, 3, 6, 4], 53),
  'beat-4': t('dnb', 170, 55, minor, [0, 5, 6, 4], 54),
  'beat-5': t('synthwave', 120, 59, minor, [0, 5, 3, 6], 55),
  'beat-6': t('electro', 136, 53, phrygianDominant, [0, 1, 6, 1], 56),
  'beat-7': t('futurebass', 132, 61, major, [0, 4, 5, 3], 57),
  'beat-8': t('world', 124, 57, phrygianDominant, [0, 1, 0, 6], 58),
  'beat-9': t('garage', 118, 58, dorian, [0, 3, 6, 4], 59),
  'beat-10': t('phonk', 150, 53, minor, [0, 5, 6, 4], 60),
  'beat-11': t('house', 128, 64, major, [0, 5, 3, 4], 65),
  'beat-12': t('dnb', 174, 55, minor, [0, 6, 5, 4], 66),
  'beat-13': t('chiptune', 126, 60, major, [0, 5, 3, 4], 67),
  'beat-14': t('futurebass', 132, 57, minor, [0, 5, 2, 6], 68),
  'beat-15': t('synthwave', 145, 55, dorian, [0, 3, 6, 4], 69),
  'beat-16': t('hardstyle', 150, 53, minor, [0, 5, 6, 4], 70),

  // Spin Drop: changes every few levels
  'spin-1': t('house', 122, 62, major, [0, 5, 3, 4], 61),
  'spin-2': t('synthwave', 112, 57, minor, [0, 3, 5, 4], 62),
  'spin-3': t('chiptune', 132, 60, major, [0, 4, 5, 3], 63),
  'spin-4': t('electro', 128, 55, minor, [0, 5, 6, 4], 64),

  // Hop Town: cheerful, changes with the distance walked
  'hop-1': t('world', 112, 64, major, [0, 3, 4, 0], 71),
  'hop-2': t('chiptune', 136, 62, major, [0, 5, 3, 4], 72),
  'hop-3': t('house', 120, 60, dorian, [0, 3, 6, 4], 73),

  // Rico Shot: cool agent vibe, changes with the level group
  'rico-1': t('trap', 140, 57, minor, [0, 5, 6, 4], 81),
  'rico-2': t('synthwave', 104, 55, dorian, [0, 3, 6, 4], 82),
  'rico-3': t('lofi', 86, 59, minor, [0, 5, 3, 6], 83),

  // Street Dash: energetic, gets faster the further you run
  'dash-1': t('trap', 150, 60, minor, [0, 5, 3, 4], 91),
  'dash-2': t('house', 126, 62, dorian, [0, 3, 6, 4], 92),
  'dash-3': t('electro', 132, 57, minor, [0, 5, 6, 4], 93),

  // Slam Hop: laid-back streetball beat in the menu, bouncy party groove on the court
  'slam-menu': t('lofi', 92, 58, dorian, [0, 3, 4, 3], 121),
  'slam-play': t('house', 124, 57, minor, [0, 5, 2, 6], 122),

  // Nose Up: bouncy chiptune in the menu, one track per height zone
  'nose-menu': t('chiptune', 132, 64, major, [0, 5, 3, 4], 130),
  'nose-1': t('house', 120, 64, major, [0, 4, 5, 3], 131),
  'nose-2': t('futurebass', 126, 62, major, [0, 5, 3, 4], 132),
  'nose-3': t('garage', 122, 60, dorian, [0, 3, 6, 4], 133),
  'nose-4': t('synthwave', 110, 57, minor, [0, 5, 2, 6], 134),
  'nose-5': t('electro', 128, 55, minor, [0, 5, 6, 4], 135),
  'nose-6': t('dnb', 172, 58, minor, [0, 6, 5, 4], 136),

  // Kick Flick: one track per world, plus boss music
  'kick-1': t('house', 124, 62, major, [0, 5, 3, 4], 111),
  'kick-2': t('world', 112, 60, dorian, [0, 3, 6, 4], 112),
  'kick-3': t('chiptune', 136, 64, major, [0, 4, 5, 3], 113),
  'kick-4': t('world', 104, 57, phrygianDominant, [0, 1, 0, 6], 114),
  'kick-5': t('dnb', 170, 55, minor, [0, 5, 6, 4], 115),
  'kick-6': t('synthwave', 118, 57, minor, [0, 5, 3, 6], 116),
  'kick-boss': t('trap', 146, 53, phrygianDominant, [0, 1, 6, 5], 117),
};

export type MusicEvent =
  | { kind: 'kick' }
  | { kind: 'snare'; gain: number }
  | { kind: 'clap' }
  | { kind: 'hat'; open: boolean; gain: number }
  | { kind: 'perc'; freq: number }
  | { kind: 'pump' }
  | { kind: 'pad'; midis: number[]; steps: number; wave: OscillatorType; cutoff: number; gain: number }
  | {
      kind: 'note';
      part: 'bass' | 'arp' | 'lead';
      midi: number;
      steps: number;
      wave: OscillatorType;
      cutoff: number;
      gain: number;
      fx: number;
    };

export function hit(pattern: string, step: number): boolean {
  return pattern.length > 0 && pattern[step % pattern.length] === 'x';
}

export function degreeToMidi(track: Track, degree: number, octave = 0): number {
  const len = track.scale.length;
  return track.root + track.scale[mod(degree, len)] + 12 * (Math.floor(degree / len) + octave);
}

export function midiToFreq(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Melody: a two-bar phrase that follows the chords, varied in bars 7 and 8 of each 8. */
export function leadDegree(track: Track, bar: number, step: number): number {
  const chord = track.chords[bar % track.chords.length];
  const phrase = (bar % 2) + (bar % 8 >= 6 ? 2 : 0);
  const r = hash(track.seed * 97 + phrase * 16 + step);
  const chordTones = [0, 2, 4, 7];
  const passing = [1, 3, 5];
  return r < 0.75
    ? chord + chordTones[Math.floor((r / 0.75) * chordTones.length)]
    : chord + passing[Math.floor(((r - 0.75) / 0.25) * passing.length)];
}

const ARP_ORDER = [0, 2, 4, 7, 4, 2];

/** All notes and drum hits for one 16th step of the song. */
export function stepEvents(track: Track, step: number): MusicEvent[] {
  const style = STYLES[track.style];
  const bar = Math.floor(step / 16);
  const s = step % 16;
  const chord = track.chords[bar % track.chords.length];
  const fill = bar % 8 === 7 && s >= 12;
  const withLead = style.lead !== null && (track.style === 'ambient' || bar % 16 >= 8);
  const ev: MusicEvent[] = [];

  if (hit(style.kick, s) && !(fill && s > 12)) {
    ev.push({ kind: 'kick' });
    if (style.pump) ev.push({ kind: 'pump' });
  }
  if (style.snare && (hit(style.snare, s) || fill)) ev.push({ kind: 'snare', gain: fill ? 0.35 + (s - 12) * 0.15 : 1 });
  if (hit(style.clap, s)) ev.push({ kind: 'clap' });
  if (hit(style.hat, s)) ev.push({ kind: 'hat', open: false, gain: style.hatGain * (s % 4 === 0 ? 1 : 0.7) });
  if (hit(style.openHat, s)) ev.push({ kind: 'hat', open: true, gain: style.hatGain });
  if (hit(style.perc, s)) ev.push({ kind: 'perc', freq: s % 2 === 0 ? 900 : 1400 });

  if (style.pad && s === 0) {
    ev.push({
      kind: 'pad',
      midis: [0, 2, 4].map((d) => degreeToMidi(track, chord + d)),
      steps: 16,
      ...style.pad,
    });
  }

  const b = style.bass;
  if (hit(b.pattern, s)) {
    const jump = b.octaveJump && Math.floor(s / 2) % 2 === 1 ? 1 : 0;
    ev.push(note('bass', degreeToMidi(track, chord, b.octave + jump), b));
  }

  const a = style.arp;
  if (a && hit(a.pattern, s)) {
    ev.push(note('arp', degreeToMidi(track, chord + ARP_ORDER[s % ARP_ORDER.length], a.octave), a));
  }

  const l = style.lead;
  if (l && withLead && hit(l.pattern, s)) {
    ev.push(note('lead', degreeToMidi(track, leadDegree(track, bar, s), l.octave), l));
  }
  return ev;
}

function note(partName: 'bass' | 'arp' | 'lead', midi: number, p: SynthPart): MusicEvent {
  return {
    kind: 'note',
    part: partName,
    midi,
    steps: p.length,
    wave: p.wave,
    cutoff: p.cutoff,
    gain: p.gain,
    fx: p.fx,
  };
}
