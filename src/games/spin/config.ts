/** All tuning values for Spin Drop in one place. Units: logical pixels, radians and seconds. */
export const SPIN = {
  // ------------------------------------------------------------ ball physics (world pixels)
  gravity: 2600,
  /** Upward speed after a bounce. Apex height = bounceVelocity² / (2 · gravity) ≈ 129 px. */
  bounceVelocity: 820,
  maxFallSpeed: 1500,
  /** Vertical distance between two rings. */
  ringSpacing: 135,
  /** Speed left after smashing a ring with the fireball (factor). */
  smashSlowdown: 0.45,
  /** Rings to fall through without bouncing until the ball catches fire. */
  fireAfter: 3,

  // ------------------------------------------------------------ controls
  /** Rotation speed while an arrow key is held (radians per second). */
  keySpeed: 3.6,
  /** How fast the key rotation reaches full speed (per second). */
  keyAccel: 22,
  /** Rotation per dragged pixel. */
  dragFactor: 0.0135,

  // ------------------------------------------------------------ geometry (screen pixels at scale 1)
  /** World angle in front of the pillar, where the ball bounces (π/2 = towards the viewer). */
  ballAngle: Math.PI / 2,
  ringOuter: 150,
  pillarRadius: 40,
  /** Radius of the ball's path around the pillar (middle of the ring). */
  ballPath: 96,
  ballRadius: 15,
  ringThickness: 20,
  /** Height factor of the ellipses: how much we look from above. */
  tilt: 0.32,
  /** Screen y of the ring the ball bounces on. */
  bounceScreenY: 500,

  // ------------------------------------------------------------ levels
  ringsStart: 12,
  ringsPerLevel: 2,
  ringsMax: 36,
  gapStart: 0.92,
  gapMin: 0.52,
  gapShrinkPerLevel: 0.05,
  /** Chance for a second (easy) gap in a ring at level 1, falls per level. */
  twoGapStart: 0.35,
  twoGapDrop: 0.07,
  /** From this level some rings have two small gaps instead of one normal gap. */
  twinFromLevel: 4,
  twinChanceStart: 0.1,
  twinChanceGrow: 0.02,
  twinChanceMax: 0.24,
  /** Size of each small gap compared to the normal gap of the level (never below gapMin). */
  twinGapFactor: 0.72,
  /** Smallest small gap: still about 1.4 ball widths. */
  twinGapMin: 0.44,
  /** Expected number of danger fields per ring. */
  dangerStart: 0.9,
  dangerPerLevel: 0.3,
  dangerMax: 3.4,
  dangerSizeMin: 0.35,
  dangerSizeStart: 0.55,
  dangerSizeMax: 1.15,
  dangerSizeGrow: 0.06,
  /** Max share of a ring that may be dangerous. */
  dangerShareStart: 0.22,
  dangerShareGrow: 0.035,
  dangerShareMax: 0.5,
  /** Free angle around the spot below a gap (both sides), so a straight fall always lands safely. */
  safeMargin: 0.25,
  /** Free angle between a gap and a danger field of the same ring. */
  gapDangerMargin: 0.06,
  /** Free angle between two danger fields: always a spot to land on when jumping over them. */
  dangerSpacing: 0.4,
  moverFromLevel: 3,
  moverChanceGrow: 0.1,
  moverChanceMax: 0.45,
  /** Moving danger gets faster in later levels (radians per second of the swing). */
  moverSpeedMin: 1.2,
  moverSpeedRange: 1.0,
  moverSpeedGrow: 0.08,
  moverSpeedMax: 3.4,
  spinFromLevel: 5,
  spinChanceGrow: 0.06,
  spinChanceMax: 0.3,
  spinSpeedMin: 0.5,
  spinSpeedMax: 1.3,
  coinChance: 0.3,

  // ------------------------------------------------------------ rewards
  /** One coin for this many rings passed. */
  ringsPerCoin: 5,
  levelBonusBase: 3,
  /** Points for a ring = combo × level. Completing a level gives this × level. */
  levelPoints: 10,
  /** Music changes every this many levels. */
  levelsPerTrack: 3,
} as const;

export type SpinConfig = typeof SPIN;

export const SPIN_TRACKS = ['spin-1', 'spin-2', 'spin-3', 'spin-4'] as const;
