/**
 * Rules of Nose Up as pure functions: hero physics, landing (only when falling onto the top),
 * screen wrap, platforms, power-ups, monsters and shots. A run is plain data, stepRun() moves
 * it forward by one fixed step. World generation lives in world.ts.
 */
import { clamp, mod } from '../../core/math';
import { H, W } from '../../core/ui';
import { NOSE } from './config';
import { generateUpTo } from './world';
import { zoneFor } from './zones';

export type PlatformKind = 'normal' | 'moveX' | 'moveY' | 'break' | 'vanish' | 'bomb' | 'ghost';
export type ItemKind = 'spring' | 'trampoline' | 'cap' | 'rocket' | 'shield' | 'pepper';
export type MonsterKind = 'blob' | 'flutter' | 'brummi' | 'spiky' | 'ufo' | 'vortex';
export type FlyKind = 'cap' | 'rocket';
export type DeathKind = 'monster' | 'spike' | 'vortex' | 'fall';

export interface Item {
  kind: ItemKind;
  /** Offset from the platform centre. */
  dx: number;
  used: boolean;
}

export interface Platform {
  id: number;
  kind: PlatformKind;
  /** Centre x and top y (height) right now. */
  x: number;
  y: number;
  w: number;
  baseX: number;
  baseY: number;
  /** moveX / moveY: half of the way it travels. */
  range: number;
  /** px per second along its way. */
  speed: number;
  phase: number;
  /** Part of the guaranteed way up (never break or bomb). */
  path: boolean;
  state: 'ok' | 'broken' | 'gone';
  /** Falling speed of a broken platform. */
  vy: number;
  /** Seconds left on a lit bomb, -1 = not lit yet. */
  fuse: number;
  item: Item | null;
}

export interface Monster {
  id: number;
  kind: MonsterKind;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  r: number;
  hp: number;
  maxHp: number;
  range: number;
  speed: number;
  phase: number;
  dead: boolean;
  /** Falling speed after it was beaten. */
  vy: number;
}

export interface Coin {
  id: number;
  x: number;
  y: number;
  taken: boolean;
}

export interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alive: boolean;
}

export interface Hero {
  x: number;
  /** Height of the feet. */
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  state: 'alive' | 'hit' | 'sucked' | 'fallen';
  /** Seconds since the hero was beaten. */
  deadT: number;
  fly: { kind: FlyKind; t: number } | null;
  /** Seconds of soap-bubble shield left. */
  shield: number;
  cooldown: number;
  /** Top of the platform the hero bounced on last. */
  lastLandY: number;
  /** In an Ufo beam right now. */
  beam: boolean;
  /** Where a vortex swallows the hero. */
  suck: { x: number; y: number } | null;
}

export interface GenState {
  rng: number;
  lastPath: Platform;
  /** The path platform before lastPath. */
  prevPath: Platform;
  /** Height up to which the way is built. */
  y: number;
  nextMonster: number;
  /** Kind of the monster at nextMonster (chosen early: vortices and Ufos go in before the way). */
  nextKind: MonsterKind | null;
  /** Vortices and Ufos the way up still has to steer around. */
  hazards: Monster[];
  nextCoin: number;
  nextId: number;
  lastPowerY: number;
  lastSpringY: number;
  monsters: boolean;
}

export interface Run {
  t: number;
  hero: Hero;
  /** World height at the bottom edge of the screen. */
  camY: number;
  /** Highest camera position so far. */
  camTop: number;
  /** Highest height of the feet so far. */
  maxY: number;
  platforms: Platform[];
  monsters: Monster[];
  coins: Coin[];
  shots: Shot[];
  gen: GenState;
  coinsGot: number;
  kills: number;
  zone: number;
  over: boolean;
  deathBy: DeathKind | null;
}

export interface Input {
  /** -1 = full left, 1 = full right. */
  steer: number;
  /** Shot angle from straight up (radians, positive = right), null = no shot. */
  shoot: number | null;
}

export type KillHow = 'shot' | 'stomp' | 'bump' | 'sneeze';

export type NoseEvent =
  | { kind: 'bounce'; x: number; y: number; platform: Platform }
  | { kind: 'spring'; x: number; y: number; platform: Platform }
  | { kind: 'trampoline'; x: number; y: number; platform: Platform }
  | { kind: 'break'; platform: Platform }
  | { kind: 'vanish'; platform: Platform }
  | { kind: 'explode'; platform: Platform }
  | { kind: 'fuse'; platform: Platform }
  | { kind: 'coin'; x: number; y: number }
  | { kind: 'item'; item: ItemKind; x: number; y: number }
  | { kind: 'flyEnd'; fly: FlyKind }
  | { kind: 'shieldEnd' }
  | { kind: 'shoot'; x: number; y: number; angle: number }
  | { kind: 'hit'; monster: Monster }
  | { kind: 'absorb'; monster: Monster }
  | { kind: 'kill'; monster: Monster; how: KillHow }
  | { kind: 'appear'; monster: Monster }
  | { kind: 'die'; how: DeathKind }
  | { kind: 'zone'; zone: number }
  | { kind: 'over' };

// ---------------------------------------------------------------- small helpers

/** Shortest horizontal distance from a to b on the wrapping screen (-W/2 .. W/2). */
export function wrapDx(dx: number): number {
  return mod(dx + W / 2, W) - W / 2;
}

/** Triangle wave: -1 at p = 0, +1 at p = 0.5, back to -1 at p = 1. */
export function tri(p: number): number {
  const f = mod(p, 1);
  return f < 0.5 ? -1 + 4 * f : 3 - 4 * f;
}

/** Position of a platform at time t (moving ones travel back and forth). */
export function platformPos(p: Platform, t: number): { x: number; y: number } {
  if (p.range <= 0) return { x: p.baseX, y: p.baseY };
  if (p.kind === 'moveX') return { x: p.baseX + p.range * tri(p.phase + (t * p.speed) / (4 * p.range)), y: p.baseY };
  if (p.kind === 'moveY') return { x: p.baseX, y: p.baseY + p.range * tri(p.phase + (t * p.speed) / (4 * p.range)) };
  return { x: p.baseX, y: p.baseY };
}

/** Position of a monster at time t. */
export function monsterPos(m: Monster, t: number): { x: number; y: number } {
  switch (m.kind) {
    case 'flutter':
    case 'brummi':
      if (m.range <= 0) return { x: m.baseX, y: m.baseY };
      return { x: m.baseX + m.range * tri(m.phase + (t * m.speed) / (4 * m.range)), y: m.baseY + Math.sin(t * 3 + m.phase * 6) * 8 };
    case 'spiky':
      return { x: m.baseX, y: m.baseY + m.range * Math.sin(t * m.speed + m.phase * 6) };
    case 'ufo':
      return { x: m.baseX + Math.sin(t * 0.9 + m.phase * 6) * m.range, y: m.baseY + Math.sin(t * 2.1) * 6 };
    case 'vortex':
      return { x: m.baseX, y: m.baseY };
    default:
      return { x: m.baseX + Math.sin(t * 1.7 + m.phase * 6) * 5, y: m.baseY + Math.sin(t * 2.6 + m.phase * 6) * 7 };
  }
}

/** Can the hero land on this monster's head (spiky ones cannot be stomped, vortices neither)? */
export function stompable(kind: MonsterKind): boolean {
  return kind !== 'spiky' && kind !== 'vortex';
}

/** Body centre of the hero. */
export function heroBody(h: Hero): { x: number; y: number } {
  return { x: h.x, y: h.y + NOSE.heroBodyY };
}

export function score(run: Run): number {
  return Math.floor(run.maxY / NOSE.pxPerPoint);
}

export function isSolid(p: Platform): boolean {
  return p.state === 'ok';
}

/** Landing rule: only while falling, only when the feet cross the top, with the feet over it. */
export function landsOn(prevFeet: number, feet: number, vy: number, heroX: number, prevTop: number, top: number, p: { x: number; w: number }): boolean {
  if (vy >= 0) return false;
  if (prevFeet < prevTop - 0.5 || feet > top) return false;
  return Math.abs(wrapDx(heroX - p.x)) <= p.w / 2 + NOSE.foot;
}

// ---------------------------------------------------------------- a run

export function newHero(): Hero {
  return {
    x: W / 2,
    y: 0,
    vx: 0,
    vy: NOSE.jumpV,
    facing: 1,
    state: 'alive',
    deadT: 0,
    fly: null,
    shield: 0,
    cooldown: 0,
    lastLandY: 0,
    beam: false,
    suck: null,
  };
}

export function heroAlive(run: Run): boolean {
  return run.hero.state === 'alive';
}

function kill(run: Run, m: Monster, how: KillHow, ev: NoseEvent[]): void {
  if (m.dead) return;
  m.dead = true;
  m.hp = 0;
  m.vy = how === 'stomp' ? -200 : 380;
  run.kills++;
  ev.push({ kind: 'kill', monster: m, how });
}

function die(run: Run, how: DeathKind, ev: NoseEvent[]): void {
  const h = run.hero;
  if (h.state !== 'alive') return;
  h.state = how === 'vortex' ? 'sucked' : how === 'fall' ? 'fallen' : 'hit';
  h.deadT = 0;
  h.fly = null;
  h.shield = 0;
  h.beam = false;
  if (how === 'monster' || how === 'spike') {
    h.vy = 260;
    h.vx *= 0.3;
  }
  run.deathBy = how;
  ev.push({ kind: 'die', how });
}

function fire(run: Run, angle: number, ev: NoseEvent[]): void {
  const h = run.hero;
  if (h.cooldown > 0) return;
  if (run.shots.filter((s) => s.alive).length >= NOSE.shot.max) return;
  const a = clamp(angle, -NOSE.shot.maxAngle, NOSE.shot.maxAngle);
  const x = h.x + Math.sin(a) * 30;
  const y = h.y + NOSE.noseTipY - (1 - Math.cos(a)) * 30;
  run.shots.push({ x, y, vx: Math.sin(a) * NOSE.shot.speed, vy: Math.cos(a) * NOSE.shot.speed, alive: true });
  h.cooldown = NOSE.shot.cooldown;
  ev.push({ kind: 'shoot', x, y, angle: a });
}

function useItem(run: Run, kind: ItemKind, x: number, y: number, ev: NoseEvent[]): void {
  const h = run.hero;
  if (kind === 'cap' || kind === 'rocket') {
    h.fly = { kind, t: NOSE.items[kind].time };
    h.vy = Math.max(h.vy, 300);
  } else if (kind === 'shield') {
    h.shield = NOSE.items.shield.time;
  } else if (kind === 'pepper') {
    h.vy = Math.max(h.vy, NOSE.items.pepper.boost);
    for (const m of run.monsters) {
      if (!m.dead && m.y > run.camY - 40 && m.y < run.camY + H + 60) kill(run, m, 'sneeze', ev);
    }
  }
  ev.push({ kind: 'item', item: kind, x, y });
}

/** Moves platforms: travel, falling broken ones, bomb fuses. */
function stepPlatforms(run: Run, dt: number, ev: NoseEvent[]): void {
  for (const p of run.platforms) {
    if (p.state === 'gone') continue;
    if (p.state === 'broken') {
      p.vy -= NOSE.platform.fallGravity * dt;
      p.y += p.vy * dt;
      continue;
    }
    const pos = platformPos(p, run.t);
    p.x = pos.x;
    p.y = pos.y;
    if (p.kind === 'bomb') {
      if (p.fuse < 0 && p.y < run.camY + H - 30 && p.y > run.camY) {
        p.fuse = NOSE.platform.fuse;
        ev.push({ kind: 'fuse', platform: p });
      } else if (p.fuse >= 0) {
        p.fuse -= dt;
        if (p.fuse <= 0) {
          p.fuse = 0;
          p.state = 'gone';
          ev.push({ kind: 'explode', platform: p });
        }
      }
    }
  }
}

function stepMonsters(run: Run, dt: number, ev: NoseEvent[]): void {
  for (const m of run.monsters) {
    if (m.dead) {
      m.vy -= 1800 * dt;
      m.y += m.vy * dt;
      continue;
    }
    const wasOff = m.y > run.camY + H;
    const pos = monsterPos(m, run.t);
    m.x = pos.x;
    m.y = pos.y;
    if (wasOff && m.y - m.r < run.camY + H) ev.push({ kind: 'appear', monster: m });
  }
}

/** Steering: accelerate towards the wanted speed, slow down without input. */
export function steerVx(vx: number, steer: number, dt: number): number {
  const s = clamp(steer, -1, 1);
  if (Math.abs(s) > 0.04) {
    const target = s * NOSE.maxVx;
    const k = NOSE.accel * dt;
    return vx < target ? Math.min(target, vx + k) : Math.max(target, vx - k);
  }
  const k = NOSE.friction * dt;
  return vx > 0 ? Math.max(0, vx - k) : Math.min(0, vx + k);
}

function pulls(run: Run, dt: number, ev: NoseEvent[]): void {
  const h = run.hero;
  h.beam = false;
  if (h.fly) return;
  const body = heroBody(h);
  for (const m of run.monsters) {
    if (m.dead) continue;
    const dx = wrapDx(m.x - body.x);
    const dy = m.y - body.y;
    if (m.kind === 'vortex') {
      const d = Math.hypot(dx, dy);
      const R = NOSE.monsters.vortexPull;
      if (d < R && d > 0.001) {
        const f = NOSE.monsters.vortexForce * (1 - d / R) * dt;
        h.vx += (dx / d) * f;
        h.vy += (dy / d) * f;
      }
      if (d < m.r * NOSE.monsters.swallow) {
        h.suck = { x: m.x, y: m.y };
        die(run, 'vortex', ev);
        return;
      }
    } else if (m.kind === 'ufo' && !(h.shield > 0)) {
      if (Math.abs(dx) < NOSE.monsters.ufoBeamW && dy > 0 && dy < NOSE.monsters.ufoBeamH) {
        h.beam = true;
        h.vy += NOSE.monsters.ufoForce * dt;
        h.vx += Math.sign(dx) * 600 * dt;
      }
    }
  }
}

function touchMonsters(run: Run, prevFeet: number, ev: NoseEvent[]): void {
  const h = run.hero;
  const body = heroBody(h);
  for (const m of run.monsters) {
    if (m.dead || m.kind === 'vortex') continue;
    const dx = wrapDx(m.x - body.x);
    const dy = m.y - body.y;
    if (Math.hypot(dx, dy) > m.r * 0.82 + NOSE.heroR) continue;
    if (h.fly || h.shield > 0) {
      kill(run, m, 'bump', ev);
      continue;
    }
    const fromAbove = h.vy < 0 && prevFeet >= m.y;
    if (fromAbove && stompable(m.kind)) {
      kill(run, m, 'stomp', ev);
      h.vy = NOSE.stompV;
      continue;
    }
    die(run, fromAbove ? 'spike' : 'monster', ev);
    return;
  }
}

function pickups(run: Run, ev: NoseEvent[]): void {
  const h = run.hero;
  const body = heroBody(h);
  const r = NOSE.items.pickR;
  for (const c of run.coins) {
    if (c.taken) continue;
    if (Math.abs(wrapDx(c.x - body.x)) < r && Math.abs(c.y - body.y) < r + 6) {
      c.taken = true;
      run.coinsGot++;
      ev.push({ kind: 'coin', x: c.x, y: c.y });
    }
  }
  for (const p of run.platforms) {
    const it = p.item;
    if (!it || it.used || p.state !== 'ok') continue;
    if (it.kind === 'spring' || it.kind === 'trampoline') continue;
    if ((it.kind === 'cap' || it.kind === 'rocket') && h.fly) continue;
    const ix = p.x + it.dx;
    const iy = p.y + 22;
    if (Math.abs(wrapDx(ix - body.x)) < r + 6 && Math.abs(iy - body.y) < r + 10) {
      it.used = true;
      useItem(run, it.kind, ix, iy, ev);
    }
  }
}

function land(run: Run, prevFeet: number, ev: NoseEvent[]): void {
  const h = run.hero;
  let best: Platform | null = null;
  const prevT = run.t - 1 / 120;
  for (const p of run.platforms) {
    if (!isSolid(p)) continue;
    if (Math.abs(p.y - h.y) > 80) continue;
    const prevTop = p.kind === 'moveY' ? platformPos(p, prevT).y : p.y;
    if (!landsOn(prevFeet, h.y, h.vy, h.x, prevTop, p.y, p)) continue;
    if (!best || p.y > best.y) best = p;
  }
  if (!best) return;
  const p = best;
  if (p.kind === 'break') {
    p.state = 'broken';
    p.vy = 0;
    ev.push({ kind: 'break', platform: p });
    return;
  }
  h.y = p.y;
  h.lastLandY = p.y;
  const it = p.item;
  if (it && (it.kind === 'spring' || it.kind === 'trampoline')) {
    const w = NOSE.items[it.kind].w;
    if (Math.abs(wrapDx(h.x - (p.x + it.dx))) <= w / 2 + 6) {
      h.vy = it.kind === 'spring' ? NOSE.springV : NOSE.trampolineV;
      ev.push({ kind: it.kind, x: p.x + it.dx, y: p.y, platform: p });
      return;
    }
  }
  h.vy = NOSE.jumpV;
  ev.push({ kind: 'bounce', x: h.x, y: p.y, platform: p });
  if (p.kind === 'vanish') {
    p.state = 'gone';
    ev.push({ kind: 'vanish', platform: p });
  }
}

function stepShots(run: Run, dt: number, ev: NoseEvent[]): void {
  for (const s of run.shots) {
    if (!s.alive) continue;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.y > run.camY + H + 80 || s.x < -30 || s.x > W + 30) {
      s.alive = false;
      continue;
    }
    for (const m of run.monsters) {
      if (m.dead) continue;
      if (Math.hypot(wrapDx(m.x - s.x), m.y - s.y) > m.r + NOSE.shot.r) continue;
      s.alive = false;
      if (m.kind === 'vortex') {
        ev.push({ kind: 'absorb', monster: m });
      } else {
        m.hp--;
        ev.push({ kind: 'hit', monster: m });
        if (m.hp <= 0) kill(run, m, 'shot', ev);
      }
      break;
    }
  }
  run.shots = run.shots.filter((s) => s.alive);
}

function stepHero(run: Run, dt: number, input: Input, ev: NoseEvent[]): void {
  const h = run.hero;
  h.cooldown = Math.max(0, h.cooldown - dt);
  if (h.shield > 0) {
    h.shield -= dt;
    if (h.shield <= 0) {
      h.shield = 0;
      ev.push({ kind: 'shieldEnd' });
    }
  }
  h.vx = steerVx(h.vx, input.steer, dt);
  if (Math.abs(input.steer) > 0.2) h.facing = input.steer > 0 ? 1 : -1;
  if (h.fly) {
    const target = NOSE.items[h.fly.kind].speed;
    h.vy = Math.min(target, h.vy + 5000 * dt);
    h.fly.t -= dt;
    if (h.fly.t <= 0) {
      const kind = h.fly.kind;
      h.fly = null;
      h.vy *= 0.55;
      ev.push({ kind: 'flyEnd', fly: kind });
    }
  } else {
    h.vy -= NOSE.gravity * dt;
  }
  pulls(run, dt, ev);
  if (h.state !== 'alive') return;
  const prevFeet = h.y;
  h.y += h.vy * dt;
  h.x = mod(h.x + h.vx * dt, W);
  if (!h.fly) land(run, prevFeet, ev);
  if (input.shoot !== null) fire(run, input.shoot, ev);
  touchMonsters(run, prevFeet, ev);
  if (h.state !== 'alive') return;
  pickups(run, ev);
  run.maxY = Math.max(run.maxY, h.y);
  run.camY = Math.max(run.camY, h.y - H * NOSE.cameraLine);
  run.camTop = Math.max(run.camTop, run.camY);
  if (h.y < run.camY - NOSE.fallOut) die(run, 'fall', ev);
}

function stepDead(run: Run, dt: number, ev: NoseEvent[]): void {
  const h = run.hero;
  h.deadT += dt;
  if (h.state === 'sucked' && h.suck) {
    const k = Math.min(1, dt * 7);
    h.x += wrapDx(h.suck.x - h.x) * k;
    h.y += (h.suck.y - NOSE.heroBodyY - h.y) * k;
    h.vx = 0;
    h.vy = 0;
  } else {
    h.vy = Math.max(-1500, h.vy - NOSE.gravity * dt);
    h.y += h.vy * dt;
    h.x = mod(h.x + h.vx * dt, W);
    // the camera follows the falling hero down
    const target = h.y - H * 0.5;
    if (target < run.camY) run.camY += (target - run.camY) * Math.min(1, dt * 5);
  }
  if (h.deadT >= NOSE.deathTime && !run.over) {
    run.over = true;
    ev.push({ kind: 'over' });
  }
}

/** Moves the run forward by dt (one fixed step). Returns what happened, for sound and effects. */
export function stepRun(run: Run, dt: number, input: Input): NoseEvent[] {
  const ev: NoseEvent[] = [];
  if (run.over) return ev;
  run.t += dt;
  stepPlatforms(run, dt, ev);
  stepMonsters(run, dt, ev);
  if (run.hero.state === 'alive') stepHero(run, dt, input, ev);
  else stepDead(run, dt, ev);
  stepShots(run, dt, ev);
  generateUpTo(run, run.camTop + H + 500);
  // forget what is far below the highest camera
  const floor = run.camTop - H * 1.6;
  run.platforms = run.platforms.filter((p) => p.state !== 'gone' && (p.y >= floor || p === run.gen.lastPath));
  run.monsters = run.monsters.filter((m) => m.y >= floor && !(m.dead && m.y < run.camY - 200));
  run.coins = run.coins.filter((c) => !c.taken && c.y >= floor);
  const z = zoneFor(score(run));
  if (z !== run.zone) {
    run.zone = z;
    ev.push({ kind: 'zone', zone: z });
  }
  return ev;
}
