/** All tuning values for Sky Stack in one place. Units: logical pixels and seconds. */
export const STACK = {
  blockHeight: 36,
  startWidth: 220,
  /** Max offset (px) that still counts as a perfect placement. */
  perfectTolerance: 6,
  /** Every n-th perfect block in a row makes the tower wider again. */
  perfectStreakForGrow: 5,
  growAmount: 26,
  /** How far the block center swings left/right of the screen center. */
  amplitude: 170,
  speedStart: 230,
  speedPerBlock: 5,
  speedMax: 430,
  /** Blue coins: per perfect block, and a bonus for reaching a new height zone. */
  coinsPerPerfect: 1,
  coinsPerZone: 3,
};

export type StackConfig = typeof STACK;
