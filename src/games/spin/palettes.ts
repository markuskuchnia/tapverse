/** Color worlds of Spin Drop. Every level uses the next one. Danger fields always look the same. */

/** Which animated scene is drawn behind the tower (see backdrop.ts). */
export type BackdropKind =
  | 'space'
  | 'aurora'
  | 'jungle'
  | 'sunset'
  | 'city'
  | 'ocean'
  | 'crystal'
  | 'synth'
  | 'desert'
  | 'storm';

/** Surface detail on the ring tops (besides the tile seams every ring has). */
export type RingPattern = 'grooves' | 'studs' | 'hex';

export interface Palette {
  name: string;
  backdrop: BackdropKind;
  bgTop: string;
  /** Middle of the sky (horizon glow). */
  bgMid: string;
  bgBottom: string;
  /** Main light color of the world: nebulae, auroras, fireflies ... */
  glow: string;
  /** Second light color for variety. */
  glow2: string;
  /** Depth fog at the bottom of the screen. */
  fog: string;
  ring: string;
  ringSide: string;
  pattern: RingPattern;
  pillar: string;
  pillarSide: string;
  /** Finish platform, progress bar. */
  accent: string;
}

export const PALETTES: readonly Palette[] = [
  {
    name: 'Sternennebel',
    backdrop: 'space',
    bgTop: '#03040f',
    bgMid: '#140b33',
    bgBottom: '#24124a',
    glow: '#c06bff',
    glow2: '#2ee6c5',
    fog: '#1a0d3a',
    ring: '#3ee6b8',
    ringSide: '#13826b',
    pattern: 'grooves',
    pillar: '#f4f1ff',
    pillarSide: '#9c9ac8',
    accent: '#7dffe0',
  },
  {
    name: 'Polarlicht',
    backdrop: 'aurora',
    bgTop: '#020814',
    bgMid: '#0a2342',
    bgBottom: '#16466e',
    glow: '#4dffc3',
    glow2: '#9b7bff',
    fog: '#0f3354',
    ring: '#93d6ff',
    ringSide: '#3c78b6',
    pattern: 'hex',
    pillar: '#ffd166',
    pillarSide: '#c47f1c',
    accent: '#c4ecff',
  },
  {
    name: 'Glühwald',
    backdrop: 'jungle',
    bgTop: '#020a06',
    bgMid: '#0b2814',
    bgBottom: '#16401f',
    glow: '#d6ff5c',
    glow2: '#5cffb0',
    fog: '#0d2e16',
    ring: '#bdf244',
    ringSide: '#6a9a1a',
    pattern: 'studs',
    pillar: '#fff1d0',
    pillarSide: '#b8a06e',
    accent: '#e8ff8f',
  },
  {
    name: 'Abendrot',
    backdrop: 'sunset',
    bgTop: '#1c1250',
    bgMid: '#9a3474',
    bgBottom: '#ff9a52',
    glow: '#ffb35c',
    glow2: '#ff5fa2',
    fog: '#c85a6a',
    ring: '#5ee0ff',
    ringSide: '#1f7fae',
    pattern: 'grooves',
    pillar: '#fff3d6',
    pillarSide: '#c9a46e',
    accent: '#ffe885',
  },
  {
    name: 'Neonstadt',
    backdrop: 'city',
    bgTop: '#05041a',
    bgMid: '#1c0d3c',
    bgBottom: '#3a1452',
    glow: '#ff4fd8',
    glow2: '#38e1ff',
    fog: '#2a0f45',
    ring: '#f2f5ff',
    ringSide: '#8f9cc4',
    pattern: 'hex',
    pillar: '#4dd0e1',
    pillarSide: '#1d7f8e',
    accent: '#ffffff',
  },
  {
    name: 'Tiefsee',
    backdrop: 'ocean',
    bgTop: '#0a5a78',
    bgMid: '#053a52',
    bgBottom: '#021622',
    glow: '#5cf2ff',
    glow2: '#7d8bff',
    fog: '#03202e',
    ring: '#2ccbe0',
    ringSide: '#0d7482',
    pattern: 'studs',
    pillar: '#ffe0a3',
    pillarSide: '#c09050',
    accent: '#90f3ff',
  },
  {
    name: 'Kristallhöhle',
    backdrop: 'crystal',
    bgTop: '#07040f',
    bgMid: '#1d1038',
    bgBottom: '#2c1854',
    glow: '#c49bff',
    glow2: '#5ce1ff',
    fog: '#1e1040',
    ring: '#c6b5ff',
    ringSide: '#7560c4',
    pattern: 'hex',
    pillar: '#7dffcf',
    pillarSide: '#2fae86',
    accent: '#e6ddff',
  },
  {
    name: 'Elektro',
    backdrop: 'synth',
    bgTop: '#02030a',
    bgMid: '#160a36',
    bgBottom: '#3a0e4e',
    glow: '#ff3fd0',
    glow2: '#4d7cff',
    fog: '#250b40',
    ring: '#5584ff',
    ringSide: '#233fa3',
    pattern: 'grooves',
    pillar: '#c9ff4d',
    pillarSide: '#7fae1a',
    accent: '#9db8ff',
  },
  {
    name: 'Wüstennacht',
    backdrop: 'desert',
    bgTop: '#050a26',
    bgMid: '#1d2456',
    bgBottom: '#4a3566',
    glow: '#ffe2a8',
    glow2: '#8fb4ff',
    fog: '#3a2a55',
    ring: '#ffe3b0',
    ringSide: '#b4864e',
    pattern: 'studs',
    pillar: '#3fd0c0',
    pillarSide: '#167a72',
    accent: '#fff0cc',
  },
  {
    name: 'Gewitter',
    backdrop: 'storm',
    bgTop: '#06080f',
    bgMid: '#182038',
    bgBottom: '#2c3654',
    glow: '#a9c8ff',
    glow2: '#d6b8ff',
    fog: '#1c2440',
    ring: '#a7b8ff',
    ringSide: '#4a5bb0',
    pattern: 'grooves',
    pillar: '#ffcf5a',
    pillarSide: '#b8861c',
    accent: '#dfe6ff',
  },
];

/** Danger fields: glowing lava with a dark crust, the same in every level. */
export const DANGER = {
  hot: '#ff2d4a',
  core: '#ffb02a',
  side: '#9c0f22',
  crust: '#2a0710',
} as const;
