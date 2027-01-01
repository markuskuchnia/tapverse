/** Game values of Slam Hop. Units: pixels of the 450 x 800 game area and seconds. */
export const SLAM = {
  width: 450,
  /** Top of the court floor (the ball bounces here). */
  floorY: 730,
  ballR: 22,

  // ---- ball physics
  gravity: 1900,
  /** Every tap sets the ball's upward speed to this (jump height about 150 px). */
  tapVy: 760,
  /** ... and its sideways speed towards the hoop's side. */
  tapVx: 250,
  /** Sideways air resistance per second: the ball slows down sideways after a tap. */
  airDrag: 0.55,
  maxFall: 1500,
  /** Top edge for the ball's upper side (just below the score and timer). */
  ceilingY: 118,
  floorBounce: 0.5,
  /** Sideways speed kept on a floor bounce. */
  floorGrip: 0.7,
  /** Physics substeps per game step (1/120 s): keeps rim contacts exact. */
  substeps: 3,

  // ---- hoop
  /** Distance of the rim's middle from the wall. */
  hoopInset: 92,
  /** Distance from the rim's middle to the middle of each rim edge. */
  rimHalf: 40,
  /** A narrow rim (later): opening 2 x (36 - 5) = 62 px for a 44 px ball. */
  rimHalfNarrow: 36,
  rimR: 5,
  rimBounce: 0.48,
  /** Share of the sliding speed kept on a rim contact (lets the ball roll on the rim). */
  rimGrip: 0.92,
  /** Gap between the back rim edge and the backboard. */
  boardGap: 12,
  /** Backboard reaches this far above and below the rim. */
  boardTop: 150,
  boardBottom: 16,
  boardHalfThick: 4,
  boardBounce: 0.55,
  netDepth: 54,
  /** Highest and lowest rim a hoop may ever have (y of the rim). */
  rimMinY: 225,
  rimMaxY: 640,
  /** The ball counts as a new attempt (swish possible again) this far from the rim or below it. */
  attemptReset: 170,
  attemptBelow: 70,

  // ---- difficulty by number of dunks n
  /** Hoop heights widen from [430, 560] at n = 0 to [240, 640] at n = rampDunks. */
  rampDunks: 40,
  movingFrom: 12,
  narrowFrom: 25,
  bumperFrom: 20,
  bumperR: 16,
  /** Speed a bumper gives the ball. */
  bumperKick: 560,

  // ---- timer (starts after the first dunk)
  /** A dunk fills the bar to fullTime(n): 8 s at the start, 5 s from 60 dunks on. */
  timeStart: 8,
  timeMin: 5,
  timeShrink: 0.05,
  /** A swish gives this many extra seconds on top (up to timeStart). */
  swishBonusTime: 0.6,

  // ---- scoring
  /** Swishes in a row that set the ball on fire. */
  fireStreak: 3,
  /** Highest swish bonus: a swish gives 1 + min(streak, maxStreakBonus). */
  maxStreakBonus: 8,
  fireMultiplier: 2,
  /** Falling faster than this through the rim = big dunk (screen shake). */
  bigDunkSpeed: 950,

  // ---- coins (bronze)
  coinsDunk: 1,
  coinsSwish: 1,
  coinsFire: 1,
  coinsFloating: 3,
  floatingCoinChance: 0.35,
  floatingCoinR: 13,
} as const;
