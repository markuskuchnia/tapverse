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
  scrollStart: 0.34,
  scrollMax: 0.97,
  scrollAccel: 0.0048,
  /** How fast the camera catches up with the player (per second). */
  camFollow: 6,
  /** The storm catches the player when their row is this far below the screen bottom line. */
  stormY: 742,

  // ------------------------------------------------------------ difficulty
  /** Rows until the difficulty reaches its maximum. */
  difficultyRows: 190,
  /** The first rows are always meadow. */
  safeRows: 4,
  /** Rows before the first rail and the first river. */
  firstRail: 12,
  firstRiver: 8,

  // ------------------------------------------------------------ grass
  /** Chance that a tile is blocked, at difficulty 0 and 1. */
  blockChance: [0.12, 0.32] as const,
  /** Never more than this many blocked tiles in one row. */
  maxBlocked: 6,
  coinChance: 0.5,
  secondCoinChance: 0.2,

  // ------------------------------------------------------------ roads
  /** Vehicle speed range [min, max] at difficulty 0 and 1. */
  carSpeed: [
    [60, 105],
    [125, 215],
  ] as const,
  /** Time a tile is free between two vehicles, at least (difficulty 0 and 1). */
  carWindow: [0.9, 0.58] as const,
  /** Vehicles are drawn a bit longer than their hitbox, so near misses feel fair. */
  vehicleInset: 5,
  carLen: 64,
  truckLen: 112,
  busLen: 142,
  vanLen: 80,
  /** Max road lanes in one group. */
  maxRoadLanes: 5,
  /** Chance of a fast lane (sports cars, police) at difficulty 0 and 1, and how much faster it is. */
  fastLaneChance: [0.06, 0.28] as const,
  fastLaneBoost: 1.5,

  // ------------------------------------------------------------ rails
  /** The warning light blinks this long before the train arrives. */
  trainWarn: 1.5,
  trainSpeed: [1000, 1350] as const,
  trainCarLen: 100,
  /** Time without a train between two trains, at least. */
  trainIdle: 2.0,
  /** Chance that a rail comes as a double track (from difficulty railDoubleFrom). */
  railDoubleChance: 0.35,
  railDoubleFrom: 0.35,

  // ------------------------------------------------------------ rivers
  riverSpeed: [
    [40, 68],
    [75, 122],
  ] as const,
  /** Water between two floating things takes at most this long to drift past. */
  riverMaxGapTime: 1.4,
  riverMinGap: 40,
  riverMaxGap: 150,
  /** Standing this close next to a log still counts as on it. */
  floaterTolerance: 8,
  maxRiverLanes: 4,
  /** Chance that a river lane is a still lane with lily pads instead of drifting logs. */
  padChance: 0.22,

  // ------------------------------------------------------------ diving hippos
  /** Hippos float like rafts but dive now and then: bubbles warn for sinkWarn seconds, then they are under water for sinkDown seconds. */
  sinkFrom: 0.3,
  sinkChance: [0.3, 0.65] as const,
  sinkPeriod: 5.2,
  sinkWarn: 1.0,
  sinkDown: 1.0,

  // ------------------------------------------------------------ music
  music: [
    { from: 0, id: 'hop-1' },
    { from: 50, id: 'hop-2' },
    { from: 120, id: 'hop-3' },
  ],
};

export type HopConfig = typeof HOP;
