/**
 * World generation of Nose Up with a fixed random seed. It builds a guaranteed way up
 * (path platforms that can always be reached from the one before, given the jump height,
 * the sideways speed and the screen wrap) and adds extra platforms, items, coins and
 * monsters around it. Monsters never block a landing spot, vortices and Ufos stay clear of
 * the way between two path platforms.
 */
import { clamp, lerp } from '../../core/math';
import { W } from '../../core/ui';
import { JUMP_HEIGHT, MAX_GAP, NOSE } from './config';
import type { GenState, ItemKind, Monster, MonsterKind, Platform, PlatformKind, Run } from './logic';
import { newHero, wrapDx } from './logic';

// ---------------------------------------------------------------- random numbers

/** Next random number in [0, 1) (mulberry32), advancing the generator state. */
export function nextRandom(gen: { rng: number }): number {
  gen.rng = (gen.rng + 0x6d2b79f5) | 0;
  let t = gen.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function pick<T extends string>(gen: GenState, weights: Array<[T, number]>): T {
  const total = weights.reduce((s, [, w]) => s + Math.max(0, w), 0);
  let r = nextRandom(gen) * total;
  for (const [k, w] of weights) {
    r -= Math.max(0, w);
    if (r < 0) return k;
  }
  return weights[0][0];
}

// ---------------------------------------------------------------- reachability

/** 0 at the start, 1 at NOSE.gen.fullAt px, rising a bit faster at first. */
export function difficulty(y: number): number {
  const k = clamp(y / NOSE.gen.fullAt, 0, 1);
  return Math.pow(k, 0.8);
}

/**
 * Seconds a normal jump stays at or above dy over its start (until it falls back to dy),
 * -1 if dy is higher than the jump.
 */
export function airTime(dy: number): number {
  const v = NOSE.jumpV;
  const d = v * v - 2 * NOSE.gravity * dy;
  if (d < 0) return -1;
  return (v + Math.sqrt(d)) / NOSE.gravity;
}

/** How far sideways the hero can surely get during a jump to dy (with a safety margin). */
export function reach(dy: number): number {
  const t = airTime(Math.max(0, dy));
  if (t < 0) return -1;
  const accelLoss = NOSE.maxVx / NOSE.accel / 2;
  return NOSE.maxVx * Math.max(0, t - accelLoss) * 0.85;
}

function spanX(p: Platform): [number, number] {
  return p.kind === 'moveX' ? [p.baseX - p.range, p.baseX + p.range] : [p.baseX, p.baseX];
}

function spanY(p: Platform): [number, number] {
  return p.kind === 'moveY' ? [p.baseY - p.range, p.baseY + p.range] : [p.baseY, p.baseY];
}

/** Worst vertical gap from a to b (both may move). */
export function worstGap(a: Platform, b: Platform): number {
  return spanY(b)[1] - spanY(a)[0];
}

/**
 * Can the hero surely get from platform a to platform b, wherever both are on their way?
 * Worst case: the hero leaves a from its far edge and must reach the near edge of b.
 */
export function canReach(a: Platform, b: Platform): boolean {
  const dy = worstGap(a, b);
  if (dy > MAX_GAP) return false;
  const [ax0, ax1] = spanX(a);
  const [bx0, bx1] = spanX(b);
  let dx = 0;
  for (let i = 0; i <= 6; i++) {
    const ax = lerp(ax0, ax1, i / 6);
    for (let j = 0; j <= 6; j++) dx = Math.max(dx, Math.abs(wrapDx(lerp(bx0, bx1, j / 6) - ax)));
  }
  const need = dx + a.w / 2 - b.w / 2;
  return need <= reach(Math.max(0, dy));
}

// ---------------------------------------------------------------- building blocks

function makePlatform(gen: GenState, kind: PlatformKind, x: number, y: number, w: number, path: boolean): Platform {
  return {
    id: gen.nextId++,
    kind,
    x,
    y,
    w,
    baseX: x,
    baseY: y,
    range: 0,
    speed: 0,
    phase: 0,
    path,
    state: 'ok',
    vy: 0,
    fuse: -1,
    item: null,
  };
}

/** Gives a moving platform its way and speed (it stays fully on screen). */
function setMotion(gen: GenState, p: Platform, d: number): void {
  if (p.kind === 'moveX') {
    const maxRange = W / 2 - p.w / 2 - 6;
    p.range = lerp(70, maxRange, 0.35 + nextRandom(gen) * 0.65);
    p.baseX = clamp(p.baseX, p.w / 2 + 6 + p.range, W - p.w / 2 - 6 - p.range);
    p.speed = lerp(55, 150, d) * (0.8 + nextRandom(gen) * 0.4);
  } else if (p.kind === 'moveY') {
    p.range = lerp(26, 46, nextRandom(gen));
    p.speed = lerp(40, 95, d) * (0.8 + nextRandom(gen) * 0.4);
  }
  p.phase = nextRandom(gen);
  p.x = p.baseX;
}

function pathKind(gen: GenState, y: number, d: number): PlatformKind {
  if (y < 900) return 'normal';
  return pick<PlatformKind>(gen, [
    ['normal', Math.max(0.25, 1 - d * 1.4)],
    ['moveX', y > 1400 ? lerp(0.12, 0.34, d) : 0],
    ['moveY', y > 5000 ? lerp(0.04, 0.14, d) : 0],
    ['vanish', y > 2600 ? lerp(0.06, 0.16, d) : 0],
    ['ghost', y > 24_000 ? lerp(0.04, 0.12, d) : 0],
  ]);
}

function extraKind(gen: GenState, y: number, d: number): PlatformKind {
  return pick<PlatformKind>(gen, [
    ['normal', Math.max(0.15, 0.85 - d)],
    ['break', y > 500 ? lerp(0.18, 0.55, d) : 0],
    ['moveX', y > 2000 ? 0.12 : 0],
    ['vanish', y > 2600 ? 0.08 : 0],
    ['bomb', y > 9_000 ? lerp(0.05, 0.22, d) : 0],
  ]);
}

/** Does p overlap another platform near its height (so platforms never stack)? */
function crowded(run: Run, p: Platform): boolean {
  const [x0, x1] = spanX(p);
  const [y0, y1] = spanY(p);
  for (const q of run.platforms) {
    if (q.state !== 'ok') continue;
    const [qy0, qy1] = spanY(q);
    if (qy0 > y1 + 30 || qy1 < y0 - 30) continue;
    const [qx0, qx1] = spanX(q);
    // horizontal clearance between the two ways, on the wrapping screen
    const gap = Math.abs(wrapDx((x0 + x1) / 2 - (qx0 + qx1) / 2)) - (x1 - x0) / 2 - (qx1 - qx0) / 2;
    if (gap < (p.w + q.w) / 2 + 10) return true;
  }
  return false;
}

function addItem(gen: GenState, p: Platform): void {
  if (p.kind !== 'normal' && p.kind !== 'moveX') return;
  const y = p.baseY;
  const r = nextRandom(gen);
  let kind: ItemKind | null = null;
  const powerOk = y - gen.lastPowerY > 1600;
  const powers: Array<[ItemKind, number]> = [
    ['cap', y > 900 ? 0.014 : 0],
    ['shield', y > 2600 ? 0.01 : 0],
    ['rocket', y > 4200 ? 0.009 : 0],
    ['pepper', y > 6500 ? 0.008 : 0],
  ];
  let acc = 0;
  if (powerOk) {
    for (const [k, w] of powers) {
      acc += w;
      if (r < acc) {
        kind = k;
        break;
      }
    }
  }
  if (!kind && y - gen.lastSpringY > 320 && y > 250) {
    const r2 = nextRandom(gen);
    if (r2 < 0.075) kind = 'spring';
    else if (r2 < 0.095 && y > 1500) kind = 'trampoline';
  }
  if (!kind) return;
  const room = p.w / 2 - 14;
  p.item = { kind, dx: (nextRandom(gen) * 2 - 1) * room * 0.7, used: false };
  if (kind === 'spring' || kind === 'trampoline') gen.lastSpringY = y;
  else gen.lastPowerY = y;
}

// ---------------------------------------------------------------- monsters

const MONSTER_SIZE: Record<MonsterKind, { r: number; hp: number }> = {
  blob: { r: 24, hp: 1 },
  flutter: { r: 21, hp: 1 },
  brummi: { r: 38, hp: 3 },
  spiky: { r: 23, hp: 2 },
  ufo: { r: 34, hp: 3 },
  vortex: { r: 34, hp: 1 },
};

function monsterKind(gen: GenState, y: number, hazards = true): MonsterKind {
  return pick<MonsterKind>(gen, [
    ['blob', y < 5000 ? 1 : 0.55],
    ['flutter', y > 3200 ? 0.9 : 0],
    ['vortex', hazards && y > 6400 ? 0.45 : 0],
    ['spiky', y > 9000 ? 0.7 : 0],
    ['brummi', y > 12_000 ? 0.6 : 0],
    ['ufo', hazards && y > 16_000 ? 0.45 : 0],
  ]);
}

/** Distance from a vortex within which its pull is too strong to steer out of easily. */
export const VORTEX_CORE = 72;

/** Vortices and Ufos are placed before the way up, which then steers around them. */
function isHazard(kind: MonsterKind): boolean {
  return kind === 'vortex' || kind === 'ufo';
}

/**
 * Is a vortex or Ufo in the way of the jump from a to b? The strong middle of a vortex and
 * the lower part of a Ufo beam must stay off it (the outer pull is only a nudge).
 */
export function hazardInWay(m: Monster, a: Platform, b: Platform): boolean {
  const [padX, padBelow, padAbove] = hazardPads(m);
  return onTheWay([a, b], m.baseX, m.baseY, padX, padBelow, padAbove) || underHazard(m, b, padX, padBelow, padAbove);
}

function hazardPads(m: Monster): [number, number, number] {
  if (m.kind === 'vortex') return [VORTEX_CORE, VORTEX_CORE, VORTEX_CORE];
  if (m.kind === 'ufo') return [NOSE.monsters.ufoBeamW + m.range, m.r + 20, NOSE.monsters.ufoBeamH * 0.5];
  return [0, 0, 0];
}

/** Would bouncing on p (straight up) run into the hazard? Then no way could leave p. */
function underHazard(m: Monster, p: Platform, padX: number, padBelow: number, padAbove: number): boolean {
  if (padX === 0) return false;
  const [x0, x1] = spanX(p);
  const [y0, y1] = spanY(p);
  if (m.baseY < y0 - padBelow || m.baseY > y1 + JUMP_HEIGHT + padAbove) return false;
  const dx = Math.abs(wrapDx(m.baseX - (x0 + x1) / 2)) - (x1 - x0) / 2;
  return dx < p.w / 2 + padX;
}

/** The platforms of the way up, in order. */
function pathPlatforms(run: Run): Platform[] {
  return run.platforms.filter((p) => p.path);
}

/**
 * Is x (at height y) on the way between two path platforms? The hero's jump from a to b
 * covers the stretch from a to b (the short way round) and rises up to JUMP_HEIGHT above a.
 */
export function onTheWay(path: Platform[], x: number, y: number, padX: number, padBelow: number, padAbove: number): boolean {
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i];
    const b = path[i + 1];
    const low = Math.min(spanY(a)[0], spanY(b)[0]) - padBelow;
    const high = Math.max(spanY(a)[1] + JUMP_HEIGHT, spanY(b)[1]) + padAbove;
    if (y < low || y > high) continue;
    if (a.kind === 'moveX' || b.kind === 'moveX') return true;
    const d = wrapDx(b.baseX - a.baseX);
    const from = a.baseX - Math.sign(d) * (a.w / 2);
    const len = Math.abs(d) + a.w / 2 + b.w / 2;
    const along = wrapDx(x - from) * Math.sign(d || 1);
    if (along >= -padX && along <= len + padX) return true;
  }
  return false;
}

/**
 * Free stretches (left, right) at height my where a monster of radius r is clear of the
 * path platforms near that height.
 */
function freeStretches(path: Platform[], my: number, r: number, pad: number): Array<[number, number]> {
  const blocked: Array<[number, number]> = [];
  for (const p of path) {
    const [py0, py1] = spanY(p);
    const vertical = Math.min(Math.abs(py0 - my), Math.abs(py1 - my));
    if (vertical >= r + 50 && !(my > py0 && my < py1)) continue;
    const [px0, px1] = spanX(p);
    const half = p.w / 2 + r + pad;
    const lo = px0 - half;
    const hi = px1 + half;
    blocked.push([lo, hi]);
    // the screen wraps: a platform at the edge also blocks the other side
    if (lo < 0) blocked.push([lo + W, W + 1]);
    if (hi > W) blocked.push([-1, hi - W]);
  }
  blocked.sort((a, b) => a[0] - b[0]);
  const free: Array<[number, number]> = [];
  let x = r + 8;
  for (const [lo, hi] of blocked) {
    if (lo > x) free.push([x, Math.min(lo, W - r - 8)]);
    x = Math.max(x, hi);
  }
  if (x < W - r - 8) free.push([x, W - r - 8]);
  return free.filter(([a, b]) => b > a);
}

function newMonster(gen: GenState, kind: MonsterKind, x: number, y: number, range: number, d: number): Monster {
  const { r, hp } = MONSTER_SIZE[kind];
  return {
    id: gen.nextId++,
    kind,
    x,
    y,
    baseX: x,
    baseY: y,
    r,
    hp,
    maxHp: hp,
    range,
    speed: kind === 'spiky' ? 1.6 : lerp(70, 150, d) * (kind === 'brummi' ? 0.6 : 1),
    phase: nextRandom(gen),
    dead: false,
    vy: 0,
  };
}

/** Puts a vortex or Ufo above the way built so far; the way then goes around it. */
function placeHazard(run: Run, kind: MonsterKind, y: number, d: number): void {
  const gen = run.gen;
  const range = kind === 'ufo' ? 40 : 0;
  const margin = MONSTER_SIZE[kind].r + 8 + range;
  const path = pathPlatforms(run).filter((p) => p.baseY > y - 900);
  for (let tries = 0; tries < 12; tries++) {
    const m = newMonster(gen, kind, lerp(margin, W - margin, nextRandom(gen)), y + nextRandom(gen) * 160, range, d);
    let ok = true;
    for (let i = 0; ok && i + 1 < path.length; i++) if (hazardInWay(m, path[i], path[i + 1])) ok = false;
    if (ok) {
      run.monsters.push(m);
      gen.hazards.push(m);
      return;
    }
    gen.nextId--;
  }
}

function blockedByHazard(gen: GenState, a: Platform, b: Platform): Monster | null {
  for (const m of gen.hazards) if (hazardInWay(m, a, b)) return m;
  return null;
}

function placeMonster(run: Run, y: number, d: number, first: MonsterKind): boolean {
  const gen = run.gen;
  const path = pathPlatforms(run).filter((p) => p.baseY > y - 900 && p.baseY < y + 900);
  let kind = first;
  for (let tries = 0; tries < 24; tries++) {
    // a kind that finds no room in a few tries makes way for another one
    if (tries > 0 && tries % 6 === 0) kind = monsterKind(gen, y, false);
    const { r } = MONSTER_SIZE[kind];
    const moving = kind === 'flutter' || kind === 'brummi';
    const my = y + nextRandom(gen) * 160;
    let x: number;
    let range: number;
    if (moving) {
      // flyers go back and forth in a free stretch, never across a platform of the way
      const free = freeStretches(path, my, r, 16);
      const best = free.reduce<[number, number] | null>((a, f) => (!a || f[1] - f[0] > a[1] - a[0] ? f : a), null);
      if (!best || best[1] - best[0] < 90) continue;
      const len = best[1] - best[0];
      range = Math.min(len / 2, lerp(60, W / 2 - r - 14, nextRandom(gen)));
      x = best[0] + range + nextRandom(gen) * (len - 2 * range);
    } else {
      range = kind === 'spiky' ? 22 : 0;
      x = lerp(r + 8, W - r - 8, nextRandom(gen));
      const pad = kind === 'spiky' ? range + 24 : 24;
      if (!freeStretches(path, my, r, pad).some(([a, b]) => x >= a && x <= b)) continue;
    }
    run.monsters.push(newMonster(gen, kind, x, my, range, d));
    return true;
  }
  return false;
}
// ---------------------------------------------------------------- coins

function placeCoins(run: Run, y: number): void {
  const gen = run.gen;
  const style = nextRandom(gen);
  const n = 3 + Math.floor(nextRandom(gen) * 3);
  if (style < 0.55) {
    // a column of coins on the way up from a path platform
    const p = pathPlatforms(run).find((q) => q.baseY >= y) ?? gen.lastPath;
    const x = p.kind === 'moveX' ? p.baseX : p.baseX + (nextRandom(gen) * 2 - 1) * p.w * 0.25;
    for (let i = 0; i < n; i++) run.coins.push({ id: gen.nextId++, x, y: p.baseY + 48 + i * 34, taken: false });
  } else {
    // a little arc somewhere
    const cx = lerp(70, W - 70, nextRandom(gen));
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0 : i / (n - 1) - 0.5;
      run.coins.push({ id: gen.nextId++, x: cx + k * 110, y: y + 40 - k * k * 90, taken: false });
    }
  }
}

// ---------------------------------------------------------------- generation

function nextMonsterAfter(gen: GenState, y: number): void {
  const cfg = NOSE.gen;
  gen.nextMonster = y + lerp(cfg.monsterGapStart, cfg.monsterGapEnd, difficulty(y)) * (0.75 + nextRandom(gen) * 0.5);
  gen.nextKind = null;
}

/** Builds the way (and everything around it) up to height yTop. */
export function generateUpTo(run: Run, yTop: number): void {
  const gen = run.gen;
  const cfg = NOSE.gen;
  while (gen.y < yTop) {
    if (gen.monsters) {
      if (gen.nextKind === null) gen.nextKind = monsterKind(gen, Math.max(gen.nextMonster, cfg.monstersFrom));
      // vortices and Ufos go in before the way reaches them, so the way can steer around them
      if (isHazard(gen.nextKind) && gen.y > gen.nextMonster - 700) {
        placeHazard(run, gen.nextKind, gen.nextMonster, difficulty(gen.nextMonster));
        nextMonsterAfter(gen, gen.nextMonster);
      }
    }
    gen.hazards = gen.hazards.filter((m) => m.baseY > gen.y - 700);
    const prev = gen.lastPath;
    const y0 = spanY(prev)[1];
    const d = difficulty(y0);
    let gap = lerp(cfg.gapStart, cfg.gapEnd, d) + (nextRandom(gen) * 2 - 1) * cfg.gapJitter * (0.4 + 0.6 * d);
    gap = clamp(gap, 36, MAX_GAP - 2);
    let kind = pathKind(gen, y0, d);
    // one-time platforms vanish: never two in a row, and the one after must also be reachable
    // from the platform before it (so falling back never leaves the hero without a way up)
    if (kind === 'vanish' && prev.kind === 'vanish') kind = 'normal';
    const before = prev.kind === 'vanish' ? gen.prevPath : null;
    // a vanishing cloud is a short hop, so the next step fits within reach of the one before it
    if (kind === 'vanish') gap = Math.max(24, Math.min(gap, MAX_GAP * 0.5 - (y0 - spanY(prev)[0])));
    if (before) gap = Math.min(gap, MAX_GAP - 4 - (y0 - spanY(before)[0]));
    const w = lerp(NOSE.platform.wStart, NOSE.platform.wEnd, d) * (0.92 + nextRandom(gen) * 0.16);
    let p: Platform | null = null;
    for (let tries = 0; tries < 18 && !p; tries++) {
      const k: PlatformKind = tries < 12 ? kind : 'normal';
      const g = tries < 12 ? gap : Math.min(gap, MAX_GAP * 0.6);
      const x = lerp(w / 2 + 4, W - w / 2 - 4, nextRandom(gen));
      const c = makePlatform(gen, k, x, y0 + g, w, true);
      setMotion(gen, c, d);
      if (c.kind === 'moveY') {
        // keep its lowest point above the one before, its highest within reach
        c.baseY = c.baseY + c.range;
        c.y = c.baseY;
      }
      const ok = canReach(prev, c) && (!before || canReach(before, c));
      if (ok && !blockedByHazard(gen, prev, c) && !(before && blockedByHazard(gen, before, c))) p = c;
      else gen.nextId--;
    }
    if (!p) {
      // always possible: straight above, a short hop
      p = makePlatform(gen, 'normal', before ? before.baseX : prev.baseX, y0 + Math.min(30, gap), w, true);
      // a vortex or Ufo that still blocks this short hop has to go
      for (const a of before ? [prev, before] : [prev]) {
        for (let m = blockedByHazard(gen, a, p); m; m = blockedByHazard(gen, a, p)) {
          const gone = m;
          gen.hazards = gen.hazards.filter((q) => q !== gone);
          run.monsters = run.monsters.filter((q) => q !== gone);
        }
      }
    }
    const yNew = spanY(p)[0];
    addItem(gen, p);
    // extra platforms in the gap
    const room = yNew - y0;
    const density = lerp(1.15, 0.3, d);
    const extras = Math.floor((room / 70) * density + nextRandom(gen) * 0.9);
    for (let i = 0; i < extras; i++) {
      if (room < 46) break;
      const ek = extraKind(gen, y0, d);
      const ey = y0 + 22 + nextRandom(gen) * (room - 44);
      const ew = lerp(NOSE.platform.wStart, NOSE.platform.wEnd, d) * (0.9 + nextRandom(gen) * 0.2);
      for (let t = 0; t < 6; t++) {
        const e = makePlatform(gen, ek, lerp(ew / 2 + 4, W - ew / 2 - 4, nextRandom(gen)), ey, ew, false);
        setMotion(gen, e, d);
        if (e.kind === 'moveY') e.kind = 'normal';
        if (!crowded(run, e) && !crowded({ ...run, platforms: [p] }, e)) {
          if (e.kind === 'normal' && nextRandom(gen) < 0.5) addItem(gen, e);
          run.platforms.push(e);
          break;
        }
        gen.nextId--;
      }
    }
    run.platforms.push(p);
    gen.prevPath = prev;
    gen.lastPath = p;
    gen.y = spanY(p)[1];

    if (gen.monsters && gen.nextKind && !isHazard(gen.nextKind) && gen.y > gen.nextMonster + 420) {
      const my = Math.max(gen.nextMonster, cfg.monstersFrom);
      placeMonster(run, my, difficulty(my), gen.nextKind);
      nextMonsterAfter(gen, my);
    }
    if (gen.y > gen.nextCoin + 60) {
      placeCoins(run, gen.nextCoin);
      gen.nextCoin += cfg.coinGap * (0.7 + nextRandom(gen) * 0.6);
    }
  }
}

export interface RunOptions {
  /** Without monsters (for tests of the way up). */
  monsters?: boolean;
}

/** A fresh run: the hero bounces off a wide start platform. */
export function newRun(seed: number, opts: RunOptions = {}): Run {
  const gen: GenState = {
    rng: seed | 0,
    lastPath: null as unknown as Platform,
    prevPath: null as unknown as Platform,
    y: 0,
    nextMonster: NOSE.gen.monstersFrom,
    nextKind: null,
    hazards: [],
    nextCoin: 260,
    nextId: 1,
    lastPowerY: 0,
    lastSpringY: 0,
    monsters: opts.monsters ?? true,
  };
  const start = makePlatform(gen, 'normal', W / 2, 0, 120, true);
  gen.lastPath = start;
  gen.prevPath = start;
  const run: Run = {
    t: 0,
    hero: newHero(),
    camY: -70,
    camTop: -70,
    maxY: 0,
    platforms: [start],
    monsters: [],
    coins: [],
    shots: [],
    gen,
    coinsGot: 0,
    kills: 0,
    zone: 0,
    over: false,
    deathBy: null,
  };
  generateUpTo(run, 800 + 500);
  return run;
}
