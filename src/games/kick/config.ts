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
  dribbleAccel: 18,
  /**
   * Finger steering works like a floating joystick: the ball runs towards where the finger is
   * pushed from its anchor. joyLeash logical px of push = top speed; pushing further drags the
   * anchor along, so a short push keeps the ball running and little finger travel is needed.
   */
  joyLeash: 42,
  /** Finger wobble below this many px is ignored. */
  joyDead: 3,
  /** Speed curve above the dead zone (>1 = finer control for small pushes). */
  joyCurve: 1.25,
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
  /** After a shot has flown this far it dies down quickly (shotDie times the friction): no shooting across the whole field. */
  shotReach: 520,
  shotDie: 4,
  /** Below this speed a shot is over. */
  shotEnd: 170,
  /**
   * Power shot in slow motion: a long swipe (the last fast finger stroke at least superStroke px)
   * or Space held at least superHold seconds. Stronger and harder for the keeper.
   */
  superStroke: 170,
  /** Finger speed (px/s) that still counts as part of the stroke. */
  strokeSpeed: 300,
  superHold: 0.35,
  superPower: 1.15,
  superKeeperReact: 0.1,
  superKeeperDive: 0.8,
  superKeeperReach: 0.82,
  /** Game speed while a power shot flies. */
  superSlow: 0.32,
  /** The keeper is only surprised by power shots from closer than this to the goal line. */
  superRange: 360,
  /** Bounciness of walls for a dribbled ball and for a shot. */
  bounce: 0.45,
  shotBounce: 0.7,
  bumper: 1.25,
  bumperMin: 420,

  // ---------------------------------------------------------------- goal
  goalDepth: 34,
  postR: 5,
  keeperY: 17,
  /**
   * The keeper catches a shot (level lost) only when it is slow enough (power shots: superCatch):
   * at his body up to catchSpeed + catchSkill * skill, at full stretch up to stretchCatch + stretchSkill * skill.
   * Otherwise he parries it back into play (parryBounce of its speed, pushed parrySide px/s sideways).
   */
  catchSpeed: 820,
  catchSkill: 520,
  stretchCatch: 300,
  stretchSkill: 340,
  parryBounce: 0.38,
  parrySide: 150,
  /** A shot that is in the air longer than this gives the keeper time: he always holds it. */
  catchTime: 0.8,
  /** Seconds the keeper needs after a parry before he can grab the ball again. */
  parryTime: 0.7,
  /**
   * A shot that hits a defender: slower than interceptSpeed he wins the ball (level lost),
   * faster it bounces off with blockBounce of its speed and stays in play.
   */
  interceptSpeed: 1300,
  /** Defenders stick out a leg: a shot this much further from the body still hits them. */
  legReach: 14,
  blockBounce: 0.4,
  /** Power shots are harder to catch: the catch limits are multiplied by this. */
  superCatch: 0.7,
  keeperR: 16,

  // ---------------------------------------------------------------- defenders
  defR: 15,
  bossR: 23,
  /** A standing defender reacts when the ball is this close. */
  react: 78,
  /** Passing closer than body + ball + this while he reacts breaks his ankles. */
  breakGap: 42,
  /** Passing closer than body + ball + this is a "close" break with bonus. */
  closeGap: 9,
  /** The ball must move at least this fast when it passes. */
  breakSpeed: 90,
  /** Angle (radians) the ball must travel around the defender. */
  breakAngle: 1.0,
  /** A defender takes the ball only with this share of his body radius (his feet, not his elbows) ... */
  stealShrink: 0.6,
  /** ... and only after touching it this long (a lunge needs stealLunge). */
  stealGrace: 0.12,
  stealLunge: 0.05,
  chaseSpeed: 165,
  chaseRange: 130,
  returnSpeed: 95,
  patrolSpeed: 70,
  watchRange: 150,
  watchHalfAngle: 0.5,
  watchChase: 2.0,
  slideRange: 118,
  /** The yellow warning ring around a slide tackler shows up when the ball is this many times his range away. */
  slideWarn: 1.7,
  slideWindup: 0.34,
  slideTime: 0.34,
  slideSpeed: 430,
  bossSpeed: 190,
  bossRange: 230,
  bossLungeRange: 92,
  bossLungeSpeed: 400,
  bossWindup: 0.32,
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

  // ---------------------------------------------------------------- camera (behind the ball)
  /** Focal length in logical px: bigger = narrower view. */
  camFocal: 300,
  /** Camera height and distance behind the ball (world px). */
  camHeight: 140,
  camBack: 150,
  /** Screen row of the horizon. */
  horizonY: 190,
  /** How much the camera follows the ball sideways (1 = always centred). */
  camFollowX: 0.72,
} as const;

/**
 * Stars needed in total to open a world (besides beating the boss before it).
 * Checked against the solver's stored solutions in levels.test.ts.
 */
export const WORLD_STARS: readonly number[] = [0, 18, 36, 52, 66, 82];

export type Surface = 'grass' | 'ice' | 'sand' | 'mud';
