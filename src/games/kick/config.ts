/**
 * All game values of Kick Flick in one place. Changing physics or defender values here
 * must keep levels.test.ts green (every level is replayed with its stored solution).
 */
export const KICK = {
  /** Fixed simulation step. */
  dt: 1 / 120,
  ballR: 9,
  /** Inner edges of the side boards (or the cliff edges). */
  fieldL: 22,
  fieldR: 428,
  /** Room behind the start line. */
  backRoom: 34,

  // ---------------------------------------------------------------- dribbling
  /** Top dribble speed in px per second. */
  maxDribble: 300,
  /** How fast the ball follows the wanted speed (per second). Lower = more inertia. */
  dribbleAccel: 15,
  /** Finger movement times this = ball movement (relative, like a trackpad). */
  pointerGain: 1.3,
  /** The ball catches up with the finger in about this many seconds. */
  pointerTau: 0.055,
  /** The finger can be at most this far "ahead" of the ball. */
  pendingMax: 70,
  /** Slowing down of a rolling ball on grass (px/s²). */
  friction: 700,

  // ---------------------------------------------------------------- surfaces
  ice: { accel: 2.6, friction: 70, max: 1.1 },
  sand: { accel: 9, friction: 1500, max: 0.55 },
  mud: { accel: 7, friction: 1900, max: 0.42 },

  // ---------------------------------------------------------------- shooting
  /** A flick is measured over the last this many seconds before letting go. */
  flickWindow: 0.11,
  /** Finger speed (logical px/s) that counts as a flick. Dribbling needs about 230. */
  flickMinSpeed: 620,
  /** Minimum finger way inside the window. */
  flickMinDist: 18,
  /** Finger speed that gives the strongest shot. */
  flickFullSpeed: 2100,
  shotMin: 650,
  shotMax: 1250,
  /** Space bar shot power. */
  keyShot: 1150,
  /** Space bar: aim this share of half the goal width to the side. */
  keyAimSide: 0.7,
  /** Slowing down of a shot (px/s²). */
  shotFriction: 260,
  /** Below this speed a shot is over. */
  shotEnd: 170,
  /** Bounciness of walls for a dribbled ball and for a shot. */
  bounce: 0.45,
  shotBounce: 0.7,
  bumper: 1.25,
  bumperMin: 420,

  // ---------------------------------------------------------------- goal
  goalDepth: 34,
  postR: 5,
  keeperY: 17,
  keeperR: 16,

  // ---------------------------------------------------------------- defenders
  defR: 15,
  bossR: 23,
  /** A standing defender reacts when the ball is this close. */
  react: 78,
  /** Passing closer than body + ball + this while he reacts breaks his ankles. */
  breakGap: 28,
  /** Passing closer than body + ball + this is a "close" break with bonus. */
  closeGap: 9,
  /** The ball must move at least this fast when it passes. */
  breakSpeed: 110,
  /** Angle (radians) the ball must travel around the defender. */
  breakAngle: 1.25,
  chaseSpeed: 165,
  chaseRange: 130,
  returnSpeed: 95,
  patrolSpeed: 70,
  watchRange: 150,
  watchHalfAngle: 0.5,
  watchChase: 2.0,
  slideRange: 118,
  slideWindup: 0.22,
  slideTime: 0.34,
  slideSpeed: 430,
  slideLie: 1.1,
  bossSpeed: 190,
  bossRange: 230,
  bossLungeRange: 92,
  bossLungeSpeed: 400,
  bossDown: 1.8,

  // ---------------------------------------------------------------- points
  breakPoints: 100,
  bossPoints: 300,
  closeBonus: 50,
  comboWindow: 3,
  comboMax: 5,
  goalPoints: 500,
  /** Stars: 2 and 3 stars need the goal points plus this share of all break points of the level (combos help). */
  starTwo: 0.8,
  starThree: 2.2,
  /** Extra points per px of shot distance beyond longShotFrom, up to longShotMax. */
  longShotFrom: 160,
  longShotMax: 300,

  // ---------------------------------------------------------------- coins
  coinsGoal: 15,
  coinsPerBreak: 2,
  coinsPerNewStar: 20,
  coinsFirstClear: 30,
  coinsFirstBoss: 150,
} as const;

export type Surface = 'grass' | 'ice' | 'sand' | 'mud';
