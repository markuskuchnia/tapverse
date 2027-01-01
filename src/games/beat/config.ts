/**
 * All tuning values for Beat Rush in one place. Units: logical pixels and seconds.
 * World coordinates: x grows to the right, y grows UP (0 = top of the ground).
 * If you change physics values here, levels.test.ts must stay green (every level beatable).
 */
export const BEAT = {
  /** Grid unit: one block. The player is exactly one block big. */
  block: 32,

  /** Cube: gravity and jump. Gives a jump of about 2.3 blocks height and 0.42 s air time. */
  gravity: 3350,
  jumpVelocity: 705,
  maxFallSpeed: 950,
  /** Jump pad: automatic high jump (about 4.6 blocks). */
  padVelocity: 1000,
  /** Jump ring: press while touching it for a jump in the air. */
  ringVelocity: 760,
  ringRadius: 20,
  /** A press counts this long, so pressing slightly before landing still jumps (was 0.1). */
  pressBuffer: 0.13,
  /** "Coyote time": a jump still works this long after running off an edge. */
  coyoteTime: 0.08,
  /** Visual turn of the cube during one jump (90 degrees). */
  turnPerJump: Math.PI / 2,

  /**
   * Jet: hold to rise, release to sink. Same acceleration both ways feels predictable.
   * Gentler than before (was 2400 / 420) so it is easy to steer on a tablet.
   */
  jetAccel: 1500,
  /** Turning around (holding while sinking or letting go while rising) stops faster: feels like a little float. */
  jetBrake: 3000,
  jetMaxSpeed: 300,
  /** The jet slides over or under a block edge it touches by at most this much instead of crashing. */
  jetSnap: 14,
  /** The jet only crashes into a block side when it is more than this deep inside. */
  jetBlockInset: 4,

  /**
   * Arrow ("Pfeil"): held it flies diagonally up, released diagonally down. Vertical speed =
   * horizontal speed × arrowSlope (1 = exactly 45°). Floor and ceiling are safe to slide on,
   * blocks and spikes are not. Small hitbox: the arrow is a thin dart.
   */
  arrowSlope: 1,
  arrowInset: 10,

  /** Ball ("Kugel"): every tap on a surface turns gravity around. */
  ballGravity: 3000,
  /** Small push towards the new side, so the flip starts at once. */
  ballPush: 170,
  ballMaxFall: 900,

  /** Wings ("Flügel"): every tap is a wing beat upwards, gravity pulls gently down. */
  flapGravity: 1900,
  flapVelocity: 470,
  flapMaxFall: 540,

  /** Speed portals ("Tempo-Portale"): factor on the level speed. */
  speeds: { slow: 0.8, normal: 1, fast: 1.25, turbo: 1.5 },

  /** A falling player that is at most this far inside a block lands on top instead of crashing. */
  landingSnap: 9,
  /** Hazards (spikes, saws) use a smaller player hitbox, so near misses feel fair (was 6). */
  hazardInset: 7.5,
  /** Deadly part of a spike as a share of its triangle: width and height (was 0.4 / 0.6). */
  spikeHitW: 0.32,
  spikeHitH: 0.52,
  /** Deadly radius of a saw as a share of its drawn radius (was 0.8). */
  sawHit: 0.7,
  /** Above this height without a roof the player is lost. */
  maxHeight: 32 * 30,

  coinRadius: 14,

  /** Pause after a crash before the next attempt starts. */
  restartDelay: 0.8,
  /** Practice mode: shorter pause and a checkpoint every few seconds. */
  practiceRestartDelay: 0.45,
  checkpointEvery: 1.6,

  /** Where the player is drawn on screen. */
  screenX: 120,
  groundScreenY: 600,
  /** The camera follows the player upwards once it is higher than this (pixels). */
  cameraFollowAbove: 200,
};

export type BeatConfig = typeof BEAT;

/** Rewards in pink coins. Secret coins are each collectable once ever. */
export const REWARDS = {
  secretCoin: 5,
  /** First completion of level 1..16. */
  firstClear: [10, 12, 15, 18, 22, 30, 32, 35, 38, 42, 46, 50, 55, 60, 70, 80],
  /**
   * Completing level 1..16 again: about a fifth of the first reward, at least 3 (was 3 for every level).
   * Makes replaying the hard levels worth it for the expensive designs (up to 700).
   */
  repeatClear: [3, 3, 3, 4, 4, 6, 6, 7, 8, 8, 9, 10, 11, 12, 14, 16],
  /** First time reaching 25 %, 50 % and 75 % in a level. */
  milestone: 2,
  milestones: [25, 50, 75],
};

/** The simulation step of the app. */
export const STEP = 1 / 120;
