/** Hand designs of Daumen-Duell (only looks, never changes the rules). */

export type SkinStyle =
  | 'plain'
  | 'neon'
  | 'ring'
  | 'tattoo'
  | 'bandage'
  | 'glove'
  | 'ninja'
  | 'zombie'
  | 'robot'
  | 'alien'
  | 'ice'
  | 'lava'
  | 'galaxy'
  | 'rainbow'
  | 'gold'
  | 'diamond';

export interface ThumbSkin {
  id: string;
  name: string;
  price: number;
  /** Hand colors: base, shadow side, highlight. */
  skin: string;
  dark: string;
  light: string;
  nail: string;
  sleeve: string;
  cuff: string;
  style: SkinStyle;
  /** Glowing details (neon nails, lava cracks, LEDs). */
  glow?: string;
}

export const SKINS: readonly ThumbSkin[] = [
  { id: 'classic', name: 'Klassisch', price: 0, skin: '#f0bf98', dark: '#c4865e', light: '#ffe2c8', nail: '#ffd8cf', sleeve: '#2f6fd6', cuff: '#eef3fa', style: 'plain' },
  { id: 'neon', name: 'Neon-Nägel', price: 60, skin: '#e6b08a', dark: '#b87a55', light: '#ffd9bd', nail: '#39ffb0', sleeve: '#1d1f3a', cuff: '#39ffb0', style: 'neon', glow: '#39ffb0' },
  { id: 'ring', name: 'Goldring', price: 80, skin: '#d59b70', dark: '#a0663f', light: '#f6c9a2', nail: '#f6d0c8', sleeve: '#7a2fd6', cuff: '#ffd23f', style: 'ring' },
  { id: 'bandage', name: 'Verband', price: 100, skin: '#f1c4a0', dark: '#c98f68', light: '#ffe4cc', nail: '#ffdcd3', sleeve: '#4a5568', cuff: '#cbd5e0', style: 'bandage' },
  { id: 'tattoo', name: 'Tattoo', price: 120, skin: '#e7b28a', dark: '#b57852', light: '#ffd8b8', nail: '#2b2b33', sleeve: '#22262e', cuff: '#ff4d5e', style: 'tattoo' },
  { id: 'glove', name: 'Boxhandschuh', price: 150, skin: '#e8283c', dark: '#97101f', light: '#ff8590', nail: '#ffffff', sleeve: '#f4f4f4', cuff: '#e8283c', style: 'glove' },
  { id: 'ninja', name: 'Ninja', price: 170, skin: '#2a2d36', dark: '#121318', light: '#5a6070', nail: '#c9a27a', sleeve: '#121318', cuff: '#e23b3b', style: 'ninja' },
  { id: 'zombie', name: 'Zombie', price: 190, skin: '#9dbd84', dark: '#5c7a49', light: '#c9e3b0', nail: '#4b3b2a', sleeve: '#6b4f3a', cuff: '#4e3828', style: 'zombie' },
  { id: 'rainbow', name: 'Regenbogen', price: 220, skin: '#f2c3a0', dark: '#c98d66', light: '#ffe6d2', nail: '#ff5d73', sleeve: '#ffffff', cuff: '#ffcc33', style: 'rainbow' },
  { id: 'robot', name: 'Roboter', price: 240, skin: '#b8c4d2', dark: '#66758a', light: '#f2f7fc', nail: '#39d0ff', sleeve: '#363e4c', cuff: '#ffb020', style: 'robot', glow: '#39d0ff' },
  { id: 'alien', name: 'Alien', price: 260, skin: '#79dd79', dark: '#38924d', light: '#c8ffbc', nail: '#b04dff', sleeve: '#24123d', cuff: '#b04dff', style: 'alien', glow: '#b04dff' },
  { id: 'ice', name: 'Eiskristall', price: 290, skin: '#bfe8ff', dark: '#6aaedb', light: '#ffffff', nail: '#ffffff', sleeve: '#1b3d6e', cuff: '#bfe8ff', style: 'ice', glow: '#9fe2ff' },
  { id: 'lava', name: 'Lavahand', price: 320, skin: '#3e2a25', dark: '#1d1210', light: '#6e4c42', nail: '#ffb020', sleeve: '#2a1a18', cuff: '#ff6a1a', style: 'lava', glow: '#ff6a1a' },
  { id: 'galaxy', name: 'Galaxie', price: 350, skin: '#3d2b80', dark: '#1b1244', light: '#8566ff', nail: '#ff6bcf', sleeve: '#0d0a24', cuff: '#8566ff', style: 'galaxy', glow: '#ff6bcf' },
  { id: 'gold', name: 'Goldhand', price: 420, skin: '#f0bd45', dark: '#a8740e', light: '#fff2b3', nail: '#fff7d6', sleeve: '#2a1f06', cuff: '#f0bd45', style: 'gold', glow: '#fff2b3' },
  { id: 'diamond', name: 'Diamant', price: 500, skin: '#d4f3ff', dark: '#86c3e3', light: '#ffffff', nail: '#ff9de2', sleeve: '#2a2f55', cuff: '#d4f3ff', style: 'diamond', glow: '#ffffff' },
];

export function getSkin(id: string): ThumbSkin {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}
