/** Nose Up rules: landing only from above, wrap, platforms, power-ups, monsters, shots. */
import { describe, expect, it } from 'vitest';
import { H, W } from '../../core/ui';
import { NOSE } from './config';
import {
  heroBody,
  landsOn,
  platformPos,
  score,
  stepRun,
  steerVx,
  tri,
  wrapDx,
  type Input,
  type Monster,
  type MonsterKind,
  type NoseEvent,
  type Platform,
  type PlatformKind,
  type Run,
} from './logic';
import { newRun } from './world';
import { zoneFor, ZONES } from './zones';

const DT = 1 / 120;
const IDLE: Input = { steer: 0, shoot: null };

/** A run with only the platforms and monsters a test puts in. */
function emptyRun(): Run {
  const run = newRun(1, { monsters: false });
  run.platforms = [];
  run.monsters = [];
  run.coins = [];
  // nothing new is built above
  run.gen.y = 1e9;
  return run;
}

function plat(kind: PlatformKind, x: number, y: number, w = 80): Platform {
  return { id: Math.floor(Math.random() * 1e9), kind, x, y, w, baseX: x, baseY: y, range: 0, speed: 0, phase: 0, path: false, state: 'ok', vy: 0, fuse: -1, item: null };
}

function monster(kind: MonsterKind, x: number, y: number, hp = 1, r = 24): Monster {
  return { id: Math.floor(Math.random() * 1e9), kind, x, y, baseX: x, baseY: y, r, hp, maxHp: hp, range: 0, speed: 0, phase: 0, dead: false, vy: 0 };
}

function steps(run: Run, n: number, input: Input = IDLE): NoseEvent[] {
  const all: NoseEvent[] = [];
  for (let i = 0; i < n; i++) all.push(...stepRun(run, DT, input));
  return all;
}

/** Puts the hero just above a height, falling. */
function fallOnto(run: Run, x: number, y: number): void {
  run.hero.x = x;
  run.hero.y = y + 6;
  run.hero.vy = -300;
  run.camY = y - 300;
  run.camTop = run.camY;
}

describe('helpers', () => {
  it('wrapDx gives the short way round the screen', () => {
    expect(wrapDx(10)).toBe(10);
    expect(wrapDx(W - 10)).toBeCloseTo(-10);
    expect(wrapDx(-W + 20)).toBeCloseTo(20);
  });

  it('tri goes from -1 to 1 and back', () => {
    expect(tri(0)).toBe(-1);
    expect(tri(0.5)).toBe(1);
    expect(tri(0.25)).toBeCloseTo(0);
    expect(tri(1)).toBe(-1);
  });

  it('steering reaches full speed quickly and stops without input', () => {
    let vx = 0;
    for (let i = 0; i < 24; i++) vx = steerVx(vx, 1, DT);
    expect(vx).toBe(NOSE.maxVx);
    for (let i = 0; i < 40; i++) vx = steerVx(vx, 0, DT);
    expect(vx).toBe(0);
  });
});

describe('bouncing', () => {
  it('lands only when falling and crossing the top with the feet over the platform', () => {
    const p = { x: 200, w: 80 };
    expect(landsOn(105, 99, -300, 200, 100, 100, p)).toBe(true);
    expect(landsOn(105, 99, 300, 200, 100, 100, p)).toBe(false); // rising
    expect(landsOn(95, 90, -300, 200, 100, 100, p)).toBe(false); // was below already
    expect(landsOn(105, 99, -300, 200 + 40 + NOSE.foot + 1, 100, 100, p)).toBe(false); // beside
    expect(landsOn(105, 99, -300, 200 + 40 + NOSE.foot - 1, 100, 100, p)).toBe(true); // on the edge
  });

  it('passes up through a platform from below, then bounces on it from above', () => {
    const run = emptyRun();
    run.platforms = [plat('normal', 225, 0, 120), plat('normal', 225, 120)];
    run.hero.vy = NOSE.jumpV;
    const ev = steps(run, 30);
    expect(ev.filter((e) => e.kind === 'bounce')).toHaveLength(0);
    expect(run.hero.y).toBeGreaterThan(120);
    const later = steps(run, 120);
    const b = later.find((e) => e.kind === 'bounce');
    expect(b && b.kind === 'bounce' && b.y).toBe(120);
  });

  it('a normal bounce reaches about the jump height', () => {
    const run = emptyRun();
    run.platforms = [plat('normal', 225, 0, 120)];
    run.hero.vy = NOSE.jumpV;
    let top = 0;
    for (let i = 0; i < 100; i++) {
      stepRun(run, DT, IDLE);
      top = Math.max(top, run.hero.y);
    }
    const expected = (NOSE.jumpV * NOSE.jumpV) / (2 * NOSE.gravity);
    expect(top).toBeGreaterThan(expected - 6);
    expect(top).toBeLessThan(expected + 1);
  });

  it('wraps around the screen edges', () => {
    const run = emptyRun();
    run.platforms = [plat('normal', 225, 0, W)];
    run.hero.x = 5;
    steps(run, 30, { steer: -1, shoot: null });
    expect(run.hero.x).toBeGreaterThan(W / 2);
    run.hero.x = W - 5;
    steps(run, 30, { steer: 1, shoot: null });
    expect(run.hero.x).toBeLessThan(W / 2);
  });

  it('falling below the screen ends the run after the fall animation', () => {
    const run = emptyRun();
    run.hero.vy = 0;
    run.hero.y = run.camY + 100;
    const ev = steps(run, 120 * 3);
    expect(ev.some((e) => e.kind === 'die' && e.how === 'fall')).toBe(true);
    expect(ev.some((e) => e.kind === 'over')).toBe(true);
    expect(run.over).toBe(true);
    expect(run.deathBy).toBe('fall');
  });

  it('score is the best height, the camera only goes up', () => {
    const run = emptyRun();
    run.platforms = [plat('normal', 225, 0, W)];
    run.hero.vy = NOSE.jumpV;
    let cam = run.camY;
    for (let i = 0; i < 400; i++) {
      stepRun(run, DT, IDLE);
      expect(run.camY).toBeGreaterThanOrEqual(cam);
      cam = run.camY;
    }
    expect(score(run)).toBe(Math.floor(run.maxY / NOSE.pxPerPoint));
    expect(score(run)).toBeGreaterThan(40);
  });
});

describe('platform kinds', () => {
  it('a breaking platform (Keks) cracks and the hero falls through', () => {
    const run = emptyRun();
    const p = plat('break', 225, 300);
    run.platforms = [p];
    fallOnto(run, 225, 300);
    const ev = steps(run, 5);
    expect(ev.some((e) => e.kind === 'break')).toBe(true);
    expect(ev.some((e) => e.kind === 'bounce')).toBe(false);
    expect(p.state).toBe('broken');
    steps(run, 10);
    expect(run.hero.y).toBeLessThan(300);
    expect(run.hero.vy).toBeLessThan(0);
  });

  it('a one-time cloud bounces once and vanishes', () => {
    const run = emptyRun();
    const p = plat('vanish', 225, 300);
    run.platforms = [p];
    fallOnto(run, 225, 300);
    const ev = steps(run, 5);
    expect(ev.some((e) => e.kind === 'bounce')).toBe(true);
    expect(ev.some((e) => e.kind === 'vanish')).toBe(true);
    expect(run.platforms.includes(p)).toBe(false);
  });

  it('a bomb platform lights its fuse on screen and explodes', () => {
    const run = emptyRun();
    const p = plat('bomb', 100, run.camY + 400);
    run.platforms = [p, plat('normal', 300, 0, 200)];
    run.hero.x = 300;
    const ev = steps(run, Math.ceil((NOSE.platform.fuse + 0.2) * 120));
    expect(ev.some((e) => e.kind === 'fuse')).toBe(true);
    expect(ev.some((e) => e.kind === 'explode')).toBe(true);
    expect(run.platforms.includes(p)).toBe(false);
  });

  it('moving platforms travel back and forth and stay on screen', () => {
    const run = newRun(5);
    const movers = run.platforms;
    for (let s = 1; s < 60; s++) {
      for (const p of newRun(s).platforms.concat(movers)) {
        for (let t = 0; t < 20; t += 0.37) {
          const pos = platformPos(p, t);
          expect(pos.x - p.w / 2).toBeGreaterThanOrEqual(0);
          expect(pos.x + p.w / 2).toBeLessThanOrEqual(W);
          if (p.kind === 'moveY') expect(Math.abs(pos.y - p.baseY)).toBeLessThanOrEqual(p.range + 1e-9);
        }
      }
    }
  });

  it('a moving platform carries its landing spot with it', () => {
    const run = emptyRun();
    const p = plat('moveX', 225, 300);
    p.range = 100;
    p.speed = 120;
    run.platforms = [p];
    steps(run, 1);
    fallOnto(run, p.x, 300);
    const ev = steps(run, 5);
    expect(ev.some((e) => e.kind === 'bounce')).toBe(true);
  });
});

describe('power-ups', () => {
  it('springs and trampolines throw the hero much higher', () => {
    for (const [kind, v] of [
      ['spring', NOSE.springV],
      ['trampoline', NOSE.trampolineV],
    ] as const) {
      const run = emptyRun();
      const p = plat('normal', 225, 300);
      p.item = { kind, dx: 0, used: false };
      run.platforms = [p];
      fallOnto(run, 225, 300);
      const ev = steps(run, 5);
      expect(ev.some((e) => e.kind === kind)).toBe(true);
      expect(run.hero.vy).toBeGreaterThan(v - 30);
    }
    // landing beside the spring is a normal bounce
    const run = emptyRun();
    const p = plat('normal', 225, 300, 90);
    p.item = { kind: 'spring', dx: -30, used: false };
    run.platforms = [p];
    fallOnto(run, 255, 300);
    expect(steps(run, 5).some((e) => e.kind === 'bounce')).toBe(true);
  });

  it('the flower cap and the soda rocket fly up, then drop off', () => {
    for (const kind of ['cap', 'rocket'] as const) {
      const run = emptyRun();
      const p = plat('normal', 225, 300);
      p.item = { kind, dx: 0, used: false };
      run.platforms = [p];
      run.hero.x = 225;
      run.hero.y = 300 - NOSE.heroBodyY + 22 - 5;
      run.hero.vy = 200;
      const ev = steps(run, 3);
      expect(ev.some((e) => e.kind === 'item' && e.item === kind)).toBe(true);
      expect(run.hero.fly?.kind).toBe(kind);
      const y0 = run.hero.y;
      const rest = steps(run, Math.ceil(NOSE.items[kind].time * 120) + 5);
      expect(run.hero.y - y0).toBeGreaterThan(NOSE.items[kind].speed * NOSE.items[kind].time * 0.8);
      expect(rest.some((e) => e.kind === 'flyEnd')).toBe(true);
      expect(run.hero.fly).toBeNull();
    }
  });

  it('flying bumps monsters away instead of dying', () => {
    const run = emptyRun();
    run.hero.fly = { kind: 'rocket', t: 2 };
    run.hero.vy = 1000;
    const m = monster('brummi', 225, 120, 3, 38);
    run.monsters = [m];
    const ev = steps(run, 40);
    expect(ev.some((e) => e.kind === 'kill' && e.how === 'bump')).toBe(true);
    expect(run.hero.state).toBe('alive');
  });

  it('the soap bubble protects from monsters but not from the vortex', () => {
    const run = emptyRun();
    run.hero.shield = 5;
    const body = heroBody(run.hero);
    run.monsters = [monster('blob', body.x + 10, body.y)];
    run.hero.vy = 0;
    const ev = steps(run, 2);
    expect(ev.some((e) => e.kind === 'kill' && e.how === 'bump')).toBe(true);
    expect(run.hero.state).toBe('alive');
    const run2 = emptyRun();
    run2.hero.shield = 5;
    const b2 = heroBody(run2.hero);
    run2.monsters = [monster('vortex', b2.x, b2.y + 5, 1, 34)];
    const ev2 = steps(run2, 5);
    expect(ev2.some((e) => e.kind === 'die' && e.how === 'vortex')).toBe(true);
  });

  it('the giant sneeze (pepper) clears every monster on screen and boosts', () => {
    const run = emptyRun();
    const p = plat('normal', 225, 100);
    p.item = { kind: 'pepper', dx: 0, used: false };
    run.platforms = [p];
    run.hero.x = 225;
    run.hero.y = 100 - NOSE.heroBodyY + 22;
    run.hero.vy = 0;
    run.monsters = [monster('blob', 60, 500), monster('ufo', 350, 600, 3, 34), monster('vortex', 100, 300, 1, 34), monster('blob', 60, run.camY + H + 800)];
    const ev = steps(run, 2);
    expect(ev.filter((e) => e.kind === 'kill' && e.how === 'sneeze')).toHaveLength(3);
    expect(run.monsters.filter((m) => !m.dead)).toHaveLength(1);
    expect(run.hero.vy).toBeGreaterThan(NOSE.items.pepper.boost - 30);
  });
});

describe('monsters', () => {
  it('landing on top of a monster beats it and bounces', () => {
    const run = emptyRun();
    const m = monster('blob', 225, 200);
    run.monsters = [m];
    run.hero.x = 225;
    run.hero.y = 200 + m.r * 0.5;
    run.hero.vy = -200;
    const ev = steps(run, 3);
    expect(ev.some((e) => e.kind === 'kill' && e.how === 'stomp')).toBe(true);
    expect(run.hero.vy).toBeGreaterThan(NOSE.stompV - 30);
    expect(run.hero.state).toBe('alive');
  });

  it('touching a monster from the side or from below is the end', () => {
    for (const [dx, dy, vy] of [
      [30, 0, 0],
      [0, 30, 400],
    ]) {
      const run = emptyRun();
      const body = heroBody(run.hero);
      run.monsters = [monster('blob', body.x + dx, body.y + dy)];
      run.hero.vy = vy;
      const ev = steps(run, 3);
      expect(ev.some((e) => e.kind === 'die' && e.how === 'monster')).toBe(true);
      expect(run.hero.state).toBe('hit');
    }
  });

  it('the spiky Stachi cannot be stomped', () => {
    const run = emptyRun();
    run.monsters = [monster('spiky', 225, 200, 2, 23)];
    run.hero.x = 225;
    run.hero.y = 200 + 10;
    run.hero.vy = -200;
    const ev = steps(run, 3);
    expect(ev.some((e) => e.kind === 'die' && e.how === 'spike')).toBe(true);
  });

  it('sneeze bubbles beat monsters; big ones need more hits, the vortex swallows them', () => {
    const run = emptyRun();
    run.platforms = [plat('normal', 225, 0, W)];
    const blob = monster('blob', 225, 500);
    run.monsters = [blob];
    let ev = steps(run, 60, { steer: 0, shoot: 0 });
    expect(ev.some((e) => e.kind === 'kill' && e.how === 'shot' && e.monster === blob)).toBe(true);
    const big = monster('brummi', 225, 520, 3, 38);
    run.monsters = [big];
    run.shots = [];
    run.hero.cooldown = 0;
    ev = steps(run, 2, { steer: 0, shoot: 0 });
    ev.push(...steps(run, 30));
    expect(big.hp).toBe(2);
    expect(big.dead).toBe(false);
    ev = steps(run, 120, { steer: 0, shoot: 0 });
    expect(big.dead).toBe(true);
    expect(big.hp).toBe(0);
    const vortex = monster('vortex', 225, 560, 1, 34);
    run.monsters = [vortex];
    run.shots = [];
    ev = steps(run, 60, { steer: 0, shoot: 0 });
    expect(ev.some((e) => e.kind === 'absorb')).toBe(true);
    expect(vortex.dead).toBe(false);
  });

  it('shots are limited by a cooldown', () => {
    const run = emptyRun();
    run.platforms = [plat('normal', 225, 0, W)];
    const ev = steps(run, 60, { steer: 0, shoot: 0.3 });
    const shots = ev.filter((e) => e.kind === 'shoot').length;
    expect(shots).toBeGreaterThan(2);
    expect(shots).toBeLessThanOrEqual(Math.ceil(0.5 / NOSE.shot.cooldown) + 1);
  });

  it('the vortex pulls the hero in, the Ufo beam lifts the hero up', () => {
    const run = emptyRun();
    const body = heroBody(run.hero);
    run.hero.vy = 0;
    run.monsters = [monster('vortex', body.x + 90, body.y, 1, 34)];
    steps(run, 2);
    expect(run.hero.vx).toBeGreaterThan(0);
    const run2 = emptyRun();
    run2.hero.vy = 0;
    const b2 = heroBody(run2.hero);
    run2.monsters = [monster('ufo', b2.x, b2.y + 200, 3, 34)];
    steps(run2, 30);
    expect(run2.hero.beam || run2.hero.state !== 'alive').toBe(true);
    expect(run2.hero.vy).toBeGreaterThan(-NOSE.gravity * 0.25 * 0.5);
  });
});

describe('zones', () => {
  it('are ordered and found by score', () => {
    for (let i = 1; i < ZONES.length; i++) expect(ZONES[i].from).toBeGreaterThan(ZONES[i - 1].from);
    expect(zoneFor(0)).toBe(0);
    expect(zoneFor(ZONES[2].from)).toBe(2);
    expect(zoneFor(1e9)).toBe(ZONES.length - 1);
    expect(new Set(ZONES.map((z) => z.music)).size).toBe(ZONES.length);
  });

  it('a run announces a new zone', () => {
    const run = emptyRun();
    run.maxY = ZONES[1].from * NOSE.pxPerPoint + 4;
    run.hero.y = run.maxY;
    run.camY = run.maxY - 400;
    run.platforms = [plat('normal', 225, run.maxY - 5, W)];
    const ev = steps(run, 1);
    expect(ev.some((e) => e.kind === 'zone' && e.zone === 1)).toBe(true);
  });
});
