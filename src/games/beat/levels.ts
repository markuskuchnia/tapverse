/**
 * The 16 Beat Rush levels. Every obstacle sits on a beat of the level's music track.
 * Levels are written as a list of moves ("jump on beat 8 over one spike") and built by
 * the Builder, which plays them while building. That is why every level is beatable.
 */
import { Builder } from './builder';
import { BEAT } from './config';
import type { LevelData, Span } from './logic';
import { WORLDS } from './worlds';

export interface Palette {
  skyTop: string;
  skyBottom: string;
  /** Background shapes (parallax). */
  far: string;
  ground: string;
  /** Glowing lines: ground edge, block edges. */
  line: string;
  block: string;
  spike: string;
  /** Highlights and particles. */
  accent: string;
}

/** Which detailed background a level uses (see backdrop.ts). */
export type Scenery = 'city' | 'party' | 'ocean' | 'jungle' | 'synth' | 'volcano' | 'ice' | 'temple' | 'space' | 'clouds';

export interface LevelSpec {
  /** 1..16 */
  n: number;
  name: string;
  scenery: Scenery;
  difficulty: string;
  /** Difficulty as 1..10 bars in the level select. */
  stars: number;
  /** What is new in this level (shown in the level select). */
  news?: string;
  track: string;
  bpm: number;
  pxPerBeat: number;
  beats: number;
  palette: Palette;
  script(b: Builder): void;
}

export interface Level {
  spec: LevelSpec;
  data: LevelData;
  /** Verified inputs that collect all three secret coins. */
  solution: Span[];
  /** Verified inputs without the optional moves for the coins. */
  basic: Span[];
}

export const LEVELS: LevelSpec[] = [
  {
    n: 1,
    stars: 1,
    name: 'Neon-Start',
    scenery: 'city',
    difficulty: 'Leicht',
    track: 'beat-1',
    bpm: 128,
    pxPerBeat: 150,
    beats: 112,
    palette: {
      skyTop: '#060f2e',
      skyBottom: '#0c4a7a',
      far: '#1d78c4',
      ground: '#051229',
      line: '#3ee8ff',
      block: '#0e2c58',
      spike: '#e6fbff',
      accent: '#7df9ff',
    },
    script: (b) => {
      b.jump(8).jump(10).jump(12).jump(14, 2);
      b.climb(16, 1, 20).jump(18);
      b.jump(22).jump(23).jump(24, 2);
      b.climb(26, 1, 28.2).climb(28, 1, 31.5).jump(30);
      b.pad(33).fillUnder(32.5, 35, { clearance: 40, spikes: true });
      b.jump(36).jump(37).jump(38, 2);
      b.jet(40, 56, {
        roof: 9,
        clearance: 82,
        path: [[40, 0], [42, 3], [44, 3], [46, 4.5], [48, 4.5], [50, 2.5], [52, 2.5], [54, 3.5], [56, 2]],
        coinPath: [[46, 4.5], [47.2, 6.6], [48.4, 6.6], [50.2, 2.5]],
        spikes: true,
      });
      b.jump(58).jump(59).jump(60, 2);
      b.ringCoin(62, 62.45, 1);
      b.climb(64, 1, 66.4).climb(66, 1, 68.4).climb(68, 1, 71.5).jump(70);
      b.pad(73.5).fillUnder(73, 75.5, { clearance: 40, spikes: true });
      b.jump(76).jump(77).jump(78).jump(79);
      b.jet(80, 96, {
        roof: 9,
        clearance: 80,
        path: [[80, 0], [82, 3.5], [84, 3.5], [85.5, 2], [87, 2], [88.5, 4.5], [90, 4.5], [91.8, 2.5], [93, 2.5], [94.5, 3.5], [96, 2]],
        coinPath: [[88.5, 4.5], [89.4, 6.6], [90.5, 6.6], [92.2, 2.5]],
        spikes: true,
      });
      b.jump(98).jump(100, 2).jump(102).jump(103).jump(104, 2).jump(106, 2);
    },
  },
  {
    n: 2,
    stars: 2,
    name: 'Pixel-Party',
    scenery: 'party',
    difficulty: 'Normal',
    track: 'beat-2',
    bpm: 140,
    pxPerBeat: 142,
    beats: 128,
    palette: {
      skyTop: '#2b0a40',
      skyBottom: '#c2407e',
      far: '#ff8fc7',
      ground: '#1f0628',
      line: '#ffd166',
      block: '#521866',
      spike: '#fff3c4',
      accent: '#ffd166',
    },
    script: (b) => {
      b.jump(8).jump(10, 2).jump(12).jump(13.5).jump(15, 2);
      b.climb(17, 1, 19.6).climb(19, 1, 22).jump(21);
      b.jump(23.5, 2).jump(25, 2);
      b.pad(27).fillUnder(26.5, 29, { clearance: 34, spikes: true });
      b.ringJump(30, 30.5, 5);
      b.jet(33, 49, {
        roof: 9,
        clearance: 72,
        path: [[33, 0], [35, 3.5], [37, 3.5], [38.5, 5], [40, 5], [41.5, 2.5], [43, 2.5], [44.5, 4.5], [46, 4.5], [47.5, 2.5], [49, 1.5]],
        coinPath: [[41.5, 2.5], [42.3, 0.4], [43.3, 0.4], [44.8, 4.5]],
        spikes: true,
      });
      b.jump(51).jump(52.5, 2).jump(54).jump(55.5, 2);
      b.climb(57, 1, 61).jump(59, 2);
      b.ringCoin(62.5, 63, 2);
      b.climb(65, 1, 67.6).climb(67, 1, 70).jump(69);
      b.pad(71.5).fillUnder(71, 73.5, { clearance: 34, spikes: true });
      b.jet(75, 91, {
        roof: 9,
        clearance: 70,
        path: [[75, 0], [77, 4], [78.5, 4], [80, 2], [81.5, 2], [83, 5], [84.5, 5], [86, 2.5], [87.5, 2.5], [89, 4], [91, 1.5]],
        spikes: true,
      });
      b.jump(93).jump(94.5, 2).jump(96).ringJump(98, 98.5, 5);
      b.ringCoin(102, 102.6, 0, 'pad');
      b.fillUnder(101.6, 104.5, { clearance: 34, spikes: true });
      b.jump(106).jump(107.5, 2).climb(109, 1, 112.5).jump(111);
      b.jump(114, 2).jump(115.5).jump(117, 2).jump(119).jump(120.5, 2);
    },
  },
  {
    n: 3,
    stars: 3,
    name: 'Tiefsee-Groove',
    scenery: 'ocean',
    difficulty: 'Normal',
    track: 'beat-3',
    bpm: 126,
    pxPerBeat: 160,
    beats: 128,
    palette: {
      skyTop: '#01131c',
      skyBottom: '#04606a',
      far: '#0bb3a4',
      ground: '#010f14',
      line: '#3dffb4',
      block: '#06363d',
      spike: '#d8fff0',
      accent: '#62ffd0',
    },
    script: (b) => {
      b.jump(8).jump(9).jump(10, 2).jump(12).jump(13).jump(14, 2);
      b.climb(16, 0.5, 18.5).jump(17.5).climb(19, 1, 21.5).jump(20.5, 2);
      b.climb(22, 1, 25, { floating: true, under: 'spikes' }).jump(24);
      b.jump(26.5, 2).ringJump(28, 28.45, 4);
      b.jet(31, 47, {
        roof: 9,
        clearance: 66,
        path: [[31, 0], [33, 3.5], [34.5, 3.5], [36, 5.5], [37.5, 5.5], [39, 2], [40.5, 2], [42, 4.5], [43.5, 4.5], [45, 3.5], [47, 1.5]],
        coinPath: [[42, 4.5], [42.9, 6.7], [44, 6.7], [45.2, 3.5]],
        spikes: true,
      });
      b.jump(49).jump(50).jump(51, 2).jump(52.5, 2);
      b.pad(54.5).fillUnder(54, 56.5, { clearance: 30, spikes: true });
      b.climb(57, 1, 59.6).climb(59, 1, 61.6).climb(61, 1, 64).jump(63);
      b.ringCoin(65.5, 66, 2);
      b.jump(67.5).jump(68.5).jump(69.5, 2).ringJump(71, 71.45, 5);
      b.jet(74, 90, {
        roof: 8,
        clearance: 62,
        path: [[74, 0], [76, 3.5], [77.5, 3.5], [79, 5], [80.5, 5], [82, 2], [83.5, 2], [85, 4.5], [86.5, 4.5], [88, 2.5], [90, 1.5]],
        spikes: true,
      });
      b.jump(92).jump(93, 2).climb(94.5, 1, 98, { floating: true, under: 'spikes' }).jump(96.5, 2);
      b.ringCoin(100, 100.55, 0, 'pad');
      b.fillUnder(99.6, 102.6, { clearance: 30, spikes: true });
      b.jump(104).jump(105).jump(106, 2).jump(108).jump(109, 2);
      b.climb(110.5, 1, 113).climb(112.5, 1, 115.5).jump(114.5, 2);
      b.jump(117).jump(118).jump(119, 2).jump(121, 2);
    },
  },
  {
    n: 4,
    stars: 4,
    name: 'Dschungel-Turbo',
    scenery: 'jungle',
    difficulty: 'Schwer',
    track: 'beat-4',
    bpm: 170,
    pxPerBeat: 125,
    beats: 160,
    palette: {
      skyTop: '#071505',
      skyBottom: '#2a6410',
      far: '#7bd629',
      ground: '#061004',
      line: '#c6ff3d',
      block: '#1b380c',
      spike: '#f4ffd6',
      accent: '#ff5ad1',
    },
    script: (b) => {
      b.jump(8).jump(9.5, 2).jump(11).jump(12.5, 2).jump(14, 1, { saw: true });
      b.climb(16, 1, 18.6).jump(17.5, 2).climb(19.5, 1, 22.5).jump(21, 2);
      b.jump(24, 2).jump(25.5).jump(27, 1, { saw: true });
      b.ringJump(29, 29.6, 5);
      b.jet(32, 52, {
        roof: 9,
        clearance: 58,
        path: [[32, 0], [34, 3.5], [35.5, 3.5], [37.5, 6], [39, 6], [41, 2], [42.5, 2], [44.5, 5], [46, 5], [48, 2.5], [49.5, 2.5], [52, 1.5]],
        coinPath: [[41, 2], [41.8, 0.3], [42.8, 0.3], [44.8, 5]],
        spikes: true,
        saws: true,
      });
      b.jump(54).jump(55.5, 2).jump(57, 3).jump(58.5);
      b.climb(60, 1, 62.8, { floating: true, under: 'spikes' }).climb(62, 1, 65, { floating: true, under: 'spikes' }).jump(63.8, 2);
      b.pad(66.5).fillUnder(66, 69, { clearance: 28, spikes: true });
      b.ringCoin(70.5, 71.2, 2);
      b.jump(73.5, 1, { saw: true }).jump(75, 3).ringJump(76.5, 77.1, 6);
      b.jet(79, 99, {
        roof: 8,
        clearance: 56,
        path: [[79, 0], [81, 3.5], [82.5, 3.5], [84.5, 5.5], [86, 5.5], [88, 2], [89.5, 2], [91.5, 4.5], [93, 4.5], [95, 2], [96.5, 2], [99, 1.5]],
        spikes: true,
        saws: true,
      });
      b.jump(101).jump(102.5, 2).jump(104, 3).jump(105.5, 1, { saw: true });
      b.climb(107, 1, 109.8).climb(109, 1, 112).jump(110.8, 2);
      b.ringCoin(113.5, 114.15, 0, 'pad');
      b.fillUnder(113.1, 116.5, { clearance: 28, spikes: true });
      b.jump(118).jump(119.5, 3).jump(121, 1, { saw: true }).ringJump(122.5, 123.1, 6);
      b.jet(126, 146, {
        roof: 9,
        clearance: 54,
        path: [[126, 0], [128, 4], [129.5, 4], [131.5, 2], [133, 2], [135, 5.5], [136.5, 5.5], [138.5, 2.5], [140, 2.5], [142, 5], [143.5, 5], [146, 1.5]],
        spikes: true,
        saws: true,
      });
      b.jump(148).jump(149.5, 2).jump(151, 3).jump(152.5).jump(154, 3);
    },
  },
  {
    n: 5,
    stars: 5,
    name: 'Retro-Horizont',
    scenery: 'synth',
    difficulty: 'Sehr schwer',
    track: 'beat-5',
    bpm: 120,
    pxPerBeat: 180,
    beats: 128,
    palette: {
      skyTop: '#12052e',
      skyBottom: '#e0507a',
      far: '#ff9e5e',
      ground: '#0d0420',
      line: '#ff4fd8',
      block: '#2c0f4d',
      spike: '#ffe1f7',
      accent: '#ffb347',
    },
    script: (b) => {
      b.jump(8).jump(9, 2).jump(10, 2).jump(11.5).jump(12.5, 3);
      b.climb(14, 1, 16.2).climb(16, 2, 18.5).jump(17.5, 2);
      b.gravity(19.5, -1, 7);
      b.jump(21).jump(22, 2).jump(23, 3).jump(24.5, 1, { saw: true }).jump(25.5, 3);
      b.gravity(27, 1);
      b.jump(28.5, 2).ringJump(29.5, 30, 6);
      b.jet(32, 48, {
        roof: 8,
        clearance: 52,
        path: [[32, 0], [33.5, 3.5], [35, 3.5], [36.5, 5.5], [37.5, 5.5], [39, 2], [40, 2], [41.5, 5], [42.5, 5], [44, 2.5], [45, 2.5], [48, 1.5]],
        coinPath: [[42.5, 5], [43.3, 6.4], [44.2, 6.4], [45.4, 2.5]],
        spikes: true,
        saws: true,
      });
      b.jump(50).jump(51, 3).jump(52.5, 1, { saw: true });
      b.gravity(54, -1, 7);
      b.jump(55.5, 2).jump(56.5, 3).ringCoin(58, 58.4, 2).jump(59.5, 3);
      b.gravity(61, 1);
      b.climb(62.5, 1, 64.7, { floating: true, under: 'spikes' }).climb(64.5, 1, 67, { floating: true, under: 'spikes' }).jump(66, 2);
      b.pad(68.5).fillUnder(68, 70.5, { clearance: 26, spikes: true });
      b.jump(71.5, 3).ringJump(72.5, 72.95, 6);
      b.jet(75, 91, {
        roof: 8,
        clearance: 50,
        path: [[75, 0], [76.5, 3.5], [78, 3.5], [79.5, 5.5], [80.5, 5.5], [82, 2], [83, 2], [84.5, 5], [85.5, 5], [87, 2], [88, 2], [89.5, 4], [91, 1.5]],
        spikes: true,
        saws: true,
      });
      b.jump(93).jump(94, 3);
      b.gravity(95.5, -1, 7);
      b.jump(97, 3).jump(98, 2).jump(99, 1, { saw: true }).jump(100, 3);
      b.gravity(101.5, 1);
      b.ringCoin(103, 103.55, 0, 'pad');
      b.fillUnder(102.6, 105.6, { clearance: 26, spikes: true });
      b.jump(107).jump(108, 3).climb(109.5, 1, 111.7).climb(111.5, 2, 114).jump(113, 2);
      b.jump(115.5, 3).jump(116.5, 2).jump(117.5, 3).jump(119, 1, { saw: true }).jump(120, 3);
    },
  },
  {
    n: 6,
    stars: 6,
    name: 'Vulkan-Fieber',
    scenery: 'volcano',
    difficulty: 'Extrem',
    track: 'beat-6',
    bpm: 136,
    pxPerBeat: 165,
    beats: 144,
    palette: {
      skyTop: '#120202',
      skyBottom: '#6b0f06',
      far: '#ff4b1f',
      ground: '#0d0302',
      line: '#ff7a1a',
      block: '#2e0a06',
      spike: '#ffe0c2',
      accent: '#ffd23f',
    },
    script: (b) => {
      b.jump(8, 2).jump(9.5, 2).jump(11, 1, { saw: true }).jump(12.5, 3);
      b.climb(14, 2, 16.5, { floating: true, under: 'spikes' }).jump(15.5, 2);
      b.gravity(17.5, -1, 7);
      b.jump(19, 2).jump(20.5, 3).jump(22, 1, { saw: true });
      b.gravity(23.5, 1);
      b.ringJump(25, 25.45, 6).jump(27, 3);
      b.jet(29, 47, {
        roof: 8,
        clearance: 48,
        path: [[29, 0], [30.5, 3.5], [31.5, 3.5], [33, 5.5], [34, 5.5], [35.5, 2], [36.5, 2], [38, 5], [39, 5], [40.5, 2], [41.5, 2], [43, 4.5], [44, 4.5], [47, 1.5]],
        coinPath: [[41.5, 2], [42.2, 0.3], [43.2, 0.3], [44.8, 4.5]],
        spikes: true,
        saws: true,
      });
      b.jump(49, 3).jump(50.5, 1, { saw: true }).jump(52, 3);
      b.climb(53.5, 1, 55.7, { floating: true, under: 'spikes' }).climb(55.5, 2, 58, { floating: true, under: 'spikes' }).jump(57, 2);
      b.gravity(59.5, -1, 7);
      b.jump(61, 3).ringCoin(62.5, 62.9, 3).jump(64.5, 3).jump(66, 1, { saw: true });
      b.gravity(67.5, 1);
      b.pad(69).fillUnder(68.5, 71, { clearance: 24, spikes: true });
      b.ringJump(71.5, 71.95, 7);
      b.jet(74, 92, {
        roof: 8,
        clearance: 46,
        path: [[74, 0], [75.5, 4], [76.5, 4], [78, 1.5], [79, 1.5], [80.5, 5], [81.5, 5], [83, 2], [84, 2], [85.5, 5], [86.5, 5], [88, 2.5], [89, 2.5], [92, 1.5]],
        spikes: true,
        saws: true,
      });
      b.jump(94, 3).jump(95.5, 3).jump(97, 1, { saw: true });
      b.gravity(98.5, -1, 7);
      b.jump(100, 3).jump(101.5, 3).jump(103, 1, { saw: true });
      b.gravity(104.5, 1);
      b.ringCoin(106, 106.55, 0, 'pad');
      b.fillUnder(105.6, 108.6, { clearance: 24, spikes: true });
      b.climb(110, 2, 112.5, { floating: true, under: 'spikes' }).jump(111.5, 2);
      b.jet(114, 132, {
        roof: 8,
        clearance: 46,
        path: [[114, 0], [115.5, 4.5], [116.5, 4.5], [118, 2], [119, 2], [120.5, 5.5], [121.5, 5.5], [123, 2], [124, 2], [125.5, 5], [126.5, 5], [128, 2.5], [129, 2.5], [132, 1.5]],
        spikes: true,
        saws: true,
      });
      b.jump(134, 3).jump(135.5, 1, { saw: true }).jump(137, 3).jump(138.5, 3);
    },
  },
  ...NEW_LEVELS(),
];

const cache = new Map<number, Level>();

/** Builds a level (once) from its script. n = 1..16. */
export function getLevel(n: number): Level {
  const hit = cache.get(n);
  if (hit) return hit;
  const spec = LEVELS[n - 1];
  const b = new Builder(spec.name, spec.bpm, spec.pxPerBeat, spec.beats);
  spec.script(b);
  const built = b.finish();
  const level: Level = { spec, ...built };
  cache.set(n, level);
  return level;
}

function NEW_LEVELS(): LevelSpec[] {
  const base = (n: number, name: string, scenery: Scenery, difficulty: string, stars: number, bpm: number, pxPerBeat: number, beats: number, news: string): Omit<LevelSpec, 'script'> => ({
    n, name, scenery, difficulty, stars, track: `beat-${n}`, bpm, pxPerBeat, beats, palette: WORLDS[n], news,
  });
  return [
    {
      ...base(7, 'Kristall-Zickzack', 'ice', 'Extrem', 6, 132, 155, 128, 'Neu: Pfeil'),
      script: (b) => {
        b.jump(8).jump(10).jump(12, 2).jump(14);
        b.climb(16, 1, 18.6).climb(18, 1, 21).jump(20);
        b.jump(22.5).jump(24, 2).ringCoin(26, 26.45, 1);
        b.jump(28).jump(29, 2);
        b.arrow(32, 48, {
          roof: 8,
          clearance: 46,
          turns: turns(32.5, [1, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 1, 1, 1]),
        });
        b.jump(50).jump(51, 2).jump(52.5).climb(54, 1, 56.6).climb(56, 1, 59).jump(58);
        b.pad(61).fillUnder(60.5, 63, { clearance: 30, spikes: true });
        b.jump(64).jump(65, 2);
        b.arrow(68, 84, {
          roof: 8,
          clearance: 44,
          // 76 up, 76.5 down to the floor and slide; the coin route stays up at the ceiling until 77.25
          turns: turns(68.5, [1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 2.5, 1, 0.5, 0.5, 0.5, 0.5, 1]),
          coin: { from: 76.4, to: 78.9, beats: [77.25] },
          spikes: true,
        });
        b.jump(86).jump(87, 2).ringJump(88.5, 89, 5);
        b.ringCoin(92, 92.55, 0, 'pad');
        b.fillUnder(91.6, 94.6, { clearance: 30, spikes: true });
        b.jump(96).jump(97, 2);
        b.arrow(100, 116, {
          roof: 7,
          clearance: 44,
          turns: turns(100.5, [1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1]),
          spikes: true,
        });
        b.jump(118).jump(119, 2).jump(120.5).jump(122, 2);
      },
    },
    {
      ...base(8, 'Trommel-Tempel', 'temple', 'Extrem', 6, 124, 165, 136, 'Neu: Trommelwand'),
      script: (b) => {
        b.jump(8).jump(9.5, 2).jump(11).jump(12.5, 2).jump(14, 1, { saw: true });
        b.climb(16, 1, 18.6).climb(18, 1, 21).jump(20, 2);
        b.jump(22.5).jump(24, 2).ringCoin(26, 26.5, 1);
        b.pad(29).fillUnder(28.5, 31, { clearance: 28, spikes: true });
        b.jump(32).jump(33.5, 2).jump(35, 1, { saw: true });
        b.gate(38, 20, 5, 46);
        b.jump(48).jump(49.5, 2).ringJump(51, 51.5, 5);
        b.jet(54, 70, {
          roof: 8,
          clearance: 54,
          path: [[54, 0], [56, 3.5], [57.5, 3.5], [59, 5.5], [60.5, 5.5], [62, 2], [63.5, 2], [65, 4.5], [66.5, 4.5], [70, 1.5]],
          coinPath: [[62, 2], [62.8, 0.3], [63.8, 0.3], [65.4, 4.5]],
          spikes: true,
          saws: true,
        });
        b.jump(72).jump(73.5, 2).jump(75, 1, { saw: true });
        b.gravity(76.5, -1, 7);
        b.jump(78, 2).jump(79.5, 2).jump(81, 1, { saw: true });
        b.gravity(82.5, 1);
        b.ringCoin(84, 84.55, 0, 'pad');
        b.fillUnder(83.6, 86.6, { clearance: 28, spikes: true });
        b.jump(88).jump(89.5, 2);
        b.gate(92, 24, 5.5, 100);
        b.jump(102).jump(103, 2).jump(104.5, 2);
        b.arrow(107, 121, {
          roof: 8,
          clearance: 44,
          turns: turns(107.5, [1, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 1]),
          spikes: true,
        });
        b.jump(123).jump(124.5, 2).jump(126, 2).jump(127.5).jump(129, 2);
      },
    },
    {
      ...base(9, 'Murmel-Mond', 'space', 'Extrem', 7, 118, 175, 128, 'Neu: Kugel'),
      script: (b) => {
        b.jump(8).jump(9, 2).jump(10.5).jump(12, 2).jump(13.5, 1, { saw: true });
        b.climb(15, 1, 17.6).climb(17, 1, 20).jump(19, 2);
        b.jump(21.5).jump(23, 2).ringCoin(25, 25.45, 1);
        b.jump(27).jump(28, 2);
        b.ball(31, 47, { roof: 5, margin: 16, flips: [32, 33, 34, 35, 36.5, 37, 38, 39, 40, 41.5, 42, 43, 44, 45] });
        b.jump(49).jump(50, 2).jump(51.5, 1, { saw: true });
        b.gravity(53, -1, 7);
        b.jump(54.5, 2).jump(56).jump(57, 2);
        b.gravity(58.5, 1);
        b.jump(60).jump(61, 2);
        b.ball(63, 79, {
          roof: 5,
          margin: 14,
          flips: [64, 65, 65.5, 66.5, 67, 68, 69, 70, 71, 72, 73, 73.5, 74.5, 75, 76, 77],
          coin: { from: 68.9, to: 71.1, beats: [69.5, 70.5, 71] },
        });
        b.jump(81).jump(82, 2).ringJump(83.5, 84, 5);
        b.ringCoin(87, 87.55, 0, 'pad');
        b.fillUnder(86.6, 89.6, { clearance: 28, spikes: true });
        b.jump(91).jump(92, 2);
        b.ball(95, 113, {
          roof: 4,
          margin: 14,
          flips: [96, 96.5, 97.5, 98, 99, 99.5, 100.5, 101, 102, 103, 103.5, 104, 105, 105.5, 106.5, 107, 108, 108.5, 109.5, 110, 111, 111.5],
        });
        b.jump(115).jump(116, 2).jump(117.5).jump(119, 2).jump(120.5, 1, { saw: true });
      },
    },
    {
      ...base(10, 'Turbo-Tunnel', 'city', 'Wahnsinn', 7, 150, 130, 160, 'Neu: Tempo-Portale'),
      script: (b) => {
        const sp = BEAT.speeds;
        b.jump(8).jump(9.5, 2).jump(11).jump(12.5, 2).jump(14, 1, { saw: true });
        b.jump(16).jump(17.5);
        b.speed(19, sp.fast);
        b.jump(21).jump(22.5, 2).jump(24).climb(25.5, 1, 28).jump(27.5, 2);
        b.jump(29.5).jump(31, 2).ringCoin(33, 33.5, 1);
        b.jump(35.5);
        b.jet(38, 54, {
          roof: 8,
          clearance: 60,
          path: [[38, 0], [40, 3.5], [41.5, 3.5], [43, 5.5], [44.5, 5.5], [46, 2], [47.5, 2], [49, 4.5], [50.5, 4.5], [54, 1.5]],
          spikes: true,
          saws: true,
        });
        b.speed(56, sp.turbo);
        b.jump(58).jump(59.5, 2).jump(61).jump(62.5, 3).jump(64, 1, { saw: true }).jump(65.5, 2).jump(67).jump(68.5, 3);
        b.speed(70.5, sp.slow);
        b.pad(72).fillUnder(71.5, 74, { clearance: 28, spikes: true });
        b.ringJump(75, 75.5, 4).jump(77, 2).ringCoin(79, 79.5, 1);
        b.speed(81.5, sp.normal);
        b.arrow(84, 98, {
          roof: 8,
          clearance: 44,
          turns: turns(84.5, [1, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 1]),
          coin: { from: 89.9, to: 93.4, beats: [91, 92] },
          spikes: true,
        });
        b.speed(100, sp.fast);
        b.jump(101.5).jump(103, 2).jump(104.5, 1, { saw: true });
        b.ball(107, 121, { roof: 5, margin: 14, flips: [108, 109, 110, 111, 112, 112.5, 113.5, 114, 115, 116, 117, 118, 119, 119.5] });
        b.speed(123, sp.turbo);
        b.jump(125).jump(126.5, 2).jump(128, 3).jump(129.5, 1, { saw: true });
        b.jet(132, 146, {
          roof: 8,
          clearance: 66,
          path: [[132, 0], [134, 3.5], [135.5, 3.5], [137, 5.5], [138.5, 5.5], [140, 2.5], [141.5, 2.5], [143, 4], [146, 1.5]],
          spikes: true,
        });
        b.jump(148).jump(149.5, 3).jump(151, 2).jump(152.5, 3).jump(154, 1, { saw: true });
      },
    },
    {
      ...base(11, 'Wolken-Flattern', 'clouds', 'Wahnsinn', 7, 128, 155, 136, 'Neu: Flügel'),
      script: (b) => {
        const sp = BEAT.speeds;
        b.jump(8).jump(9.5, 2).jump(11).jump(12.5, 2).climb(14, 1, 16.6).climb(16, 1, 19).jump(18, 2);
        b.jump(20.5).jump(22, 2).ringCoin(24, 24.45, 1);
        b.jump(26).jump(27.5, 2);
        b.flap(30, 46, {
          roof: 8,
          clearance: 62,
          path: [[30, 0], [32, 3], [34, 3], [35.5, 5], [37, 5], [38.5, 2.5], [40, 2.5], [41.5, 4.5], [43, 4.5], [46, 2]],
          spikes: true,
        });
        b.jump(48).jump(49.5, 2).jump(51, 1, { saw: true });
        b.gate(53, 22, 5, 61);
        b.jump(63).jump(64.5, 2);
        b.flap(67, 83, {
          roof: 8,
          clearance: 58,
          path: [[67, 0], [69, 3.5], [70.5, 3.5], [72, 5.5], [73.5, 5.5], [75, 2], [76.5, 2], [78, 4.5], [79.5, 4.5], [83, 1.5]],
          coinPath: [[75, 2], [75.8, 0.4], [76.8, 0.4], [78.4, 4.5]],
          spikes: true,
          saws: true,
        });
        b.jump(85).jump(86.5, 2).ringJump(88, 88.5, 5);
        b.speed(91, sp.fast);
        b.ringCoin(93, 93.55, 0, 'pad');
        b.fillUnder(92.6, 95.6, { clearance: 28, spikes: true });
        b.jump(97.5);
        b.flap(100, 116, {
          roof: 8,
          clearance: 60,
          path: [[100, 0], [102, 4], [103.5, 4], [105, 2], [106.5, 2], [108, 5], [109.5, 5], [111, 2.5], [112.5, 2.5], [116, 1.5]],
          spikes: true,
          saws: true,
        });
        b.speed(118, sp.normal);
        b.jump(120).jump(121.5, 2).jump(123).jump(124.5, 2).jump(126, 1, { saw: true }).jump(127.5, 2);
      },
    },
    {
      ...base(12, 'Neon-Gewitter', 'synth', 'Wahnsinn', 8, 174, 120, 176, 'Pfeil + Tempo'),
      script: (b) => {
        const sp = BEAT.speeds;
        b.jump(8).jump(10, 2).jump(11.5).jump(13, 2).jump(15, 1, { saw: true });
        b.climb(17, 1, 20).jump(19, 2).jump(21.5).jump(23, 2);
        b.ringCoin(25, 25.6, 1).jump(27.5);
        b.arrow(30, 48, {
          roof: 8,
          clearance: 42,
          turns: turns(30.5, [1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1]),
          spikes: true,
        });
        b.speed(50, sp.fast);
        b.jump(52).jump(53.5, 2).jump(55).jump(56.5, 3).jump(58, 1, { saw: true });
        b.climb(60, 1, 63).jump(62, 2).jump(64.5);
        b.arrow(67, 85, {
          roof: 8,
          clearance: 46,
          turns: turns(67.5, [1, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 1]),
          coin: { from: 71.4, to: 73.6, beats: [72, 73.5] },
          spikes: true,
        });
        b.speed(87, sp.normal);
        b.jump(89).jump(90.5, 2);
        b.jet(93, 111, {
          roof: 8,
          clearance: 50,
          path: [[93, 0], [94.5, 3.5], [96, 3.5], [97.5, 5.5], [99, 5.5], [100.5, 2], [102, 2], [103.5, 5], [105, 5], [106.5, 2.5], [108, 2.5], [111, 1.5]],
          spikes: true,
          saws: true,
        });
        b.speed(113, sp.turbo);
        b.jump(115).jump(116.5, 3).jump(118, 2).jump(119.5, 1, { saw: true }).jump(121, 3).jump(122.5);
        b.speed(125, sp.fast);
        b.arrow(128, 148, {
          roof: 7,
          clearance: 46,
          turns: turns(128.5, [1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 1, 1]),
          spikes: true,
        });
        b.speed(150, sp.normal);
        b.jump(152).jump(153.5, 2).ringCoin(155.5, 156.1, 2);
        b.jump(158).jump(159.5, 2).jump(161, 1, { saw: true }).jump(163, 2).jump(164.5).jump(166, 2);
      },
    },
    {
      ...base(13, 'Bonbon-Beben', 'party', 'Irre', 8, 126, 165, 144, 'Kugel + Flügel + Trommelwand'),
      script: (b) => {
        const sp = BEAT.speeds;
        b.jump(8).jump(9.5, 2).jump(11).jump(12.5, 2).jump(14, 1, { saw: true });
        b.climb(15.5, 1, 18).climb(17.5, 1, 20.5).jump(19.5, 2);
        b.pad(22.5).fillUnder(22, 24.5, { clearance: 28, spikes: true });
        b.jump(25.5);
        b.ball(28, 44, {
          roof: 5,
          margin: 14,
          flips: [29, 30, 30.5, 31.5, 32, 33, 34, 35, 35.5, 36.5, 37, 38, 39, 40, 40.5, 41.5],
          coin: { from: 33.9, to: 36.6, beats: [34.5, 36] },
        });
        b.jump(46).jump(47.5, 2).jump(49, 1, { saw: true });
        b.gate(52, 28, 6, 62);
        b.jump(64).jump(65.5, 2);
        b.flap(68, 84, {
          roof: 8,
          clearance: 58,
          path: [[68, 0], [70, 3.5], [71.5, 3.5], [73, 5.5], [74.5, 5.5], [76, 2], [77.5, 2], [79, 4.5], [80.5, 4.5], [84, 1.5]],
          coinPath: [[73, 5.5], [73.8, 6.6], [75, 6.6], [76.4, 2]],
          spikes: true,
          saws: true,
        });
        b.speed(86, sp.fast);
        b.jump(88).jump(89.5, 2).jump(91).jump(92.5, 2);
        b.ball(95, 111, {
          roof: 5,
          margin: 14,
          flips: [96, 96.5, 97.5, 98, 99, 100, 100.5, 101.5, 102, 103, 104, 104.5, 105.5, 106, 107, 108, 108.5, 109.5],
        });
        b.speed(113, sp.normal);
        b.flap(115, 131, {
          roof: 8,
          clearance: 56,
          path: [[115, 0], [117, 4], [118.5, 4], [120, 2], [121.5, 2], [123, 5], [124.5, 5], [126, 2.5], [127.5, 2.5], [131, 1.5]],
          spikes: true,
          saws: true,
        });
        b.jump(133).ringCoin(134.5, 135, 2);
        b.jump(137).jump(138.5, 2).jump(140, 1, { saw: true });
      },
    },
    {
      ...base(14, 'Polarlicht-Puls', 'ice', 'Irre', 9, 132, 160, 152, 'Alles gemischt'),
      script: (b) => {
        const sp = BEAT.speeds;
        b.jump(8).jump(9.5, 2).jump(11, 1, { saw: true });
        b.gravity(12.5, -1, 7);
        b.jump(14, 2).jump(15.5).jump(17, 2);
        b.gravity(18.5, 1);
        b.ringCoin(20, 20.5, 1).jump(22, 2).jump(23.5);
        b.arrow(26, 42, {
          roof: 8,
          clearance: 42,
          turns: turns(26.5, [1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 1]),
          spikes: true,
        });
        b.speed(44, sp.fast);
        b.jump(45.5);
        b.ball(48, 62, { roof: 5, margin: 14, flips: [49, 49.5, 50.5, 51, 52, 53, 53.5, 54.5, 55, 56, 57, 57.5, 58.5, 59, 60, 60.5] });
        b.speed(64, sp.normal);
        b.jump(65.5);
        b.gate(68, 30, 6, 78);
        b.jump(80).jump(81.5, 2);
        b.jet(84, 100, {
          roof: 8,
          clearance: 50,
          path: [[84, 0], [85.5, 3.5], [87, 3.5], [88.5, 5.5], [90, 5.5], [91.5, 2], [93, 2], [94.5, 5], [96, 5], [100, 1.5]],
          coinPath: [[91.5, 2], [92.3, 0.3], [93.3, 0.3], [94.9, 5]],
          spikes: true,
          saws: true,
        });
        b.speed(102, sp.turbo);
        b.jump(104).jump(105.5, 3).jump(107, 1, { saw: true }).jump(108.5, 3).jump(110);
        b.speed(112, sp.fast);
        b.arrow(114, 130, {
          roof: 7,
          clearance: 46,
          turns: turns(114.5, [1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 1]),
          coin: { from: 122.9, to: 125.1, beats: [123.5, 124] },
          spikes: true,
        });
        b.speed(132, sp.normal);
        b.flap(134, 146, {
          roof: 8,
          clearance: 56,
          path: [[134, 0], [136, 4], [137.5, 4], [139, 2], [140.5, 2], [142, 4.5], [146, 1.5]],
          spikes: true,
          saws: true,
        });
        b.jump(147.5).jump(149, 2);
      },
    },
    {
      ...base(15, 'Sternen-Sturm', 'space', 'Legendär', 9, 145, 150, 168, 'Alles, schneller'),
      script: (b) => {
        const sp = BEAT.speeds;
        b.jump(8).jump(9.5, 2).jump(11).jump(12.5, 2);
        b.speed(14, sp.fast);
        b.jump(15.5).jump(17, 3).jump(18.5, 1, { saw: true }).ringCoin(20, 20.6, 2);
        b.arrow(24, 40, {
          roof: 7,
          clearance: 46,
          turns: turns(24.5, [1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 1]),
          spikes: true,
        });
        b.jump(42).jump(43.5, 3);
        b.ball(46, 56, { roof: 5, margin: 14, flips: [47, 47.5, 48.5, 49, 50, 50.5, 51, 52, 52.5, 53.5] });
        b.speed(58, sp.normal);
        b.gate(60, 34, 6.5, 73);
        b.speed(74.5, sp.turbo);
        b.jump(76).jump(77.5, 3).jump(79, 1, { saw: true }).jump(80.5, 3).jump(82).jump(83.5, 2);
        b.speed(85.5, sp.fast);
        b.jet(88, 104, {
          roof: 8,
          clearance: 54,
          path: [[88, 0], [89.5, 3.5], [91, 3.5], [92.5, 5.5], [94, 5.5], [95.5, 2], [97, 2], [98.5, 5], [100, 5], [104, 1.5]],
          coinPath: [[95.5, 2], [96.3, 0.3], [97.3, 0.3], [98.9, 5]],
          spikes: true,
          saws: true,
        });
        b.speed(106, sp.normal);
        b.flap(108, 122, {
          roof: 8,
          clearance: 56,
          path: [[108, 0], [110, 4], [111.5, 4], [113, 2], [114.5, 2], [116, 5], [117.5, 5], [122, 1.5]],
          coinPath: [[116, 5], [116.8, 6.6], [117.8, 6.6], [119.5, 2.5]],
          spikes: true,
          saws: true,
        });
        b.speed(124, sp.fast);
        b.arrow(126, 144, {
          roof: 7,
          clearance: 46,
          turns: turns(126.5, [1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 1]),
          spikes: true,
        });
        b.speed(146, sp.turbo);
        b.jump(148).jump(149.5, 3).jump(151, 2).jump(152.5, 1, { saw: true }).jump(154, 3).jump(155.5).jump(157, 3).jump(158.5, 2);
      },
    },
    {
      ...base(16, 'Supernova-Finale', 'volcano', 'Legendär', 10, 150, 150, 176, 'Das große Finale'),
      script: (b) => {
        const sp = BEAT.speeds;
        b.jump(8).jump(9.5, 2).jump(11, 1, { saw: true }).jump(12.5, 3);
        b.speed(14, sp.fast);
        b.jump(15.5, 2).jump(17, 3).climb(18.5, 1, 21).jump(20.5, 2);
        b.arrow(23, 39, {
          roof: 7,
          clearance: 44,
          turns: turns(23.5, [1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 1]),
          spikes: true,
        });
        b.speed(41, sp.turbo);
        b.jump(43).jump(44.5, 3).jump(46, 1, { saw: true }).jump(47.5, 3).jump(49);
        b.speed(51, sp.fast);
        b.ball(54, 68, { roof: 4, margin: 14, flips: [55, 55.5, 56.5, 57, 57.5, 58.5, 59, 60, 60.5, 61, 62, 62.5, 63.5, 64, 64.5, 65.5] });
        b.speed(70, sp.normal);
        b.gate(72, 40, 7, 87);
        b.speed(88.5, sp.fast);
        b.flap(91, 105, {
          roof: 8,
          clearance: 56,
          path: [[91, 0], [93, 4], [94.5, 4], [96, 2], [97.5, 2], [99, 5], [100.5, 5], [105, 1.5]],
          coinPath: [[96, 2], [96.8, 0.4], [97.8, 0.4], [99.4, 5]],
          spikes: true,
          saws: true,
        });
        b.speed(107, sp.turbo);
        b.jet(109, 123, {
          roof: 8,
          clearance: 64,
          path: [[109, 0], [111, 3.5], [112.5, 3.5], [114, 5.5], [115.5, 5.5], [117, 2.5], [118.5, 2.5], [120, 4], [123, 1.5]],
          spikes: true,
          saws: true,
        });
        b.speed(125, sp.fast);
        b.arrow(127, 147, {
          roof: 7,
          clearance: 44,
          turns: turns(127.5, [1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1]),
          coin: { from: 136.9, to: 138.6, beats: [137.5, 138] },
          spikes: true,
        });
        b.speed(149, sp.turbo);
        b.jump(151).jump(152.5, 3).jump(154, 1, { saw: true }).ringCoin(155.5, 156.1, 3);
        b.jump(158).jump(159.5, 3).jump(161, 2).jump(162.5, 1, { saw: true }).jump(164, 3).jump(165.5).jump(167, 3);
      },
    },
  ];
}

/** Beats where the arrow turns: starts at `start`, then each segment lasts the given beats (up, down, up, ...). */
function turns(start: number, segments: number[]): number[] {
  const out = [start];
  let b = start;
  for (const d of segments) out.push((b += d));
  return out;
}

/** Length of a level in seconds. */
export function levelSeconds(spec: LevelSpec): number {
  return (spec.beats * 60) / spec.bpm;
}
