/** Colors of each world's ground, edges and weather. */
export interface Palette {
  /** Two stripe colors of the field. */
  fieldA: string;
  fieldB: string;
  line: string;
  /** Outside the field (behind the boards / below the cliffs). */
  outside: string;
  boardTop: string;
  boardFace: string;
  ice: string;
  iceEdge: string;
  sand: string;
  sandDark: string;
  mud: string;
  mudDark: string;
  water: string;
  waterDeep: string;
  voidTop: string;
  voidDeep: string;
  /** Sky color behind the stands. */
  sky: [string, string];
  /** Shadow color (rgba). */
  shadow: string;
  /** Ambient light over the scene, e.g. night. */
  tint: string | null;
}

export const PALETTES: readonly Palette[] = [
  // Sonnenpark
  {
    fieldA: '#4fb446',
    fieldB: '#46a73f',
    line: 'rgba(255,255,255,0.85)',
    outside: '#7a6a55',
    boardTop: '#f4f7fb',
    boardFace: '#1e5fbf',
    ice: '#bfefff',
    iceEdge: '#e8fbff',
    sand: '#e8cf8e',
    sandDark: '#cfb06a',
    mud: '#7a5532',
    mudDark: '#5d3f22',
    water: '#3aa7d9',
    waterDeep: '#1f6fa8',
    voidTop: '#3a2b1e',
    voidDeep: '#120c07',
    sky: ['#7fd0ff', '#d8f3ff'],
    shadow: 'rgba(16,40,10,0.32)',
    tint: null,
  },
  // Möwenklippen
  {
    fieldA: '#79b84a',
    fieldB: '#6fac43',
    line: 'rgba(255,255,255,0.8)',
    outside: '#1f6fa0',
    boardTop: '#d8c7a4',
    boardFace: '#8a6a44',
    ice: '#bfefff',
    iceEdge: '#e8fbff',
    sand: '#ead9a6',
    sandDark: '#d3bd82',
    mud: '#7a5532',
    mudDark: '#5d3f22',
    water: '#2f95c9',
    waterDeep: '#155a8a',
    voidTop: '#8a7c6a',
    voidDeep: '#1a5d88',
    sky: ['#6fc4ff', '#e6f6ff'],
    shadow: 'rgba(20,40,20,0.3)',
    tint: null,
  },
  // Frostgipfel
  {
    fieldA: '#e9f3fb',
    fieldB: '#dfeaf5',
    line: 'rgba(80,150,220,0.55)',
    outside: '#c9dcee',
    boardTop: '#ffffff',
    boardFace: '#8fb8de',
    ice: '#9fdcf5',
    iceEdge: '#e9fbff',
    sand: '#d8e4ef',
    sandDark: '#b9cadb',
    mud: '#c4d3e2',
    mudDark: '#9fb3c7',
    water: '#1d5f8f',
    waterDeep: '#0b2f52',
    voidTop: '#7fa2c4',
    voidDeep: '#16314f',
    sky: ['#9cc9f2', '#eef7ff'],
    shadow: 'rgba(40,70,110,0.25)',
    tint: null,
  },
  // Kaktus-Canyon
  {
    fieldA: '#d99a5b',
    fieldB: '#d19253',
    line: 'rgba(255,240,210,0.7)',
    outside: '#a6542c',
    boardTop: '#c9784a',
    boardFace: '#8a3d1c',
    ice: '#bfefff',
    iceEdge: '#e8fbff',
    sand: '#f2cf86',
    sandDark: '#dcb269',
    mud: '#b98a4f',
    mudDark: '#8f6232',
    water: '#3aa7c9',
    waterDeep: '#1f6f98',
    voidTop: '#7a3a1c',
    voidDeep: '#2a1005',
    sky: ['#ffb070', '#ffe7b8'],
    shadow: 'rgba(90,40,10,0.3)',
    tint: null,
  },
  // Tempel-Dschungel
  {
    fieldA: '#3f9a46',
    fieldB: '#378e3f',
    line: 'rgba(240,255,220,0.6)',
    outside: '#1f4f25',
    boardTop: '#8d8a70',
    boardFace: '#5f5d48',
    ice: '#bfefff',
    iceEdge: '#e8fbff',
    sand: '#c9b27a',
    sandDark: '#a99258',
    mud: '#6e4a28',
    mudDark: '#4e3218',
    water: '#2a9a8e',
    waterDeep: '#136058',
    voidTop: '#3d3326',
    voidDeep: '#0a0805',
    sky: ['#5fbf7a', '#d9f5c8'],
    shadow: 'rgba(5,30,10,0.38)',
    tint: null,
  },
  // Neon-Arena
  {
    fieldA: '#1a1438',
    fieldB: '#17122f',
    line: 'rgba(80,240,255,0.75)',
    outside: '#07051a',
    boardTop: '#2a2060',
    boardFace: '#120c33',
    ice: '#47d6ff',
    iceEdge: '#b8f4ff',
    sand: '#3a2f6a',
    sandDark: '#2a2152',
    mud: '#4a1f5a',
    mudDark: '#2e1038',
    water: '#1b6fd6',
    waterDeep: '#0b2f7a',
    voidTop: '#2a1f55',
    voidDeep: '#020108',
    sky: ['#0b0626', '#2a0f4a'],
    shadow: 'rgba(0,0,0,0.45)',
    tint: 'rgba(30,10,70,0.12)',
  },
];
