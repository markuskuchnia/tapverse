import { hexToRgb } from '../../core/color';
import { clamp01, smoothstep } from '../../core/math';

/** Colors of one row. Rows far away get the colors of the next zone, so the world changes slowly. */
export interface Palette {
  grassA: string;
  grassB: string;
  /** Front face of raised grass (the dirt edge). */
  dirt: string;
  canopy: string;
  canopy2: string;
  trunk: string;
  rock: string;
  bush: string;
  water: string;
  waterDeep: string;
  road: string;
  roadLine: string;
  railBed: string;
  flowers: readonly string[];
}

export interface Zone {
  from: number;
  name: string;
  pal: Palette;
}

export const ZONES: readonly Zone[] = [
  {
    from: 0,
    name: '🌼 Blumenwiese',
    pal: {
      grassA: '#8fdc5c',
      grassB: '#7bca4b',
      dirt: '#7a5a3c',
      canopy: '#3fbf5a',
      canopy2: '#7ddc4f',
      trunk: '#8a5a36',
      rock: '#a9b2bd',
      bush: '#2fa863',
      water: '#3cc4f2',
      waterDeep: '#1f8fd6',
      road: '#555b69',
      roadLine: '#f2f4f7',
      railBed: '#9a8f82',
      flowers: ['#ffffff', '#ffe066', '#ff8fb8'],
    },
  },
  {
    from: 50,
    name: '🍂 Herbstwald',
    pal: {
      grassA: '#d9c45c',
      grassB: '#cdb64e',
      dirt: '#81573a',
      canopy: '#f0873a',
      canopy2: '#e0523a',
      trunk: '#7a4b2c',
      rock: '#b3aaa0',
      bush: '#c9602f',
      water: '#3ab0e4',
      waterDeep: '#1f7cc4',
      road: '#5a5660',
      roadLine: '#fff1d6',
      railBed: '#9c8a74',
      flowers: ['#fff3d6', '#ff7a3d', '#b5452f'],
    },
  },
  {
    from: 120,
    name: '🌙 Mondnacht',
    pal: {
      grassA: '#3f9e7c',
      grassB: '#378f70',
      dirt: '#3d4a5c',
      canopy: '#2f8f74',
      canopy2: '#5cc79a',
      trunk: '#5a4538',
      rock: '#8d9bb0',
      bush: '#2a7a6c',
      water: '#2f7fdc',
      waterDeep: '#1d4fa8',
      road: '#3b4052',
      roadLine: '#cfe3ff',
      railBed: '#6f6c78',
      flowers: ['#dff6ff', '#9be8ff', '#ffd76b'],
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

/** Night amount 0..1 for a row (used for the dark overlay and lights). */
export function nightAmount(row: number): number {
  return smoothstep(ZONES[2].from - FADE, ZONES[2].from, row);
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

export const CAR_COLORS = ['#ff5a5f', '#3fa7ff', '#ffc23d', '#9b6bff', '#2ed3a0', '#ff8a3d', '#f4f6fb', '#ff6fb5'];
export const TRAIN_COLORS = [
  { body: '#e8474c', stripe: '#ffffff' },
  { body: '#2f7de0', stripe: '#ffd84d' },
  { body: '#ffc93d', stripe: '#2b2f3a' },
  { body: '#2fbf8f', stripe: '#ffffff' },
];
