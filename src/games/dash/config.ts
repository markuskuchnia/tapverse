/**
 * All tuning values for Street Dash in one place.
 * World units: 1 unit is about one meter. x = sideways, y = up, z = forward. Time in seconds.
 */
export const DASH = {
  // ---------------------------------------------------------------- track and camera
  laneW: 2,
  /** Half width of the track bed (three lanes plus a little border). */
  trackHalf: 3.25,
  /** Where the sidewalk ends and the houses begin. */
  buildingX: 5.8,
  horizonY: 250,
  /** Focal length in screen pixels. */
  focal: 560,
  camBack: 5.6,
  camHeight: 4.3,
  /** How much the camera follows the runner sideways and upwards (0..1). */
  camFollowX: 0.78,
  camFollowY: 0.55,
  /** The camera never goes higher than this (tunnel ceilings, bridges). */
  camMaxY: 6.9,
  near: 0.9,
  /** View distance: everything up to here is drawn (the last part fades in the fog). */
  far: 150,
  /** Length of the fog band at the end of the view distance. */
  fogLength: 40,
  /** The track is generated this far beyond the view distance. */
  genAhead: 45,

  // ---------------------------------------------------------------- speed
  speedStart: 14,
  /** Speed gain per unit of distance at the start (until speedBend: 14 -> 26). */
  speedGain: 0.004,
  /** From here on the speed keeps growing without a limit, a little slower the further you get. */
  speedBend: 3000,
  /** Length scale of the late growth: speed = 26 + 0.004 * speedLate * ln(1 + (z - speedBend) / speedLate). */
  speedLate: 3000,
  /** Longest move per collision check: thinner than the thinnest obstacle, so nothing is skipped at high speed. */
  maxStepDist: 0.2,

  // ---------------------------------------------------------------- runner
  runnerH: 1.7,
  rollH: 0.75,
  gravity: 30,
  /** Jump: about 2.1 units high, 0.75 s in the air (long enough for the wide gaps between the mini trains). */
  jumpV: 11.2,
  /** Spring shoes: about 4 units high, about 1 s in the air. */
  superJumpV: 15.5,
  /**
   * Double jump: only while in the air above an obstacle (or just off its top), once per jump.
   * About 1.5 units higher from where it starts. Never needed: the track can always be done without it.
   */
  doubleJumpV: 9.5,
  /** The double jump counts as "above an obstacle" from this far before its front to this far after its end. */
  doubleJumpReach: 0.8,
  /** Swipe down in the air: drop fast. */
  fastDrop: 26,
  switchTime: 0.14,
  /** Above this speed the lane switch gets a little quicker (but never quicker than switchMin). */
  switchRefSpeed: 29,
  switchMin: 0.1,
  /** A roll (dive) lasts this long, then the runner stands up by itself. */
  rollTime: 0.65,
  /** After a roll the next roll can start only after this pause. */
  rollCooldown: 0.12,
  /** Small edges up to this height are stepped onto instead of crashed into. */
  stepUp: 0.35,
  /** Coming from the side onto a ramp: up to this height below the slope the runner is lifted onto it. */
  rampSideLift: 0.8,
  /** Still allowed to jump this long after running off an edge. */
  coyote: 0.08,
  /** A buffered input waits this long at most. */
  bufferTime: 0.4,

  // ---------------------------------------------------------------- jetpack
  /** Height of the runner's feet while flying with the jetpack. */
  flyY: 4.3,
  /** Rising to the flight height takes this long. */
  flyRise: 0.7,
  /** Coming down at the end of the flight takes this long. */
  flyDescend: 0.9,
  /** No crash for this long after landing with the jetpack. */
  landSafe: 1.6,

  // ---------------------------------------------------------------- pogo stick (Sprungstab)
  /** Highest point of the feet on the pogo stick (higher than spring shoes, below tunnel ceilings). */
  pogoTop: 5.9,
  /** Lowest point of the bounces up there. */
  pogoLow: 4.7,
  /** Rising from the ground to the first top takes this long. */
  pogoRise: 0.9,
  /** One bounce up there takes this long. */
  pogoBounce: 1.15,

  // ---------------------------------------------------------------- hoverboard
  /** Price of one hoverboard in the shop (silver coins). Boards are used up: buy as many as you like. */
  hoverPrice: 800,
  /** Players who owned the old hoverboard (bought once, then once per run) get this many boards once. */
  hoverCompensation: 3,
  /** Two taps within this time activate the hoverboard. */
  doubleTap: 0.32,
  /** No crash for this long after the hoverboard broke. */
  hoverSafe: 1.2,
  /** After a hoverboard broke, the next one can be started only after this pause. */
  hoverLock: 1,

  // ---------------------------------------------------------------- special abilities of the hero runners
  /** No crash for this long after an extra life was used. */
  reviveSafe: 2.2,
  /**
   * What each hero runner can do by itself (see abilities.ts). Times in seconds of running.
   * first: run time of the first activation, every: time between activations, charges: how often per run,
   * duration: how long a timed one lasts, mult: points multiplier. Never more coins: only points,
   * protection and power-ups, so the expensive runners stay hard to earn.
   */
  abilities: {
    bea: [{ kind: 'shield', charges: 1, first: 0.5, every: 0 }],
    kai: [{ kind: 'jump', charges: 2, first: 20, every: 55, duration: 10 }],
    sami: [{ kind: 'score', charges: 2, first: 18, every: 50, duration: 12, mult: 2 }],
    frostbyte: [{ kind: 'shield', charges: 3, first: 0.5, every: 60 }],
    magma: [{ kind: 'life', charges: 1, first: 0, every: 0 }],
    nebula: [{ kind: 'score', charges: 3, first: 20, every: 45, duration: 10, mult: 3 }],
    pia: [
      { kind: 'shield', charges: 1, first: 0.5, every: 0 },
      { kind: 'life', charges: 1, first: 0, every: 0 },
    ],
    jade: [{ kind: 'shield', charges: 99, first: 0.5, every: 45 }],
    prisma: [
      { kind: 'score', charges: 3, first: 15, every: 40, duration: 10, mult: 4 },
      { kind: 'shield', charges: 3, first: 15, every: 40 },
    ],
    kosmo: [
      { kind: 'score', charges: 3, first: 15, every: 40, duration: 10, mult: 5 },
      { kind: 'life', charges: 1, first: 0, every: 0 },
    ],
    // Stella is the cheapest hero (18.000): one short double points boost per run
    stella: [{ kind: 'score', charges: 1, first: 20, every: 0, duration: 8, mult: 2 }],
    papafrita: [
      { kind: 'shield', charges: 1, first: 0.5, every: 0 },
      { kind: 'score', charges: 4, first: 12, every: 35, duration: 12, mult: 6 },
      { kind: 'life', charges: 2, first: 0, every: 0 },
      { kind: 'jump', charges: 2, first: 30, every: 60, duration: 10 },
    ],
  },

  // ---------------------------------------------------------------- obstacles
  vehicleH: 2.6,
  vehicleW: 1.8,
  /** Raised hurdle: jump over it or roll under it. */
  hurdleBottom: 0.88,
  hurdleH: 1.18,
  hurdleD: 0.35,
  barrierH: 1.2,
  barrierD: 0.7,
  barBottom: 1.05,
  barTop: 2.35,
  barD: 0.4,
  blockH: 2.5,
  blockD: 1.4,
  rampLen: 5,
  /** Oncoming vehicles drive at this fraction of the runner's speed. */
  movingRatio: 0.5,

  // ---------------------------------------------------------------- chaser
  /** A second stumble within this time means the drone catches you. */
  stumbleWindow: 6,
  /** Time the drone stays close at the start of a run. */
  introChase: 2.2,

  // ---------------------------------------------------------------- pickups and score
  coinReachZ: 0.9,
  coinReachY: 1.3,
  magnetRange: 16,
  powerTime: { magnet: 10, jump: 10, shield: 20, double: 15, jetpack: 7.5, pogo: 7, hover: 30 },
  /** Extra points per coin (times the multiplier). */
  coinScore: 5,
  /** Calm stretch at the start of a run. */
  introLength: 45,
  /**
   * Where each world starts (distance in meters). Index 10 is the endless world: after it
   * there is no new world any more, only new color variations of the endless world.
   */
  worldStarts: [0, 800, 1700, 2700, 3800, 5000, 6300, 7700, 9200, 10800, 12500],
  /** Length of one color variation of the endless world. */
  endlessLength: 1500,
} as const;

export type DashConfig = typeof DASH;
