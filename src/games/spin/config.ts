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
  ringsStart: 10,
  ringsPerLevel: 2,
  ringsMax: 36,
  gapStart: 1.0,
  gapMin: 0.55,
  gapShrinkPerLevel: 0.04,
  /** Chance for a second gap in a ring at level 1, falls per level. */
  twoGapStart: 0.5,
  twoGapDrop: 0.06,
  /** Expected number of danger fields per ring. */
  dangerStart: 0.6,
  dangerPerLevel: 0.22,
  dangerMax: 3,
  dangerSizeMin: 0.35,
  dangerSizeStart: 0.5,
  dangerSizeMax: 1.1,
  dangerSizeGrow: 0.05,
  /** Max share of a ring that may be dangerous. */
  dangerShareStart: 0.18,
  dangerShareGrow: 0.03,
  dangerShareMax: 0.5,
  /** Free angle around the spot below a gap (both sides), so a straight fall always lands safely. */
  safeMargin: 0.25,
  /** Free angle between a gap and a danger field of the same ring. */
  gapDangerMargin: 0.06,
  /** Free angle between two danger fields: always a spot to land on when jumping over them. */
  dangerSpacing: 0.4,
  moverFromLevel: 4,
  moverChanceGrow: 0.08,
  moverChanceMax: 0.35,
  spinFromLevel: 6,
  spinChanceGrow: 0.05,
  spinChanceMax: 0.25,
  spinSpeedMin: 0.5,
  spinSpeedMax: 1.2,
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
