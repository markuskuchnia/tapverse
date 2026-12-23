/** All tuning values for Pixel Pilot in one place. Units: logical pixels and seconds. */
export const PILOT = {
  worldHeight: 800,
  groundHeight: 90,

  gravity: 1700,
  /** Upward speed after a tap (negative = up). */
  flapVelocity: -520,
  maxFallSpeed: 760,

  playerSize: 34,
  playerX: 130,
  /** Hitbox is a bit smaller than the drawing, so near misses feel fair. */
  hitboxInset: 3,

  pillarWidth: 78,
  pillarSpacing: 250,

  gapStart: 205,
  gapMin: 145,
  gapShrinkPerPoint: 2,
  speedStart: 175,
  speedMax: 270,
  speedPerPoint: 3,
  /** Minimum distance between the gap and the top or the ground. */
  gapMargin: 70,
  /** Max vertical jump of the gap from one pillar to the next. */
  maxGapShift: 180,

  coinChance: 0.4,
  coinSize: 24,
};

export type PilotConfig = typeof PILOT;
