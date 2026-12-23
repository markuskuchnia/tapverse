import { mix } from '../../core/color';
import { smoothstep } from '../../core/math';

export interface Zone {
  /** Tower height (blocks) where this zone starts. */
  at: number;
  label: string;
  top: string;
  bottom: string;
}

/** The sky changes the higher the tower gets: from a meadow up into deep space. */
export const ZONES: Zone[] = [
  { at: 0, label: '🌳 Wiese', top: '#4fb3ff', bottom: '#c4ecff' },
  { at: 15, label: '🌅 Abendrot', top: '#ff7e5f', bottom: '#ffd59a' },
  { at: 30, label: '☁️ Wolkenmeer', top: '#6a4c9c', bottom: '#f093b0' },
  { at: 45, label: '🌌 Stratosphäre', top: '#141a4a', bottom: '#4a5bb5' },
  { at: 60, label: '🚀 Weltraum', top: '#04040f', bottom: '#151236' },
  { at: 100, label: '🪐 Tiefes All', top: '#000000', bottom: '#2a0b3d' },
];

/** Blocks over which the sky blends into the next zone. */
const BLEND = 6;

export function skyAt(height: number): { top: string; bottom: string } {
  for (let i = 0; i < ZONES.length - 1; i++) {
    const a = ZONES[i];
    const b = ZONES[i + 1];
    if (height < b.at) {
      const t = smoothstep(b.at - BLEND, b.at, height);
      return { top: mix(a.top, b.top, t), bottom: mix(a.bottom, b.bottom, t) };
    }
  }
  const last = ZONES[ZONES.length - 1];
  return { top: last.top, bottom: last.bottom };
}

/** Each block gets its own color, slowly running through the rainbow. */
export function blockHue(level: number): number {
  return (190 + level * 11) % 360;
}
