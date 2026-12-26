/** The worlds of Street Dash: colors, styles, sky and skyline. Looks only. */
import { shade } from '../../core/color';
import { hash } from '../../core/math';
import { H, W, drawCircle, drawGlow } from '../../core/ui';
import { DASH } from './config';
import { ENDLESS, endlessVariant, worldAt } from './logic';

export interface VehicleLook {
  body: string;
  stripe: string;
  roof: string;
  window: string;
  kind: 'passenger' | 'cargo' | 'tank';
}

export type WorldId = 'harbor' | 'neon' | 'desert' | 'snow' | 'jungle' | 'blossom' | 'lava' | 'ocean' | 'sky' | 'space' | 'rainbow';
export type BuildingStyle = 'house' | 'tower' | 'shack' | 'chalet' | 'hut' | 'pastel' | 'forge' | 'dome' | 'cloud' | 'module';
export type BedStyle = 'lines' | 'neon' | 'sleepers' | 'planks' | 'glass' | 'grid';
export type BarrierStyle = 'stripes' | 'neon' | 'crate' | 'ice' | 'stone' | 'tech';
export type BlockStyle = 'crates' | 'vending' | 'barrels' | 'ice' | 'stone' | 'tech';

export interface ZoneLook {
  id: WorldId;
  name: string;
  icon: string;
  sky: [string, string, string];
  fog: string;
  night: boolean;
  /** Glowing neon accents (additive light) on the track and the vehicles. */
  glow: boolean;
  /** Snow caps on vehicles and obstacles. */
  snowy: boolean;
  /** Ground beyond the sidewalk (in the harbor: the sea). */
  ground: string;
  sidewalk: string;
  sidewalkLine: string;
  curb: string;
  bed: string;
  bedLine: string;
  bedStyle: BedStyle;
  rail: string;
  sleeper: string;
  lamp: string;
  light: string;
  vehicles: VehicleLook[];
  destinations: string[];
  ramp: string;
  rampLine: string;
  hurdle: [string, string];
  barrier: [string, string];
  barrierStyle: BarrierStyle;
  bar: [string, string];
  block: [string, string];
  blockStyle: BlockStyle;
  buildings: BuildingStyle;
  building: string[];
  roof: string;
  window: string;
  windowLit: string[];
  tunnel: { wall: string; inner: string; top: string };
  bridge: string;
}

const NEON_VEHICLES: VehicleLook[] = [
  { body: '#1c1a36', stripe: '#2ef2ff', roof: '#28264a', window: '#5ce1ff', kind: 'passenger' },
  { body: '#24112e', stripe: '#ff3df0', roof: '#321940', window: '#ff8af5', kind: 'passenger' },
  { body: '#14202e', stripe: '#b6ff3d', roof: '#1d2d40', window: '#b6ff3d', kind: 'cargo' },
];

const BASE_WORLDS: ZoneLook[] = [
  {
    id: 'harbor',
    name: 'Sonnenhafen',
    icon: '⚓',
    sky: ['#2f9cf5', '#79cbff', '#d9f3ff'],
    fog: '#d6efff',
    night: false,
    glow: false,
    snowy: false,
    ground: '#3f9fd6',
    sidewalk: '#e6d9bf',
    sidewalkLine: '#cdbb98',
    curb: '#f7f1e3',
    bed: '#a39d92',
    bedLine: '#8c867c',
    bedStyle: 'sleepers',
    rail: '#dfe4ea',
    sleeper: '#7d6b5a',
    lamp: '#2f4858',
    light: '#fff3c2',
    vehicles: [
      { body: '#f4ead2', stripe: '#e2402c', roof: '#d9cfb6', window: '#26445e', kind: 'passenger' },
      { body: '#2fb6a5', stripe: '#ffffff', roof: '#249484', window: '#1f3a4d', kind: 'passenger' },
      { body: '#f08a24', stripe: '#c9661a', roof: '#d77a1f', window: '#1f3a4d', kind: 'cargo' },
      { body: '#2d6fd6', stripe: '#1e54a8', roof: '#255fb8', window: '#1f3a4d', kind: 'cargo' },
    ],
    destinations: ['7 HAFEN', '3 STRAND', '12 MARKT'],
    ramp: '#b9824f',
    rampLine: '#8a5a32',
    hurdle: ['#ffffff', '#e8412e'],
    barrier: ['#d8d4cc', '#e8412e'],
    barrierStyle: 'stripes',
    bar: ['#ffcf2e', '#262626'],
    block: ['#c98a4b', '#8a5a2b'],
    blockStyle: 'crates',
    buildings: 'house',
    building: ['#ff8a73', '#ffd166', '#7fdcc0', '#8ecbff', '#f7f2e8', '#ffb3c7', '#c7a6ff'],
    roof: '#c8553d',
    window: '#2c4a63',
    windowLit: ['#2c4a63'],
    tunnel: { wall: '#b89f80', inner: '#5a4c3e', top: '#4caf50' },
    bridge: '#c98a5a',
  },
  {
    id: 'neon',
    name: 'Neon-City',
    icon: '🌃',
    sky: ['#05021a', '#1b0a46', '#62207e'],
    fog: '#3c1667',
    night: true,
    glow: true,
    snowy: false,
    ground: '#120f1c',
    sidewalk: '#262033',
    sidewalkLine: '#352d47',
    curb: '#ff3df0',
    bed: '#191723',
    bedLine: '#23202f',
    bedStyle: 'neon',
    rail: '#2ef2ff',
    sleeper: '#23202f',
    lamp: '#3a3550',
    light: '#7ff7ff',
    vehicles: NEON_VEHICLES,
    destinations: ['EXPRESS', 'ZENTRUM', 'NACHT 9'],
    ramp: '#3a3f5c',
    rampLine: '#2ef2ff',
    hurdle: ['#2ef2ff', '#ff3df0'],
    barrier: ['#2a2540', '#ff3df0'],
    barrierStyle: 'neon',
    bar: ['#ff3df0', '#2ef2ff'],
    block: ['#202a44', '#2ef2ff'],
    blockStyle: 'vending',
    buildings: 'tower',
    building: ['#1b1830', '#221a38', '#16202f', '#251a2f', '#1a1f3a'],
    roof: '#0f0d1c',
    window: '#2a2540',
    windowLit: ['#ffd66b', '#5ce1ff', '#ff8af5'],
    tunnel: { wall: '#221d36', inner: '#141022', top: '#2a2540' },
    bridge: '#2a2540',
  },
  {
    id: 'desert',
    name: 'Wüstenbahn',
    icon: '🌵',
    sky: ['#ff6f3c', '#ffad5a', '#ffe2a6'],
    fog: '#ffd9a0',
    night: false,
    glow: false,
    snowy: false,
    ground: '#e3a865',
    sidewalk: '#d39a5a',
    sidewalkLine: '#bf8549',
    curb: '#b07a45',
    bed: '#a77a56',
    bedLine: '#916747',
    bedStyle: 'sleepers',
    rail: '#cfd3d8',
    sleeper: '#6b4a32',
    lamp: '#5a3d28',
    light: '#ffe2a6',
    vehicles: [
      { body: '#8a4b2a', stripe: '#5e321b', roof: '#6e3b21', window: '#2b1d14', kind: 'cargo' },
      { body: '#d8d0c0', stripe: '#9c3b2a', roof: '#bfb6a6', window: '#2b1d14', kind: 'tank' },
      { body: '#a8382a', stripe: '#f2c14e', roof: '#842c20', window: '#3a2418', kind: 'passenger' },
    ],
    destinations: ['WEST', 'OASE', 'CANYON'],
    ramp: '#9c6b43',
    rampLine: '#6b4a32',
    hurdle: ['#c08a55', '#7a5233'],
    barrier: ['#b98552', '#7a5233'],
    barrierStyle: 'crate',
    bar: ['#8a5a35', '#f2c14e'],
    block: ['#5d8aa8', '#3d6680'],
    blockStyle: 'barrels',
    buildings: 'shack',
    building: ['#c98f5a', '#b87a4b', '#d9a66e', '#a86a3d'],
    roof: '#6e4a2e',
    window: '#3a2418',
    windowLit: ['#3a2418'],
    tunnel: { wall: '#c07a4c', inner: '#5e3a22', top: '#d98a5a' },
    bridge: '#7a5233',
  },
  {
    id: 'snow',
    name: 'Schneegipfel',
    icon: '🏔️',
    sky: ['#4f8fe0', '#9fcfff', '#eef8ff'],
    fog: '#eaf5ff',
    night: false,
    glow: false,
    snowy: true,
    ground: '#f4f9ff',
    sidewalk: '#e2ecf6',
    sidewalkLine: '#c9d7e6',
    curb: '#ffffff',
    bed: '#cbd8e5',
    bedLine: '#b7c6d6',
    bedStyle: 'sleepers',
    rail: '#76869a',
    sleeper: '#8b6b52',
    lamp: '#3b4a5c',
    light: '#fff6d6',
    vehicles: [
      { body: '#d63a3a', stripe: '#ffffff', roof: '#ffffff', window: '#23384f', kind: 'passenger' },
      { body: '#1f6fd1', stripe: '#ffd54f', roof: '#ffffff', window: '#23384f', kind: 'passenger' },
      { body: '#5b6b7c', stripe: '#ffd54f', roof: '#ffffff', window: '#23384f', kind: 'cargo' },
    ],
    destinations: ['GIPFEL', 'TAL', 'HÜTTE'],
    ramp: '#9a7a5e',
    rampLine: '#ffffff',
    hurdle: ['#ffffff', '#1f6fd1'],
    barrier: ['#dff3ff', '#8fd3ff'],
    barrierStyle: 'ice',
    bar: ['#ff7043', '#ffffff'],
    block: ['#bfe8ff', '#7cc6f2'],
    blockStyle: 'ice',
    buildings: 'chalet',
    building: ['#8d5a3b', '#a06a45', '#7a4b31', '#b07850'],
    roof: '#ffffff',
    window: '#ffd27a',
    windowLit: ['#ffd27a'],
    tunnel: { wall: '#8d99a6', inner: '#3e4a56', top: '#ffffff' },
    bridge: '#8d99a6',
  },
  {
    id: 'jungle',
    name: 'Dschungel-Express',
    icon: '🌴',
    sky: ['#3fae8f', '#9ee0b5', '#e7f7d4'],
    fog: '#cdebc4',
    night: false,
    glow: false,
    snowy: false,
    ground: '#3f8f4a',
    sidewalk: '#8c7a55',
    sidewalkLine: '#76664a',
    curb: '#6f8f54',
    bed: '#7a6b52',
    bedLine: '#665a45',
    bedStyle: 'planks',
    rail: '#c9c2a8',
    sleeper: '#5b3f26',
    lamp: '#4a3a24',
    light: '#ffe9a8',
    vehicles: [
      { body: '#3d7a3a', stripe: '#f2c14e', roof: '#2f6130', window: '#1d2b1a', kind: 'passenger' },
      { body: '#a0582c', stripe: '#3d7a3a', roof: '#83461f', window: '#2a1a10', kind: 'cargo' },
      { body: '#e0c48a', stripe: '#a0582c', roof: '#c9ad73', window: '#2a1a10', kind: 'tank' },
    ],
    destinations: ['TEMPEL', 'LAGUNE', 'URWALD'],
    ramp: '#8a6a3a',
    rampLine: '#5b3f26',
    hurdle: ['#c9a25a', '#3d7a3a'],
    barrier: ['#9a8a6a', '#3d7a3a'],
    barrierStyle: 'stone',
    bar: ['#8a5a35', '#7dff8a'],
    block: ['#8d8a78', '#5b6b4a'],
    blockStyle: 'stone',
    buildings: 'hut',
    building: ['#a8773f', '#8f6233', '#b98a4f', '#9c8a6a'],
    roof: '#c9a85a',
    window: '#2a1a10',
    windowLit: ['#2a1a10'],
    tunnel: { wall: '#7d8a6a', inner: '#3a3a28', top: '#3f8f4a' },
    bridge: '#7a5a34',
  },
  {
    id: 'blossom',
    name: 'Blütenstadt',
    icon: '🌸',
    sky: ['#6a4c9c', '#e98bb4', '#ffd9b0'],
    fog: '#f9cfd6',
    night: false,
    glow: false,
    snowy: false,
    ground: '#c7e3a0',
    sidewalk: '#f2e4dc',
    sidewalkLine: '#dfc9be',
    curb: '#ffffff',
    bed: '#b9a6b0',
    bedLine: '#a6929c',
    bedStyle: 'lines',
    rail: '#f4e9f0',
    sleeper: '#8a6a74',
    lamp: '#5a3a4a',
    light: '#ffe2b3',
    vehicles: [
      { body: '#ffffff', stripe: '#ff6fa8', roof: '#f3e6ef', window: '#3a2a48', kind: 'passenger' },
      { body: '#ffb3cf', stripe: '#7a4b8f', roof: '#f29cbd', window: '#3a2a48', kind: 'passenger' },
      { body: '#8fd3c4', stripe: '#ffffff', roof: '#78bfb0', window: '#2a3a48', kind: 'cargo' },
    ],
    destinations: ['BLÜTE', 'PARK', 'ALTSTADT'],
    ramp: '#c98aa4',
    rampLine: '#ffffff',
    hurdle: ['#ffffff', '#ff6fa8'],
    barrier: ['#fff4f8', '#ff6fa8'],
    barrierStyle: 'stripes',
    bar: ['#7a4b8f', '#ffd1e3'],
    block: ['#f3c8a0', '#c98a5a'],
    blockStyle: 'crates',
    buildings: 'pastel',
    building: ['#ffd1dc', '#fff0c9', '#d9f0e4', '#e2d6ff', '#ffe0c7'],
    roof: '#9a5a7a',
    window: '#4a3a5a',
    windowLit: ['#ffe2b3'],
    tunnel: { wall: '#d9b8c4', inner: '#5a3a4a', top: '#ff9fc4' },
    bridge: '#b07a90',
  },
  {
    id: 'lava',
    name: 'Lavawerk',
    icon: '🌋',
    sky: ['#1a0606', '#5a1408', '#d2491a'],
    fog: '#7a2a14',
    night: true,
    glow: true,
    snowy: false,
    ground: '#2a1410',
    sidewalk: '#3a2622',
    sidewalkLine: '#4a322c',
    curb: '#ff6a1a',
    bed: '#2a201e',
    bedLine: '#382a26',
    bedStyle: 'sleepers',
    rail: '#ffb06a',
    sleeper: '#1a1210',
    lamp: '#2a1c18',
    light: '#ffb06a',
    vehicles: [
      { body: '#3a3436', stripe: '#ff6a1a', roof: '#2a2426', window: '#ffb06a', kind: 'cargo' },
      { body: '#5a2a1a', stripe: '#ffd24a', roof: '#4a2216', window: '#ff8a3a', kind: 'tank' },
      { body: '#2c2c34', stripe: '#ff3a2a', roof: '#22222a', window: '#ffb06a', kind: 'passenger' },
    ],
    destinations: ['SCHMIEDE', 'KRATER', 'GLUT 7'],
    ramp: '#4a3a34',
    rampLine: '#ff6a1a',
    hurdle: ['#ffb06a', '#3a2622'],
    barrier: ['#3a3436', '#ff6a1a'],
    barrierStyle: 'tech',
    bar: ['#ff6a1a', '#2a1410'],
    block: ['#3a2a26', '#ff6a1a'],
    blockStyle: 'stone',
    buildings: 'forge',
    building: ['#2e2624', '#3a2e2a', '#262022', '#342826'],
    roof: '#1a1414',
    window: '#3a1a10',
    windowLit: ['#ff8a2a', '#ffb84a', '#ff5a1a'],
    tunnel: { wall: '#3a2a26', inner: '#1a1010', top: '#2a1410' },
    bridge: '#3a2e2a',
  },
  {
    id: 'ocean',
    name: 'Tiefsee-Station',
    icon: '🐠',
    sky: ['#021a3a', '#0a4a7a', '#2a9ac0'],
    fog: '#1a6a8a',
    night: true,
    glow: true,
    snowy: false,
    ground: '#c9b88a',
    sidewalk: '#5a7a88',
    sidewalkLine: '#4a6a78',
    curb: '#4af0ff',
    bed: '#3a5a6a',
    bedLine: '#4a6a7a',
    bedStyle: 'glass',
    rail: '#8affff',
    sleeper: '#2a4a5a',
    lamp: '#2a4a5a',
    light: '#8affff',
    vehicles: [
      { body: '#f2c14e', stripe: '#1a3a5a', roof: '#d9a83a', window: '#0a2a4a', kind: 'passenger' },
      { body: '#e8f4f8', stripe: '#ff7a5a', roof: '#c9dde4', window: '#0a2a4a', kind: 'passenger' },
      { body: '#3a6a8a', stripe: '#4af0ff', roof: '#2a5a7a', window: '#0a2a4a', kind: 'cargo' },
    ],
    destinations: ['RIFF', 'KUPPEL 3', 'TIEFE'],
    ramp: '#4a6a7a',
    rampLine: '#4af0ff',
    hurdle: ['#ffd84a', '#1a3a5a'],
    barrier: ['#5a7a88', '#4af0ff'],
    barrierStyle: 'tech',
    bar: ['#ff7a5a', '#ffffff'],
    block: ['#ff8a6a', '#c94a3a'],
    blockStyle: 'tech',
    buildings: 'dome',
    building: ['#8ab8c8', '#a8d0dc', '#7aa8b8', '#9ac4d0'],
    roof: '#4a7a8a',
    window: '#0a2a4a',
    windowLit: ['#8affff', '#ffd84a'],
    tunnel: { wall: '#4a6a78', inner: '#0a2a3a', top: '#c9b88a' },
    bridge: '#4a6a78',
  },
  {
    id: 'sky',
    name: 'Wolkenbahn',
    icon: '☁️',
    sky: ['#3a8aff', '#8ac8ff', '#fff4e0'],
    fog: '#f4f8ff',
    night: false,
    glow: false,
    snowy: false,
    ground: '#f6f9ff',
    sidewalk: '#e8eef8',
    sidewalkLine: '#d4deec',
    curb: '#ffd24a',
    bed: '#c9d4e6',
    bedLine: '#b6c2d8',
    bedStyle: 'planks',
    rail: '#ffd24a',
    sleeper: '#9aa8c0',
    lamp: '#8a6a3a',
    light: '#fff4c2',
    vehicles: [
      { body: '#ffffff', stripe: '#ffb02e', roof: '#eef2fa', window: '#2a4a7a', kind: 'passenger' },
      { body: '#7ac0ff', stripe: '#ffffff', roof: '#62a8e8', window: '#1a3a6a', kind: 'passenger' },
      { body: '#ffd24a', stripe: '#ff7a3a', roof: '#e8ba32', window: '#2a3a5a', kind: 'cargo' },
    ],
    destinations: ['GIPFEL', 'REGENBOGEN', 'WOLKE 7'],
    ramp: '#d9b86a',
    rampLine: '#ffffff',
    hurdle: ['#ffffff', '#ffb02e'],
    barrier: ['#ffffff', '#7ac0ff'],
    barrierStyle: 'stripes',
    bar: ['#ffb02e', '#ffffff'],
    block: ['#ffffff', '#c9d8f0'],
    blockStyle: 'ice',
    buildings: 'cloud',
    building: ['#ffffff', '#fff6e0', '#eaf2ff', '#fde8f0'],
    roof: '#ffd24a',
    window: '#3a6ab0',
    windowLit: ['#3a6ab0', '#ffd24a'],
    tunnel: { wall: '#e8eef8', inner: '#8a9ab8', top: '#ffffff' },
    bridge: '#d9b86a',
  },
  {
    id: 'space',
    name: 'Sternenstation',
    icon: '🚀',
    sky: ['#000008', '#060a24', '#1a1a4a'],
    fog: '#14143a',
    night: true,
    glow: true,
    snowy: false,
    ground: '#6a6a72',
    sidewalk: '#4a4a56',
    sidewalkLine: '#5a5a66',
    curb: '#7aff9a',
    bed: '#2a2a36',
    bedLine: '#3a3a48',
    bedStyle: 'grid',
    rail: '#7aff9a',
    sleeper: '#3a3a48',
    lamp: '#5a5a68',
    light: '#c2ffd8',
    vehicles: [
      { body: '#e8ecf4', stripe: '#3a8aff', roof: '#cdd4e2', window: '#0a1a3a', kind: 'passenger' },
      { body: '#3a3a4a', stripe: '#7aff9a', roof: '#2e2e3c', window: '#7aff9a', kind: 'cargo' },
      { body: '#f2f2f2', stripe: '#ff5a3a', roof: '#d8d8d8', window: '#0a1a3a', kind: 'tank' },
    ],
    destinations: ['MOND', 'ORBIT', 'MARS 1'],
    ramp: '#5a5a68',
    rampLine: '#7aff9a',
    hurdle: ['#7aff9a', '#2a2a36'],
    barrier: ['#d8dce6', '#3a8aff'],
    barrierStyle: 'tech',
    bar: ['#ff5a3a', '#ffffff'],
    block: ['#cdd4e2', '#3a8aff'],
    blockStyle: 'tech',
    buildings: 'module',
    building: ['#d8dce6', '#c2c8d6', '#e8ecf4', '#b8bfcf'],
    roof: '#8a90a0',
    window: '#0a1a3a',
    windowLit: ['#7aff9a', '#9ad8ff', '#ffd84a'],
    tunnel: { wall: '#8a8a94', inner: '#1a1a26', top: '#6a6a72' },
    bridge: '#8a90a0',
  },
];

/** Color variations of the endless world (it changes color every endlessLength meters). */
const ENDLESS_PALETTES: Array<{ name: string; a: string; b: string; c: string; sky: [string, string, string]; fog: string }> = [
  { name: 'Regenbogen-Rausch', a: '#ff3df0', b: '#2ef2ff', c: '#ffe94a', sky: ['#0a0220', '#3a0a5a', '#ff5a9a'], fog: '#6a1a6a' },
  { name: 'Smaragd-Rausch', a: '#3dff8a', b: '#2ab8ff', c: '#d4ff3a', sky: ['#001a14', '#003a3a', '#2ac89a'], fog: '#0a4a3a' },
  { name: 'Gold-Rausch', a: '#ffc21a', b: '#ff6a3a', c: '#fff4a0', sky: ['#1a0a00', '#4a2000', '#ff9a2a'], fog: '#5a2a0a' },
  { name: 'Eis-Rausch', a: '#9ad8ff', b: '#c9a8ff', c: '#ffffff', sky: ['#020a2a', '#1a2a6a', '#8ac0ff'], fog: '#2a3a7a' },
];

function endlessLook(p: (typeof ENDLESS_PALETTES)[number]): ZoneLook {
  return {
    ...BASE_WORLDS[1],
    id: 'rainbow',
    name: p.name,
    icon: '♾️',
    sky: p.sky,
    fog: p.fog,
    ground: shade(p.sky[0], 0.05),
    sidewalk: shade(p.sky[1], -0.35),
    sidewalkLine: shade(p.sky[1], -0.15),
    curb: p.a,
    bed: shade(p.sky[0], 0.08),
    bedLine: shade(p.sky[1], -0.2),
    bedStyle: 'grid',
    rail: p.b,
    light: p.c,
    vehicles: [
      { body: shade(p.sky[1], -0.3), stripe: p.a, roof: shade(p.sky[1], -0.2), window: p.b, kind: 'passenger' },
      { body: shade(p.sky[0], 0.1), stripe: p.b, roof: shade(p.sky[0], 0.2), window: p.a, kind: 'cargo' },
      { body: shade(p.sky[1], -0.1), stripe: p.c, roof: shade(p.sky[1], 0), window: p.c, kind: 'tank' },
    ],
    destinations: ['ENDLOS', 'WEITER!', 'NIE STOPP'],
    rampLine: p.a,
    hurdle: [p.b, p.a],
    barrier: [shade(p.sky[1], -0.3), p.a],
    bar: [p.a, p.b],
    block: [shade(p.sky[1], -0.25), p.b],
    windowLit: [p.a, p.b, p.c],
    tunnel: { wall: shade(p.sky[1], -0.2), inner: shade(p.sky[0], 0.05), top: p.a },
  };
}

/** Looks 0..9: the ten worlds. 10..13: the color variations of the endless world. */
export const ZONES: ZoneLook[] = [...BASE_WORLDS, ...ENDLESS_PALETTES.map(endlessLook)];

/** The look at a distance. */
export function lookIndex(z: number): number {
  const w = worldAt(z);
  if (w < ENDLESS) return w;
  return ENDLESS + (endlessVariant(z) % ENDLESS_PALETTES.length);
}

export function lookAt(z: number): ZoneLook {
  return ZONES[lookIndex(z)];
}

/** Name shown when a world starts, e.g. "Welt 3: Wüstenbahn". */
export function worldTitle(z: number): string {
  const w = worldAt(z);
  const L = lookAt(z);
  if (w < ENDLESS) return `Welt ${w + 1}: ${L.name}`;
  return `Endlos-Welt: ${L.name}`;
}

// ---------------------------------------------------------------- offscreen caches

/** An offscreen canvas, or null when there is no DOM (tests). */
export function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}

const SKYLINE_W = 900;
const SKYLINE_H = 230;
const SKYLINE_SCALE = 2;
const skylines = new Map<number, HTMLCanvasElement | null>();

function skyline(index: number): HTMLCanvasElement | null {
  if (!skylines.has(index)) {
    const c = makeCanvas(SKYLINE_W * SKYLINE_SCALE, SKYLINE_H * SKYLINE_SCALE);
    const g = c?.getContext('2d') ?? null;
    if (c && g) {
      g.scale(SKYLINE_SCALE, SKYLINE_SCALE);
      paintSkyline(g, index);
    }
    skylines.set(index, c && g ? c : null);
  }
  return skylines.get(index) ?? null;
}

let cloudSprite: HTMLCanvasElement | null | undefined;

function paintCloud(g: CanvasRenderingContext2D, x: number, y: number, s: number, color: string): void {
  const puffs: Array<[number, number, number]> = [
    [-34, 6, 18],
    [-14, -6, 24],
    [10, -10, 26],
    [32, 0, 19],
    [0, 8, 22],
  ];
  for (const [px, py, r] of puffs) drawCircle(g, x + px * s, y + py * s, r * s, color);
  g.fillStyle = color;
  g.fillRect(x - 40 * s, y + 4 * s, 80 * s, 16 * s);
}

export function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, alpha: number): void {
  if (cloudSprite === undefined) {
    cloudSprite = makeCanvas(240, 120);
    const g = cloudSprite?.getContext('2d');
    if (g) {
      g.scale(2, 2);
      paintCloud(g, 60, 38, 1, 'rgba(170,190,220,0.45)');
      paintCloud(g, 60, 32, 0.92, '#ffffff');
      paintCloud(g, 56, 28, 0.6, 'rgba(255,255,255,0.9)');
    }
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (cloudSprite) ctx.drawImage(cloudSprite, x - 60 * s, y - 36 * s, 120 * s, 60 * s);
  else paintCloud(ctx, x, y, s, '#ffffff');
  ctx.restore();
}

// ---------------------------------------------------------------- skylines (painted once)

function paintSkyline(g: CanvasRenderingContext2D, index: number): void {
  const base = SKYLINE_H;
  const rnd = (i: number) => hash(i * 13.37 + index * 101);
  const L = ZONES[index];
  switch (L.id) {
    case 'harbor': {
      // far hills
      g.fillStyle = '#9fc9e6';
      g.beginPath();
      g.moveTo(0, base);
      for (let x = 0; x <= SKYLINE_W; x += 20) g.lineTo(x, base - 40 - Math.sin(x * 0.01) * 18 - Math.sin(x * 0.033) * 8);
      g.lineTo(SKYLINE_W, base);
      g.fill();
      // town on the hill
      for (let i = 0; i < 46; i++) {
        const x = rnd(i) * SKYLINE_W;
        const w = 10 + rnd(i + 50) * 16;
        const h = 12 + rnd(i + 90) * 22;
        g.fillStyle = ['#c5dff0', '#b6d4ea', '#d6e8f4'][i % 3];
        g.fillRect(x, base - 30 - h, w, h + 30);
        g.fillStyle = '#e7a28f';
        g.beginPath();
        g.moveTo(x - 2, base - 30 - h);
        g.lineTo(x + w / 2, base - 38 - h);
        g.lineTo(x + w + 2, base - 30 - h);
        g.fill();
      }
      // lighthouse
      const lx = 120;
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(lx - 9, base - 20);
      g.lineTo(lx - 5, base - 110);
      g.lineTo(lx + 5, base - 110);
      g.lineTo(lx + 9, base - 20);
      g.fill();
      g.fillStyle = '#e8412e';
      for (let k = 0; k < 3; k++) g.fillRect(lx - 8 + k * 1.2, base - 40 - k * 26, 16 - k * 2.4, 11);
      g.fillStyle = '#3b4c5c';
      g.fillRect(lx - 8, base - 124, 16, 14);
      g.fillStyle = '#fff3a6';
      g.fillRect(lx - 5, base - 121, 10, 8);
      // cranes
      for (const cx of [560, 640, 760]) {
        g.strokeStyle = '#7f9fb8';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(cx, base - 10);
        g.lineTo(cx, base - 120);
        g.lineTo(cx + 70, base - 120);
        g.moveTo(cx - 25, base - 120);
        g.lineTo(cx, base - 120);
        g.moveTo(cx, base - 140);
        g.lineTo(cx + 70, base - 120);
        g.moveTo(cx, base - 140);
        g.lineTo(cx - 25, base - 120);
        g.moveTo(cx + 50, base - 120);
        g.lineTo(cx + 50, base - 80);
        g.stroke();
        g.fillStyle = '#e8412e';
        g.fillRect(cx - 4, base - 146, 8, 8);
      }
      // ships
      for (const [sx, c] of [
        [330, '#e8412e'],
        [450, '#2d6fd6'],
      ] as Array<[number, string]>) {
        g.fillStyle = '#ffffff';
        g.fillRect(sx + 20, base - 46, 36, 16);
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(sx, base - 30);
        g.lineTo(sx + 90, base - 30);
        g.lineTo(sx + 82, base - 14);
        g.lineTo(sx + 6, base - 14);
        g.fill();
        g.fillStyle = '#3b4c5c';
        g.fillRect(sx + 40, base - 60, 8, 14);
      }
      // sea
      const sea = g.createLinearGradient(0, base - 18, 0, base);
      sea.addColorStop(0, '#5fb3e3');
      sea.addColorStop(1, '#3f9fd6');
      g.fillStyle = sea;
      g.fillRect(0, base - 16, SKYLINE_W, 16);
      g.fillStyle = 'rgba(255,255,255,0.6)';
      for (let i = 0; i < 40; i++) g.fillRect(rnd(i + 300) * SKYLINE_W, base - 14 + rnd(i + 400) * 12, 10 + rnd(i) * 14, 1.5);
      break;
    }
    case 'neon': {
      for (let layer = 0; layer < 2; layer++) {
        const count = layer === 0 ? 40 : 30;
        for (let i = 0; i < count; i++) {
          const x = rnd(i + layer * 200) * SKYLINE_W - 20;
          const w = 22 + rnd(i + 70 + layer * 200) * 40;
          const h = (layer === 0 ? 90 : 50) + rnd(i + 140 + layer * 200) * (layer === 0 ? 130 : 90);
          g.fillStyle = layer === 0 ? '#1c1240' : '#120b2c';
          g.fillRect(x, base - h, w, h);
          if (rnd(i + 9) < 0.35) {
            g.fillRect(x + w / 2 - 1, base - h - 22, 2, 22);
          }
          // windows
          for (let wy = base - h + 6; wy < base - 6; wy += 7) {
            for (let wx = x + 4; wx < x + w - 4; wx += 6) {
              const k = hash(wx * 3.1 + wy * 7.7 + layer);
              if (k < 0.55) continue;
              g.fillStyle = k < 0.8 ? 'rgba(255,214,107,0.75)' : k < 0.92 ? 'rgba(92,225,255,0.8)' : 'rgba(255,138,245,0.8)';
              g.fillRect(wx, wy, 3, 3);
            }
          }
        }
      }
      // glow at the bottom
      const glow = g.createLinearGradient(0, base - 80, 0, base);
      glow.addColorStop(0, 'rgba(255,61,240,0)');
      glow.addColorStop(1, 'rgba(255,61,240,0.35)');
      g.fillStyle = glow;
      g.fillRect(0, base - 80, SKYLINE_W, 80);
      break;
    }
    case 'desert': {
      const mesa = (color: string, y0: number, seed: number, hMax: number) => {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(0, base);
        let x = 0;
        let i = 0;
        while (x < SKYLINE_W) {
          const flat = 30 + hash(seed + i) * 90;
          const h = y0 + hash(seed + i + 50) * hMax;
          const slope = 10 + hash(seed + i + 90) * 20;
          g.lineTo(x + slope, base - h);
          g.lineTo(x + slope + flat, base - h);
          g.lineTo(x + slope * 2 + flat, base - y0 * 0.3);
          x += slope * 2 + flat + hash(seed + i + 7) * 60;
          i++;
        }
        g.lineTo(SKYLINE_W, base);
        g.fill();
      };
      mesa('#e6936a', 40, 10, 60);
      mesa('#c86d4c', 20, 40, 46);
      // stripes on the mesas
      g.fillStyle = 'rgba(255,255,255,0.08)';
      for (let y = base - 90; y < base; y += 9) g.fillRect(0, y, SKYLINE_W, 2);
      break;
    }
    case 'snow': {
      const mountains = (color: string, snow: string, y0: number, seed: number, hMax: number) => {
        let x = -40;
        let i = 0;
        while (x < SKYLINE_W + 40) {
          const w = 120 + hash(seed + i) * 160;
          const h = y0 + hash(seed + i + 30) * hMax;
          const peak = x + w * (0.4 + hash(seed + i + 60) * 0.2);
          g.fillStyle = color;
          g.beginPath();
          g.moveTo(x, base);
          g.lineTo(peak, base - h);
          g.lineTo(x + w, base);
          g.fill();
          g.fillStyle = snow;
          g.beginPath();
          g.moveTo(peak, base - h);
          g.lineTo(peak - h * 0.32, base - h * 0.68);
          g.lineTo(peak - h * 0.12, base - h * 0.74);
          g.lineTo(peak + h * 0.04, base - h * 0.64);
          g.lineTo(peak + h * 0.18, base - h * 0.72);
          g.lineTo(peak + h * 0.34, base - h * 0.66);
          g.closePath();
          g.fill();
          x += w * 0.6;
          i++;
        }
      };
      mountains('#a9c2df', '#f4f9ff', 90, 5, 110);
      mountains('#7f9dc2', '#ffffff', 50, 77, 80);
      g.fillStyle = '#e8f2fb';
      g.fillRect(0, base - 10, SKYLINE_W, 10);
      break;
    }
    case 'jungle': {
      // misty mountains, a waterfall and a big temple
      const hills = (color: string, y0: number, seed: number, amp: number) => {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(0, base);
        for (let x = 0; x <= SKYLINE_W; x += 12) g.lineTo(x, base - y0 - Math.sin(x * 0.012 + seed) * amp - hash(x + seed) * 8);
        g.lineTo(SKYLINE_W, base);
        g.fill();
      };
      hills('#8fcfa4', 120, 1, 40);
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.fillRect(612, base - 168, 9, 120);
      g.fillStyle = 'rgba(255,255,255,0.4)';
      g.fillRect(606, base - 168, 21, 120);
      hills('#5fae7a', 70, 4, 30);
      // stepped temple
      g.fillStyle = '#9a9a7a';
      for (let k = 0; k < 5; k++) g.fillRect(300 + k * 10, base - 60 - k * 18, 120 - k * 20, 20);
      g.fillStyle = '#7a7a5a';
      g.fillRect(350, base - 160, 20, 16);
      g.fillStyle = '#3f8f4a';
      for (let k = 0; k < 6; k++) g.fillRect(304 + k * 18, base - 70 + (k % 2) * 6, 3, 28);
      hills('#3f8f4a', 30, 9, 16);
      // tree tops
      for (let i = 0; i < 60; i++) drawCircle(g, rnd(i) * SKYLINE_W, base - 24 - rnd(i + 9) * 22, 8 + rnd(i + 3) * 10, i % 2 ? '#2f7a3c' : '#3a8f48');
      break;
    }
    case 'blossom': {
      // soft hills, a castle on a hill, pink trees
      g.fillStyle = '#c9a0c8';
      g.beginPath();
      g.moveTo(0, base);
      for (let x = 0; x <= SKYLINE_W; x += 15) g.lineTo(x, base - 60 - Math.sin(x * 0.008) * 30 - Math.sin(x * 0.03) * 6);
      g.lineTo(SKYLINE_W, base);
      g.fill();
      // castle
      const cx = 560;
      g.fillStyle = '#f4e6f0';
      g.fillRect(cx - 40, base - 130, 80, 60);
      for (const tx of [-48, 38]) {
        g.fillRect(cx + tx, base - 150, 14, 80);
        g.fillStyle = '#9a5a7a';
        g.beginPath();
        g.moveTo(cx + tx - 3, base - 150);
        g.lineTo(cx + tx + 7, base - 172);
        g.lineTo(cx + tx + 17, base - 150);
        g.fill();
        g.fillStyle = '#f4e6f0';
      }
      g.fillStyle = '#9a5a7a';
      g.beginPath();
      g.moveTo(cx - 46, base - 130);
      g.lineTo(cx, base - 160);
      g.lineTo(cx + 46, base - 130);
      g.fill();
      g.fillStyle = '#6a4a7a';
      for (let k = 0; k < 4; k++) g.fillRect(cx - 30 + k * 18, base - 115, 6, 10);
      // pink tree blobs and roofs of the old town
      for (let i = 0; i < 44; i++) {
        const x = rnd(i) * SKYLINE_W;
        const w = 12 + rnd(i + 50) * 14;
        const h = 10 + rnd(i + 90) * 16;
        g.fillStyle = ['#ffe6ee', '#fff4dc', '#e6f4ec'][i % 3];
        g.fillRect(x, base - 28 - h, w, h + 28);
        g.fillStyle = '#b06a8a';
        g.beginPath();
        g.moveTo(x - 2, base - 28 - h);
        g.lineTo(x + w / 2, base - 36 - h);
        g.lineTo(x + w + 2, base - 28 - h);
        g.fill();
      }
      for (let i = 0; i < 40; i++) drawCircle(g, rnd(i + 200) * SKYLINE_W, base - 14 - rnd(i + 7) * 14, 9 + rnd(i + 5) * 8, i % 2 ? '#ffb3cf' : '#ff9fc4');
      break;
    }
    case 'lava': {
      // a big volcano with glowing streams and smoke, factory chimneys
      g.fillStyle = '#2a1210';
      g.beginPath();
      g.moveTo(180, base);
      g.lineTo(400, base - 190);
      g.lineTo(470, base - 190);
      g.lineTo(720, base);
      g.fill();
      const glow = g.createLinearGradient(0, base - 200, 0, base);
      glow.addColorStop(0, '#ffd24a');
      glow.addColorStop(1, '#ff3a1a');
      g.strokeStyle = glow;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(420, base - 188);
      g.quadraticCurveTo(400, base - 120, 360, base - 40);
      g.moveTo(450, base - 188);
      g.quadraticCurveTo(480, base - 100, 540, base - 20);
      g.stroke();
      drawGlow(g, 435, base - 192, 70, 'rgba(255,120,30,0.8)');
      g.fillStyle = 'rgba(60,40,40,0.6)';
      for (let i = 0; i < 9; i++) drawCircle(g, 430 + Math.sin(i) * 20 + i * 6, base - 200 - i * 14, 16 + i * 3, 'rgba(70,50,50,0.5)');
      // factory skyline
      for (let i = 0; i < 26; i++) {
        const x = rnd(i) * SKYLINE_W;
        const w = 20 + rnd(i + 3) * 40;
        const h = 20 + rnd(i + 6) * 50;
        g.fillStyle = '#1a0e0c';
        g.fillRect(x, base - h, w, h);
        if (rnd(i + 8) < 0.5) {
          g.fillRect(x + w * 0.3, base - h - 40, 7, 40);
          drawCircle(g, x + w * 0.3 + 3, base - h - 46, 6, 'rgba(90,60,60,0.5)');
        }
        g.fillStyle = 'rgba(255,140,40,0.8)';
        for (let k = 0; k < 3; k++) g.fillRect(x + 4 + k * 8, base - h + 8, 4, 3);
      }
      break;
    }
    case 'ocean': {
      // coral reef, kelp and far glass domes in the blue
      for (let i = 0; i < 8; i++) {
        const x = 60 + i * 115 + rnd(i) * 30;
        const r = 30 + rnd(i + 4) * 30;
        g.fillStyle = 'rgba(160,230,255,0.25)';
        g.beginPath();
        g.arc(x, base - 10, r, Math.PI, 0);
        g.fill();
        g.strokeStyle = 'rgba(200,250,255,0.5)';
        g.lineWidth = 1.5;
        g.stroke();
        g.fillStyle = 'rgba(255,230,120,0.8)';
        for (let k = 0; k < 4; k++) g.fillRect(x - r * 0.6 + k * r * 0.4, base - 18 - (k % 2) * 8, 4, 4);
      }
      g.strokeStyle = '#2a8a6a';
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i < 30; i++) {
        const x = rnd(i + 40) * SKYLINE_W;
        const h = 40 + rnd(i + 2) * 80;
        g.moveTo(x, base);
        g.quadraticCurveTo(x + 12, base - h / 2, x - 4, base - h);
      }
      g.stroke();
      for (let i = 0; i < 40; i++) {
        const x = rnd(i + 99) * SKYLINE_W;
        drawCircle(g, x, base - 6 - rnd(i) * 10, 6 + rnd(i + 1) * 10, ['#ff7a8a', '#ffb04a', '#c97aff', '#ff5a7a'][i % 4]);
      }
      g.fillStyle = '#c9b88a';
      g.fillRect(0, base - 8, SKYLINE_W, 8);
      break;
    }
    case 'sky': {
      // floating islands with waterfalls and a sea of clouds
      for (let i = 0; i < 6; i++) {
        const x = 70 + i * 150 + rnd(i) * 40;
        const y = base - 80 - rnd(i + 3) * 80;
        const w = 50 + rnd(i + 6) * 40;
        g.fillStyle = '#a8865a';
        g.beginPath();
        g.moveTo(x - w / 2, y);
        g.lineTo(x + w / 2, y);
        g.lineTo(x + w * 0.1, y + w * 0.7);
        g.closePath();
        g.fill();
        g.fillStyle = '#7ac86a';
        g.fillRect(x - w / 2, y - 6, w, 8);
        drawCircle(g, x - w * 0.2, y - 12, 9, '#5aa85a');
        drawCircle(g, x + w * 0.15, y - 14, 7, '#6ab86a');
        g.fillStyle = 'rgba(255,255,255,0.7)';
        g.fillRect(x + w * 0.3, y, 3, 40);
      }
      for (let i = 0; i < 36; i++) drawCircle(g, rnd(i) * SKYLINE_W, base - 4 - rnd(i + 5) * 16, 18 + rnd(i + 2) * 20, i % 3 ? '#ffffff' : '#eef4ff');
      break;
    }
    case 'space': {
      // the planet earth rising, moon mountains, antennas
      const ex = 640;
      const ey = base - 120;
      const eg = g.createRadialGradient(ex - 20, ey - 20, 10, ex, ey, 70);
      eg.addColorStop(0, '#7ad0ff');
      eg.addColorStop(0.7, '#2a6ac0');
      eg.addColorStop(1, '#0a2a6a');
      drawCircle(g, ex, ey, 70, eg);
      g.fillStyle = '#4aa86a';
      g.beginPath();
      g.ellipse(ex - 20, ey - 10, 24, 14, 0.4, 0, Math.PI * 2);
      g.ellipse(ex + 25, ey + 20, 18, 10, -0.3, 0, Math.PI * 2);
      g.fill();
      drawCircle(g, ex + 10, ey - 30, 14, 'rgba(255,255,255,0.6)');
      drawGlow(g, ex, ey, 100, 'rgba(120,200,255,0.35)');
      g.fillStyle = '#3a3a44';
      g.beginPath();
      g.moveTo(0, base);
      for (let x = 0; x <= SKYLINE_W; x += 18) g.lineTo(x, base - 30 - Math.abs(Math.sin(x * 0.011)) * 50 - hash(x) * 10);
      g.lineTo(SKYLINE_W, base);
      g.fill();
      for (const ax of [120, 280, 760]) {
        g.strokeStyle = '#9aa0b0';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(ax, base - 30);
        g.lineTo(ax, base - 110);
        g.stroke();
        g.beginPath();
        g.ellipse(ax, base - 110, 18, 8, -0.4, 0, Math.PI);
        g.stroke();
        drawCircle(g, ax, base - 112, 3, '#ff4a4a');
      }
      break;
    }
    case 'rainbow': {
      // synthwave: a grid floor towards the horizon, sun stripes and neon pyramids
      g.strokeStyle = L.curb;
      g.lineWidth = 1.5;
      g.globalAlpha = 0.7;
      g.beginPath();
      for (let i = 0; i < 12; i++) {
        const x = 50 + i * 75;
        g.moveTo(x, base - 50);
        g.lineTo(x + (x - 450) * 0.4, base);
      }
      for (let k = 0; k < 5; k++) {
        const y = base - 50 + k * k * 2.2;
        g.moveTo(0, y);
        g.lineTo(SKYLINE_W, y);
      }
      g.stroke();
      g.globalAlpha = 1;
      for (let i = 0; i < 7; i++) {
        const x = 40 + i * 130 + rnd(i) * 30;
        const h = 50 + rnd(i + 2) * 70;
        g.fillStyle = shade(L.sky[0], 0.1);
        g.beginPath();
        g.moveTo(x - h * 0.7, base - 48);
        g.lineTo(x, base - 48 - h);
        g.lineTo(x + h * 0.7, base - 48);
        g.fill();
        g.strokeStyle = i % 2 ? L.rail : L.curb;
        g.lineWidth = 2;
        g.stroke();
      }
      break;
    }
  }
}

// ---------------------------------------------------------------- sky

/** The parts of the sky that never move: gradient, sun, moon, planets, light rays. */
function paintSkyBase(g: CanvasRenderingContext2D, index: number): void {
  const z = ZONES[index];
  const hy = DASH.horizonY;
  const grad = g.createLinearGradient(0, 0, 0, hy + 20);
  grad.addColorStop(0, z.sky[0]);
  grad.addColorStop(0.6, z.sky[1]);
  grad.addColorStop(1, z.sky[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, hy + 40);
  const stars = (count: number, alpha: number) => {
    for (let i = 0; i < count; i++) {
      const r = 0.5 + hash(i * 1.7 + index) * 1.2;
      g.fillStyle = `rgba(255,255,255,${(alpha * (0.4 + hash(i * 2.9) * 0.6)).toFixed(2)})`;
      g.fillRect(hash(i * 3.1 + index) * W, hash(i * 7.3 + index) * (hy - 30), r, r);
    }
  };
  switch (z.id) {
    case 'harbor':
      drawGlow(g, 340, 80, 120, 'rgba(255,250,210,0.8)');
      drawCircle(g, 340, 80, 30, '#fffbe6');
      break;
    case 'neon':
      stars(60, 0.6);
      drawGlow(g, 92, 86, 70, 'rgba(200,180,255,0.5)');
      drawCircle(g, 92, 86, 24, '#f2ecff');
      drawCircle(g, 103, 80, 21, z.sky[0]);
      break;
    case 'desert': {
      drawGlow(g, 225, hy - 50, 220, 'rgba(255,230,150,0.55)');
      g.save();
      g.beginPath();
      g.rect(0, 0, W, hy - 6);
      g.clip();
      const sg = g.createLinearGradient(0, hy - 120, 0, hy);
      sg.addColorStop(0, '#fff3b0');
      sg.addColorStop(1, '#ff8a3d');
      drawCircle(g, 225, hy - 40, 62, sg);
      g.fillStyle = z.sky[2];
      for (let k = 0; k < 4; k++) g.fillRect(150, hy - 40 + k * 9, 150, 2 + k);
      g.restore();
      break;
    }
    case 'snow':
      drawGlow(g, 110, 70, 100, 'rgba(255,255,240,0.7)');
      drawCircle(g, 110, 70, 22, '#fffef5');
      break;
    case 'jungle': {
      drawGlow(g, 330, 60, 140, 'rgba(255,255,200,0.6)');
      drawCircle(g, 330, 60, 26, '#fffde0');
      // sun rays through the mist
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        g.fillStyle = 'rgba(255,255,220,0.07)';
        g.beginPath();
        g.moveTo(330, 60);
        g.lineTo(60 + i * 70, hy + 40);
        g.lineTo(100 + i * 70, hy + 40);
        g.fill();
      }
      g.restore();
      break;
    }
    case 'blossom': {
      drawGlow(g, 120, hy - 60, 200, 'rgba(255,200,150,0.6)');
      drawCircle(g, 120, hy - 50, 40, '#fff0d0');
      stars(20, 0.5);
      break;
    }
    case 'lava': {
      drawGlow(g, 225, hy, 300, 'rgba(255,90,20,0.35)');
      for (let i = 0; i < 30; i++) {
        g.fillStyle = `rgba(255,${120 + Math.floor(hash(i) * 80)},40,0.6)`;
        g.fillRect(hash(i * 5.1) * W, hash(i * 2.7) * hy, 1.5, 1.5);
      }
      break;
    }
    case 'ocean': {
      // light from the surface far above
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) {
        const x = 30 + i * 70;
        g.fillStyle = 'rgba(160,230,255,0.06)';
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + 30, 0);
        g.lineTo(x + 70, hy + 40);
        g.lineTo(x + 10, hy + 40);
        g.fill();
      }
      g.restore();
      g.fillStyle = 'rgba(200,240,255,0.25)';
      for (let x = 0; x < W; x += 30) g.fillRect(x, 8 + Math.sin(x * 0.07) * 4, 22, 2);
      break;
    }
    case 'sky': {
      drawGlow(g, 360, 70, 160, 'rgba(255,240,200,0.8)');
      drawCircle(g, 360, 70, 30, '#fffdf0');
      // a rainbow
      const cols = ['#ff5a5a', '#ffb02e', '#ffe94a', '#5ad85a', '#4aa8ff', '#9a6aff'];
      g.save();
      g.globalAlpha = 0.35;
      g.lineWidth = 6;
      cols.forEach((c, i) => {
        g.strokeStyle = c;
        g.beginPath();
        g.arc(120, hy + 30, 150 - i * 6, Math.PI * 1.05, Math.PI * 1.75);
        g.stroke();
      });
      g.restore();
      break;
    }
    case 'space': {
      stars(160, 0.9);
      // nebula
      drawGlow(g, 120, 80, 140, 'rgba(160,80,255,0.25)');
      drawGlow(g, 340, 140, 120, 'rgba(60,140,255,0.2)');
      // ringed planet
      drawCircle(g, 110, 70, 20, '#e8b86a');
      g.strokeStyle = 'rgba(255,230,180,0.8)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.ellipse(110, 70, 36, 9, -0.3, 0, Math.PI * 2);
      g.stroke();
      break;
    }
    case 'rainbow': {
      stars(70, 0.7);
      // striped synth sun
      g.save();
      g.beginPath();
      g.rect(0, 0, W, hy - 4);
      g.clip();
      const sg = g.createLinearGradient(0, hy - 150, 0, hy);
      sg.addColorStop(0, z.light);
      sg.addColorStop(1, z.curb);
      drawCircle(g, 225, hy - 50, 80, sg);
      g.fillStyle = z.sky[1];
      for (let k = 0; k < 6; k++) g.fillRect(140, hy - 70 + k * 12, 170, 2 + k * 1.2);
      g.restore();
      drawGlow(g, 225, hy - 50, 160, 'rgba(255,255,255,0.12)');
      break;
    }
  }
}

const skyBases = new Map<number, HTMLCanvasElement | null>();

function skyBase(index: number): HTMLCanvasElement | null {
  if (!skyBases.has(index)) {
    const c = makeCanvas(W * 2, (DASH.horizonY + 40) * 2);
    const g = c?.getContext('2d') ?? null;
    if (c && g) {
      g.scale(2, 2);
      paintSkyBase(g, index);
    }
    skyBases.set(index, c && g ? c : null);
  }
  return skyBases.get(index) ?? null;
}

/** Sky, sun or moon, clouds and the skyline of one world. */
export function drawSky(ctx: CanvasRenderingContext2D, index: number, t: number, camX: number, alpha = 1): void {
  const z = ZONES[index];
  const hy = DASH.horizonY;
  ctx.save();
  ctx.globalAlpha = alpha;
  const base = skyBase(index);
  if (base) ctx.drawImage(base, 0, 0, W, hy + 40);
  else paintSkyBase(ctx, index);

  switch (z.id) {
    case 'harbor':
    case 'blossom':
    case 'jungle': {
      const n = z.id === 'harbor' ? 6 : 4;
      for (let i = 0; i < n; i++) {
        const x = ((hash(i * 3.3) * (W + 260) + t * (6 + i * 1.5)) % (W + 260)) - 130;
        drawCloud(ctx, x, 50 + hash(i * 7.1) * 110, 0.55 + hash(i * 5.7) * 0.5, z.id === 'blossom' ? 0.6 : 0.9);
      }
      // birds
      ctx.strokeStyle = z.id === 'blossom' ? 'rgba(90,50,80,0.7)' : 'rgba(40,60,80,0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const x = ((t * (14 + i * 3) + i * 140) % (W + 80)) - 40;
        const y = 120 + Math.sin(t * 0.7 + i) * 18 + i * 14;
        const f = Math.sin(t * 6 + i * 2) * 3;
        ctx.moveTo(x - 7, y - f);
        ctx.quadraticCurveTo(x - 3, y - 4, x, y);
        ctx.quadraticCurveTo(x + 3, y - 4, x + 7, y - f);
      }
      ctx.stroke();
      break;
    }
    case 'neon':
    case 'rainbow': {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2; i++) {
        const bx = i === 0 ? 110 : 340;
        const ang = -Math.PI / 2 + Math.sin(t * 0.5 + i * 2.2) * 0.45;
        const len = 330;
        ctx.fillStyle = i === 0 ? 'rgba(46,242,255,0.08)' : 'rgba(255,61,240,0.08)';
        ctx.beginPath();
        ctx.moveTo(bx, hy);
        ctx.lineTo(bx + Math.cos(ang - 0.05) * len, hy + Math.sin(ang - 0.05) * len);
        ctx.lineTo(bx + Math.cos(ang + 0.05) * len, hy + Math.sin(ang + 0.05) * len);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      if (z.id === 'neon') {
        // a blimp with a screen
        const bx = ((t * 9) % (W + 200)) - 100;
        ctx.fillStyle = '#2a2450';
        ctx.beginPath();
        ctx.ellipse(bx, 70, 44, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = Math.sin(t * 2) > 0 ? '#ff3df0' : '#2ef2ff';
        ctx.fillRect(bx - 22, 66, 44, 7);
      }
      break;
    }
    case 'desert': {
      for (let i = 0; i < 3; i++) {
        const x = ((hash(i * 9.1) * (W + 200) + t * (4 + i)) % (W + 200)) - 100;
        drawCloud(ctx, x, 40 + i * 34, 0.5, 0.35);
      }
      // circling vulture
      const a = t * 0.6;
      const vx = 300 + Math.cos(a) * 40;
      const vy = 90 + Math.sin(a) * 12;
      ctx.strokeStyle = 'rgba(60,30,20,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(vx - 10, vy - 2);
      ctx.quadraticCurveTo(vx - 4, vy - 6, vx, vy);
      ctx.quadraticCurveTo(vx + 4, vy - 6, vx + 10, vy - 2);
      ctx.stroke();
      break;
    }
    case 'snow': {
      for (let i = 0; i < 5; i++) {
        const x = ((hash(i * 4.9) * (W + 260) + t * (5 + i)) % (W + 260)) - 130;
        drawCloud(ctx, x, 40 + hash(i * 2.9) * 110, 0.5 + hash(i * 3.1) * 0.4, 0.8);
      }
      break;
    }
    case 'lava': {
      // drifting smoke clouds
      for (let i = 0; i < 4; i++) {
        const x = ((hash(i * 4.9) * (W + 260) + t * (3 + i)) % (W + 260)) - 130;
        ctx.save();
        ctx.globalAlpha *= 0.35;
        drawCircle(ctx, x, 60 + i * 30, 40 + i * 6, '#3a2422');
        drawCircle(ctx, x + 40, 66 + i * 30, 30, '#3a2422');
        ctx.restore();
      }
      break;
    }
    case 'ocean': {
      // fish swarm and a whale far away
      ctx.fillStyle = 'rgba(200,240,255,0.55)';
      for (let i = 0; i < 18; i++) {
        const x = ((t * 18 + hash(i) * 120 + i * 9) % (W + 120)) - 60;
        const y = 120 + Math.sin(t + i * 0.5) * 10 + hash(i * 3) * 30;
        ctx.beginPath();
        ctx.ellipse(x, y, 4, 1.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const wx = W - ((t * 6) % (W + 300)) + 150;
      ctx.fillStyle = 'rgba(10,40,80,0.55)';
      ctx.beginPath();
      ctx.ellipse(wx, 70, 60, 16, 0, 0, Math.PI * 2);
      ctx.moveTo(wx + 55, 70);
      ctx.lineTo(wx + 85, 56);
      ctx.lineTo(wx + 80, 80);
      ctx.fill();
      break;
    }
    case 'sky': {
      for (let i = 0; i < 6; i++) {
        const x = ((hash(i * 4.9) * (W + 260) + t * (8 + i * 2)) % (W + 260)) - 130;
        drawCloud(ctx, x, 30 + hash(i * 2.9) * 150, 0.6 + hash(i * 3.1) * 0.6, 0.95);
      }
      // a hot air balloon
      const bx = 80 + Math.sin(t * 0.2) * 30;
      const by = 110 + Math.sin(t * 0.5) * 6;
      ctx.fillStyle = '#ff6a5a';
      ctx.beginPath();
      ctx.arc(bx, by, 16, Math.PI * 0.85, Math.PI * 2.15);
      ctx.lineTo(bx, by + 24);
      ctx.fill();
      ctx.fillStyle = '#ffd24a';
      ctx.fillRect(bx - 3, by - 16, 6, 30);
      ctx.fillStyle = '#8a5a3a';
      ctx.fillRect(bx - 4, by + 26, 8, 6);
      break;
    }
    case 'space': {
      // a shooting star and a satellite
      const k = (t * 0.3) % 1;
      if (k < 0.25) {
        const sx = 60 + k * 1200;
        ctx.strokeStyle = `rgba(255,255,255,${(1 - k * 4).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx, 40 + k * 300);
        ctx.lineTo(sx - 40, 30 + k * 300);
        ctx.stroke();
      }
      const sx = ((t * 12) % (W + 60)) - 30;
      ctx.fillStyle = '#c8ccd8';
      ctx.fillRect(sx - 3, 150, 6, 6);
      ctx.fillStyle = '#3a6ac0';
      ctx.fillRect(sx - 14, 151, 9, 4);
      ctx.fillRect(sx + 5, 151, 9, 4);
      break;
    }
  }

  // skyline, bottom on the horizon
  const img = skyline(index);
  const x0 = W / 2 - SKYLINE_W / 2 - camX * 5;
  if (img) ctx.drawImage(img, x0, hy - SKYLINE_H + 3, SKYLINE_W, SKYLINE_H);
  else {
    ctx.save();
    ctx.translate(x0, hy - SKYLINE_H + 3);
    paintSkyline(ctx, index);
    ctx.restore();
  }
  if (z.id === 'neon' || z.id === 'space') {
    // blinking antenna lights
    for (let i = 0; i < 8; i++) {
      if (Math.sin(t * 3 + i * 1.3) < 0.2) continue;
      drawCircle(ctx, x0 + hash(i * 5.5) * SKYLINE_W, hy - 70 - hash(i * 8.1) * 130, 1.8, '#ff4d5e');
    }
  }
  ctx.restore();
}

/** Soft haze on the horizon, drawn over the ground. */
export function drawHaze(ctx: CanvasRenderingContext2D, index: number, alpha = 1): void {
  const hy = DASH.horizonY;
  const fog = ZONES[index].fog;
  const g = ctx.createLinearGradient(0, hy - 34, 0, hy + 80);
  g.addColorStop(0, `${fog}00`);
  g.addColorStop(0.35, `${fog}dd`);
  g.addColorStop(1, `${fog}00`);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = g;
  ctx.fillRect(0, hy - 34, W, 114);
  ctx.restore();
}

/** Weather in front of everything: snow, dust, rain, petals, embers, bubbles, sparkles. */
export function drawWeather(ctx: CanvasRenderingContext2D, index: number, t: number, speed: number): void {
  const id = ZONES[index].id;
  switch (id) {
    case 'snow': {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 70; i++) {
        const fall = 40 + hash(i) * 60;
        const x = (hash(i * 3.7) * W + Math.sin(t + i) * 20 + W) % W;
        const y = (hash(i * 5.3) * H + t * fall) % H;
        const r = 1 + hash(i * 9.1) * 2.2;
        ctx.fillRect(x - r / 2, y - r / 2, r, r);
      }
      break;
    }
    case 'neon': {
      ctx.strokeStyle = 'rgba(160,200,255,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 45; i++) {
        const x = hash(i * 2.3) * W;
        const y = (hash(i * 6.1) * H + t * 900) % H;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3, y + 16);
      }
      ctx.stroke();
      break;
    }
    case 'desert': {
      ctx.fillStyle = 'rgba(255,230,180,0.5)';
      for (let i = 0; i < 26; i++) {
        const x = W - ((hash(i * 4.1) * W + t * (60 + speed * 4)) % W);
        const y = DASH.horizonY + 40 + hash(i * 7.7) * (H - DASH.horizonY - 60);
        ctx.fillRect(x, y, 2.5, 1.5);
      }
      break;
    }
    case 'blossom': {
      ctx.fillStyle = 'rgba(255,170,200,0.85)';
      for (let i = 0; i < 34; i++) {
        const x = (hash(i * 3.7) * W + Math.sin(t * 1.3 + i) * 30 + t * 20 + W) % W;
        const y = (hash(i * 5.3) * H + t * (30 + hash(i) * 40)) % H;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 2 + i);
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.2, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'jungle': {
      // fireflies and falling leaves
      ctx.fillStyle = 'rgba(90,160,60,0.8)';
      for (let i = 0; i < 14; i++) {
        const x = (hash(i * 3.1) * W + Math.sin(t + i) * 30 + W) % W;
        const y = (hash(i * 6.3) * H + t * 50) % H;
        ctx.fillRect(x, y, 4, 2);
      }
      break;
    }
    case 'lava': {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 30; i++) {
        const x = (hash(i * 3.7) * W + Math.sin(t * 2 + i) * 14) % W;
        const y = H - ((hash(i * 5.3) * H + t * (50 + hash(i) * 70)) % H);
        const r = 1 + hash(i * 9.1) * 2;
        ctx.fillStyle = i % 3 ? 'rgba(255,140,40,0.8)' : 'rgba(255,220,90,0.9)';
        ctx.fillRect(x, y, r, r);
      }
      ctx.restore();
      break;
    }
    case 'ocean': {
      ctx.strokeStyle = 'rgba(210,250,255,0.6)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 28; i++) {
        const x = (hash(i * 3.7) * W + Math.sin(t * 2 + i) * 8) % W;
        const y = H - ((hash(i * 5.3) * H + t * (40 + hash(i) * 50)) % H);
        const r = 1.5 + hash(i * 9.1) * 3;
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.stroke();
      break;
    }
    case 'space':
    case 'rainbow': {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = id === 'space' ? 'rgba(200,220,255,0.5)' : 'rgba(255,200,255,0.45)';
      for (let i = 0; i < 24; i++) {
        // stars rushing past
        const ang = hash(i * 2.1) * Math.PI * 2;
        const k = (t * (0.5 + speed * 0.02) + hash(i * 4.7)) % 1;
        const r = 40 + k * k * 400;
        const x = W / 2 + Math.cos(ang) * r;
        const y = DASH.horizonY + Math.sin(ang) * r * 0.8;
        ctx.fillRect(x, y, 1 + k * 2.5, 1 + k * 2.5);
      }
      ctx.restore();
      break;
    }
    default:
      break;
  }
}
