/** All tuning values for Hop Town in one place. Units: logical pixels, rows and seconds. */
export const HOP = {
  cols: 9,
  tile: 50,
  /** Screen y of the row the camera looks at (the player stands here after a hop). */
  focusY: 520,
  /** Rows kept generated ahead of the camera and kept behind it. */
  rowsAhead: 20,
  rowsBehind: 8,

  // ------------------------------------------------------------ player
  hopTime: 0.12,
  /** Height of the hop arc. */
  hopLift: 15,
  /** Half width of the player's hitbox (the drawing is 32 px wide). */
  playerHalf: 13,
  /** Swipe distance that counts as a swipe instead of a tap. */
  swipeThreshold: 30,

  // ------------------------------------------------------------ pressure: the pixel storm
  /** Camera scroll in rows per second: starts after the first hop and gets faster. */
  scrollStart: 0.3,
  scrollMax: 0.85,
  scrollAccel: 0.0035,
  /** How fast the camera catches up with the player (per second). */
  camFollow: 6,
  /** The storm catches the player when their row is this far below the screen bottom line. */
  stormY: 742,

  // ------------------------------------------------------------ difficulty
  /** Rows until the difficulty reaches its maximum. */
  difficultyRows: 220,
  /** The first rows are always meadow. */
  safeRows: 4,
  /** Rows before the first rail and the first river. */
  firstRail: 14,
  firstRiver: 8,

  // ------------------------------------------------------------ grass
  /** Chance that a tile is blocked, at difficulty 0 and 1. */
  blockChance: [0.12, 0.3] as const,
  /** Never more than this many blocked tiles in one row. */
  maxBlocked: 6,
  coinChance: 0.5,
  secondCoinChance: 0.2,

  // ------------------------------------------------------------ roads
  /** Vehicle speed range [min, max] at difficulty 0 and 1. */
  carSpeed: [
    [55, 95],
    [110, 190],
  ] as const,
  /** Time a tile is free between two vehicles, at least (difficulty 0 and 1). */
  carWindow: [0.95, 0.62] as const,
  /** Vehicles are drawn a bit longer than their hitbox, so near misses feel fair. */
  vehicleInset: 5,
  carLen: 64,
  truckLen: 112,
  busLen: 142,
  /** Max road lanes in one group. */
  maxRoadLanes: 4,

  // ------------------------------------------------------------ rails
  /** The warning light blinks this long before the train arrives. */
  trainWarn: 1.5,
  trainSpeed: [950, 1250] as const,
  trainCarLen: 100,
  /** Time without a train between two trains, at least. */
  trainIdle: 2.4,

  // ------------------------------------------------------------ rivers
  riverSpeed: [
    [35, 60],
    [65, 105],
  ] as const,
  /** Water between two floating things takes at most this long to drift past. */
  riverMaxGapTime: 1.4,
  riverMinGap: 40,
  riverMaxGap: 150,
  /** Standing this close next to a log still counts as on it. */
  floaterTolerance: 8,
  maxRiverLanes: 3,
  /** Chance that a river lane is a still lane with lily pads instead of drifting logs. */
  padChance: 0.3,

  // ------------------------------------------------------------ music
  music: [
    { from: 0, id: 'hop-1' },
    { from: 50, id: 'hop-2' },
    { from: 120, id: 'hop-3' },
  ],
};

export type HopConfig = typeof HOP;
