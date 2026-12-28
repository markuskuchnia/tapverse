/**
 * The simulation of one Kick Flick level: ball, obstacles, defenders and goalkeeper.
 * Deterministic: the same inputs at the same steps always give the same result
 * (no Math.random, fixed step). The scene and the tests drive it with step().
 */
import { KICK, type Surface } from './config';
import {
  applyFriction,
  barAngle,
  breakDistance,
  breakPoints,
  circleVsCircle,
  circleVsRect,
  circleVsSegment,
  crossingX,
  goalPoints,
  inCone,
  isAnkleBreak,
  keeperCatches,
  keeperStats,
  laserOn,
  moveOffset,
  moveVelocity,
  nextCombo,
  reflect,
  steer,
  surfaceParams,
  zoneContains,
  type KeeperStats,
  type Push,
  type Shot,
  type Vec,
} from './logic';
import type { DefKind, DefSpec, LevelSpec } from './types';

export type Status = 'play' | 'goal' | 'lost';
/** Why a level is lost: out of bounds (miss), won by a defender (tackle) or the keeper (keeper, saved), or a hazard. */
export type LostReason = 'tackle' | 'keeper' | 'water' | 'fall' | 'zap' | 'saved' | 'miss';

export interface StepInput {
  /** Wanted ball velocity (px/s); null = nobody steers. */
  move: Vec | null;
  /** The ball is held (finger down or keyboard): without move it brakes to a stop. */
  hold: boolean;
  shot: Shot | null;
}

export const NO_INPUT: StepInput = { move: null, hold: false, shot: null };

export type SimEvent =
  | { type: 'kick'; power: number }
  | { type: 'bounce'; x: number; y: number; speed: number; what: string }
  | { type: 'bumper'; x: number; y: number }
  | { type: 'post'; x: number; y: number }
  | { type: 'alert'; def: number }
  | { type: 'slide'; def: number }
  | { type: 'break'; def: number; points: number; combo: number; close: boolean; x: number; y: number }
  | { type: 'lost'; reason: LostReason; x: number; y: number; def: number }
  | { type: 'goal'; x: number; y: number; points: number }
  | { type: 'save'; x: number; y: number }
  | { type: 'parry'; x: number; y: number }
  | { type: 'block'; def: number; x: number; y: number };

export type DefState = 'idle' | 'alert' | 'chase' | 'windup' | 'lunge' | 'recover' | 'lying' | 'return' | 'down';

export interface Def {
  kind: DefKind;
  spec: DefSpec;
  x: number;
  y: number;
  hx: number;
  hy: number;
  r: number;
  speed: number;
  range: number;
  face: number;
  state: DefState;
  st: number;
  /** Lunge direction. */
  lx: number;
  ly: number;
  hp: number;
  cool: number;
  /** Patrol position 0..1 and direction. */
  p: number;
  pdir: number;
  walk: number;
  /** Ankle-break tracking. */
  near: boolean;
  nearMin: number;
  enter: number;
  engagedNear: boolean;
  anger: number;
  /** Seconds the ball has been inside this defender's react zone (for the "!" pop). */
  breaks: number;
  /** How long his feet have touched the ball (s). */
  touch: number;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  shooting: boolean;
  shotX: number;
  shotY: number;
  /** Time of the last shot. */
  shotT: number;
  /** Visual: rolled distance, for the spinning pattern. */
  roll: number;
  /** Visual: height above the ground for shots. */
  z: number;
  vz: number;
  gone: boolean;
  /** The current shot is a power shot. */
  superShot: boolean;
}

export interface Keeper {
  x: number;
  y: number;
  vx: number;
  state: 'track' | 'react' | 'dive' | 'parry' | 'hold' | 'beaten' | 'cheer';
  st: number;
  tx: number;
  /** Visual: dive direction -1/1. */
  dir: number;
}

function makeDef(spec: DefSpec, index: number): Def {
  const boss = spec.kind === 'boss';
  const range =
    spec.range ??
    (spec.kind === 'slide' ? KICK.slideRange : spec.kind === 'watch' ? KICK.watchRange : boss ? KICK.bossRange : KICK.chaseRange);
  const speed =
    spec.speed ?? (spec.kind === 'patrol' ? KICK.patrolSpeed : boss ? KICK.bossSpeed : spec.kind === 'watch' ? KICK.chaseSpeed + 10 : KICK.chaseSpeed);
  return {
    kind: spec.kind,
    spec,
    x: spec.x,
    y: spec.y,
    hx: spec.x,
    hy: spec.y,
    r: boss ? KICK.bossR : KICK.defR,
    speed,
    range,
    face: spec.face ?? Math.PI / 2,
    state: 'idle',
    st: 0,
    lx: 0,
    ly: 1,
    hp: boss ? (spec.hp ?? 2) : 1,
    cool: 0,
    p: spec.phase ?? 0,
    pdir: index % 2 === 0 ? 1 : -1,
    walk: 0,
    near: false,
    nearMin: 0,
    enter: 0,
    engagedNear: false,
    anger: 1,
    breaks: 0,
    touch: 0,
  };
}

const ENGAGED: Record<DefState, boolean> = {
  idle: false,
  alert: true,
  chase: true,
  windup: true,
  lunge: true,
  recover: true,
  lying: false,
  return: false,
  down: false,
};

export function isEngaged(d: Def): boolean {
  return ENGAGED[d.state];
}

/** Can the defender touch the ball right now? */
export function isSolid(d: Def): boolean {
  return d.state !== 'down' && d.state !== 'lying';
}

export class Sim {
  readonly level: LevelSpec;
  t = 0;
  status: Status = 'play';
  reason: LostReason | null = null;
  ball: Ball;
  defs: Def[];
  keeper: Keeper;
  points = 0;
  combo = 0;
  lastBreakT = -99;
  breaks = 0;
  maxCombo = 0;
  /** Time since the level ended. */
  endT = 0;
  events: SimEvent[] = [];
  private readonly ks: KeeperStats;

  constructor(level: LevelSpec) {
    this.level = level;
    this.ks = keeperStats(level.keeper);
    this.ball = { x: level.startX, y: level.length - 60, vx: 0, vy: 0, shooting: false, shotX: 0, shotY: 0, shotT: 0, roll: 0, z: 0, vz: 0, gone: false, superShot: false };
    this.defs = level.defs.map(makeDef);
    this.keeper = { x: level.goalX, y: KICK.keeperY, vx: 0, state: 'track', st: 0, tx: level.goalX, dir: 1 };
  }

  clone(): Sim {
    const s = Object.create(Sim.prototype) as Sim;
    Object.assign(s, this);
    s.ball = { ...this.ball };
    s.defs = this.defs.map((d) => ({ ...d }));
    s.keeper = { ...this.keeper };
    s.events = [];
    return s;
  }

  get over(): boolean {
    return this.status !== 'play';
  }

  get speed(): number {
    return Math.hypot(this.ball.vx, this.ball.vy);
  }

  surfaceAt(x: number, y: number): Surface {
    let s: Surface = 'grass';
    for (const z of this.level.zones) {
      if ((z.kind === 'ice' || z.kind === 'sand' || z.kind === 'mud') && zoneContains(z, x, y)) s = z.kind;
    }
    return s;
  }

  /** Water or a drop below (x, y)? */
  hazardAt(x: number, y: number): 'water' | 'fall' | null {
    const L = this.level;
    if (L.sides === 'void' && (x < KICK.fieldL || x > KICK.fieldR)) return 'fall';
    for (const z of L.zones) {
      if ((z.kind === 'water' || z.kind === 'void') && zoneContains(z, x, y)) return z.kind === 'water' ? 'water' : 'fall';
    }
    return null;
  }

  step(input: StepInput): void {
    const dt = KICK.dt;
    this.t += dt;
    if (this.status !== 'play') {
      this.endT += dt;
      this.afterEnd(dt);
      return;
    }
    this.controlBall(input, dt);
    this.moveBall(dt);
    if (this.status === 'play') this.checkHazards();
    if (this.status === 'play') this.updateDefs(dt);
    if (this.status === 'play') this.updateKeeper(dt);
    // a slow shot is over: the ball is free again and can be dribbled and shot once more
    if (this.status === 'play' && this.ball.shooting && this.speed < KICK.shotEnd) {
      this.ball.shooting = false;
      this.ball.superShot = false;
    }
  }

  private lose(reason: LostReason, def: number): void {
    if (this.status !== 'play') return;
    this.status = 'lost';
    this.reason = reason;
    const b = this.ball;
    if (reason === 'tackle' || reason === 'keeper' || reason === 'water' || reason === 'fall' || reason === 'zap') {
      b.vx = 0;
      b.vy = 0;
    }
    if (reason === 'water' || reason === 'fall') b.gone = true;
    if (reason === 'keeper' || reason === 'saved') this.keeper.state = 'hold';
    this.events.push({ type: 'lost', reason, x: b.x, y: b.y, def });
  }

  private controlBall(input: StepInput, dt: number): void {
    const b = this.ball;
    if (b.shooting) {
      const far = Math.hypot(b.x - b.shotX, b.y - b.shotY) > KICK.shotReach;
      const v = applyFriction({ x: b.vx, y: b.vy }, KICK.shotFriction * (far ? KICK.shotDie : 1), dt);
      b.vx = v.x;
      b.vy = v.y;
    } else if (input.shot) {
      const s = input.shot;
      b.shooting = true;
      b.shotX = b.x;
      b.shotY = b.y;
      b.shotT = this.t;
      b.vx = s.dx * s.power;
      b.vy = s.dy * s.power;
      b.superShot = Boolean(s.super);
      b.vz = 40 + s.power * 0.12;
      // the keeper reacts to every new shot, also right after the last one
      if (this.keeper.state !== 'track') {
        this.keeper.state = 'react';
        this.keeper.st = 0;
      }
      this.events.push({ type: 'kick', power: s.power });
    } else {
      const sp = surfaceParams(this.surfaceAt(b.x, b.y));
      if (input.move || input.hold) {
        const m = input.move ?? { x: 0, y: 0 };
        const v = steer({ x: b.vx, y: b.vy }, { x: m.x * sp.max, y: m.y * sp.max }, sp.accel, dt);
        b.vx = v.x;
        b.vy = v.y;
      } else {
        const v = applyFriction({ x: b.vx, y: b.vy }, sp.friction, dt);
        b.vx = v.x;
        b.vy = v.y;
      }
    }
    // wind pushes in gusts
    for (const z of this.level.zones) {
      if (z.kind !== 'wind' || !zoneContains(z, b.x, b.y)) continue;
      const gust = 0.6 + 0.4 * Math.sin(this.t * 1.9 + z.y * 0.01);
      b.vx += (z.ax ?? 0) * gust * dt;
      b.vy += (z.ay ?? 0) * gust * dt;
    }
    // visual hop of a shot
    if (b.z > 0 || b.vz > 0) {
      b.vz -= 900 * dt;
      b.z = Math.max(0, b.z + b.vz * dt);
      if (b.z === 0) b.vz = b.vz < -120 ? -b.vz * 0.35 : 0;
    }
  }

  private moveBall(dt: number): void {
    const b = this.ball;
    const dist = Math.hypot(b.vx, b.vy) * dt;
    const n = Math.max(1, Math.ceil(dist / 5));
    const sdt = dt / n;
    for (let i = 0; i < n && this.status === 'play'; i++) {
      const py = b.y;
      b.x += b.vx * sdt;
      b.y += b.vy * sdt;
      this.collideBall();
      if (this.status !== 'play') break;
      this.checkGoalLine(py);
    }
    b.roll += dist;
  }

  /** Pushes the ball out of a surface and bounces it. ov = velocity of the obstacle. */
  private bounce(p: Push, e: number, what: string, ovx = 0, ovy = 0): void {
    const b = this.ball;
    b.x += p.nx * p.depth;
    b.y += p.ny * p.depth;
    const rel = { x: b.vx - ovx, y: b.vy - ovy };
    const vn = rel.x * p.nx + rel.y * p.ny;
    if (vn >= 0) {
      // moving obstacle catches up with the ball: carry it along
      if (ovx * p.nx + ovy * p.ny > 0) {
        const push = ovx * p.nx + ovy * p.ny;
        const cur = b.vx * p.nx + b.vy * p.ny;
        if (cur < push) {
          b.vx += (push - cur) * p.nx;
          b.vy += (push - cur) * p.ny;
        }
      }
      return;
    }
    const r = reflect(rel, p.nx, p.ny, e);
    b.vx = r.x + ovx;
    b.vy = r.y + ovy;
    if (-vn > 90) this.events.push({ type: 'bounce', x: b.x - p.nx * KICK.ballR, y: b.y - p.ny * KICK.ballR, speed: -vn, what });
  }

  private collideBall(): void {
    const b = this.ball;
    const L = this.level;
    const R = KICK.ballR;
    const e = b.shooting ? KICK.shotBounce : KICK.bounce;
    // side boards and the back
    if (L.sides === 'boards') {
      if (b.x < KICK.fieldL + R) this.bounce({ nx: 1, ny: 0, depth: KICK.fieldL + R - b.x }, e, 'board');
      if (b.x > KICK.fieldR - R) this.bounce({ nx: -1, ny: 0, depth: b.x - (KICK.fieldR - R) }, e, 'board');
    } else if (b.shooting && (b.x < KICK.fieldL - R || b.x > KICK.fieldR + R)) {
      this.lose('miss', -1);
      return;
    }
    const back = L.length + KICK.backRoom;
    if (b.y > back - R) this.bounce({ nx: 0, ny: -1, depth: b.y - (back - R) }, e, 'board');
    // end line next to the goal
    const gl = L.goalX - L.goalW / 2;
    const gr = L.goalX + L.goalW / 2;
    if (b.y < R && (b.x < gl || b.x > gr) && b.y > -R) {
      if (b.shooting) {
        this.lose('miss', -1);
        return;
      }
      this.bounce({ nx: 0, ny: 1, depth: R - b.y }, e, 'board');
    }
    // posts
    for (const px of [gl, gr]) {
      const p = circleVsCircle(b.x, b.y, R, px, 0, KICK.postR);
      if (p) {
        this.bounce(p, 0.75, 'post');
        this.events.push({ type: 'post', x: px, y: 0 });
      }
    }
    // inside the net
    if (b.y < 0 && b.x > gl - R && b.x < gr + R) {
      if (b.y < -KICK.goalDepth + R) this.bounce({ nx: 0, ny: 1, depth: -KICK.goalDepth + R - b.y }, 0.15, 'net');
      if (b.x < gl + R) this.bounce({ nx: 1, ny: 0, depth: gl + R - b.x }, 0.2, 'net');
      if (b.x > gr - R) this.bounce({ nx: -1, ny: 0, depth: b.x - (gr - R) }, 0.2, 'net');
    }
    const t = this.t;
    for (const o of L.props) {
      const off = moveOffset(o.move, t);
      const p = circleVsCircle(b.x, b.y, R, o.x + off.x, o.y + off.y, o.r);
      if (!p) continue;
      const ov = moveVelocity(o.move, t);
      if (o.kind === 'bumper') {
        this.bounce(p, KICK.bumper, 'bumper', ov.x, ov.y);
        const sp = Math.hypot(b.vx, b.vy);
        const out = b.vx * p.nx + b.vy * p.ny;
        if (sp < KICK.bumperMin || out < KICK.bumperMin * 0.6) {
          b.vx += p.nx * (KICK.bumperMin - Math.max(0, out));
          b.vy += p.ny * (KICK.bumperMin - Math.max(0, out));
        }
        this.events.push({ type: 'bumper', x: o.x + off.x, y: o.y + off.y });
      } else {
        this.bounce(p, e, o.kind, ov.x, ov.y);
      }
    }
    for (const o of L.blocks) {
      const off = moveOffset(o.move, t);
      const p = circleVsRect(b.x, b.y, R, o.x + off.x, o.y + off.y, o.w, o.h);
      if (!p) continue;
      const ov = moveVelocity(o.move, t);
      this.bounce(p, e, o.kind, ov.x, ov.y);
    }
    for (const bar of L.bars) {
      const a = barAngle(bar, t);
      const ex = Math.cos(a) * bar.len;
      const ey = Math.sin(a) * bar.len;
      const p = circleVsSegment(b.x, b.y, R, bar.cx - ex, bar.cy - ey, bar.cx + ex, bar.cy + ey, bar.w / 2);
      if (!p) continue;
      if (bar.kind === 'laser') {
        this.lose('zap', -1);
        return;
      }
      // surface speed of the turning bar where the ball touches it
      const da = bar.swing !== undefined ? 0.001 : 0;
      const a2 = da ? barAngle(bar, t + da) : a;
      const omega = bar.swing !== undefined ? (a2 - a) / da : (bar.spin ?? 0);
      const rx = b.x - bar.cx;
      const ry = b.y - bar.cy;
      this.bounce(p, e, 'log', -omega * ry, omega * rx);
    }
  }

  private checkGoalLine(prevY: number): void {
    const b = this.ball;
    const L = this.level;
    if (!(prevY >= 0 && b.y < 0)) return;
    const gl = L.goalX - L.goalW / 2;
    const gr = L.goalX + L.goalW / 2;
    if (b.x <= gl || b.x >= gr) return;
    this.status = 'goal';
    const dist = b.shooting ? Math.hypot(b.x - b.shotX, b.y - b.shotY) : 0;
    const pts = goalPoints(dist);
    this.points += pts;
    this.keeper.state = 'beaten';
    this.keeper.st = 0;
    this.events.push({ type: 'goal', x: b.x, y: b.y, points: pts });
  }

  private checkHazards(): void {
    const b = this.ball;
    const L = this.level;
    const t = this.t;
    for (const l of L.lasers) {
      if (laserOn(l, t) && circleVsRect(b.x, b.y, KICK.ballR * 0.8, l.x, l.y, l.w, l.h)) {
        this.lose('zap', -1);
        return;
      }
    }
    if (b.shooting) return;
    const h = this.hazardAt(b.x, b.y);
    if (h) this.lose(h, -1);
  }

  // ---------------------------------------------------------------- defenders

  private updateDefs(dt: number): void {
    const b = this.ball;
    const bs = this.speed;
    for (let i = 0; i < this.defs.length && this.status === 'play'; i++) {
      const d = this.defs[i];
      d.st += dt;
      d.cool -= dt;
      if (d.state === 'down') {
        if (d.kind === 'boss' && d.hp > 0 && d.st > KICK.bossDown) this.setState(d, 'alert', i);
        continue;
      }
      const dx = b.x - d.x;
      const dy = b.y - d.y;
      const dist = Math.hypot(dx, dy);
      const toBall = Math.atan2(dy, dx);
      this.think(d, i, dist, toBall, dt);
      if (!isSolid(d)) {
        d.near = false;
        continue;
      }
      // touching the ball
      // a shot is blocked by the whole body; dribbling, only his feet can take the ball
      const lunge = d.state === 'lunge';
      const reach = b.shooting ? d.r + KICK.ballR + KICK.legReach : d.r * KICK.stealShrink + KICK.ballR;
      let touch = dist < reach;
      if (!touch && d.state === 'lunge') {
        const fx = d.x + d.lx * d.r;
        const fy = d.y + d.ly * d.r;
        touch = Math.hypot(b.x - fx, b.y - fy) < d.r * 0.75 + KICK.ballR;
      }
      if (touch && !b.shooting) {
        d.touch += dt;
        touch = d.touch >= (lunge ? KICK.stealLunge : KICK.stealGrace);
      } else if (!touch) d.touch = 0;
      if (touch && b.shooting && this.speed < KICK.interceptSpeed) {
        this.lose('tackle', i);
        return;
      }
      if (touch && b.shooting) {
        // a hard shot bounces off his body and stays in play
        const p = circleVsCircle(b.x, b.y, KICK.ballR, d.x, d.y, d.r + KICK.legReach);
        if (p) {
          const before = this.ball.vx * p.nx + this.ball.vy * p.ny;
          this.bounce(p, KICK.blockBounce, 'def');
          if (before < 0) this.events.push({ type: 'block', def: i, x: b.x, y: b.y });
        }
        d.touch = 0;
        touch = false;
      }
      if (touch) {
        this.lose('tackle', i);
        return;
      }
      // ankle break tracking
      const bd = breakDistance(d.r);
      if (dist < bd) {
        if (!d.near) {
          d.near = true;
          d.enter = toBall;
          d.nearMin = dist;
          d.engagedNear = isEngaged(d);
        } else {
          d.nearMin = Math.min(d.nearMin, dist);
          d.engagedNear = d.engagedNear || isEngaged(d);
        }
      } else if (d.near) {
        d.near = false;
        if (!b.shooting && isAnkleBreak(d.engagedNear, d.enter, toBall, bs)) this.ankleBreak(d, i);
      }
    }
  }

  private ankleBreak(d: Def, i: number): void {
    this.combo = nextCombo(this.combo, this.lastBreakT, this.t);
    this.lastBreakT = this.t;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const close = d.nearMin < d.r + KICK.ballR + KICK.closeGap;
    const pts = breakPoints(d.kind === 'boss', this.combo, close);
    this.points += pts;
    this.breaks++;
    d.breaks++;
    d.hp--;
    if (d.kind === 'boss') d.anger += 0.1;
    this.setState(d, 'down', i);
    this.events.push({ type: 'break', def: i, points: pts, combo: this.combo, close, x: d.x, y: d.y });
  }

  private setState(d: Def, s: DefState, i: number): void {
    d.state = s;
    d.st = 0;
    if (s === 'alert') this.events.push({ type: 'alert', def: i });
    if (s === 'lunge') this.events.push({ type: 'slide', def: i });
  }

  private turnTo(d: Def, a: number, rate: number, dt: number): void {
    let diff = (a - d.face) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    const m = rate * dt;
    d.face += Math.max(-m, Math.min(m, diff));
  }

  private think(d: Def, i: number, dist: number, toBall: number, dt: number): void {
    const b = this.ball;
    const homeDist = Math.hypot(d.x - d.hx, d.y - d.hy);
    switch (d.kind) {
      case 'stand': {
        if (d.state === 'idle') {
          this.turnTo(d, dist < KICK.react * 2 ? toBall : Math.PI / 2, 2.5, dt);
          if (dist < KICK.react) this.setState(d, 'alert', i);
          if (homeDist > 1) this.walkTo(d, d.hx, d.hy, 40, dt);
        } else {
          this.turnTo(d, toBall, 7, dt);
          // a small step towards the ball, never far from his spot
          const tx = d.hx + Math.cos(toBall) * 14;
          const ty = d.hy + Math.sin(toBall) * 14;
          this.walkTo(d, tx, ty, 45, dt);
          if (dist > KICK.react * 1.25) this.setState(d, 'idle', i);
        }
        break;
      }
      case 'patrol': {
        const x2 = d.spec.x2 ?? d.hx;
        const y2 = d.spec.y2 ?? d.hy;
        if (d.state === 'idle') {
          const len = Math.max(1, Math.hypot(x2 - d.hx, y2 - d.hy));
          d.p += (d.pdir * d.speed * dt) / len;
          if (d.p >= 1) {
            d.p = 1;
            d.pdir = -1;
          }
          if (d.p <= 0) {
            d.p = 0;
            d.pdir = 1;
          }
          const tx = d.hx + (x2 - d.hx) * d.p;
          const ty = d.hy + (y2 - d.hy) * d.p;
          d.walk += Math.hypot(tx - d.x, ty - d.y);
          this.turnTo(d, Math.atan2((y2 - d.hy) * d.pdir, (x2 - d.hx) * d.pdir), 8, dt);
          d.x = tx;
          d.y = ty;
          if (dist < KICK.react) this.setState(d, 'alert', i);
        } else {
          this.turnTo(d, toBall, 7, dt);
          if (dist > KICK.react * 1.25) this.setState(d, 'idle', i);
        }
        break;
      }
      case 'watch': {
        const sweep = d.spec.sweep ?? 0.9;
        const period = d.spec.period ?? 3;
        const cone = inCone(d.x, d.y, d.face, b.x, b.y, d.range, KICK.watchHalfAngle);
        if (d.state === 'idle') {
          d.face = (d.spec.face ?? Math.PI / 2) + sweep * Math.sin((this.t / period + (d.spec.phase ?? 0)) * Math.PI * 2);
          if (cone) this.setState(d, 'alert', i);
        } else if (d.state === 'alert') {
          this.turnTo(d, toBall, 8, dt);
          if (d.st > 0.25) this.setState(d, 'chase', i);
        } else if (d.state === 'chase') {
          this.turnTo(d, toBall, 8, dt);
          this.walkTo(d, b.x, b.y, d.speed, dt);
          if (d.st > KICK.watchChase || homeDist > 260) this.setState(d, 'return', i);
        } else {
          this.walkHome(d, dt, i);
          if (cone && d.st > 0.5) this.setState(d, 'alert', i);
        }
        break;
      }
      case 'chase': {
        if (d.state === 'idle') {
          this.turnTo(d, dist < d.range * 1.6 ? toBall : Math.PI / 2, 3, dt);
          if (dist < d.range) this.setState(d, 'alert', i);
        } else if (d.state === 'alert') {
          this.turnTo(d, toBall, 8, dt);
          if (d.st > 0.2) this.setState(d, 'chase', i);
        } else if (d.state === 'chase') {
          this.turnTo(d, toBall, 8, dt);
          this.walkTo(d, b.x, b.y, d.speed, dt);
          if (homeDist > d.range * 2.2 || d.st > 3.5) this.setState(d, 'return', i);
        } else {
          this.walkHome(d, dt, i);
          if (dist < d.range * 0.7 && d.st > 0.6) this.setState(d, 'alert', i);
        }
        break;
      }
      case 'slide': {
        if (d.state === 'idle') {
          this.turnTo(d, dist < d.range * 1.8 ? toBall : Math.PI / 2, 3, dt);
          if (dist < d.range && d.cool <= 0) this.setState(d, 'windup', i);
        } else if (d.state === 'windup') {
          this.turnTo(d, toBall, 10, dt);
          if (d.st > KICK.slideWindup) {
            const tx = b.x + b.vx * 0.16 - d.x;
            const ty = b.y + b.vy * 0.16 - d.y;
            const l = Math.hypot(tx, ty) || 1;
            d.lx = tx / l;
            d.ly = ty / l;
            d.face = Math.atan2(d.ly, d.lx);
            this.setState(d, 'lunge', i);
          }
        } else if (d.state === 'lunge') {
          this.slideMove(d, KICK.slideSpeed * (1 - (d.st / KICK.slideTime) * 0.5), dt);
          if (d.st > KICK.slideTime) this.setState(d, 'lying', i);
        } else if (d.state === 'lying') {
          if (d.st > KICK.slideLie) this.setState(d, 'return', i);
        } else {
          this.walkHome(d, dt, i);
          if ((d.state as DefState) === 'idle') d.cool = 0.9;
        }
        break;
      }
      case 'boss': {
        const sp = d.speed * d.anger;
        if (d.state === 'idle') {
          this.turnTo(d, toBall, 3, dt);
          if (dist < d.range) this.setState(d, 'alert', i);
        } else if (d.state === 'alert') {
          this.turnTo(d, toBall, 8, dt);
          if (d.st > 0.3) this.setState(d, 'chase', i);
        } else if (d.state === 'chase') {
          this.turnTo(d, toBall, 8, dt);
          this.walkTo(d, b.x, b.y, sp, dt);
          if (dist < KICK.bossLungeRange && d.cool <= 0) this.setState(d, 'windup', i);
          if (homeDist > 520) this.setState(d, 'return', i);
        } else if (d.state === 'windup') {
          this.turnTo(d, toBall, 10, dt);
          if (d.st > KICK.bossWindup) {
            const tx = b.x + b.vx * 0.12 - d.x;
            const ty = b.y + b.vy * 0.12 - d.y;
            const l = Math.hypot(tx, ty) || 1;
            d.lx = tx / l;
            d.ly = ty / l;
            d.face = Math.atan2(d.ly, d.lx);
            this.setState(d, 'lunge', i);
          }
        } else if (d.state === 'lunge') {
          this.slideMove(d, KICK.bossLungeSpeed * d.anger, dt);
          if (d.st > 0.3) this.setState(d, 'recover', i);
        } else if (d.state === 'recover') {
          if (d.st > 0.45) {
            d.cool = 1.1;
            this.setState(d, 'chase', i);
          }
        } else {
          this.walkHome(d, dt, i);
          if (dist < d.range * 0.6 && d.st > 0.5) this.setState(d, 'alert', i);
        }
        break;
      }
    }
  }

  private walkHome(d: Def, dt: number, i: number): void {
    const a = Math.atan2(d.hy - d.y, d.hx - d.x);
    this.turnTo(d, a, 6, dt);
    this.walkTo(d, d.hx, d.hy, KICK.returnSpeed, dt);
    if (Math.hypot(d.x - d.hx, d.y - d.hy) < 2) {
      d.x = d.hx;
      d.y = d.hy;
      this.setState(d, 'idle', i);
    }
  }

  private walkTo(d: Def, tx: number, ty: number, speed: number, dt: number): void {
    const dx = tx - d.x;
    const dy = ty - d.y;
    const l = Math.hypot(dx, dy);
    if (l < 1e-6) return;
    const s = Math.min(l, speed * dt);
    this.placeDef(d, d.x + (dx / l) * s, d.y + (dy / l) * s);
  }

  private slideMove(d: Def, speed: number, dt: number): void {
    this.placeDef(d, d.x + d.lx * speed * dt, d.y + d.ly * speed * dt);
  }

  /** Moves a defender, keeping him out of obstacles, other defenders, hazards and the goal area. */
  private placeDef(d: Def, nx: number, ny: number): void {
    const L = this.level;
    const ox = d.x;
    const oy = d.y;
    let x = Math.max(KICK.fieldL + d.r, Math.min(KICK.fieldR - d.r, nx));
    let y = Math.max(48, Math.min(L.length + KICK.backRoom - d.r, ny));
    const t = this.t;
    for (const o of L.props) {
      const off = moveOffset(o.move, t);
      const p = circleVsCircle(x, y, d.r * 0.8, o.x + off.x, o.y + off.y, o.r);
      if (p) {
        x += p.nx * p.depth;
        y += p.ny * p.depth;
      }
    }
    for (const o of L.blocks) {
      const off = moveOffset(o.move, t);
      const p = circleVsRect(x, y, d.r * 0.8, o.x + off.x, o.y + off.y, o.w, o.h);
      if (p) {
        x += p.nx * p.depth;
        y += p.ny * p.depth;
      }
    }
    for (const o of this.defs) {
      if (o === d || !isSolid(o)) continue;
      const p = circleVsCircle(x, y, d.r * 0.9, o.x, o.y, o.r * 0.9);
      if (p) {
        x += p.nx * p.depth * 0.6;
        y += p.ny * p.depth * 0.6;
      }
    }
    if (this.hazardAt(x, y)) {
      x = ox;
      y = oy;
    }
    d.walk += Math.hypot(x - ox, y - oy);
    d.x = x;
    d.y = y;
  }

  // ---------------------------------------------------------------- goalkeeper

  private updateKeeper(dt: number): void {
    const k = this.keeper;
    const b = this.ball;
    const L = this.level;
    const sup = b.superShot && b.shooting && b.shotY < KICK.superRange;
    const ks = sup
      ? { ...this.ks, reaction: this.ks.reaction + KICK.superKeeperReact, dive: this.ks.dive * KICK.superKeeperDive, reach: this.ks.reach * KICK.superKeeperReach }
      : this.ks;
    k.st += dt;
    const half = L.goalW / 2;
    if (k.state === 'track') {
      const tx = L.goalX + Math.max(-(half - 14), Math.min(half - 14, (b.x - L.goalX) * ks.follow));
      k.tx = tx;
      const dx = tx - k.x;
      const step = Math.max(-ks.speed * dt, Math.min(ks.speed * dt, dx));
      k.vx = step / dt;
      k.x += step;
      if (b.shooting && b.vy < 0) {
        k.state = 'react';
        k.st = 0;
      }
    } else if (k.state === 'react') {
      if (k.st >= ks.reaction) {
        const cx = crossingX(b.x, b.y, b.vx, b.vy, k.y);
        k.tx = cx === null ? k.x : Math.max(L.goalX - half - 8, Math.min(L.goalX + half + 8, cx));
        k.dir = k.tx >= k.x ? 1 : -1;
        k.state = 'dive';
        k.st = 0;
      }
    } else if (k.state === 'dive') {
      const dx = k.tx - k.x;
      const step = Math.max(-ks.dive * dt, Math.min(ks.dive * dt, dx));
      k.vx = step / dt;
      k.x += step;
      if (!b.shooting && k.st > 0.6) {
        k.state = 'track';
        k.st = 0;
      }
    } else if (k.state === 'parry') {
      if (k.st > KICK.parryTime) {
        k.state = 'track';
        k.st = 0;
      }
      return;
    }
    // catching
    const diving = k.state === 'dive' || k.state === 'react';
    const reach = diving ? ks.reach : KICK.keeperR;
    if (Math.hypot(b.x - k.x, b.y - k.y) < reach + KICK.ballR) {
      if (b.shooting) {
        this.events.push({ type: 'save', x: b.x, y: b.y });
        const side = Math.abs(b.x - k.x);
        if (keeperCatches(this.speed, side, sup, L.keeper, this.t - b.shotT)) {
          this.lose('saved', -1);
          return;
        }
        // parried: the ball flies back into play
        const away = Math.sign(b.x - k.x) || k.dir;
        b.vy = Math.abs(b.vy) * KICK.parryBounce;
        b.vx = b.vx * 0.35 + away * KICK.parrySide;
        b.y = Math.max(b.y, k.y + reach + KICK.ballR + 1);
        b.vz = 120;
        k.state = 'parry';
        k.st = 0;
        this.events.push({ type: 'parry', x: b.x, y: b.y });
      } else {
        this.lose('keeper', -1);
      }
    }
  }

  /** Animation after the end: the ball rolls into the net or stops, the keeper holds it. */
  private afterEnd(dt: number): void {
    const b = this.ball;
    const k = this.keeper;
    k.st += dt;
    if (k.state === 'hold') {
      b.x += (k.x - b.x) * Math.min(1, dt * 12);
      b.y += (k.y + 4 - b.y) * Math.min(1, dt * 12);
      b.vx = 0;
      b.vy = 0;
      return;
    }
    const v = applyFriction({ x: b.vx, y: b.vy }, this.status === 'goal' ? 900 : KICK.friction * 1.5, dt);
    b.vx = v.x;
    b.vy = v.y;
    const L = this.level;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (this.status === 'goal') {
      const gl = L.goalX - L.goalW / 2 + KICK.ballR;
      const gr = L.goalX + L.goalW / 2 - KICK.ballR;
      b.x = Math.max(gl, Math.min(gr, b.x));
      b.y = Math.max(-KICK.goalDepth + KICK.ballR, Math.min(-2, b.y));
      if (b.y <= -KICK.goalDepth + KICK.ballR + 0.5) b.vy = Math.abs(b.vy) * 0.1;
    }
    b.roll += Math.hypot(b.vx, b.vy) * dt;
    if (b.z > 0 || b.vz > 0) {
      b.vz -= 900 * dt;
      b.z = Math.max(0, b.z + b.vz * dt);
    }
  }
}
