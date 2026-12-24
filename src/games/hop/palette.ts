import { hexToRgb } from '../../core/color';
import { clamp01, smoothstep } from '../../core/math';

/** Colors of one row. Rows far away get the colors of the next zone, so the world changes slowly. */
export interface Palette {
  grassA: string;
  grassB: string;
  /** Small blades and tufts on the meadow. */
  blade: string;
  /** Front face of raised grass (the dirt edge). */
  dirt: string;
  dirtDark: string;
  canopy: string;
  canopy2: string;
  trunk: string;
  rock: string;
  bush: string;
  water: string;
  waterDeep: string;
  road: string;
  roadLine: string;
  curb: string;
  railBed: string;
  sleeper: string;
  flowers: readonly string[];
}

export type Ambient = 'petals' | 'leaves' | 'fireflies' | 'snow';

export interface Zone {
  from: number;
  name: string;
  ambient: Ambient;
  pal: Palette;
}

export const ZONES: readonly Zone[] = [
  {
    from: 0,
    name: '🌼 Blumenwiese',
    ambient: 'petals',
    pal: {
      grassA: '#8fdc5c',
      grassB: '#82d150',
      blade: '#5fb63c',
      dirt: '#8a6442',
      dirtDark: '#5e4029',
      canopy: '#3fbf5a',
      canopy2: '#8be05a',
      trunk: '#8a5a36',
      rock: '#a9b2bd',
      bush: '#2fa863',
      water: '#3cc4f2',
      waterDeep: '#1f8fd6',
      road: '#555b69',
      roadLine: '#f2f4f7',
      curb: '#c9ced8',
      railBed: '#9a8f82',
      sleeper: '#7a5236',
      flowers: ['#ffffff', '#ffe066', '#ff8fb8', '#b48cff'],
    },
  },
  {
    from: 50,
    name: '🍂 Herbstwald',
    ambient: 'leaves',
    pal: {
      grassA: '#d6bf5a',
      grassB: '#cbb14c',
      blade: '#a88d32',
      dirt: '#86583a',
      dirtDark: '#5a3825',
      canopy: '#f0873a',
      canopy2: '#ffbe3d',
      trunk: '#7a4b2c',
      rock: '#b3aaa0',
      bush: '#c9602f',
      water: '#3ab0e4',
      waterDeep: '#1f7cc4',
      road: '#5a5660',
      roadLine: '#fff1d6',
      curb: '#cfc6bb',
      railBed: '#9c8a74',
      sleeper: '#6e4a31',
      flowers: ['#fff3d6', '#ff7a3d', '#b5452f', '#ffd23f'],
    },
  },
  {
    from: 120,
    name: '🌙 Mondnacht',
    ambient: 'fireflies',
    pal: {
      grassA: '#3f9e7c',
      grassB: '#38926f',
      blade: '#2b7a5c',
      dirt: '#4a5568',
      dirtDark: '#2e3646',
      canopy: '#2f8f74',
      canopy2: '#5cc79a',
      trunk: '#5a4538',
      rock: '#8d9bb0',
      bush: '#2a7a6c',
      water: '#2f7fdc',
      waterDeep: '#1d4fa8',
      road: '#3b4052',
      roadLine: '#cfe3ff',
      curb: '#8f9ab0',
      railBed: '#6f6c78',
      sleeper: '#4f3b30',
      flowers: ['#dff6ff', '#9be8ff', '#ffd76b', '#d59bff'],
    },
  },
  {
    from: 200,
    name: '❄️ Schneegipfel',
    ambient: 'snow',
    pal: {
      grassA: '#eef5fc',
      grassB: '#e2ecf7',
      blade: '#c3d3e6',
      dirt: '#7d8aa3',
      dirtDark: '#56627a',
      canopy: '#2f7a62',
      canopy2: '#4f9c7f',
      trunk: '#6a4a36',
      rock: '#9aa8bd',
      bush: '#3f8a73',
      water: '#5fb8e8',
      waterDeep: '#2c74b8',
      road: '#4a5163',
      roadLine: '#ffffff',
      curb: '#dfe8f3',
      railBed: '#8a8796',
      sleeper: '#5c4536',
      flowers: ['#ffffff', '#bfe6ff', '#ff9cc6', '#ffe9a8'],
    },
  },
];

/** Rows over which one zone fades into the next. */
const FADE = 10;

function toHex(c: number[]): string {
  return '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

/** Mixes two hex colors and returns hex again (so shade() still works on it). */
export function mixHex(a: string, b: string, t: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const k = clamp01(t);
  return toHex(A.map((v, i) => v + (B[i] - v) * k));
}

export function zoneIndex(row: number): number {
  let index = 0;
  ZONES.forEach((z, i) => {
    if (row >= z.from) index = i;
  });
  return index;
}

/** How the world is lit at a row: a multiply color (day = white), lamp strength and polar lights. */
export interface Light {
  tint: [number, number, number];
  /** 0..1: how much lamps, headlights and windows glow. */
  lamps: number;
  /** 0..1: polar lights in the sky (snow zone). */
  aurora: number;
}

const LIGHT_KEYS: readonly { row: number; tint: [number, number, number]; lamps: number; aurora: number }[] = [
  { row: 0, tint: [255, 255, 255], lamps: 0, aurora: 0 },
  { row: 44, tint: [255, 252, 245], lamps: 0, aurora: 0 },
  { row: 60, tint: [255, 228, 200], lamps: 0, aurora: 0 },
  { row: 112, tint: [235, 170, 160], lamps: 0.55, aurora: 0 },
  { row: 124, tint: [92, 110, 190], lamps: 1, aurora: 0 },
  { row: 192, tint: [92, 110, 190], lamps: 1, aurora: 0.2 },
  { row: 206, tint: [150, 172, 228], lamps: 0.8, aurora: 1 },
];

export function lightAt(row: number): Light {
  const keys = LIGHT_KEYS;
  if (row <= keys[0].row) return { tint: [...keys[0].tint], lamps: keys[0].lamps, aurora: 0 };
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i];
    if (row < b.row) {
      const a = keys[i - 1];
      const k = smoothstep(a.row, b.row, row);
      return {
        tint: a.tint.map((v, j) => v + (b.tint[j] - v) * k) as [number, number, number],
        lamps: a.lamps + (b.lamps - a.lamps) * k,
        aurora: a.aurora + (b.aurora - a.aurora) * k,
      };
    }
  }
  const last = keys[keys.length - 1];
  return { tint: [...last.tint], lamps: last.lamps, aurora: last.aurora };
}

/** Night amount 0..1 for a row (how much lights glow). */
export function nightAmount(row: number): number {
  return lightAt(row).lamps;
}

export function paletteFor(row: number): Palette {
  const i = zoneIndex(row + FADE);
  const zone = ZONES[i];
  const prev = ZONES[Math.max(0, i - 1)];
  const k = i === 0 ? 1 : smoothstep(zone.from - FADE, zone.from, row);
  if (k >= 1) return zone.pal;
  const a = prev.pal;
  const b = zone.pal;
  const out = {} as Record<keyof Palette, unknown>;
  for (const key of Object.keys(a) as (keyof Palette)[]) {
    const va = a[key];
    const vb = b[key];
    out[key] = typeof va === 'string' && typeof vb === 'string' ? mixHex(va, vb, k) : k < 0.5 ? va : vb;
  }
  return out as Palette;
}

export const CAR_COLORS = ['#ff5a5f', '#3fa7ff', '#ffc23d', '#9b6bff', '#2ed3a0', '#ff8a3d', '#f4f6fb', '#ff6fb5', '#5a6bff', '#3d4456'];
export const TRAIN_COLORS = [
  { body: '#e8474c', stripe: '#ffffff' },
  { body: '#2f7de0', stripe: '#ffd84d' },
  { body: '#ffc93d', stripe: '#2b2f3a' },
  { body: '#2fbf8f', stripe: '#ffffff' },
  { body: '#f4f6fb', stripe: '#e8474c' },
  { body: '#7a5cff', stripe: '#9cf0ff' },
];
