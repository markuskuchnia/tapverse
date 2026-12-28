/** The six worlds of Kick Flick: names, colors, music and the boss of each world. */
export interface WorldInfo {
  name: string;
  /** One short line for the map. */
  tagline: string;
  accent: string;
  music: string;
  boss: string;
  /** What the boss wears (for the intro banner). */
  bossTitle: string;
}

export const WORLDS: readonly WorldInfo[] = [
  {
    name: 'Sonnenpark',
    tagline: 'Der Bolzplatz um die Ecke',
    accent: '#7ee04f',
    music: 'kick-1',
    boss: 'Bulli Brummer',
    bossTitle: 'Der Platzhirsch',
  },
  {
    name: 'Möwenklippen',
    tagline: 'Schmale Wege, tiefes Meer',
    accent: '#3fc7ff',
    music: 'kick-2',
    boss: 'Kapitän Klippe',
    bossTitle: 'Herrscher der Steilküste',
  },
  {
    name: 'Frostgipfel',
    tagline: 'Rutschig wie Seife',
    accent: '#a8ecff',
    music: 'kick-3',
    boss: 'Frosti Fridolin',
    bossTitle: 'Der Eis-Koloss',
  },
  {
    name: 'Kaktus-Canyon',
    tagline: 'Sand, Hitze, Steppenläufer',
    accent: '#ffb347',
    music: 'kick-4',
    boss: 'Sheriff Staubsturm',
    bossTitle: 'Schnellster Fuß im Westen',
  },
  {
    name: 'Tempel-Dschungel',
    tagline: 'Matsch, Flüsse, alte Steine',
    accent: '#5fe08a',
    music: 'kick-5',
    boss: 'Wächter Tonko',
    bossTitle: 'Hüter des Goldtempels',
  },
  {
    name: 'Neon-Arena',
    tagline: 'Laser, Licht und Lärm',
    accent: '#ff4fd8',
    music: 'kick-6',
    boss: 'Mega-Max 3000',
    bossTitle: 'Der Roboter-Champion',
  },
];

export const BOSS_MUSIC = 'kick-boss';
export const LEVELS_PER_WORLD = 10;
