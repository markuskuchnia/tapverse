/**
 * The level simulation of Rico Shot: a small, deterministic 2D physics world with walls,
 * crates, TNT, ropes, glass, moving platforms, ninjas and one bullet at a time.
 * No randomness and no drawing: the same shots always give the same result.
 */
import { BODY_SIZE, RICO } from './config';
import {
  dirOf,
  overlapCentered,
  pointBoxDistance,
  pointSegmentDistance,
  rayAabb,
  raySegment,
  reflect,
  type RayHit,
  type Vec,
} from './logic';

export type WallKind = 'stone' | 'metal' | 'wood' | 'glass';

export interface MoveSpec {
  /** Largest offset from the start position. */
  dx: number;
  dy: number;
  /** Seconds for one back-and-forth. */
  period: number;
  /** Start phase in turns (0..1). */
  phase?: number;
}

export interface WallSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: WallKind;
  move?: MoveSpec;
}

/** A slanted steel plate: bullets ricochet off it (bodies ignore it). */
export interface PlateSpec {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export type BodyKind = keyof typeof BODY_SIZE;

export interface RopeSpec {
  /** Rope length from the pivot to the top of the body. */
  len: number;
  /** Swing amplitude in degrees (0 = hangs still). */
  amp?: number;
  period?: number;
  /** Start phase in turns (0..1). */
  phase?: number;
}

export interface BodySpec {
  kind: BodyKind;
  /** Bottom center at rest. */
  x: number;
  y: number;
  w?: number;
  h?: number;
  rope?: RopeSpec;
  /** Ninjas look the other way (drawing only). */
  flip?: boolean;
}

export interface ShotSpec {
  /** Aim angle in degrees: 0 = right, 90 = down. */
  a: number;
  /** Fire at this world time (seconds) instead of "when everything is still". */
  t?: number;
}

export interface LevelSpec {
  n: number;
  chapter: number;
  name: string;
  /** Fewest shots needed (3 stars). */
  par: number;
  /** Rico's feet. */
  rico: Vec;
  /** Rico's starting aim in degrees. */
  aim?: number;
  walls: WallSpec[];
  plates?: PlateSpec[];
  bodies: BodySpec[];
  /** Verified solution with at most par shots (tested). */
  solution: ShotSpec[];
  hint?: string;
}

export interface Wall {
  id: number;
  kind: WallKind;
  x: number;
  y: number;
  w: number;
  h: number;
  baseX: number;
  baseY: number;
  move: MoveSpec | null;
  broken: boolean;
  /** Movement during the last step (for carrying bodies). */
  dx: number;
  dy: number;
}

export interface Hang {
  px: number;
  py: number;
  len: number;
  amp: number;
  period: number;
  phase: number;
  cut: boolean;
  /** Current angle (radians, 0 = straight down). */
  angle: number;
}

export interface Body {
  id: number;
  kind: BodyKind;
  /** Center. */
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  /** Knocked out (characters): tumbles, then vanishes. */
  out: boolean;
  outT: number;
  /** Removed from the world (exploded, vanished, fell off). */
  gone: boolean;
  /** Drawing only. */
  rot: number;
  spin: number;
  flip: boolean;
  hang: Hang | null;
  ground: boolean;
  carrier: Wall | null;
  /** TNT: seconds until it explodes, -1 = not lit. */
  fuse: number;
}

export interface Bullet {
  x: number;
  y: number;
  dx: number;
  dy: number;
  bounces: number;
  life: number;
  /** Recent positions, newest last (for the trail). */
  path: Vec[];
}

export type WorldEventType =
  | 'shoot'
  | 'ricochet'
  | 'hit'
  | 'thud'
  | 'shatter'
  | 'cut'
  | 'boom'
  | 'land'
  | 'ko'
  | 'splinter'
  | 'fizzle';

export interface WorldEvent {
  type: WorldEventType;
  x: number;
  y: number;
  /** ricochet: bounce count; land: impact speed. */
  n?: number;
  kind?: BodyKind | WallKind;
  nx?: number;
  ny?: number;
}

type Target =
  | { type: 'wall'; wall: Wall }
  | { type: 'plate' }
  | { type: 'body'; body: Body }
  | { type: 'rope'; body: Body };

interface CastHit extends RayHit {
  target: Target;
}

export function isCharacter(kind: BodyKind): boolean {
  return kind === 'ninja' || kind === 'armored' || kind === 'hostage';
}

export function isEnemy(kind: BodyKind): boolean {
  return kind === 'ninja' || kind === 'armored';
}

/** Point where the rope meets the body (top center). */
export function ropeEnd(b: Body): Vec {
  return { x: b.x, y: b.y - b.h / 2 };
}

export class World {
  readonly spec: LevelSpec;
  t = 0;
  readonly walls: Wall[];
  readonly plates: PlateSpec[];
  readonly bodies: Body[];
  bullet: Bullet | null = null;
  shotsLeft: number = RICO.shots;
  shotsFired = 0;
  /** A hostage was hit: the level is lost. */
  failed = false;
  /** Things that happened since the scene last read them (sounds and effects). */
  events: WorldEvent[] = [];
  /** True while nothing moves: body physics can be skipped. */
  private calm = false;
  private readonly hasMovers: boolean;

  constructor(spec: LevelSpec) {
    this.spec = spec;
    this.walls = spec.walls.map((w, i) => ({
      id: i,
      kind: w.move ? 'metal' : w.kind,
      x: w.x,
      y: w.y,
      w: w.w,
      h: w.h,
      baseX: w.x,
      baseY: w.y,
      move: w.move ?? null,
      broken: false,
      dx: 0,
      dy: 0,
    }));
    this.plates = spec.plates ?? [];
    this.bodies = spec.bodies.map((s, i) => {
      const [dw, dh] = BODY_SIZE[s.kind];
      const w = s.w ?? dw;
      const h = s.h ?? dh;
      const body: Body = {
        id: i,
        kind: s.kind,
        x: s.x,
        y: s.y - h / 2,
        w,
        h,
        vx: 0,
        vy: 0,
        out: false,
        outT: 0,
        gone: false,
        rot: 0,
        spin: 0,
        flip: s.flip ?? s.x < spec.rico.x,
        hang: null,
        ground: false,
        carrier: null,
        fuse: -1,
      };
      if (s.rope) {
        body.hang = {
          px: s.x,
          py: s.y - h - s.rope.len,
          len: s.rope.len,
          amp: ((s.rope.amp ?? 0) * Math.PI) / 180,
          period: s.rope.period ?? 2,
          phase: s.rope.phase ?? 0,
          cut: false,
          angle: 0,
        };
      }
      return body;
    });
    this.hasMovers = this.walls.some((w) => w.move) || this.bodies.some((b) => b.hang && b.hang.amp !== 0);
    this.placeMovers(true);
  }

  // ------------------------------------------------------------ state

  get enemiesLeft(): number {
    return this.bodies.filter((b) => isEnemy(b.kind) && !b.out && !b.gone).length;
  }

  get cleared(): boolean {
    return !this.failed && this.enemiesLeft === 0;
  }

  get shoulder(): Vec {
    return { x: this.spec.rico.x, y: this.spec.rico.y - RICO.shoulder };
  }

  /** True when the bullet is gone and nothing moves any more (moving platforms and swings excepted). */
  isSettled(): boolean {
    if (this.bullet) return false;
    for (const b of this.bodies) {
      if (b.gone) continue;
      if (b.fuse >= 0) return false;
      if (b.out) continue;
      if (b.hang && !b.hang.cut) continue;
      if (!b.ground || Math.abs(b.vx) > 2 || Math.abs(b.vy) > 2) return false;
    }
    return true;
  }

  /** Makes the physics run again after the level was changed from outside (tests, editors). */
  wake(): void {
    this.calm = false;
  }

  // ------------------------------------------------------------ shooting

  fire(deg: number): boolean {
    if (this.bullet || this.shotsLeft <= 0 || this.failed || this.cleared) return false;
    this.shotsLeft--;
    this.shotsFired++;
    const d = dirOf(deg);
    const s = this.shoulder;
    this.bullet = { x: s.x, y: s.y, dx: d.x, dy: d.y, bounces: 0, life: 0, path: [{ x: s.x, y: s.y }] };
    this.events.push({ type: 'shoot', x: s.x + d.x * RICO.muzzle, y: s.y + d.y * RICO.muzzle, nx: d.x, ny: d.y });
    return true;
  }

  /** Where the laser sight goes: a polyline from the shoulder, through glass and ropes, with up to maxBounces ricochets. */
  traceLaser(deg: number, maxBounces: number, maxLength: number = RICO.laserLength): { points: Vec[]; end: 'enemy' | 'hostage' | 'solid' | 'tnt' | 'open' } {
    const d = dirOf(deg);
    let x = this.shoulder.x;
    let y = this.shoulder.y;
    let dx = d.x;
    let dy = d.y;
    const points: Vec[] = [{ x, y }];
    let left = maxLength;
    let bounces = 0;
    for (let i = 0; i < 24 && left > 0; i++) {
      const hit = this.cast(x, y, dx, dy, left);
      if (!hit) {
        points.push({ x: x + dx * left, y: y + dy * left });
        return { points, end: 'open' };
      }
      x += dx * hit.t;
      y += dy * hit.t;
      left -= hit.t;
      const r = this.responseOf(hit, dy);
      if (r === 'pass') {
        x += dx * 0.5;
        y += dy * 0.5;
        continue;
      }
      points.push({ x, y });
      if (r === 'reflect') {
        if (bounces >= maxBounces) return { points, end: 'solid' };
        bounces++;
        const n = reflect(dx, dy, hit.nx, hit.ny);
        dx = n.x;
        dy = n.y;
        x += hit.nx * 0.25;
        y += hit.ny * 0.25;
        continue;
      }
      if (hit.target.type === 'body') {
        const k = hit.target.body.kind;
        if (isEnemy(k)) return { points, end: 'enemy' };
        if (k === 'hostage') return { points, end: 'hostage' };
        if (k === 'tnt') return { points, end: 'tnt' };
      }
      return { points, end: 'solid' };
    }
    return { points, end: 'open' };
  }

  /** The body straight ahead of the bullet within dist, if any (for slow motion). */
  bulletTarget(dist: number): Body | null {
    const b = this.bullet;
    if (!b) return null;
    const hit = this.cast(b.x, b.y, b.dx, b.dy, dist);
    return hit && hit.target.type === 'body' ? hit.target.body : null;
  }

  /** Nearest thing a ray hits. */
  private cast(px: number, py: number, dx: number, dy: number, maxT: number): CastHit | null {
    let best: CastHit | null = null;
    let bestT = maxT;
    for (const w of this.walls) {
      if (w.broken) continue;
      const h = rayAabb(px, py, dx, dy, bestT, w.x, w.y, w.w, w.h);
      if (h && h.t < bestT) {
        bestT = h.t;
        best = { ...h, target: { type: 'wall', wall: w } };
      }
    }
    for (const p of this.plates) {
      const h = raySegment(px, py, dx, dy, bestT, p.x1, p.y1, p.x2, p.y2);
      if (h && h.t < bestT) {
        bestT = h.t;
        best = { ...h, target: { type: 'plate' } };
      }
    }
    for (const b of this.bodies) {
      if (b.gone || b.out) continue;
      const h = rayAabb(px, py, dx, dy, bestT, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
      if (h && h.t < bestT) {
        bestT = h.t;
        best = { ...h, target: { type: 'body', body: b } };
      }
      if (b.hang && !b.hang.cut) {
        const e = ropeEnd(b);
        const r = raySegment(px, py, dx, dy, bestT, b.hang.px, b.hang.py, e.x, e.y);
        if (r && r.t < bestT) {
          bestT = r.t;
          best = { ...r, target: { type: 'rope', body: b } };
        }
      }
    }
    return best;
  }

  /** What a bullet does when it meets something. */
  private responseOf(hit: CastHit, dy: number): 'reflect' | 'stop' | 'pass' {
    const tg = hit.target;
    if (tg.type === 'plate') return 'reflect';
    if (tg.type === 'rope') return 'pass';
    if (tg.type === 'wall') {
      if (tg.wall.kind === 'glass') return 'pass';
      if (tg.wall.kind === 'wood') return 'stop';
      return 'reflect';
    }
    const k = tg.body.kind;
    if (k === 'steel') return 'reflect';
    // armor only gives way to a hit from above
    if (k === 'armored') return hit.ny < 0 && dy > 0 ? 'stop' : 'reflect';
    return 'stop';
  }

  private stepBullet(dt: number): void {
    const b = this.bullet;
    if (!b) return;
    b.life += dt;
    let left = RICO.bulletSpeed * dt;
    for (let i = 0; i < 12 && left > 1e-9; i++) {
      const hit = this.cast(b.x, b.y, b.dx, b.dy, left);
      if (!hit) {
        b.x += b.dx * left;
        b.y += b.dy * left;
        break;
      }
      b.x += b.dx * hit.t;
      b.y += b.dy * hit.t;
      left -= hit.t;
      const r = this.responseOf(hit, b.dy);
      const tg = hit.target;
      if (r === 'reflect') {
        b.bounces++;
        b.path.push({ x: b.x, y: b.y });
        const kind = tg.type === 'wall' ? tg.wall.kind : tg.type === 'body' ? tg.body.kind : 'metal';
        this.events.push({ type: 'ricochet', x: b.x, y: b.y, n: b.bounces, nx: hit.nx, ny: hit.ny, kind });
        if (tg.type === 'body' && tg.body.kind === 'steel' && !tg.body.hang) {
          tg.body.vx += b.dx * RICO.bulletPush * 0.15;
          this.calm = false;
        }
        if (b.bounces > RICO.maxBounces) {
          this.bullet = null;
          this.events.push({ type: 'fizzle', x: b.x, y: b.y });
          return;
        }
        const n = reflect(b.dx, b.dy, hit.nx, hit.ny);
        b.dx = n.x;
        b.dy = n.y;
        b.x += hit.nx * 0.25;
        b.y += hit.ny * 0.25;
        continue;
      }
      if (r === 'pass') {
        if (tg.type === 'wall') this.shatter(tg.wall);
        else if (tg.type === 'rope') this.cutRope(tg.body, b.x, b.y);
        b.x += b.dx * 0.5;
        b.y += b.dy * 0.5;
        left -= 0.5;
        continue;
      }
      // stop
      b.path.push({ x: b.x, y: b.y });
      this.bullet = null;
      this.calm = false;
      if (tg.type === 'wall') {
        this.events.push({ type: 'thud', x: b.x, y: b.y, kind: tg.wall.kind, nx: hit.nx, ny: hit.ny });
      } else if (tg.type === 'body') {
        const o = tg.body;
        if (isCharacter(o.kind)) {
          this.knockOut(o, b.dx * 380, -260 + b.dy * 220);
          this.events.push({ type: 'hit', x: b.x, y: b.y, kind: o.kind, nx: hit.nx, ny: hit.ny });
        } else if (o.kind === 'tnt') {
          this.explode(o);
        } else {
          this.events.push({ type: 'thud', x: b.x, y: b.y, kind: o.kind, nx: hit.nx, ny: hit.ny });
          if (!o.hang || o.hang.cut) {
            const push = RICO.bulletPush * (o.kind === 'barrel' ? 1.2 : 1);
            o.vx += b.dx * push;
            o.vy += Math.min(0, b.dy * push * 0.5);
          }
        }
      }
      return;
    }
    b.path.push({ x: b.x, y: b.y });
    if (b.path.length > 40) b.path.splice(0, b.path.length - 40);
    if (b.life > RICO.bulletLife || b.x < -60 || b.x > 510 || b.y < -60 || b.y > 860) {
      this.bullet = null;
      this.events.push({ type: 'fizzle', x: b.x, y: b.y });
    }
  }

  // ------------------------------------------------------------ effects on the world

  private shatter(w: Wall): void {
    if (w.broken) return;
    w.broken = true;
    this.calm = false;
    this.events.push({ type: 'shatter', x: w.x + w.w / 2, y: w.y + w.h / 2, kind: w.kind });
  }

  private cutRope(b: Body, x: number, y: number): void {
    const h = b.hang;
    if (!h || h.cut) return;
    h.cut = true;
    // keep the swing speed
    const w = h.amp === 0 ? 0 : h.amp * Math.cos((2 * Math.PI * this.t) / h.period + h.phase * 2 * Math.PI) * ((2 * Math.PI) / h.period);
    b.vx = h.len * w * Math.cos(h.angle);
    b.vy = -h.len * w * Math.sin(h.angle);
    b.spin = -w * 0.6;
    this.calm = false;
    this.events.push({ type: 'cut', x, y });
  }

  knockOut(o: Body, vx: number, vy: number): void {
    if (o.out || o.gone) return;
    o.out = true;
    o.outT = 0;
    o.vx = vx;
    o.vy = vy;
    o.spin = (vx >= 0 ? 1 : -1) * (7 + (o.id % 3) * 2);
    if (o.hang && !o.hang.cut) o.hang.cut = true;
    this.calm = false;
    this.events.push({ type: 'ko', x: o.x, y: o.y, kind: o.kind });
    if (o.kind === 'hostage') this.failed = true;
  }

  private explode(b: Body): void {
    if (b.gone) return;
    b.gone = true;
    b.fuse = -1;
    this.calm = false;
    const cx = b.x;
    const cy = b.y;
    const R = RICO.explosionRadius;
    this.events.push({ type: 'boom', x: cx, y: cy });
    for (const o of this.bodies) {
      if (o === b || o.gone) continue;
      const dx = o.x - cx;
      const dy = o.y - cy;
      const d = Math.hypot(dx, dy);
      const reach = R + Math.min(o.w, o.h) * 0.3;
      if (d > reach) continue;
      const k = 1 - d / reach;
      const nx = d > 0.01 ? dx / d : 0;
      const ny = d > 0.01 ? dy / d : -1;
      const f = RICO.explosionForce * (0.4 + 0.6 * k);
      if (o.out) {
        o.vx += nx * f;
        o.vy += ny * f - 200;
        continue;
      }
      if (isCharacter(o.kind)) {
        this.knockOut(o, nx * f, ny * f - 300);
        continue;
      }
      if (o.kind === 'tnt' && o.fuse < 0) o.fuse = RICO.chainDelay;
      if (o.hang && !o.hang.cut) this.cutRope(o, o.hang.px, o.hang.py);
      const mass = o.kind === 'steel' ? 0.35 : 1;
      o.vx += nx * f * mass;
      o.vy += (ny * f - 250) * mass;
      o.spin = (nx >= 0 ? 1 : -1) * 6 * mass;
    }
    // ropes passing near the blast
    for (const o of this.bodies) {
      if (o.gone || !o.hang || o.hang.cut) continue;
      const e = ropeEnd(o);
      if (pointSegmentDistance(cx, cy, o.hang.px, o.hang.py, e.x, e.y) < R * 0.8) this.cutRope(o, e.x, e.y - o.hang.len / 2);
    }
    for (const w of this.walls) {
      if (w.broken) continue;
      const d = pointBoxDistance(cx, cy, w);
      if (w.kind === 'glass' && d < R) this.shatter(w);
      if (w.kind === 'wood' && d < R * 0.7) {
        w.broken = true;
        this.events.push({ type: 'splinter', x: w.x + w.w / 2, y: w.y + w.h / 2, kind: 'wood' });
      }
    }
  }

  // ------------------------------------------------------------ physics

  /** Positions of moving platforms and swinging bodies at the current time. */
  private placeMovers(init = false): void {
    for (const w of this.walls) {
      if (!w.move || w.broken) continue;
      const s = Math.sin((2 * Math.PI * this.t) / w.move.period + (w.move.phase ?? 0) * 2 * Math.PI);
      const nx = w.baseX + w.move.dx * s;
      const ny = w.baseY + w.move.dy * s;
      w.dx = init ? 0 : nx - w.x;
      w.dy = init ? 0 : ny - w.y;
      w.x = nx;
      w.y = ny;
    }
    for (const b of this.bodies) {
      const h = b.hang;
      if (!h || h.cut || b.gone || b.out) continue;
      h.angle = h.amp === 0 ? 0 : h.amp * Math.sin((2 * Math.PI * this.t) / h.period + h.phase * 2 * Math.PI);
      const ex = h.px + Math.sin(h.angle) * h.len;
      const ey = h.py + Math.cos(h.angle) * h.len;
      const nx = ex;
      const ny = ey + b.h / 2;
      b.vx = init ? 0 : (nx - b.x) / RICO.dt;
      b.vy = init ? 0 : (ny - b.y) / RICO.dt;
      b.x = nx;
      b.y = ny;
      b.rot = -h.angle * 0.4;
      // a swinging body knocks out characters it sweeps into
      if (h.amp !== 0 && !init) {
        const speed = Math.hypot(b.vx, b.vy);
        for (const o of this.bodies) {
          if (o === b || o.gone || o.out || !isCharacter(o.kind)) continue;
          if (speed > RICO.koImpact && overlapCentered(b.x, b.y, b.w, b.h, o.x, o.y, o.w, o.h)) {
            this.knockOut(o, Math.sign(b.vx) * 420, -320);
          }
        }
      }
    }
  }

  step(): void {
    const dt = RICO.dt;
    this.t += dt;
    this.placeMovers();
    for (const b of this.bodies) {
      if (b.fuse >= 0 && !b.gone) {
        b.fuse -= dt;
        if (b.fuse <= 0) this.explode(b);
      }
    }
    this.stepBullet(dt);
    if (!this.calm || this.hasMovers) {
      const list = this.bodies.filter((b) => !b.gone && !b.out && !(b.hang && !b.hang.cut));
      list.sort((a, b) => b.y + b.h / 2 - (a.y + a.h / 2) || a.id - b.id);
      let still = true;
      for (const b of list) {
        const x0 = b.x;
        const y0 = b.y;
        this.stepBody(b, dt);
        if (Math.abs(b.x - x0) > 0.001 || Math.abs(b.y - y0) > 0.001 || !b.ground) still = false;
      }
      this.calm = still && !this.bodies.some((b) => b.fuse >= 0 && !b.gone);
    }
    for (const b of this.bodies) {
      if (b.gone) continue;
      if (b.out) this.stepRagdoll(b, dt);
      if (b.y - b.h / 2 > 880 || b.x < -150 || b.x > 600) {
        if (isCharacter(b.kind) && !b.out) this.knockOut(b, 0, 0);
        b.gone = true;
      }
    }
  }

  /** Things a body can stand on or bump into. */
  private obstacles(self: Body): Array<Wall | Body> {
    const list: Array<Wall | Body> = [];
    for (const w of this.walls) if (!w.broken) list.push(w);
    for (const o of this.bodies) if (o !== self && !o.gone && !o.out) list.push(o);
    return list;
  }

  /**
   * A fast object running into a character knocks it out and keeps going.
   * Returns true if that happened (no collision response then).
   */
  private crush(b: Body, o: Wall | Body, speed: number): boolean {
    if (!('kind' in o) || 'baseX' in o) return false;
    const other = o as Body;
    if (!isCharacter(other.kind) || isCharacter(b.kind)) return false;
    if (speed < RICO.koImpact) return false;
    this.knockOut(other, b.vx * 0.6, Math.min(b.vy, 0) - 220);
    return true;
  }

  private stepBody(b: Body, dt: number): void {
    if (b.carrier) {
      b.x += b.carrier.dx;
      b.y += b.carrier.dy;
    }
    b.carrier = null;
    b.vy = Math.min(b.vy + RICO.gravity * dt, RICO.maxFall);
    const obstacles = this.obstacles(b);

    // horizontal
    b.x += b.vx * dt;
    let blocked = false;
    for (const o of obstacles) {
      const ox = 'baseX' in o ? o.x + o.w / 2 : o.x;
      const oy = 'baseX' in o ? o.y + o.h / 2 : o.y;
      if (!overlapCentered(b.x, b.y, b.w, b.h, ox, oy, o.w, o.h)) continue;
      if (this.crush(b, o, Math.abs(b.vx))) continue;
      b.x = b.x < ox ? ox - o.w / 2 - b.w / 2 - 0.001 : ox + o.w / 2 + b.w / 2 + 0.001;
      b.vx = Math.abs(b.vx) > 60 ? -b.vx * 0.15 : 0;
      blocked = true;
    }

    // vertical
    b.y += b.vy * dt;
    let ground = false;
    let impact = 0;
    let left = Infinity;
    let right = -Infinity;
    for (const o of obstacles) {
      const isWall = 'baseX' in o;
      const ox = isWall ? o.x + o.w / 2 : o.x;
      const oy = isWall ? o.y + o.h / 2 : o.y;
      if (!overlapCentered(b.x, b.y, b.w, b.h, ox, oy, o.w, o.h)) continue;
      if (this.crush(b, o, Math.abs(b.vy))) continue;
      if (b.y < oy) {
        b.y = oy - o.h / 2 - b.h / 2;
        impact = Math.max(impact, b.vy);
        if (b.vy > 0) b.vy = 0;
        ground = true;
        left = Math.min(left, ox - o.w / 2);
        right = Math.max(right, ox + o.w / 2);
        if (isWall && (o as Wall).move) b.carrier = o as Wall;
        else if (!isWall && (o as Body).carrier) b.carrier = (o as Body).carrier;
      } else {
        b.y = oy + o.h / 2 + b.h / 2;
        if (b.vy < 0) b.vy = 0;
      }
    }

    if (ground) {
      if (impact > 260) {
        this.events.push({ type: 'land', x: b.x, y: b.y + b.h / 2, n: impact, kind: b.kind });
      }
      if (isCharacter(b.kind) && impact > RICO.fallKo) {
        this.knockOut(b, 0, -impact * 0.25);
        return;
      }
      if (b.kind === 'tnt' && impact > RICO.tntImpact && b.fuse < 0) b.fuse = 0.02;
      // friction
      const friction = b.kind === 'barrel' ? 2.2 : b.kind === 'steel' ? 9 : 7;
      b.vx *= Math.max(0, 1 - friction * dt);
      if (Math.abs(b.vx) < 4) b.vx = 0;
      // no support under the middle: slide off and topple
      const off = !blocked && (b.x < left || b.x > right);
      if (off && b.x < left) b.vx -= RICO.topple * dt;
      else if (off) b.vx += RICO.topple * dt;
      if (off) b.spin = (b.x < left ? -1 : 1) * 5;
      else {
        b.spin = 0;
        // settle the tilt to the nearest flat side
        const q = Math.PI / 2;
        const target = isCharacter(b.kind) ? 0 : Math.round(b.rot / q) * q;
        b.rot += (target - b.rot) * Math.min(1, dt * 14);
      }
    }
    if (!ground || b.spin !== 0) b.rot += b.spin * dt;
    b.ground = ground;
  }

  /** A knocked-out character tumbles and bounces off walls, then vanishes. */
  private stepRagdoll(b: Body, dt: number): void {
    b.outT += dt;
    if (b.outT > RICO.ragdollTime + 0.3) {
      b.gone = true;
      return;
    }
    b.vy = Math.min(b.vy + RICO.gravity * dt, RICO.maxFall);
    b.rot += b.spin * dt;
    const size = Math.min(b.w, b.h);
    b.x += b.vx * dt;
    for (const w of this.walls) {
      if (w.broken) continue;
      if (overlapCentered(b.x, b.y, size, size, w.x + w.w / 2, w.y + w.h / 2, w.w, w.h)) {
        b.x -= b.vx * dt;
        b.vx = -b.vx * 0.4;
        b.spin *= -0.7;
        break;
      }
    }
    b.y += b.vy * dt;
    for (const w of this.walls) {
      if (w.broken) continue;
      if (overlapCentered(b.x, b.y, size, size, w.x + w.w / 2, w.y + w.h / 2, w.w, w.h)) {
        b.y -= b.vy * dt;
        b.vy = Math.abs(b.vy) < 120 ? 0 : -b.vy * 0.35;
        b.vx *= 0.75;
        break;
      }
    }
  }
}

export interface RunResult {
  cleared: boolean;
  failed: boolean;
  /** Shots fired. */
  used: number;
  world: World;
}

/**
 * Plays shots like a patient player: each shot is fired once the world is still
 * (or at its fixed time t). Used by the fairness test.
 */
export function runShots(spec: LevelSpec, shots: ShotSpec[], world: World = new World(spec)): RunResult {
  const w = world;
  let i = 0;
  let idle = 0;
  for (let step = 0; step < 120 * 60; step++) {
    if (w.failed) break;
    if (w.cleared) {
      // keep running a little: a hostage could still be hit by the falling mess
      for (let k = 0; k < 240 && !w.failed; k++) w.step();
      break;
    }
    if (!w.bullet) {
      idle += RICO.dt;
      if (i < shots.length) {
        const s = shots[i];
        const ready = s.t !== undefined ? w.t >= s.t : w.isSettled() || idle > 3;
        if (ready) {
          w.fire(s.a);
          i++;
          idle = 0;
        }
      } else if (w.isSettled() || idle > 4) {
        break;
      }
    }
    w.step();
    w.events.length = 0;
  }
  return { cleared: w.cleared && !w.failed, failed: w.failed, used: i, world: w };
}
