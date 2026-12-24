/** All game values of Rico Shot in one place. Changing physics here must keep levels.test.ts green. */
export const RICO = {
  /** Fixed physics step. The scene runs exactly one world step per app update (slow motion skips steps). */
  dt: 1 / 120,
  gravity: 1700,
  maxFall: 2400,
  /** Bullet speed in px per second. */
  bulletSpeed: 1500,
  /** Bounces before a bullet is spent. */
  maxBounces: 8,
  /** Seconds a bullet flies at most. */
  bulletLife: 3,
  shots: 5,
  /** Distance from the shoulder to the gun muzzle (drawing only; the bullet starts at the shoulder). */
  muzzle: 34,
  /** Shoulder height above Rico's feet. */
  shoulder: 44,
  explosionRadius: 115,
  explosionForce: 900,
  /** Delay before a TNT crate hit by an explosion goes off. */
  chainDelay: 0.14,
  /** Speed of an object that knocks out a character it runs into. */
  koImpact: 260,
  /** Landing speed that knocks out a falling character. */
  fallKo: 700,
  /** Landing speed that sets off a falling TNT crate. */
  tntImpact: 950,
  /** How hard a bullet pushes crates and barrels. */
  bulletPush: 320,
  /** Speed at which a body slides off an edge when its middle has no support. */
  topple: 900,
  /** Knocked-out characters tumble this long, then vanish in a puff of smoke. */
  ragdollTime: 1.1,
  /** Laser sight: how many ricochets it shows per chapter. */
  laserBounces: [2, 1, 1] as readonly number[],
  laserLength: 1400,
  coinsPerStar: 10,
  coinsPerSpareShot: 2,
} as const;

/** Size of each body kind (width, height). */
export const BODY_SIZE = {
  crate: [44, 44],
  barrel: [34, 46],
  tnt: [40, 40],
  steel: [44, 44],
  plank: [100, 14],
  ninja: [26, 46],
  armored: [30, 48],
  hostage: [26, 48],
} as const;
