/** Data of a Kick Flick level. World coordinates: x 0..450, the goal line at y = 0, the start at the bottom (y = length). */

/** Back-and-forth (or looping) motion of an obstacle. */
export interface Move {
  dx: number;
  dy: number;
  /** Seconds for one full cycle. */
  period: number;
  /** 0..1 */
  phase?: number;
  /** true: moves along dx/dy and jumps back (tumbleweeds); false: back and forth. */
  loop?: boolean;
}

export type PropKind =
  | 'cone'
  | 'tree'
  | 'rock'
  | 'snowman'
  | 'crystal'
  | 'cactus'
  | 'tumbleweed'
  | 'pillar'
  | 'barrel'
  | 'bumper'
  | 'buoy';

/** Round obstacle. */
export interface PropSpec {
  kind: PropKind;
  x: number;
  y: number;
  r: number;
  move?: Move;
}

export type BlockKind = 'hedge' | 'fence' | 'rockwall' | 'iceblock' | 'sandstone' | 'ruin' | 'log' | 'neon' | 'crate';

/** Box obstacle. */
export interface BlockSpec {
  kind: BlockKind;
  x: number;
  y: number;
  w: number;
  h: number;
  move?: Move;
}

/** A laser gate: zaps the ball while it is on. */
export interface LaserSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  period: number;
  /** Share of the period the laser is on. */
  duty: number;
  phase: number;
}

/** A turning or swinging bar (log or laser) around cx/cy. */
export interface BarSpec {
  kind: 'log' | 'laser';
  cx: number;
  cy: number;
  /** Length from the center to each end (a pendulum hangs only on one side when oneSided). */
  len: number;
  /** Thickness. */
  w: number;
  /** Turning speed in radians per second (spinning bar). */
  spin?: number;
  /** Swing amplitude in radians (pendulum), with period. */
  swing?: number;
  period?: number;
  angle0: number;
}

export type ZoneKind = 'ice' | 'sand' | 'mud' | 'water' | 'void' | 'wind';

/** An area on the ground. round = the ellipse inside the box. */
export interface ZoneSpec {
  kind: ZoneKind;
  x: number;
  y: number;
  w: number;
  h: number;
  round?: boolean;
  /** Wind force in px/s². */
  ax?: number;
  ay?: number;
}

export type DefKind = 'stand' | 'patrol' | 'watch' | 'chase' | 'slide' | 'boss';

export interface DefSpec {
  kind: DefKind;
  x: number;
  y: number;
  /** Patrol end point. */
  x2?: number;
  y2?: number;
  speed?: number;
  range?: number;
  /** Look direction in radians (0 = right, PI/2 = down towards the start). */
  face?: number;
  /** Watchers: how far they turn to each side, and how long one sweep takes. */
  sweep?: number;
  period?: number;
  phase?: number;
  /** Boss: how many ankle breaks he takes. */
  hp?: number;
}

export interface LevelSpec {
  n: number;
  /** 0-based world index. */
  world: number;
  name: string;
  /** Distance from the goal line to the bottom edge of the field. */
  length: number;
  goalX: number;
  goalW: number;
  /** Goalkeeper skill 0..1. */
  keeper: number;
  startX: number;
  /** 'void': the sides are cliffs or water, the ball falls off. */
  sides: 'boards' | 'void';
  props: PropSpec[];
  blocks: BlockSpec[];
  lasers: LaserSpec[];
  bars: BarSpec[];
  zones: ZoneSpec[];
  defs: DefSpec[];
  boss?: string;
  hint?: string;
  /** Stored solution as key input (see solution.ts). */
  solution: string;
}
