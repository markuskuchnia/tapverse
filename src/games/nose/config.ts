/**
 * All game values of Nose Up in one place. World units are logical pixels, heights grow
 * upwards (y = height above the start), time is in seconds.
 */
export const NOSE = {
  gravity: 1500,
  /** Normal bounce: about 213 px high, 0.53 s up. */
  jumpV: 800,
  /** Sprungfeder: about 510 px. */
  springV: 1240,
  /** Trampolin: about 850 px, with a flip. */
  trampolineV: 1600,
  /** Bounce after landing on a monster. */
  stompV: 880,
  /** Fastest sideways speed. */
  maxVx: 390,
  /** How fast the hero reaches the steering speed (px/s²): full speed after 0.1 s. */
  accel: 3900,
  /** Slowing down without input (px/s²). */
  friction: 2800,
  /** Half width of the feet: how far the hero may stand over a platform edge. */
  foot: 14,
  /** Body circle for monsters, coins and items, centred heroBodyY above the feet. */
  heroR: 17,
  heroBodyY: 24,
  /** Nose tip relative to the feet when shooting straight up. */
  noseTipY: 62,
  /** Score: one point per 4 px of height. */
  pxPerPoint: 4,
  /** The camera keeps the hero at most this high on the screen (share from the bottom). */
  cameraLine: 0.52,
  /** Falling this far below the screen bottom ends the run. */
  fallOut: 40,
  /** Seconds the camera follows a falling hero before "game over". */
  deathTime: 1.5,
  shot: {
    speed: 1050,
    cooldown: 0.16,
    max: 7,
    r: 9,
    /** Largest angle from straight up (radians) when aiming at a tap. */
    maxAngle: 0.95,
  },
  platform: {
    h: 16,
    /** Width at the start and at full difficulty. */
    wStart: 88,
    wEnd: 64,
    /** A breaking platform falls with this gravity. */
    fallGravity: 1400,
    /** Fuse of an exploding platform once it is on screen. */
    fuse: 2.6,
    /** Ghost platforms fade in when the hero is this close (vertical px). */
    ghostNear: 280,
  },
  items: {
    spring: { w: 22 },
    trampoline: { w: 38 },
    /** Blüten-Kappe: a spinning flower cap. */
    cap: { time: 2.6, speed: 760 },
    /** Brause-Rakete: a fizzy soda rocket. */
    rocket: { time: 3.0, speed: 1250 },
    /** Seifenblase: protects from monsters (not from the vortex, not from falling). */
    shield: { time: 9 },
    /** Riesen-Nieser: clears every monster on screen and gives a boost. */
    pepper: { boost: 1300 },
    /** Radius for picking up floating items and coins. */
    pickR: 26,
  },
  monsters: {
    /** Vortex: pulls inside this radius, swallows inside r * swallow. */
    vortexPull: 125,
    vortexForce: 1500,
    swallow: 0.55,
    /** Saug-Ufo: its beam pulls a hero below it. */
    ufoBeamW: 52,
    ufoBeamH: 290,
    ufoForce: 2300,
  },
  gen: {
    /** Path gap (between guaranteed platforms) at the start and at full difficulty. */
    gapStart: 58,
    gapEnd: 158,
    gapJitter: 26,
    /** Never more than this share of the normal jump height. */
    maxGapShare: 0.8,
    /** Height (px) at which the difficulty reaches 1. */
    fullAt: 92_000,
    /** No monsters in the first part. */
    monstersFrom: 1_700,
    /** Distance between monsters at the start and at full difficulty. */
    monsterGapStart: 2_600,
    monsterGapEnd: 820,
    coinGap: 380,
  },
} as const;

/** Maximum height of a normal jump. */
export const JUMP_HEIGHT = (NOSE.jumpV * NOSE.jumpV) / (2 * NOSE.gravity);
/** Largest gap between two guaranteed platforms. */
export const MAX_GAP = JUMP_HEIGHT * NOSE.gen.maxGapShare;
