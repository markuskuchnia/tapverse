/**
 * The levels of Rico Shot. Each level fits on one screen (450 x 800, the floor top at y = 740).
 * Every level stores a verified solution with at most par shots; levels.test.ts replays it.
 */
import type { BodySpec, LevelSpec, PlateSpec, RopeSpec, WallKind, WallSpec } from './world';

export interface Chapter {
  name: string;
  sub: string;
  music: string;
  accent: string;
}

export const CHAPTERS: readonly Chapter[] = [
  { name: 'Dojo im Abendrot', sub: 'Kapitel 1', music: 'rico-1', accent: '#ff8a3d' },
  { name: 'Neon-Dächer', sub: 'Kapitel 2', music: 'rico-2', accent: '#c45cff' },
  { name: 'Hafen bei Nacht', sub: 'Kapitel 3', music: 'rico-3', accent: '#3fd0c9' },
];

export const FLOOR = 740;

const floor = (y = FLOOR): WallSpec => ({ x: -40, y, w: 530, h: 120, kind: 'stone' });
const leftWall = (top = 90): WallSpec => ({ x: -40, y: top, w: 50, h: 760 - top, kind: 'stone' });
const rightWall = (top = 90): WallSpec => ({ x: 440, y: top, w: 50, h: 760 - top, kind: 'stone' });
/** Ceiling whose underside is at y. */
const ceiling = (y = 110, kind: WallKind = 'stone'): WallSpec => ({ x: -40, y: y - 40, w: 530, h: 40, kind });
const block = (x: number, y: number, w: number, h: number, kind: WallKind = 'stone'): WallSpec => ({ x, y, w, h, kind });
const glass = (x: number, y: number, w: number, h: number): WallSpec => ({ x, y, w, h, kind: 'glass' });
const wood = (x: number, y: number, w: number, h: number): WallSpec => ({ x, y, w, h, kind: 'wood' });
const metal = (x: number, y: number, w: number, h: number): WallSpec => ({ x, y, w, h, kind: 'metal' });
const mover = (x: number, y: number, w: number, h: number, dx: number, dy: number, period: number, phase = 0): WallSpec => ({
  x,
  y,
  w,
  h,
  kind: 'metal',
  move: { dx, dy, period, phase },
});
const room = (): WallSpec[] => [floor(), leftWall(), rightWall(), ceiling()];
const plate = (x1: number, y1: number, x2: number, y2: number): PlateSpec => ({ x1, y1, x2, y2 });

const ninja = (x: number, y = FLOOR): BodySpec => ({ kind: 'ninja', x, y });
const armored = (x: number, y = FLOOR): BodySpec => ({ kind: 'armored', x, y });
const hostage = (x: number, y = FLOOR): BodySpec => ({ kind: 'hostage', x, y });
const crate = (x: number, y = FLOOR): BodySpec => ({ kind: 'crate', x, y });
const tnt = (x: number, y = FLOOR): BodySpec => ({ kind: 'tnt', x, y });
const barrel = (x: number, y = FLOOR): BodySpec => ({ kind: 'barrel', x, y });
const steel = (x: number, y = FLOOR): BodySpec => ({ kind: 'steel', x, y });
const hanging = (kind: BodySpec['kind'], x: number, y: number, rope: RopeSpec, w?: number): BodySpec => ({ kind, x, y, rope, w });

const SPOT = { x: 50, y: FLOOR };

export const LEVELS: readonly LevelSpec[] = [
  // ---------------------------------------------------------------- chapter 1: dojo
  {
    n: 1,
    chapter: 0,
    name: 'Erster Schuss',
    par: 1,
    rico: SPOT,
    walls: [floor(), rightWall()],
    bodies: [ninja(370)],
    solution: [{ a: 8 }],
    hint: 'Ziel auf den Ninja und schieß!',
  },
  {
    n: 2,
    chapter: 0,
    name: 'Über die Decke',
    par: 1,
    rico: SPOT,
    walls: [...room(), block(200, 470, 44, 270)],
    bodies: [ninja(350)],
    solution: [{ a: -67.9 }],
    hint: 'Kugeln prallen von Steinwänden ab.',
  },
  {
    n: 3,
    chapter: 0,
    name: 'Seil ab!',
    par: 1,
    rico: SPOT,
    walls: [floor(), rightWall(), block(262, 520, 24, 220)],
    bodies: [ninja(352), hanging('crate', 352, 610, { len: 150 })],
    solution: [{ a: -41.3 }],
    hint: 'Schieß das Seil durch!',
  },
  {
    n: 4,
    chapter: 0,
    name: 'Bumm!',
    par: 1,
    rico: { x: 55, y: 520 },
    walls: [floor(), rightWall(), block(-40, 520, 140, 220)],
    bodies: [ninja(268), tnt(335), ninja(402)],
    solution: [{ a: 40.3 }],
    hint: 'TNT macht Bumm!',
  },
  {
    n: 5,
    chapter: 0,
    name: 'Glasdach',
    par: 2,
    rico: SPOT,
    walls: [...room(), block(282, 560, 18, 180), glass(300, 560, 140, 12)],
    bodies: [ninja(180), ninja(372), crate(370, 560)],
    solution: [{ a: 18.6 }, { a: 70.6 }],
    hint: 'Glas zerspringt – was oben liegt, fällt runter.',
  },
  {
    n: 6,
    chapter: 0,
    name: 'Zickzack',
    par: 1,
    rico: SPOT,
    walls: [...room(), block(220, 210, 30, 530)],
    bodies: [ninja(300)],
    solution: [{ a: -41.6 }],
    hint: 'Zwei Mal abprallen!',
  },
  {
    n: 7,
    chapter: 0,
    name: 'Schubs',
    par: 1,
    rico: { x: 50, y: 480 },
    walls: [floor(), rightWall(), block(-40, 480, 130, 260), block(130, 500, 170, 20), block(300, 600, 12, 140), block(424, 600, 16, 140)],
    bodies: [crate(282, 500), ninja(368)],
    solution: [{ a: 15.8 }],
    hint: 'Kisten kann man anschubsen.',
  },
  {
    n: 8,
    chapter: 0,
    name: 'Zwei auf einen Streich',
    par: 1,
    rico: SPOT,
    walls: [floor(), rightWall(), block(350, 290, 90, 20)],
    bodies: [ninja(250), hanging('crate', 250, 600, { len: 200 }), ninja(364, 290)],
    solution: [{ a: -54.9 }],
    hint: 'Kugeln fliegen durch Seile weiter.',
  },
  {
    n: 9,
    chapter: 0,
    name: 'Kettenreaktion',
    par: 1,
    rico: SPOT,
    walls: [...room(), block(150, 420, 290, 20)],
    bodies: [tnt(175, 420), ninja(226, 420), tnt(278, 420), ninja(330, 420), tnt(382, 420), ninja(420, 420)],
    solution: [{ a: 114.7 }],
  },
  {
    n: 10,
    chapter: 0,
    name: 'Dojo-Meister',
    par: 2,
    rico: SPOT,
    walls: [...room(), block(170, 600, 30, 140), block(300, 400, 140, 20), glass(300, 420, 10, 90)],
    bodies: [ninja(240), hanging('crate', 240, 600, { len: 120 }), ninja(340, 400), tnt(385, 400), ninja(420, 400), ninja(380)],
    solution: [{ a: -68.4 }, { a: -145.9 }],
  },

  // ---------------------------------------------------------------- chapter 2: neon rooftops
  {
    n: 11,
    chapter: 1,
    name: 'Fahrstuhl',
    par: 1,
    rico: SPOT,
    walls: [floor(), rightWall(), block(200, 120, 50, 380), block(200, 560, 50, 180), mover(320, 520, 100, 16, 0, 150, 4)],
    bodies: [ninja(370, 520)],
    solution: [{ a: -48.2, t: 0.61 }],
    hint: 'Warte auf den richtigen Moment.',
  },
  {
    n: 12,
    chapter: 1,
    name: 'Spiegelblech',
    par: 1,
    rico: SPOT,
    walls: [floor(), rightWall(), block(180, 460, 40, 280)],
    plates: [plate(280, 150, 380, 170)],
    bodies: [ninja(398)],
    solution: [{ a: -61.7 }],
    hint: 'Stahlbleche lenken Kugeln um.',
  },
  {
    n: 13,
    chapter: 1,
    name: 'Panzer-Ninja',
    par: 1,
    rico: SPOT,
    walls: [...room(), metal(180, 640, 30, 100)],
    bodies: [armored(330)],
    solution: [{ a: -76.6 }],
    hint: 'Panzer-Ninjas nur von oben treffen!',
  },
  {
    n: 14,
    chapter: 1,
    name: 'Pendel',
    par: 1,
    rico: SPOT,
    walls: [floor(), rightWall(), ceiling()],
    bodies: [armored(300), ninja(405), hanging('steel', 300, 560, { len: 345, amp: 22, period: 3.4 })],
    solution: [{ a: 74.72, t: 2.48 }],
  },
  {
    n: 15,
    chapter: 1,
    name: 'Neon-Treppe',
    par: 2,
    rico: SPOT,
    walls: [floor(), rightWall(), ceiling(), block(200, 620, 240, 120), block(290, 540, 150, 80), block(370, 460, 70, 80)],
    bodies: [ninja(240, 620), ninja(312, 540), tnt(345, 540), ninja(405, 460)],
    solution: [{ a: -72.6 }, { a: -30.7 }],
  },
  {
    n: 16,
    chapter: 1,
    name: 'Planke',
    par: 2,
    rico: SPOT,
    walls: [floor(), rightWall(), ceiling(), block(330, 650, 20, 90)],
    bodies: [hanging('plank', 290, 380, { len: 130 }), ninja(265, 366), ninja(315, 366), ninja(400)],
    solution: [{ a: -38.7 }, { a: -73.9 }],
  },
  {
    n: 17,
    chapter: 1,
    name: 'Blechdosen',
    par: 2,
    rico: SPOT,
    walls: [floor(), rightWall(), ceiling(), block(250, 520, 190, 20)],
    bodies: [armored(280, 520), tnt(340, 520), armored(400, 520), armored(330)],
    solution: [{ a: -73.8 }, { a: 38.4 }],
  },
  {
    n: 18,
    chapter: 1,
    name: 'Glaspalast',
    par: 1,
    rico: { x: 50, y: 655 },
    walls: [floor(), rightWall(), block(-40, 655, 130, 85), glass(128, 497, 110, 10), glass(244, 415, 106, 10), glass(356, 343, 84, 10)],
    bodies: [crate(151, 497), ninja(151), crate(267, 415), ninja(267), crate(379, 343), ninja(379)],
    solution: [{ a: -37.5 }],
    hint: 'Ein Schuss durch alle Scheiben?',
  },
  {
    n: 19,
    chapter: 1,
    name: 'Bombenlift',
    par: 1,
    rico: SPOT,
    walls: [floor(), rightWall(), block(330, 400, 110, 20), mover(255, 480, 64, 14, 0, 120, 6)],
    bodies: [tnt(287, 480), ninja(350, 400), ninja(398, 400)],
    solution: [{ a: -55.05, t: 3.31 }],
  },
  {
    n: 20,
    chapter: 1,
    name: 'Neon-Finale',
    par: 2,
    rico: SPOT,
    walls: [...room(), block(150, 560, 24, 180), block(270, 300, 170, 20)],
    bodies: [armored(230), ninja(296, 300), tnt(345, 300), armored(400, 300), hanging('steel', 380, 600, { len: 236 }), armored(380)],
    solution: [{ a: -67.9 }, { a: -102.7 }],
  },

  // ---------------------------------------------------------------- chapter 3: harbor
  {
    n: 21,
    chapter: 2,
    name: 'Geisel',
    par: 1,
    rico: SPOT,
    walls: room(),
    bodies: [hostage(200), ninja(330)],
    solution: [{ a: 114.4 }],
    hint: 'Grüner Ring = nicht treffen!',
  },
  {
    n: 22,
    chapter: 2,
    name: 'Stahlkisten',
    par: 1,
    rico: SPOT,
    walls: [floor(), rightWall(), ceiling(), wood(120, 110, 110, 26)],
    bodies: [steel(300), steel(300, 696), hostage(300, 652), ninja(405)],
    solution: [{ a: -70.7 }],
    hint: 'Holz schluckt Kugeln, Stahl lässt sie abprallen.',
  },
  {
    n: 23,
    chapter: 2,
    name: 'Abstand halten',
    par: 1,
    rico: SPOT,
    walls: room(),
    bodies: [hostage(185), ninja(300), tnt(340), ninja(382)],
    solution: [{ a: -67.5 }],
  },
  {
    n: 24,
    chapter: 2,
    name: 'Fässer',
    par: 2,
    rico: { x: 50, y: 400 },
    walls: [floor(), rightWall(), block(-40, 400, 130, 340), block(130, 420, 140, 20), block(160, 600, 20, 140)],
    bodies: [barrel(200, 420), barrel(250, 420), ninja(300), ninja(400)],
    solution: [{ a: 43.2 }, { a: 45.5 }],
  },
  {
    n: 25,
    chapter: 2,
    name: 'Kranhaken',
    par: 1,
    rico: SPOT,
    walls: [floor(), rightWall(), ceiling(), block(160, 560, 24, 180)],
    bodies: [hanging('steel', 300, 470, { len: 250, amp: 28, period: 3 }), armored(330), hostage(230)],
    solution: [{ a: -54, t: 0.69 }],
  },
  {
    n: 26,
    chapter: 2,
    name: 'Kistenturm',
    par: 2,
    rico: SPOT,
    walls: [floor(), rightWall(), ceiling(110, 'wood'), block(150, 480, 150, 20), block(300, 560, 16, 180)],
    bodies: [crate(240, 480), crate(240, 436), crate(240, 392), crate(282, 480), ninja(370), ninja(410), hostage(200)],
    solution: [{ a: -41 }, { a: 50.5 }],
  },
  {
    n: 27,
    chapter: 2,
    name: 'Doppelplanke',
    par: 2,
    rico: SPOT,
    walls: [floor(), rightWall(), ceiling()],
    bodies: [
      hanging('plank', 200, 420, { len: 150 }),
      ninja(200, 406),
      hostage(200),
      hanging('plank', 360, 360, { len: 100 }),
      ninja(340, 346),
      ninja(380, 346),
      ninja(360),
    ],
    solution: [{ a: -42.6 }, { a: -80.5 }],
  },
  {
    n: 28,
    chapter: 2,
    name: 'Lauffeuer',
    par: 1,
    rico: SPOT,
    walls: [...room(), wood(110, 600, 16, 140), block(170, 430, 140, 16)],
    bodies: [tnt(150), ninja(195), tnt(240), ninja(285), tnt(330), ninja(375), tnt(418), hostage(240, 430)],
    solution: [{ a: -132.8 }],
  },
  {
    n: 29,
    chapter: 2,
    name: 'Spiegelkabinett',
    par: 2,
    rico: SPOT,
    walls: [floor(), rightWall(), ceiling(110, 'wood'), block(160, 330, 24, 410), block(300, 250, 24, 350)],
    plates: [plate(60, 200, 120, 160), plate(220, 160, 280, 190), plate(370, 150, 430, 180)],
    bodies: [ninja(235), ninja(385)],
    solution: [{ a: 71.7 }, { a: -68.5 }],
  },
  {
    n: 30,
    chapter: 2,
    name: 'Großer Showdown',
    par: 3,
    rico: SPOT,
    walls: [...room(), block(150, 600, 20, 140), block(250, 450, 190, 20), glass(250, 380, 10, 70), block(330, 640, 16, 100)],
    plates: [plate(170, 200, 230, 240)],
    bodies: [
      hostage(210),
      armored(290),
      ninja(280, 450),
      tnt(330, 450),
      armored(400, 450),
      hanging('crate', 390, 640, { len: 120 }),
      ninja(390),
      hostage(420, 450),
    ],
    solution: [{ a: -9.4 }, { a: -120.5 }, { a: -105.3 }],
  },
];

export function getLevel(n: number): LevelSpec {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, n - 1))];
}
