/** Height zones of Nose Up: each has its own sky, decoration and music. Pure data. */

export type Decor = 'meadow' | 'clouds' | 'sunset' | 'aurora' | 'space' | 'nebula';

export interface Zone {
  name: string;
  /** Score (points) at which the zone starts. */
  from: number;
  /** Sky gradient: top, middle, bottom. */
  sky: [string, string, string];
  accent: string;
  decor: Decor;
  music: string;
  /** Text color that reads well on this sky (HUD). */
  ink: 'light' | 'dark';
}

export const ZONES: readonly Zone[] = [
  { name: 'Wiesenhimmel', from: 0, sky: ['#48b6ff', '#8fd8ff', '#d9f6ff'], accent: '#7cff6b', decor: 'meadow', music: 'nose-1', ink: 'dark' },
  { name: 'Wolkenmeer', from: 1_000, sky: ['#6b8cff', '#a9c2ff', '#f2e9ff'], accent: '#ffffff', decor: 'clouds', music: 'nose-2', ink: 'dark' },
  { name: 'Abendrot', from: 2_500, sky: ['#3b2a7a', '#ff6f91', '#ffc36b'], accent: '#ffb347', decor: 'sunset', music: 'nose-3', ink: 'light' },
  { name: 'Polarlicht', from: 4_500, sky: ['#04101f', '#0b2a40', '#123d4a'], accent: '#2ee6c5', decor: 'aurora', music: 'nose-4', ink: 'light' },
  { name: 'Weltall', from: 7_000, sky: ['#02030a', '#0a0f2a', '#161a40'], accent: '#8fb6ff', decor: 'space', music: 'nose-5', ink: 'light' },
  { name: 'Nebula', from: 10_000, sky: ['#12002a', '#3a0f5c', '#0d2a5c'], accent: '#ff6bd5', decor: 'nebula', music: 'nose-6', ink: 'light' },
];

/** Zone index for a score. */
export function zoneFor(score: number): number {
  let z = 0;
  for (let i = 0; i < ZONES.length; i++) if (score >= ZONES[i].from) z = i;
  return z;
}
