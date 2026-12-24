/** Color sets of Spin Drop. Every level uses the next one. Danger fields always look the same. */
export interface Palette {
  name: string;
  bgTop: string;
  bgBottom: string;
  /** Soft light spots in the background. */
  glow: string;
  ring: string;
  ringSide: string;
  pillar: string;
  pillarSide: string;
  /** Finish platform, progress bar. */
  accent: string;
}

export const PALETTES: readonly Palette[] = [
  {
    name: 'Minze',
    bgTop: '#061a2b',
    bgBottom: '#0b4148',
    glow: '#2ee6c5',
    ring: '#3ee6b8',
    ringSide: '#13826b',
    pillar: '#f4f1ff',
    pillarSide: '#9c9ac8',
    accent: '#7dffe0',
  },
  {
    name: 'Gletscher',
    bgTop: '#050d24',
    bgBottom: '#143e73',
    glow: '#5cb8ff',
    ring: '#93d6ff',
    ringSide: '#3c78b6',
    pillar: '#ffd166',
    pillarSide: '#c47f1c',
    accent: '#c4ecff',
  },
  {
    name: 'Limette',
    bgTop: '#06140b',
    bgBottom: '#1d4220',
    glow: '#b8f03e',
    ring: '#bdf244',
    ringSide: '#6a9a1a',
    pillar: '#fff1d0',
    pillarSide: '#b8a06e',
    accent: '#e8ff8f',
  },
  {
    name: 'Sonne',
    bgTop: '#100d36',
    bgBottom: '#2e2575',
    glow: '#ffcc33',
    ring: '#ffd94a',
    ringSide: '#bf8d0d',
    pillar: '#6fe3ff',
    pillarSide: '#2a87b8',
    accent: '#ffe885',
  },
  {
    name: 'Wolke',
    bgTop: '#18202f',
    bgBottom: '#3d4d6b',
    glow: '#b8d4ff',
    ring: '#f2f5ff',
    ringSide: '#9aa8c8',
    pillar: '#4dd0e1',
    pillarSide: '#1d7f8e',
    accent: '#ffffff',
  },
  {
    name: 'Tiefsee',
    bgTop: '#021018',
    bgBottom: '#053d4d',
    glow: '#26c6da',
    ring: '#2ccbe0',
    ringSide: '#0d7482',
    pillar: '#ffe0a3',
    pillarSide: '#c09050',
    accent: '#90f3ff',
  },
  {
    name: 'Lavendel',
    bgTop: '#120b24',
    bgBottom: '#2f2054',
    glow: '#b39dff',
    ring: '#c6b5ff',
    ringSide: '#7560c4',
    pillar: '#7dffcf',
    pillarSide: '#2fae86',
    accent: '#e6ddff',
  },
  {
    name: 'Elektro',
    bgTop: '#03040b',
    bgBottom: '#0f1838',
    glow: '#4d7cff',
    ring: '#5584ff',
    ringSide: '#233fa3',
    pillar: '#c9ff4d',
    pillarSide: '#7fae1a',
    accent: '#9db8ff',
  },
];

/** Danger fields: glowing red-hot with dark stripes, the same in every level. */
export const DANGER = {
  hot: '#ff2d4a',
  core: '#ff8a2a',
  side: '#9c0f22',
  stripe: 'rgba(60,0,12,0.55)',
} as const;
