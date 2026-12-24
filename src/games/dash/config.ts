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
  horizonY: 262,
  /** Focal length in screen pixels. */
  focal: 520,
  camBack: 6.5,
  camHeight: 5,
  /** How much the camera follows the runner sideways and upwards (0..1). */
  camFollowX: 0.72,
  camFollowY: 0.62,
  near: 0.9,
  far: 135,

  // ---------------------------------------------------------------- speed
  speedStart: 14,
  speedMax: 29,
  /** Speed gain per unit of distance. Reaches the maximum after about 3750 units. */
  speedGain: 0.004,

  // ---------------------------------------------------------------- runner
  runnerH: 1.7,
  rollH: 0.75,
  gravity: 34,
  /** Jump: about 1.55 units high, 0.6 s in the air. */
  jumpV: 10.3,
  /** Spring shoes: about 4 units high, almost 1 s in the air. */
  superJumpV: 16.5,
  /** Swipe down in the air: drop fast. */
  fastDrop: 26,
  switchTime: 0.14,
  rollTime: 0.55,
  /** Small edges up to this height are stepped onto instead of crashed into. */
  stepUp: 0.35,
  /** Still allowed to jump this long after running off an edge. */
  coyote: 0.08,
  /** A buffered input waits this long at most. */
  bufferTime: 0.4,

  // ---------------------------------------------------------------- obstacles
  vehicleH: 2.6,
  vehicleW: 1.8,
  hurdleH: 0.9,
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
  powerTime: { magnet: 10, jump: 10, shield: 20, double: 15 },
  /** Extra points per coin (times the multiplier). */
  coinScore: 5,
  /** Distance per world zone. */
  zoneLength: 1200,
  /** Calm stretch at the start of a run. */
  introLength: 45,
} as const;

export type DashConfig = typeof DASH;
