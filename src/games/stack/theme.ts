import { mix } from '../../core/color';
import { smoothstep } from '../../core/math';

export type ZoneFeature = 'none' | 'aurora' | 'earth' | 'moon' | 'nebula' | 'blackhole' | 'galaxies';

export interface Zone {
  /** Tower height (blocks) where this zone starts. */
  at: number;
  label: string;
  top: string;
  bottom: string;
  /** Track id from audio/music.ts. */
  music: string;
  feature: ZoneFeature;
}

/** The sky changes the higher the tower gets: from a meadow up into deep space. */
export const ZONES: Zone[] = [
  { at: 0, label: '🌳 Wiese', top: '#4fb3ff', bottom: '#c4ecff', music: 'stack-meadow', feature: 'none' },
  { at: 12, label: '🌅 Abendrot', top: '#ff7e5f', bottom: '#ffd59a', music: 'stack-sunset', feature: 'none' },
  { at: 24, label: '☁️ Wolkenmeer', top: '#6a4c9c', bottom: '#f093b0', music: 'stack-clouds', feature: 'none' },
  { at: 36, label: '🌌 Polarlicht', top: '#071d3a', bottom: '#1f5f7a', music: 'stack-aurora', feature: 'aurora' },
  { at: 48, label: '🛰️ Stratosphäre', top: '#141a4a', bottom: '#4a5bb5', music: 'stack-strato', feature: 'none' },
  { at: 60, label: '🌍 Orbit', top: '#04040f', bottom: '#0e1a3a', music: 'stack-orbit', feature: 'earth' },
  { at: 75, label: '🌙 Mondbasis', top: '#05050c', bottom: '#1a1a2e', music: 'stack-moon', feature: 'moon' },
  { at: 90, label: '💜 Nebula', top: '#12041f', bottom: '#3d0f4f', music: 'stack-nebula', feature: 'nebula' },
  { at: 110, label: '🕳️ Schwarzes Loch', top: '#000000', bottom: '#140a1e', music: 'stack-blackhole', feature: 'blackhole' },
  { at: 135, label: '✨ Tiefes All', top: '#000000', bottom: '#0d0b2a', music: 'stack-deep', feature: 'galaxies' },
];

/** Blocks over which the sky blends into the next zone. */
const BLEND = 6;

export function zoneIndexAt(height: number): number {
  let index = 0;
  ZONES.forEach((z, i) => {
    if (height >= z.at) index = i;
  });
  return index;
}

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

/** 0..1: how visible a zone's special feature is at this height. */
export function featureAlpha(feature: ZoneFeature, height: number): number {
  const i = ZONES.findIndex((z) => z.feature === feature);
  if (i < 0) return 0;
  const start = ZONES[i].at;
  const fadeIn = smoothstep(start - BLEND, start, height);
  const next = ZONES[i + 1];
  // The last zone never ends (smoothstep with Infinity would give NaN).
  if (!next) return fadeIn;
  return fadeIn * (1 - smoothstep(next.at - 2, next.at + 4, height));
}

/** Each block gets its own color, slowly running through the rainbow. */
export function blockHue(level: number): number {
  return (190 + level * 11) % 360;
}
