/**
 * Detailed parallax backgrounds for Beat Rush. Ten sceneries (neon city, pixel party, deep sea,
 * jungle, retro sunset, volcano, crystal cave / aurora ice field, drum temple, marble moon in space,
 * above the clouds); levels can share a scenery, and a level's palette gives it its own look.
 * Everything that does not move by itself is painted once into offscreen canvases ("layers") and
 * only copied every frame. Moving details (lights, flames, drifting things, particles) are drawn
 * live but kept cheap. Pure decoration: nothing here changes the rules.
 */
import { hexToRgb, mix, rgba, shade } from '../../core/color';
import { hash, mod } from '../../core/math';
import { H, W, drawCircle } from '../../core/ui';
import type { View } from './draw';
import { band, beam, drawSprite, glow, makeLayer, vgrad, vignette, type Layer } from './fx';
import type { Palette, Scenery } from './levels';

/** Every ground-standing layer has this much solid "skirt" below its foot line. */
const FOOT = 90;

type Ctx = CanvasRenderingContext2D;

/** Background layers are painted at 1.5x: sharp enough behind the action, and they need less memory. */
const layer = (w: number, h: number, paint: (c: Ctx) => void): Layer => makeLayer(w, h, paint, 1.5);

/** Repeats a layer across the screen. scroll = how far this layer has moved. */
function drawTiled(ctx: Ctx, L: Layer, scroll: number, y: number): void {
  for (let x = -mod(scroll, L.w); x < W; x += L.w) drawSprite(ctx, L, x, y);
}

/** A layer that stands on the horizon, with parallax p (0 = fixed, 1 = moves with the level). */
function drawStanding(ctx: Ctx, L: Layer, v: View, p: number, lift = 0): void {
  drawTiled(ctx, L, v.camX * p, v.groundY + v.camY * p - (L.h - FOOT) - lift);
}

/** Calls fn at x and at the copies one tile left and right, so tiles join without seams. */
function wrap(w: number, x: number, fn: (x: number) => void): void {
  fn(x - w);
  fn(x);
  fn(x + w);
}

/** Deterministic random numbers, so every scenery looks the same on every visit. */
function rng(seed: number): () => number {
  let i = 0;
  return () => hash(seed * 1000 + i++ * 7.31);
}

/** Smooth periodic height profile over a tile (sum of sines with whole periods). */
function ridge(w: number, x: number, waves: [number, number, number][]): number {
  let h = 0;
  for (const [k, amp, phase] of waves) h += Math.sin((x / w) * Math.PI * 2 * k + phase) * amp;
  return h;
}

/** Screen x of a point that sits at tile x tx in a layer with parallax p and width w. */
function tileX(v: View, p: number, w: number, tx: number): number {
  return mod(tx - v.camX * p, w);
}

function sky(ctx: Ctx, v: View, top: string, mid: string, bottom: string): void {
  const y0 = -200 + v.camY * 0.3;
  const y1 = v.groundY + v.camY;
  vgrad(ctx, 0, y0, W, y1 - y0, [
    [0, top],
    [0.55, mid],
    [1, bottom],
  ]);
  ctx.fillStyle = bottom;
  ctx.fillRect(0, y1 - 1, W, H - y1 + 1);
}

/** Many small stars, some with a cross sparkle. */
function paintStars(c: Ctx, w: number, h: number, count: number, r: () => number, tint = '#ffffff'): void {
  for (let i = 0; i < count; i++) {
    const x = r() * w;
    const y = Math.pow(r(), 1.4) * h;
    const size = r() < 0.08 ? 1.6 + r() : 0.5 + r() * 0.9;
    const a = 0.35 + r() * 0.6;
    wrap(w, x, (xx) => drawCircle(c, xx, y, size, rgba(tint, a)));
    if (size > 1.5) {
      c.fillStyle = rgba(tint, a * 0.5);
      wrap(w, x, (xx) => {
        c.fillRect(xx - size * 3, y - 0.4, size * 6, 0.8);
        c.fillRect(xx - 0.4, y - size * 3, 0.8, size * 6);
      });
    }
  }
}

function softBlob(c: Ctx, x: number, y: number, r: number, color: string): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Small drifting specks (dust, plankton, embers). Positions come from time, no state. */
function specks(
  ctx: Ctx,
  v: View,
  t: number,
  o: { count: number; seed: number; p: number; vx: number; vy: number; color: string; size: number; glow?: boolean; top?: number; bottom?: number; flicker?: number },
): void {
  const top = o.top ?? 0;
  const bottom = o.bottom ?? v.groundY + v.camY;
  const span = bottom - top;
  if (o.glow) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
  }
  for (let i = 0; i < o.count; i++) {
    const hx = hash(o.seed + i * 3.1);
    const hy = hash(o.seed + i * 5.7);
    const speed = 0.6 + hash(o.seed + i * 1.3) * 0.8;
    const x = mod(hx * (W + 60) + t * o.vx * speed - v.camX * o.p + Math.sin(t * 1.3 + i) * 6, W + 60) - 30;
    const y = top + mod(hy * span + t * o.vy * speed, span);
    let a = 0.35 + 0.65 * hash(o.seed + i * 9.9);
    if (o.flicker) a *= 0.55 + 0.45 * Math.sin(t * o.flicker * speed + i * 2.1);
    const s = o.size * (0.5 + hash(o.seed + i * 4.4));
    ctx.fillStyle = rgba(o.color, Math.max(0, a));
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
    if (o.glow && s > o.size * 0.9) {
      ctx.fillStyle = rgba(o.color, a * 0.18);
      ctx.beginPath();
      ctx.arc(x, y, s * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (o.glow) ctx.restore();
}

export interface Backdrop {
  /** Sky and everything behind the level. */
  back(ctx: Ctx, v: View, t: number, beat: number): void;
  /** Light effects in front of the level (subtle, so obstacles stay easy to see). */
  front(ctx: Ctx, v: View, t: number, beat: number): void;
}

const pulseOf = (beat: number) => Math.exp(-mod(beat, 1) * 5);

// ============================================================== 1: neon city

interface Tower {
  x: number;
  w: number;
  h: number;
  top: number;
  seed: number;
  sign: number;
}

function city(pal: Palette): Backdrop {
  const r = rng(11);
  const stars = layer(900, 420, (c) => {
    softBlob(c, 260, 160, 220, rgba(pal.far, 0.16));
    softBlob(c, 640, 90, 160, rgba(pal.accent, 0.08));
    paintStars(c, 900, 420, 190, r, '#dff6ff');
  });
  const moon = layer(150, 150, (c) => {
    softBlob(c, 75, 75, 75, rgba(pal.accent, 0.35));
    const g = c.createRadialGradient(62, 60, 6, 75, 75, 42);
    g.addColorStop(0, '#f4fdff');
    g.addColorStop(0.7, '#bfe7f7');
    g.addColorStop(1, '#7fb6d6');
    drawCircle(c, 75, 75, 40, g);
    for (let i = 0; i < 9; i++) {
      const a = r() * Math.PI * 2;
      const d = r() * 30;
      drawCircle(c, 75 + Math.cos(a) * d, 75 + Math.sin(a) * d, 2 + r() * 6, 'rgba(90,140,175,0.28)');
    }
    // night side
    c.save();
    c.beginPath();
    c.arc(75, 75, 40, 0, Math.PI * 2);
    c.clip();
    drawCircle(c, 98, 88, 40, 'rgba(10,30,70,0.35)');
    c.restore();
  });

  // far skyline: thin towers with tiny windows
  const farCol = mix(pal.skyBottom, pal.skyTop, 0.5);
  const antennas: [number, number][] = [];
  const farTowers: Tower[] = [];
  for (let x = 0; x < 900; ) {
    const w = 16 + r() * 34;
    const tall = r() < 0.22;
    const h = tall ? 190 + r() * 120 : 70 + r() * 120;
    farTowers.push({ x, w, h, top: 340 - h, seed: r() * 1000, sign: 0 });
    if (tall || r() < 0.2) antennas.push([x + w / 2, 340 - h - 18 - r() * 16]);
    x += w + 1 + r() * 5;
  }
  const far = layer(900, 340 + FOOT, (c) => {
    for (const b of farTowers) {
      wrap(900, b.x, (x) => {
        c.fillStyle = farCol;
        c.fillRect(x, b.top, b.w, b.h + FOOT);
        if (b.h > 180) c.fillRect(x + b.w * 0.25, b.top - 10, b.w * 0.5, 10);
        c.fillStyle = rgba(pal.accent, 0.12);
        c.fillRect(x, b.top, 1, b.h);
        const rr = rng(b.seed);
        for (let yy = b.top + 6; yy < 330; yy += 6) {
          for (let xx = x + 3; xx < x + b.w - 3; xx += 5) {
            if (rr() < 0.22) {
              c.fillStyle = rr() < 0.8 ? 'rgba(190,235,255,0.55)' : 'rgba(255,230,160,0.6)';
              c.fillRect(xx, yy, 2, 2);
            }
          }
        }
      });
    }
    for (const [ax, ay] of antennas) {
      wrap(900, ax, (x) => {
        c.fillStyle = farCol;
        c.fillRect(x - 0.75, ay, 1.5, 30);
      });
    }
    const haze = c.createLinearGradient(0, 160, 0, 340);
    haze.addColorStop(0, rgba(pal.far, 0));
    haze.addColorStop(1, rgba(pal.far, 0.32));
    c.fillStyle = haze;
    c.fillRect(0, 160, 900, 180);
    c.fillStyle = rgba(pal.far, 0.32);
    c.fillRect(0, 340, 900, FOOT);
  });

  // mid skyline: big towers with roof details; lit windows go into their own layer (they pulse)
  const midCol = shade(pal.skyTop, -0.25);
  const towers: Tower[] = [];
  for (let x = 0; x < 1000; ) {
    const w = 44 + r() * 56;
    const h = 110 + r() * 170;
    towers.push({ x, w, h, top: 300 - h, seed: r() * 1000, sign: r() < 0.35 ? 1 + Math.floor(r() * 3) : 0 });
    x += w + 6 + r() * 26;
  }
  const mid = layer(1000, 300 + FOOT, (c) => {
    for (const b of towers) {
      wrap(1000, b.x, (x) => {
        const g = c.createLinearGradient(x, 0, x + b.w, 0);
        g.addColorStop(0, shade(midCol, 0.1));
        g.addColorStop(1, shade(midCol, -0.2));
        c.fillStyle = g;
        c.fillRect(x, b.top, b.w, b.h + FOOT);
        // setback and roof gear
        c.fillStyle = midCol;
        c.fillRect(x + b.w * 0.15, b.top - 12, b.w * 0.55, 12);
        c.fillRect(x + b.w * 0.7, b.top - 7, 8, 7);
        if (b.seed % 3 < 1) {
          // water tank
          c.fillRect(x + b.w * 0.2, b.top - 30, 16, 14);
          c.fillRect(x + b.w * 0.2 + 2, b.top - 16, 2, 4);
          c.fillRect(x + b.w * 0.2 + 12, b.top - 16, 2, 4);
        }
        c.fillStyle = rgba(pal.line, 0.25);
        c.fillRect(x, b.top, b.w, 1.5);
        c.fillStyle = 'rgba(255,255,255,0.05)';
        for (let yy = b.top + 20; yy < 300; yy += 40) c.fillRect(x, yy, b.w, 1);
        // dark windows
        const rr = rng(b.seed);
        c.fillStyle = 'rgba(0,0,0,0.25)';
        for (let yy = b.top + 10; yy < 290; yy += 10) for (let xx = x + 5; xx < x + b.w - 7; xx += 8) if (rr() > 0.3) c.fillRect(xx, yy, 4, 5);
      });
    }
  });
  const midLights = layer(1000, 300, (c) => {
    const colors = ['#bff6ff', pal.line, '#ffe6a3', pal.accent, '#ff8fd8'];
    for (const b of towers) {
      wrap(1000, b.x, (x) => {
        const rr = rng(b.seed);
        for (let yy = b.top + 10; yy < 290; yy += 10) {
          for (let xx = x + 5; xx < x + b.w - 7; xx += 8) {
            const lit = rr() > 0.3 && rr() < 0.42;
            if (lit) {
              c.fillStyle = rgba(colors[Math.floor(hash(xx * 3 + yy) * 3)], 0.85);
              c.fillRect(xx, yy, 4, 5);
            }
          }
        }
        if (b.sign) {
          // vertical neon sign
          const sx = x + b.w - 14;
          const sy = b.top + 24;
          const col = colors[b.sign + 1];
          c.strokeStyle = col;
          c.lineWidth = 2;
          c.strokeRect(sx, sy, 10, 62);
          c.fillStyle = rgba(col, 0.25);
          c.fillRect(sx, sy, 10, 62);
          c.fillStyle = col;
          for (let k = 0; k < 5; k++) c.fillRect(sx + 3, sy + 6 + k * 11, 4, 6);
        }
      });
    }
  });

  // near: elevated rail with pillars and a row of lamps
  const railCol = shade(pal.ground, 0.06);
  const near = layer(640, 140 + FOOT, (c) => {
    c.fillStyle = railCol;
    c.fillRect(0, 40, 640, 16);
    c.fillRect(0, 30, 640, 3);
    for (let x = 0; x < 640; x += 10) c.fillRect(x, 30, 2, 10);
    for (let x = 60; x < 640; x += 160) {
      c.fillRect(x, 56, 22, 140 + FOOT);
      c.beginPath();
      c.moveTo(x - 20, 56);
      c.lineTo(x + 42, 56);
      c.lineTo(x + 22, 76);
      c.lineTo(x, 76);
      c.closePath();
      c.fill();
    }
    c.fillStyle = rgba(pal.line, 0.5);
    c.fillRect(0, 40, 640, 1.5);
    for (let x = 20; x < 640; x += 40) {
      softBlob(c, x, 58, 8, rgba(pal.accent, 0.5));
      drawCircle(c, x, 57, 1.6, '#e8fdff');
    }
  });

  return {
    back(ctx, v, t, beat) {
      const pulse = pulseOf(beat);
      sky(ctx, v, shade(pal.skyTop, -0.3), pal.skyTop, pal.skyBottom);
      drawTiled(ctx, stars, v.camX * 0.02, -40 + v.camY * 0.03);
      drawSprite(ctx, moon, W * 0.68 - 75, 70 + v.camY * 0.04);
      // search lights behind the city
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2; i++) {
        const x = tileX(v, 0.12, 900, 250 + i * 450) - 225;
        const a = -Math.PI / 2 + Math.sin(t * 0.45 + i * 2.2) * 0.55;
        beam(ctx, x, v.groundY - 120 + v.camY * 0.12, a, 640, 0.07, pal.accent, 0.12 + pulse * 0.05);
        beam(ctx, x + 450, v.groundY - 120 + v.camY * 0.12, a + 0.3, 640, 0.05, pal.far, 0.1);
      }
      ctx.restore();
      drawStanding(ctx, far, v, 0.1, 120);
      // blinking antenna lights
      const scroll = v.camX * 0.1;
      const yBase = v.groundY + v.camY * 0.1 - (far.h - FOOT) - 120;
      antennas.forEach(([ax, ay], i) => {
        const on = (Math.floor(beat) + i) % 4 === 0 ? 0.35 + pulse * 0.65 : 0.25;
        const x = mod(ax - scroll, 900);
        for (const xx of [x, x - 900]) {
          if (xx < -10 || xx > W + 10) continue;
          glow(ctx, xx, yBase + ay, 9, '#ff3c50', on * 0.9);
          drawCircle(ctx, xx, yBase + ay, 1.4, '#ffb0b8');
        }
      });
      // flying light streaks between the skylines
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const speed = 90 + i * 35;
        const x = mod(t * speed * (i % 2 ? 1 : -1) - v.camX * 0.2 + i * 260, W + 200) - 100;
        const y = v.groundY - 250 + i * 34 + v.camY * 0.15;
        const g = ctx.createLinearGradient(x - 40, 0, x, 0);
        const col = i % 2 ? '#ff6b8a' : '#fff3c8';
        g.addColorStop(0, rgba(col, 0));
        g.addColorStop(1, rgba(col, 0.8));
        ctx.fillStyle = g;
        ctx.fillRect(x - 40, y, 40, 2);
      }
      ctx.restore();
      drawStanding(ctx, mid, v, 0.22, 34);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.65 + pulse * 0.35;
      drawTiled(ctx, midLights, v.camX * 0.22, v.groundY + v.camY * 0.22 - (mid.h - FOOT) - 34);
      ctx.restore();
      band(ctx, v.groundY + v.camY - 130, 150, pal.far, 0.22);
      drawStanding(ctx, near, v, 0.45, -10);
      specks(ctx, v, t, { count: 16, seed: 3, p: 0.3, vx: -10, vy: -14, color: pal.accent, size: 1.2, glow: true, flicker: 3 });
    },
    front(ctx, v, t) {
      specks(ctx, v, t, { count: 5, seed: 31, p: 1.3, vx: -20, vy: -10, color: pal.accent, size: 2.2, glow: true, flicker: 2 });
      vignette(ctx, 0.4);
    },
  };
}

// ============================================================== 2: pixel party

function party(pal: Palette): Backdrop {
  const r = rng(22);
  const P = 8;
  const stars = layer(900, 380, (c) => {
    for (let i = 0; i < 90; i++) {
      const x = Math.floor((r() * 900) / 2) * 2;
      const y = Math.floor((Math.pow(r(), 1.5) * 380) / 2) * 2;
      const s = r() < 0.15 ? 4 : 2;
      c.fillStyle = rgba(r() < 0.3 ? pal.accent : '#ffffff', 0.4 + r() * 0.5);
      wrap(900, x, (xx) => {
        c.fillRect(xx, y, s, s);
        if (s === 4) {
          c.fillRect(xx - 4, y + 1, 12, 2);
          c.fillRect(xx + 1, y - 4, 2, 12);
        }
      });
    }
  });
  const hillsBack = mix(pal.skyBottom, pal.skyTop, 0.35);
  const hillsFront = mix(pal.skyBottom, pal.skyTop, 0.65);
  const hills = layer(900, 260 + FOOT, (c) => {
    const rows: [string, number, [number, number, number][]][] = [
      [hillsBack, 130, [[2, 46, 0.5], [5, 20, 1.2], [9, 8, 2]]],
      [hillsFront, 70, [[3, 34, 2.1], [7, 14, 0.3], [13, 6, 1]]],
    ];
    rows.forEach(([col, base, waves], k) => {
      for (let x = 0; x < 900; x += P) {
        const top = Math.round((260 - base - ridge(900, x, waves)) / P) * P;
        c.fillStyle = col;
        c.fillRect(x, top, P, 260 + FOOT - top);
        // pixel highlights and dithering below the edge
        c.fillStyle = rgba(k === 0 ? pal.far : pal.accent, k === 0 ? 0.35 : 0.22);
        c.fillRect(x, top, P, P / 2);
        for (let y = top + P; y < top + P * 5; y += P / 2) {
          if (hash(x * 1.3 + y * 7.7 + k) < 0.3 - (y - top) * 0.006) c.fillRect(x + (hash(x + y) < 0.5 ? 0 : P / 2), y, P / 2, P / 2);
        }
      }
    });
  });
  // blocky pixel town with lit windows (separate layer, flashes on the beat)
  const townCol = shade(pal.ground, 0.1);
  const houses: Tower[] = [];
  for (let x = 0; x < 960; ) {
    const w = (3 + Math.floor(r() * 5)) * P * 2;
    const h = (6 + Math.floor(r() * 16)) * P;
    houses.push({ x, w, h, top: 220 - h, seed: r() * 1000, sign: Math.floor(r() * 4) });
    x += w + Math.floor(r() * 3) * P;
  }
  const town = layer(960, 220 + FOOT, (c) => {
    for (const b of houses) {
      wrap(960, b.x, (x) => {
        c.fillStyle = townCol;
        c.fillRect(x, b.top, b.w, b.h + FOOT);
        if (b.sign === 1) {
          // stepped roof
          c.fillRect(x + P, b.top - P, b.w - P * 2, P);
          c.fillRect(x + P * 2, b.top - P * 2, b.w - P * 4, P);
        }
        c.fillStyle = rgba(pal.line, 0.3);
        c.fillRect(x, b.top, b.w, 2);
        c.fillStyle = 'rgba(0,0,0,0.3)';
        for (let yy = b.top + P; yy < 214; yy += P * 1.5) for (let xx = x + 4; xx < x + b.w - 6; xx += P) c.fillRect(xx, yy, 4, 4);
      });
    }
  });
  const townLights = layer(960, 220, (c) => {
    const cols = [pal.line, '#7df9ff', '#ff8fd8', '#ffffff'];
    for (const b of houses) {
      wrap(960, b.x, (x) => {
        const rr = rng(b.seed);
        for (let yy = b.top + P; yy < 214; yy += P * 1.5) {
          for (let xx = x + 4; xx < x + b.w - 6; xx += P) {
            if (rr() < 0.35) {
              c.fillStyle = cols[Math.floor(rr() * cols.length)];
              c.fillRect(xx, yy, 4, 4);
            }
          }
        }
        if (b.sign === 2) {
          c.strokeStyle = cols[2];
          c.lineWidth = 2;
          c.strokeRect(x + 6, b.top - 18, b.w - 12, 12);
          c.fillStyle = cols[2];
          for (let xx = x + 10; xx < x + b.w - 12; xx += 6) c.fillRect(xx, b.top - 14, 3, 4);
        }
      });
    }
  });
  // two rows of dancing crowd (they hop on the beat)
  const person = (c: Ctx, x: number, y: number, s: number, col: string, arms: number) => {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y - 30 * s, 7 * s, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(x - 11 * s, y);
    c.lineTo(x - 10 * s, y - 16 * s);
    c.quadraticCurveTo(x, y - 24 * s, x + 10 * s, y - 16 * s);
    c.lineTo(x + 11 * s, y);
    c.closePath();
    c.fill();
    c.strokeStyle = col;
    c.lineWidth = 4 * s;
    c.lineCap = 'round';
    if (arms > 0) {
      c.beginPath();
      c.moveTo(x - 8 * s, y - 18 * s);
      c.lineTo(x - 14 * s, y - 38 * s);
      if (arms > 1) {
        c.moveTo(x + 8 * s, y - 18 * s);
        c.lineTo(x + 13 * s, y - 40 * s);
      }
      c.stroke();
    }
  };
  const crowdBack = layer(600, 70 + FOOT, (c) => {
    const col = mix(pal.ground, pal.block, 0.6);
    for (let x = 6; x < 600; x += 19) person(c, x + hash(x) * 6, 70, 0.95, col, hash(x * 3) < 0.45 ? (hash(x * 5) < 0.5 ? 1 : 2) : 0);
    c.fillStyle = col;
    c.fillRect(0, 70, 600, FOOT);
  });
  const crowdFront = layer(600, 60 + FOOT, (c) => {
    const col = shade(pal.ground, 0.02);
    for (let x = 0; x < 600; x += 26) person(c, x + hash(x + 9) * 8, 60, 1.25, col, hash(x * 7) < 0.5 ? (hash(x * 2) < 0.5 ? 1 : 2) : 0);
    c.fillStyle = col;
    c.fillRect(0, 60, 600, FOOT);
    // glow sticks
    for (let x = 13; x < 600; x += 78) {
      c.strokeStyle = [pal.line, '#7df9ff', '#ff8fd8'][Math.floor(hash(x) * 3)];
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x, 14);
      c.lineTo(x + 5, 2);
      c.stroke();
    }
  });
  const ball = layer(90, 90, (c) => {
    const R = 34;
    const g = c.createRadialGradient(35, 32, 4, 45, 45, R);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#c9c1e0');
    g.addColorStop(1, '#5d4f7c');
    drawCircle(c, 45, 45, R, g);
    c.save();
    c.beginPath();
    c.arc(45, 45, R, 0, Math.PI * 2);
    c.clip();
    for (let y = 45 - R; y < 45 + R; y += 6) {
      for (let x = 45 - R; x < 45 + R; x += 6) {
        const k = hash(x * 13 + y * 7);
        c.fillStyle = k < 0.15 ? 'rgba(255,255,255,0.9)' : k < 0.3 ? rgba(pal.far, 0.6) : k < 0.4 ? rgba(pal.accent, 0.5) : 'rgba(30,20,60,0.12)';
        c.fillRect(x + 0.5, y + 0.5, 5, 5);
      }
    }
    c.restore();
  });

  return {
    back(ctx, v, t, beat) {
      const pulse = pulseOf(beat);
      sky(ctx, v, shade(pal.skyTop, -0.3), pal.skyTop, pal.skyBottom);
      drawTiled(ctx, stars, v.camX * 0.02, -30 + v.camY * 0.03);
      // disco ball with rotating colored rays
      const bx = W * 0.72;
      const by = 120 + v.camY * 0.05;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const cols = [pal.accent, '#7df9ff', '#ff8fd8', pal.far];
      for (let i = 0; i < 10; i++) {
        const a = t * 0.35 + (i * Math.PI * 2) / 10;
        beam(ctx, bx, by, a, 520, 0.035, cols[i % 4], 0.07 + pulse * 0.05);
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(bx - 0.75, 0, 1.5, by - 34);
      drawSprite(ctx, ball, bx - 45, by - 45);
      for (let i = 0; i < 4; i++) {
        const a = t * 1.7 + i * 1.6;
        const k = Math.sin(t * 5 + i * 2);
        if (k < 0.3) continue;
        const gx = bx + Math.cos(a) * 22;
        const gy = by + Math.sin(a * 1.3) * 22;
        ctx.fillStyle = `rgba(255,255,255,${k})`;
        ctx.fillRect(gx - 7 * k, gy - 0.7, 14 * k, 1.4);
        ctx.fillRect(gx - 0.7, gy - 7 * k, 1.4, 14 * k);
      }
      drawStanding(ctx, hills, v, 0.08, 150);
      drawStanding(ctx, town, v, 0.2, 70);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55 + pulse * 0.45;
      drawTiled(ctx, townLights, v.camX * 0.2, v.groundY + v.camY * 0.2 - (town.h - FOOT) - 70);
      ctx.restore();
      // sweeping spotlights from the stage below
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const x = W * (0.2 + i * 0.3);
        const a = -Math.PI / 2 + Math.sin((beat * Math.PI) / 4 + i * 2.1) * 0.6;
        beam(ctx, x, v.groundY + v.camY, a, 620, 0.09, cols[i], 0.13 + pulse * 0.07);
      }
      ctx.restore();
      band(ctx, v.groundY + v.camY - 120, 140, pal.far, 0.2);
      const hopA = pulse * 6;
      const hopB = Math.exp(-mod(beat + 0.5, 1) * 5) * 5;
      drawTiled(ctx, crowdBack, v.camX * 0.36, v.groundY + v.camY * 0.36 - (crowdBack.h - FOOT) - 34 - hopB);
      drawTiled(ctx, crowdFront, v.camX * 0.5, v.groundY + v.camY * 0.5 - (crowdFront.h - FOOT) - 8 - hopA);
      // confetti
      for (let i = 0; i < 26; i++) {
        const x = mod(hash(i * 3.3) * (W + 40) - v.camX * 0.6 + Math.sin(t * 2 + i) * 14, W + 40) - 20;
        const y = mod(hash(i * 7.1) * 700 + t * (40 + hash(i) * 50), 700) - 40;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * (2 + hash(i * 2) * 3) + i);
        ctx.scale(1, Math.sin(t * 4 + i));
        ctx.fillStyle = cols[i % 4];
        ctx.globalAlpha = 0.75;
        ctx.fillRect(-3, -1.5, 6, 3);
        ctx.restore();
      }
    },
    front(ctx) {
      vignette(ctx, 0.35);
    },
  };
}

// ============================================================== 3: deep sea

function ocean(pal: Palette): Backdrop {
  const r = rng(33);
  const farCol = mix(pal.skyBottom, pal.skyTop, 0.3);
  const rocks = layer(900, 300 + FOOT, (c) => {
    c.fillStyle = farCol;
    // rock arches and pillars
    for (const [x, w, h] of [
      [80, 170, 210],
      [390, 120, 260],
      [640, 210, 170],
    ] as const) {
      wrap(900, x, (xx) => {
        c.beginPath();
        c.moveTo(xx, 300 + FOOT);
        c.lineTo(xx + w * 0.1, 300 - h * 0.6);
        c.quadraticCurveTo(xx + w * 0.2, 300 - h, xx + w * 0.5, 300 - h * 0.95);
        c.quadraticCurveTo(xx + w * 0.85, 300 - h * 0.9, xx + w * 0.9, 300 - h * 0.5);
        c.lineTo(xx + w, 300 + FOOT);
        c.closePath();
        c.fill();
      });
    }
    c.save();
    c.globalCompositeOperation = 'destination-out';
    wrap(900, 0, (xx) => {
      c.beginPath();
      c.ellipse(xx + 165, 300, 36, 70, 0, 0, Math.PI * 2);
      c.ellipse(xx + 745, 300, 42, 54, 0, 0, Math.PI * 2);
      c.fill();
    });
    c.restore();
    c.fillStyle = farCol;
    for (let x = 0; x < 900; x += 3) {
      const h = 40 + ridge(900, x, [[3, 16, 0.2], [11, 6, 1]]);
      c.fillRect(x, 300 - h, 3, h + FOOT);
    }
    const haze = c.createLinearGradient(0, 60, 0, 300);
    haze.addColorStop(0, rgba(pal.skyBottom, 0));
    haze.addColorStop(1, rgba(pal.far, 0.18));
    c.fillStyle = haze;
    c.fillRect(0, 60, 900, 240 + FOOT);
  });

  const reefBase = shade(pal.block, -0.15);
  const tints = [mix(pal.block, '#ff7aa8', 0.3), mix(pal.block, '#ffb347', 0.25), mix(pal.block, pal.far, 0.35), mix(pal.block, '#b48cff', 0.3)];
  const branch = (c: Ctx, x: number, y: number, a: number, len: number, wdt: number, depth: number, rr: () => number) => {
    const ex = x + Math.cos(a) * len;
    const ey = y + Math.sin(a) * len;
    c.lineWidth = wdt;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(ex, ey);
    c.stroke();
    if (depth <= 0) {
      drawCircle(c, ex, ey, wdt * 0.7, c.strokeStyle as string);
      return;
    }
    branch(c, ex, ey, a - 0.35 - rr() * 0.3, len * 0.75, wdt * 0.72, depth - 1, rr);
    branch(c, ex, ey, a + 0.35 + rr() * 0.3, len * 0.75, wdt * 0.72, depth - 1, rr);
  };
  const reef = layer(900, 200 + FOOT, (c) => {
    c.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const x = r() * 900;
      const kind = Math.floor(r() * 4);
      const col = tints[Math.floor(r() * tints.length)];
      const size = 0.7 + r() * 0.7;
      const seed = r() * 100;
      wrap(900, x, (xx) => {
        const rr = rng(seed);
        const base = 200 - 30;
        if (kind === 0) {
          c.strokeStyle = col;
          branch(c, xx, base, -Math.PI / 2 + (rr() - 0.5) * 0.4, 30 * size, 7 * size, 3, rr);
        } else if (kind === 1) {
          // sea fan
          c.strokeStyle = rgba(col, 0.9);
          c.lineWidth = 1.2;
          for (let k = 0; k < 16; k++) {
            const a = -Math.PI / 2 + (k / 15 - 0.5) * 1.6;
            c.beginPath();
            c.moveTo(xx, base);
            c.quadraticCurveTo(xx + Math.cos(a) * 30 * size, base + Math.sin(a) * 40 * size, xx + Math.cos(a) * 52 * size, base + Math.sin(a) * 62 * size);
            c.stroke();
          }
        } else if (kind === 2) {
          // brain coral
          c.fillStyle = col;
          c.beginPath();
          c.ellipse(xx, base, 26 * size, 20 * size, 0, Math.PI, 0);
          c.fill();
          c.strokeStyle = 'rgba(0,0,0,0.25)';
          c.lineWidth = 1.5;
          for (let k = 0; k < 4; k++) {
            c.beginPath();
            c.ellipse(xx, base, (22 - k * 5) * size, (16 - k * 4) * size, 0, Math.PI * 1.05, Math.PI * 1.95);
            c.stroke();
          }
        } else {
          // tube sponges
          for (let k = 0; k < 3; k++) {
            const h = (24 + rr() * 30) * size;
            const tx = xx + (k - 1) * 9 * size;
            c.fillStyle = col;
            c.fillRect(tx - 4 * size, base - h, 8 * size, h);
            c.fillStyle = 'rgba(0,0,0,0.35)';
            c.beginPath();
            c.ellipse(tx, base - h, 4 * size, 2 * size, 0, 0, Math.PI * 2);
            c.fill();
          }
        }
      });
    }
    c.fillStyle = reefBase;
    for (let x = 0; x < 900; x += 2) {
      const h = 30 + ridge(900, x, [[4, 10, 0.5], [9, 5, 2], [23, 2, 0]]);
      c.fillRect(x, 200 - h, 2, h + FOOT);
    }
    // sand ripples and pebbles
    c.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 70; i++) c.fillRect(r() * 900, 180 + r() * 40, 6 + r() * 12, 1);
  });

  const nearRocks = layer(700, 120 + FOOT, (c) => {
    const col = shade(pal.ground, 0.08);
    c.fillStyle = col;
    for (let x = 0; x < 700; x += 2) {
      const h = 26 + ridge(700, x, [[3, 18, 1], [8, 8, 0], [17, 3, 2]]);
      c.fillRect(x, 120 - h, 2, h + FOOT);
    }
    c.strokeStyle = shade(pal.block, 0.05);
    c.lineWidth = 2;
    c.lineCap = 'round';
    for (let i = 0; i < 40; i++) {
      const x = r() * 700;
      const h = 14 + r() * 26;
      const lean = (r() - 0.5) * 14;
      wrap(700, x, (xx) => {
        c.beginPath();
        c.moveTo(xx, 106);
        c.quadraticCurveTo(xx + lean * 0.3, 106 - h * 0.6, xx + lean, 106 - h);
        c.stroke();
      });
    }
  });

  const kelp = Array.from({ length: 7 }, (_, i) => ({ x: (i + hash(i * 3)) * (900 / 7), h: 230 + hash(i * 5) * 170, phase: hash(i * 9) * 6 }));
  const jellies = Array.from({ length: 3 }, (_, i) => ({ x: 120 + i * 330, y: 160 + i * 70, phase: i * 2.1 }));

  return {
    back(ctx, v, t, beat) {
      const pulse = pulseOf(beat);
      sky(ctx, v, shade(pal.skyBottom, 0.08), pal.skyBottom, pal.skyTop);
      // light from the surface
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const x = mod(i * 110 + 40 - v.camX * 0.05, W + 220) - 110 + Math.sin(t * 0.4 + i) * 20;
        beam(ctx, x, -40 + v.camY * 0.1, Math.PI / 2 + 0.22 + Math.sin(t * 0.3 + i * 1.7) * 0.05, 760, 0.05 + hash(i) * 0.03, pal.accent, 0.09 + pulse * 0.03);
      }
      // caustic shimmer at the top
      ctx.strokeStyle = rgba(pal.accent, 0.12);
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        for (let x = 0; x <= W; x += 15) {
          const y = 18 + k * 16 + Math.sin(x * 0.03 + t * 1.4 + k * 1.9) * 5 + v.camY * 0.1;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
      drawStanding(ctx, rocks, v, 0.07, 110);
      // jellyfish drifting far away, glowing on the beat
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const j of jellies) {
        const x = mod(j.x - v.camX * 0.12 + t * 6, W + 160) - 80;
        const y = j.y + Math.sin(t * 0.5 + j.phase) * 30 + v.camY * 0.1;
        const s = 1 + pulse * 0.12;
        glow(ctx, x, y, 46, '#ff8cdc', 0.25 + pulse * 0.2);
        ctx.fillStyle = 'rgba(255,170,230,0.55)';
        ctx.beginPath();
        ctx.ellipse(x, y, 17 * s, 13 / s, 0, Math.PI, 0);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,180,235,0.45)';
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 5; k++) {
          ctx.beginPath();
          const tx = x - 12 + k * 6;
          ctx.moveTo(tx, y);
          for (let yy = 6; yy < 46; yy += 8) ctx.lineTo(tx + Math.sin(t * 3 + yy * 0.2 + k) * 3, y + yy);
          ctx.stroke();
        }
      }
      ctx.restore();
      // fish schools
      for (let s = 0; s < 2; s++) {
        const cx = mod(-t * (24 + s * 14) - v.camX * (0.15 + s * 0.1) + s * 300, W + 260) - 130;
        const cy = 250 + s * 110 + Math.sin(t * 0.7 + s) * 16 + v.camY * 0.15;
        ctx.fillStyle = rgba(shade(pal.skyTop, 0.1), 0.85);
        for (let k = 0; k < 9; k++) {
          const fx = cx + hash(k * 2 + s) * 80 + Math.sin(t * 2 + k) * 3;
          const fy = cy + hash(k * 5 + s) * 40;
          const sz = 0.8 + s * 0.4;
          ctx.beginPath();
          ctx.ellipse(fx, fy, 7 * sz, 3 * sz, 0, 0, Math.PI * 2);
          ctx.moveTo(fx + 6 * sz, fy);
          ctx.lineTo(fx + 11 * sz, fy - 4 * sz);
          ctx.lineTo(fx + 11 * sz, fy + 4 * sz);
          ctx.fill();
        }
      }
      // swaying kelp
      const kBase = v.groundY + v.camY * 0.32 - 40;
      ctx.lineCap = 'round';
      for (const k of kelp) {
        const x0 = tileX(v, 0.32, 900, k.x) - 60;
        for (const xb of [x0, x0 + 900]) {
          if (xb < -80 || xb > W + 80) continue;
          ctx.strokeStyle = mix(pal.block, '#2a7a3a', 0.4);
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(xb, kBase);
          const pts: [number, number][] = [];
          for (let s = 1; s <= 12; s++) {
            const y = kBase - (k.h * s) / 12;
            const x = xb + Math.sin(t * 1.1 + s * 0.45 + k.phase) * s * 1.6;
            pts.push([x, y]);
            ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.fillStyle = mix(pal.block, '#3fa35a', 0.45);
          pts.forEach(([x, y], s) => {
            if (s % 2 === 1) return;
            const side = s % 4 === 0 ? 1 : -1;
            ctx.beginPath();
            ctx.ellipse(x + side * 8, y + 3, 9, 3.5, side * 0.6, 0, Math.PI * 2);
            ctx.fill();
          });
        }
      }
      drawStanding(ctx, reef, v, 0.25, 20);
      band(ctx, v.groundY + v.camY - 110, 130, pal.far, 0.16);
      drawStanding(ctx, nearRocks, v, 0.45, -16);
      // bubbles and plankton
      ctx.strokeStyle = 'rgba(200,255,240,0.45)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 22; i++) {
        const x = mod(hash(i * 2.7) * (W + 40) - v.camX * 0.4 + Math.sin(t * 2 + i) * 6, W + 40) - 20;
        const y = mod(hash(i * 6.1) * 700 - t * (30 + hash(i) * 40), 700);
        const s = 1.5 + hash(i * 4) * 3;
        ctx.beginPath();
        ctx.arc(x, y, s, 0, Math.PI * 2);
        ctx.stroke();
      }
      specks(ctx, v, t, { count: 24, seed: 7, p: 0.2, vx: 4, vy: -5, color: pal.accent, size: 0.9, glow: true, flicker: 1.5 });
    },
    front(ctx, v, t) {
      specks(ctx, v, t, { count: 4, seed: 71, p: 1.2, vx: 0, vy: -30, color: '#c8fff0', size: 2.5, glow: true });
      vignette(ctx, 0.5);
    },
  };
}

// ============================================================== 4: jungle

function jungle(pal: Palette): Backdrop {
  const r = rng(44);
  const mist = mix(pal.skyBottom, '#bfe8a0', 0.25);
  const far = layer(900, 280 + FOOT, (c) => {
    const col = mix(pal.skyBottom, pal.skyTop, 0.2);
    c.fillStyle = col;
    for (let x = 0; x < 900; x += 2) {
      const h = 120 + ridge(900, x, [[2, 40, 1], [5, 18, 0.3]]);
      c.fillRect(x, 280 - h, 2, h + FOOT);
    }
    // tree crowns along the hills
    for (let x = 0; x < 900; x += 9) {
      const h = 120 + ridge(900, x, [[2, 40, 1], [5, 18, 0.3]]);
      const rr = 6 + hash(x) * 9;
      wrap(900, x, (xx) => drawCircle(c, xx, 280 - h, rr, col));
    }
    // temple on a hill
    const tx = 560;
    const th = 120 + ridge(900, tx, [[2, 40, 1], [5, 18, 0.3]]);
    c.fillStyle = shade(col, -0.12);
    for (let k = 0; k < 6; k++) c.fillRect(tx - 60 + k * 9, 280 - th - 8 - k * 11, 120 - k * 18, 12);
    c.fillRect(tx - 9, 280 - th - 84, 18, 14);
    c.fillStyle = rgba(pal.line, 0.15);
    for (let k = 0; k < 6; k++) c.fillRect(tx - 60 + k * 9, 280 - th - 8 - k * 11, 120 - k * 18, 1.5);
    const haze = c.createLinearGradient(0, 80, 0, 280);
    haze.addColorStop(0, rgba(mist, 0.1));
    haze.addColorStop(1, rgba(mist, 0.4));
    c.fillStyle = haze;
    c.fillRect(0, 0, 900, 280 + FOOT);
  });
  const treeDark = mix(pal.skyTop, pal.block, 0.55);
  const treeMid = mix(pal.block, pal.far, 0.18);
  const trees = layer(900, 340 + FOOT, (c) => {
    for (let i = 0; i < 9; i++) {
      const x = i * 100 + r() * 60;
      const h = 200 + r() * 120;
      const seed = r() * 100;
      wrap(900, x, (xx) => {
        const rr = rng(seed);
        c.fillStyle = treeDark;
        c.beginPath();
        c.moveTo(xx - 9, 340 + FOOT);
        c.quadraticCurveTo(xx - 4, 340 - h * 0.5, xx - 4, 340 - h);
        c.lineTo(xx + 4, 340 - h);
        c.quadraticCurveTo(xx + 5, 340 - h * 0.5, xx + 11, 340 + FOOT);
        c.fill();
        // roots
        c.fillRect(xx - 20, 330, 40, 10 + FOOT);
        for (let k = 0; k < 9; k++) {
          const a = rr() * Math.PI * 2;
          const d = rr() * 34;
          drawCircle(c, xx + Math.cos(a) * d * 1.3, 340 - h + Math.sin(a) * d * 0.6 + 6, 22 + rr() * 16, treeDark);
        }
        for (let k = 0; k < 6; k++) {
          const a = rr() * Math.PI * 2;
          const d = rr() * 26;
          drawCircle(c, xx + Math.cos(a) * d * 1.3 - 4, 340 - h + Math.sin(a) * d * 0.5 - 6, 12 + rr() * 10, treeMid);
        }
        // hanging lianas
        c.strokeStyle = treeDark;
        c.lineWidth = 1.5;
        for (let k = 0; k < 4; k++) {
          const lx = xx - 40 + rr() * 80;
          const len = 40 + rr() * 90;
          c.beginPath();
          c.moveTo(lx, 340 - h + 20);
          c.quadraticCurveTo(lx + 8, 340 - h + 20 + len * 0.5, lx - 2, 340 - h + 20 + len);
          c.stroke();
        }
      });
    }
    c.fillStyle = treeDark;
    c.fillRect(0, 330, 900, 10 + FOOT);
  });
  const ferns = layer(700, 130 + FOOT, (c) => {
    const col = shade(pal.ground, 0.12);
    c.fillStyle = col;
    c.fillRect(0, 110, 700, 20 + FOOT);
    c.strokeStyle = col;
    c.fillStyle = col;
    c.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const x = r() * 700;
      const s = 0.6 + r() * 0.7;
      const kind = r() < 0.6;
      wrap(700, x, (xx) => {
        if (kind) {
          // fern: several fronds with leaflets
          for (let f = -3; f <= 3; f++) {
            const a = -Math.PI / 2 + f * 0.32;
            const len = (70 - Math.abs(f) * 9) * s;
            const ex = xx + Math.cos(a) * len;
            const ey = 120 + Math.sin(a) * len;
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(xx, 120);
            c.quadraticCurveTo(xx + Math.cos(a) * len * 0.5, 120 + Math.sin(a) * len * 0.6 - 6, ex + f * 6, ey + 10);
            c.stroke();
            for (let k = 2; k < 9; k++) {
              const q = k / 9;
              const px = xx + (ex + f * 6 - xx) * q;
              const py = 120 + (ey + 10 - 120) * q - Math.sin(q * Math.PI) * 6;
              c.beginPath();
              c.ellipse(px, py, 7 * s * (1 - q * 0.6), 2, a + Math.PI / 2, 0, Math.PI * 2);
              c.fill();
            }
          }
        } else {
          // big leaf
          c.beginPath();
          c.moveTo(xx, 125);
          c.quadraticCurveTo(xx - 34 * s, 80 * s + 20, xx + 6 * s, 125 - 80 * s);
          c.quadraticCurveTo(xx + 40 * s, 90 * s + 10, xx, 125);
          c.fill();
        }
      });
    }
  });
  const canopy = layer(800, 130, (c) => {
    const col = shade(pal.ground, 0.06);
    c.fillStyle = col;
    for (let x = 0; x < 800; x += 4) {
      const h = 24 + ridge(800, x, [[3, 12, 0.4], [7, 8, 1], [19, 4, 0]]);
      c.fillRect(x, 0, 4, h);
    }
    for (let i = 0; i < 34; i++) {
      const x = r() * 800;
      const y = 20 + r() * 20;
      const rr = 8 + r() * 14;
      wrap(800, x, (xx) => drawCircle(c, xx, y, rr, col));
    }
    c.strokeStyle = col;
    c.lineWidth = 1.6;
    for (let i = 0; i < 14; i++) {
      const x = r() * 800;
      const len = 40 + r() * 80;
      wrap(800, x, (xx) => {
        c.beginPath();
        c.moveTo(xx, 30);
        c.quadraticCurveTo(xx + 6, 30 + len / 2, xx, 30 + len);
        c.stroke();
        for (let k = 1; k < 5; k++) {
          c.beginPath();
          c.ellipse(xx + (k % 2 ? 3 : -3), 30 + (len * k) / 5, 4, 2, k % 2 ? 0.5 : -0.5, 0, Math.PI * 2);
          c.fillStyle = col;
          c.fill();
        }
      });
    }
  });

  return {
    back(ctx, v, t, beat) {
      const pulse = pulseOf(beat);
      sky(ctx, v, shade(pal.skyTop, -0.2), mix(pal.skyTop, pal.skyBottom, 0.5), shade(pal.skyBottom, 0.15));
      glow(ctx, W * 0.8, 150 + v.camY * 0.04, 260, '#fff6b0', 0.28);
      glow(ctx, W * 0.8, 150 + v.camY * 0.04, 70, '#fffad2', 0.5);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        beam(ctx, W * 0.8, 150 + v.camY * 0.04, Math.PI * 0.62 + i * 0.12 + Math.sin(t * 0.2 + i) * 0.02, 800, 0.025 + hash(i) * 0.02, '#f6ffc0', 0.08 + pulse * 0.02);
      }
      ctx.restore();
      drawStanding(ctx, far, v, 0.07, 140);
      band(ctx, v.groundY + v.camY - 260 + Math.sin(t * 0.2) * 10, 120, mist, 0.18);
      drawStanding(ctx, trees, v, 0.22, 30);
      band(ctx, v.groundY + v.camY - 120, 140, mist, 0.2);
      drawStanding(ctx, ferns, v, 0.45, -6);
      drawTiled(ctx, canopy, v.camX * 0.45, -14 + v.camY * 0.45);
      // fireflies
      specks(ctx, v, t, { count: 22, seed: 12, p: 0.35, vx: 6, vy: -6, color: '#d8ff6a', size: 1.4, glow: true, flicker: 3, top: 150 });
      specks(ctx, v, t, { count: 8, seed: 19, p: 0.35, vx: -6, vy: 4, color: pal.accent, size: 1.4, glow: true, flicker: 2.4, top: 200 });
      // falling leaves
      ctx.fillStyle = shade(pal.block, 0.25);
      for (let i = 0; i < 6; i++) {
        const x = mod(hash(i * 4.1) * W - v.camX * 0.5 + Math.sin(t * 1.5 + i) * 26, W + 40) - 20;
        const y = mod(hash(i * 8.3) * 700 + t * 36, 700);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(t * 2 + i) * 1.2);
        ctx.beginPath();
        ctx.ellipse(0, 0, 5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },
    front(ctx) {
      vignette(ctx, 0.45);
    },
  };
}

// ============================================================== 5: retro sunset

function synth(pal: Palette): Backdrop {
  const r = rng(55);
  const stars = layer(900, 300, (c) => paintStars(c, 900, 300, 120, r, '#ffe6ff'));
  const sun = layer(260, 260, (c) => {
    softBlob(c, 130, 130, 130, rgba(pal.far, 0.45));
    const g = c.createLinearGradient(0, 40, 0, 220);
    g.addColorStop(0, '#fff6a8');
    g.addColorStop(0.45, pal.accent);
    g.addColorStop(1, pal.line);
    drawCircle(c, 130, 130, 92, g);
    c.save();
    c.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 8; k++) {
      const y = 140 + k * 11;
      c.fillRect(0, y, 260, 1.5 + k * 1.1);
    }
    c.restore();
  });
  const mountCol = shade(pal.skyTop, 0.05);
  const peaks: [number, number][] = [];
  for (let x = -20; x < 920; x += 50 + r() * 70) peaks.push([x, 50 + r() * 130]);
  const mountains = layer(900, 200 + FOOT, (c) => {
    wrap(900, 0, (off) => {
      c.save();
      c.translate(off, 0);
      const g = c.createLinearGradient(0, 40, 0, 200);
      g.addColorStop(0, shade(mountCol, 0.15));
      g.addColorStop(1, shade(mountCol, -0.2));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-20, 200 + FOOT);
      for (const [x, h] of peaks) c.lineTo(x, 200 - h);
      c.lineTo(920, 200 + FOOT);
      c.closePath();
      c.fill();
      c.save();
      c.clip();
      // wireframe: contour lines and lines down from every peak
      c.strokeStyle = rgba(pal.line, 0.22);
      c.lineWidth = 1;
      for (let y = 200; y > 0; y -= 14) {
        c.beginPath();
        c.moveTo(-20, y);
        c.lineTo(920, y);
        c.stroke();
      }
      for (const [x, h] of peaks) {
        for (let k = -3; k <= 3; k++) {
          c.beginPath();
          c.moveTo(x, 200 - h);
          c.lineTo(x + k * 30, 200);
          c.stroke();
        }
      }
      c.restore();
      c.strokeStyle = rgba(pal.line, 0.9);
      c.lineWidth = 2;
      c.beginPath();
      peaks.forEach(([x, h], i) => (i === 0 ? c.moveTo(x, 200 - h) : c.lineTo(x, 200 - h)));
      c.stroke();
      c.restore();
    });
  });
  const cityCol = shade(pal.ground, 0.05);
  const skyline = layer(1000, 300 + FOOT, (c) => {
    // low retro city
    for (let x = 0; x < 1000; ) {
      const w = 26 + r() * 40;
      const h = 30 + r() * 80;
      const fx = x;
      wrap(1000, fx, (xx) => {
        c.fillStyle = cityCol;
        c.fillRect(xx, 300 - h, w, h + FOOT);
        c.fillStyle = rgba(pal.line, 0.45);
        c.fillRect(xx, 300 - h, w, 1.5);
        for (let yy = 300 - h + 8; yy < 296; yy += 9) {
          for (let wx = xx + 4; wx < xx + w - 5; wx += 7) {
            if (hash(wx * 1.7 + yy) < 0.25) {
              c.fillStyle = hash(wx + yy * 3) < 0.5 ? rgba(pal.accent, 0.8) : rgba('#7df9ff', 0.7);
              c.fillRect(wx, yy, 3, 3);
            }
          }
        }
      });
      x += w + 2 + r() * 16;
    }
    // palm trees in front of the city
    for (let i = 0; i < 6; i++) {
      const x = i * 170 + r() * 90;
      const h = 150 + r() * 110;
      const lean = (r() - 0.5) * 60;
      wrap(1000, x, (xx) => {
        const topX = xx + lean;
        const topY = 300 - h;
        c.fillStyle = cityCol;
        c.beginPath();
        c.moveTo(xx - 6, 300 + FOOT);
        c.quadraticCurveTo(xx + lean * 0.2 - 4, 300 - h * 0.5, topX - 2, topY);
        c.lineTo(topX + 2, topY);
        c.quadraticCurveTo(xx + lean * 0.2 + 4, 300 - h * 0.5, xx + 6, 300 + FOOT);
        c.fill();
        c.strokeStyle = rgba(pal.line, 0.5);
        c.lineWidth = 1;
        for (let k = 1; k < 12; k++) {
          const q = k / 12;
          const px = xx + (topX - xx) * q * q * 0.8 + lean * 0.2 * q;
          const py = 300 - h * q;
          c.beginPath();
          c.moveTo(px - 4, py);
          c.lineTo(px + 4, py + 2);
          c.stroke();
        }
        for (let f = 0; f < 7; f++) {
          const a = -Math.PI + (f / 6) * Math.PI + (f % 2 ? 0.15 : -0.1);
          const len = 50 + (f % 3) * 12;
          const ex = topX + Math.cos(a) * len;
          const ey = topY + Math.sin(a) * len * 0.45 + len * 0.35;
          c.fillStyle = cityCol;
          c.beginPath();
          c.moveTo(topX, topY);
          c.quadraticCurveTo((topX + ex) / 2, topY - 22 + Math.abs(Math.cos(a)) * 8, ex, ey);
          c.quadraticCurveTo((topX + ex) / 2, topY - 8, topX, topY + 4);
          c.fill();
        }
      });
    }
  });

  return {
    back(ctx, v, t, beat) {
      const pulse = pulseOf(beat);
      const horizon = v.groundY + v.camY * 0.3 - 150;
      sky(ctx, v, shade(pal.skyTop, -0.3), mix(pal.skyTop, pal.skyBottom, 0.55), pal.far);
      drawTiled(ctx, stars, v.camX * 0.02, -20 + v.camY * 0.03);
      // shooting star every few seconds
      const k = mod(t, 5.5) / 0.7;
      if (k < 1) {
        const x = 380 - k * 240;
        const y = 60 + k * 90;
        const g = ctx.createLinearGradient(x, y, x + 60, y - 22);
        g.addColorStop(0, 'rgba(255,255,255,0.9)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 60, y - 22);
        ctx.stroke();
      }
      glow(ctx, W / 2, horizon - 40, 260 + pulse * 30, pal.line, 0.25);
      const sunS = 1 + pulse * 0.03;
      drawSprite(ctx, sun, W / 2 - 130 * sunS, horizon - 210 - 130 * sunS + 130, 260 * sunS, 260 * sunS);
      drawStanding(ctx, mountains, v, 0.08, 150);
      // perspective grid plane between the mountains and the track
      const top = horizon;
      const bottom = v.groundY + v.camY;
      vgrad(ctx, 0, top, W, bottom - top, [
        [0, shade(pal.skyTop, -0.1)],
        [1, shade(pal.ground, 0.1)],
      ]);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(pal.line, 0.35 + pulse * 0.25);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const off = mod(v.camX * 0.7, 60);
      for (let i = -14; i <= 14; i++) {
        const xb = W / 2 + i * 60 - off;
        ctx.moveTo(W / 2 + (xb - W / 2) * 0.06, top);
        ctx.lineTo(xb, bottom);
      }
      for (let i = 0; i < 9; i++) {
        const q = i / 9;
        const y = top + (bottom - top) * q * q;
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
      }
      ctx.stroke();
      ctx.restore();
      band(ctx, top - 20, 40, pal.line, 0.5);
      drawStanding(ctx, skyline, v, 0.3, 44);
      band(ctx, v.groundY + v.camY - 70, 90, pal.line, 0.16);
      specks(ctx, v, t, { count: 12, seed: 5, p: 0.3, vx: -14, vy: -4, color: pal.accent, size: 1, glow: true, flicker: 3, bottom: horizon });
    },
    front(ctx, _v, t) {
      // faint scan lines for the retro look
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      const o = mod(t * 20, 4);
      for (let y = o; y < H; y += 4) ctx.fillRect(0, y, W, 1);
      vignette(ctx, 0.4);
    },
  };
}

// ============================================================== 6: volcano

function volcano(pal: Palette): Backdrop {
  const r = rng(66);
  const clouds = layer(900, 300, (c) => {
    // smoke banks: clusters of puffs, lit from below by the lava
    for (let i = 0; i < 16; i++) {
      const cx = r() * 900;
      const cy = 40 + r() * 190;
      const dark = mix(pal.skyTop, '#4a140b', 0.4 + r() * 0.4);
      const puffs: [number, number, number][] = [];
      for (let k = 0; k < 12; k++) puffs.push([(r() - 0.5) * 160, (r() - 0.5) * 18, 12 + r() * 22]);
      wrap(900, cx, (x) => {
        for (const [dx, dy, rad] of puffs) drawCircle(c, x + dx, cy + dy, rad, rgba(dark, 0.55));
        for (const [dx, dy, rad] of puffs) drawCircle(c, x + dx, cy + dy + rad * 0.5, rad * 0.6, rgba(pal.far, 0.05));
      });
    }
  });
  const rockCol = mix(pal.skyTop, pal.block, 0.6);
  const CX = 420;
  const conePath = (c: Ctx) => {
    c.beginPath();
    c.moveTo(CX - 330, 380 + FOOT);
    c.lineTo(CX - 330, 372);
    c.quadraticCurveTo(CX - 130, 330, CX - 52, 62);
    c.lineTo(CX - 30, 54);
    c.lineTo(CX - 8, 64);
    c.lineTo(CX + 16, 52);
    c.lineTo(CX + 48, 60);
    c.quadraticCurveTo(CX + 130, 330, CX + 340, 368);
    c.lineTo(CX + 340, 380 + FOOT);
    c.closePath();
  };
  const cone = layer(1100, 380 + FOOT, (c) => {
    // distant jagged range behind the volcano
    c.fillStyle = mix(rockCol, pal.skyBottom, 0.45);
    c.beginPath();
    c.moveTo(0, 380 + FOOT);
    for (let x = 0; x <= 1100; x += 22) c.lineTo(x, 300 - Math.abs(ridge(1100, x, [[3, 50, 0.4], [8, 22, 1.3], [17, 8, 0]])) - (hash(x) * 14));
    c.lineTo(1100, 380 + FOOT);
    c.closePath();
    c.fill();
    // small side cones
    for (const [x, w, h] of [
      [880, 150, 150],
      [60, 110, 105],
    ] as const) {
      c.fillStyle = shade(rockCol, -0.12);
      wrap(1100, x, (xx) => {
        c.beginPath();
        c.moveTo(xx - w, 380 + FOOT);
        c.lineTo(xx - w, 380);
        c.quadraticCurveTo(xx - w * 0.3, 360, xx - 10, 380 - h);
        c.lineTo(xx + 12, 380 - h + 4);
        c.quadraticCurveTo(xx + w * 0.3, 360, xx + w, 380);
        c.lineTo(xx + w, 380 + FOOT);
        c.fill();
      });
    }
    const g = c.createLinearGradient(0, 50, 0, 380);
    g.addColorStop(0, shade(rockCol, 0.12));
    g.addColorStop(1, shade(rockCol, -0.3));
    c.fillStyle = g;
    conePath(c);
    c.fill();
    // rock ridges running down the flanks
    c.save();
    conePath(c);
    c.clip();
    c.strokeStyle = 'rgba(0,0,0,0.3)';
    c.lineWidth = 2;
    for (let k = 0; k < 14; k++) {
      const x = CX - 45 + r() * 90;
      c.beginPath();
      c.moveTo(x, 70);
      c.quadraticCurveTo(x + (x - CX) * 2.2, 220, x + (x - CX) * 4.5 + (r() - 0.5) * 60, 380);
      c.stroke();
    }
    c.fillStyle = 'rgba(255,140,60,0.06)';
    for (let i = 0; i < 120; i++) c.fillRect(CX - 300 + r() * 600, 120 + r() * 260, 2, 1);
    c.restore();
  });
  const lava = layer(1100, 380, (c) => {
    conePath(c);
    c.clip();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (let k = 0; k < 5; k++) {
      const seed = r() * 100;
      const rr = rng(seed);
      let x = CX - 25 + k * 12;
      let y = 50;
      const pts: [number, number][] = [[x, y]];
      const end = 170 + rr() * 90;
      while (y < end) {
        y += 14 + rr() * 12;
        x += (x - CX) * 0.16 + (rr() - 0.5) * 18;
        pts.push([x, y]);
      }
      for (const [wdt, col] of [
        [9, rgba(pal.far, 0.35)],
        [4, rgba('#ffb03a', 0.9)],
        [1.5, 'rgba(255,240,180,0.95)'],
      ] as const) {
        c.strokeStyle = col;
        c.lineWidth = wdt * (1 - k * 0.08);
        c.beginPath();
        pts.forEach(([px, py], i) => (i === 0 ? c.moveTo(px, py) : c.lineTo(px, py)));
        c.stroke();
      }
    }
    softBlob(c, CX, 50, 70, rgba('#ffb03a', 0.6));
  });
  const cragCol = shade(pal.ground, 0.12);
  const outline: [number, number][] = [];
  const edge = (x: number) => 40 + Math.abs(ridge(900, x, [[3, 60, 0.7], [7, 30, 2]]));
  outline.push([0, 240 - edge(0)]);
  for (let x = 20; x < 880; ) {
    const h = edge(x) + r() * 40;
    outline.push([x, 240 - h]);
    x += 14 + r() * 22;
    outline.push([Math.min(880, x), 240 - h * (0.6 + r() * 0.3)]);
    x += 10 + r() * 16;
  }
  outline.push([900, 240 - edge(900)]);
  const cragPath = (c: Ctx) => {
    c.beginPath();
    c.moveTo(0, 240 + FOOT);
    for (const [x, y] of outline) c.lineTo(x, y);
    c.lineTo(900, 240 + FOOT);
    c.closePath();
  };
  const crags = layer(900, 240 + FOOT, (c) => {
    c.fillStyle = cragCol;
    cragPath(c);
    c.fill();
    c.strokeStyle = rgba(pal.line, 0.22);
    c.lineWidth = 1.2;
    c.beginPath();
    outline.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.03)';
    for (let i = 0; i < 80; i++) c.fillRect(r() * 900, 150 + r() * 90, 2 + r() * 8, 1);
  });
  const cracks = layer(900, 240, (c) => {
    c.save();
    cragPath(c);
    c.clip();
    c.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      let x = r() * 900;
      let y = 240;
      c.strokeStyle = rgba('#ff8a2a', 0.5);
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (r() - 0.5) * 18;
        y -= 8 + r() * 12;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    c.restore();
  });
  const shards = layer(700, 130 + FOOT, (c) => {
    const col = shade(pal.ground, 0.04);
    c.fillStyle = col;
    c.fillRect(0, 118, 700, 12 + FOOT);
    for (let i = 0; i < 22; i++) {
      const x = r() * 700;
      const h = 30 + r() * 80;
      const w = 10 + r() * 22;
      const lean = (r() - 0.5) * 30;
      wrap(700, x, (xx) => {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(xx - w, 130);
        c.lineTo(xx + lean, 130 - h);
        c.lineTo(xx + w, 130);
        c.fill();
        c.fillStyle = rgba(pal.line, 0.25);
        c.beginPath();
        c.moveTo(xx + lean, 130 - h);
        c.lineTo(xx + lean + 2, 130 - h + 6);
        c.lineTo(xx - w * 0.5, 130);
        c.lineTo(xx - w * 0.6, 130);
        c.fill();
      });
    }
  });

  return {
    back(ctx, v, t, beat) {
      const pulse = pulseOf(beat);
      const bar = Math.exp(-mod(beat, 4) * 1.5);
      sky(ctx, v, '#050000', pal.skyTop, pal.skyBottom);
      drawTiled(ctx, clouds, v.camX * 0.03 + t * 4, -10 + v.camY * 0.03);
      const coneY = v.groundY + v.camY * 0.06 - (cone.h - FOOT) - 110;
      const coneScroll = v.camX * 0.06;
      drawTiled(ctx, cone, coneScroll, coneY);
      // crater glow, lava streams and eruption on every bar
      const cx = mod(CX - coneScroll, 1100);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.6 + pulse * 0.4;
      drawTiled(ctx, lava, coneScroll, coneY);
      ctx.globalAlpha = 1;
      for (const x of [cx, cx - 1100]) {
        if (x < -300 || x > W + 300) continue;
        glow(ctx, x, coneY + 46, 120 + bar * 60, pal.far, 0.55);
        glow(ctx, x, coneY + 46, 40 + bar * 20, '#ffdc8c', 0.7);
        for (let i = 0; i < 12; i++) {
          const life = 1.6 + hash(i) * 0.8;
          const k = mod(t + hash(i * 3) * life, life) / life;
          const vx = (hash(i * 7) - 0.5) * 160;
          const vy = -180 - hash(i * 11) * 140;
          const px = x + vx * k * life;
          const py = coneY + 46 + vy * k * life + 200 * (k * life) * (k * life);
          const s = 3 * (1 - k) + 1;
          drawCircle(ctx, px, py, s, `rgba(255,${150 + Math.floor(80 * (1 - k))},60,${1 - k})`);
          if (i % 3 === 0) glow(ctx, px, py, s * 5, pal.far, 0.5 * (1 - k));
        }
        // smoke plume
        for (let i = 0; i < 6; i++) {
          const k = mod(t * 0.15 + i / 6, 1);
          drawCircle(ctx, x + Math.sin(k * 4 + i) * 20 + k * 60, coneY + 30 - k * 200, 20 + k * 50, `rgba(60,20,16,${0.25 * (1 - k)})`);
        }
      }
      ctx.restore();
      band(ctx, v.groundY + v.camY - 260, 200, pal.far, 0.15);
      drawStanding(ctx, crags, v, 0.22, 40);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5 + pulse * 0.5;
      drawTiled(ctx, cracks, v.camX * 0.22, v.groundY + v.camY * 0.22 - (crags.h - FOOT) - 40);
      ctx.restore();
      // lava glow from below
      vgrad(ctx, 0, v.groundY + v.camY - 150, W, 150, [
        [0, rgba(pal.far, 0)],
        [1, rgba(pal.far, 1)],
      ], 0.35 + pulse * 0.1);
      drawStanding(ctx, shards, v, 0.45, -8);
      specks(ctx, v, t, { count: 30, seed: 9, p: 0.4, vx: -8, vy: -40, color: '#ff9a3a', size: 1.3, glow: true, flicker: 6 });
      specks(ctx, v, t, { count: 14, seed: 13, p: 0.25, vx: -6, vy: 18, color: '#a89a94', size: 1, top: 0 });
    },
    front(ctx, v, t) {
      specks(ctx, v, t, { count: 6, seed: 91, p: 1.3, vx: -20, vy: -50, color: '#ffb35a', size: 2, glow: true, flicker: 5 });
      vignette(ctx, 0.5);
    },
  };
}

// ============================================================== helpers for the newer sceneries

/** Like mix(), but returns #rrggbb, so the result can go into rgba(), glow() and beam(). */
function hexMix(a: string, b: string, t: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const k = Math.max(0, Math.min(1, t));
  return `#${A.map((n, i) => Math.round(n + (B[i] - n) * k).toString(16).padStart(2, '0')).join('')}`;
}

/** Calls fn with the on-screen x of a point in a tiled layer (width w >= screen width, parallax p). */
function eachCopy(v: View, p: number, w: number, tx: number, margin: number, fn: (x: number) => void): void {
  const x = tileX(v, p, w, tx);
  if (x < W + margin) fn(x);
  if (x - w > -margin) fn(x - w);
}

/** Screen y of the foot line of a standing layer (see drawStanding). */
function footY(v: View, p: number, lift: number): number {
  return v.groundY + v.camY * p - lift;
}

interface Facets {
  lit: string;
  body: string;
  dark: string;
  edge: string;
}

/** A pointed crystal standing at (x, y): three facets (lit, body, shade) that meet in a sharp tip. */
function crystal(c: Ctx, x: number, y: number, h: number, w: number, lean: number, f: Facets): void {
  c.save();
  c.translate(x, y);
  c.rotate(lean);
  const xs = [-w / 2, -w * 0.12, w * 0.24, w / 2];
  const shoulder = (ex: number) => -h + w * 0.75 + Math.abs(ex) * 0.5;
  [f.lit, f.body, f.dark].forEach((col, i) => {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(xs[i], w * 0.2);
    c.lineTo(xs[i], shoulder(xs[i]));
    c.lineTo(0, -h);
    c.lineTo(xs[i + 1], shoulder(xs[i + 1]));
    c.lineTo(xs[i + 1], w * 0.2);
    c.closePath();
    c.fill();
  });
  c.strokeStyle = f.edge;
  c.lineWidth = 1;
  c.beginPath();
  for (const ex of [xs[1], xs[2]]) {
    c.moveTo(ex, 0);
    c.lineTo(ex, shoulder(ex));
    c.lineTo(0, -h);
  }
  c.stroke();
  c.restore();
}

/** A soft flame (teardrop) standing at (x, y). */
function teardrop(ctx: Ctx, x: number, y: number, w: number, h: number, tipX: number): void {
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x - w, y - h * 0.55, x + tipX, y - h);
  ctx.quadraticCurveTo(x + w, y - h * 0.55, x + w, y);
  ctx.quadraticCurveTo(x, y + w * 0.9, x - w, y);
  ctx.fill();
}

/** Cross-shaped sparkle. */
function sparkle(ctx: Ctx, x: number, y: number, size: number, color: string, a: number): void {
  if (a <= 0.02) return;
  ctx.fillStyle = rgba(color, a);
  ctx.fillRect(x - size, y - 0.6, size * 2, 1.2);
  ctx.fillRect(x - 0.6, y - size, 1.2, size * 2);
  ctx.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
}

// ============================================================== 7: crystal cave / aurora ice field

interface Shard {
  x: number;
  h: number;
  w: number;
  lean: number;
  main: boolean;
}

function ice(pal: Palette): Backdrop {
  const r = rng(77);
  // a greenish far colour turns the crystal cave into an open ice field under the aurora
  const [, fg, fb] = hexToRgb(pal.far);
  const open = fg > fb;
  const snow = hexMix(pal.far, '#ffffff', 0.75);
  const stars = layer(900, 420, (c) => {
    softBlob(c, 300, 120, 200, rgba(pal.far, 0.07));
    softBlob(c, 700, 200, 160, rgba(pal.accent, 0.06));
    paintStars(c, 900, 420, open ? 240 : 150, r, '#e6fbff');
  });

  // aurora: vertical rays along two waving ribbons, bright lower edge (far) fading up into accent
  const AW = 900;
  const AH = 330;
  const aurora = layer(AW, AH, (c) => {
    for (const rb of [
      { base: 230, amp: 46, len: 160, ph: 0.4, a: 1 },
      { base: 160, amp: 30, len: 110, ph: 2.2, a: 0.55 },
    ]) {
      for (let x = 0; x < AW; x += 3) {
        const y = rb.base + ridge(AW, x, [[1, rb.amp, rb.ph], [3, rb.amp * 0.45, rb.ph * 2], [7, 7, 1]]);
        const len = rb.len * (0.7 + 0.3 * Math.sin((x / AW) * Math.PI * 10 + rb.ph));
        const k = rb.a * (0.3 + 0.7 * (0.5 + 0.5 * Math.sin((x / AW) * Math.PI * 8 + rb.ph))) * (0.55 + 0.45 * hash(Math.floor(x / 3) * 1.7 + rb.ph));
        const g = c.createLinearGradient(0, y - len, 0, y + 12);
        g.addColorStop(0, rgba(pal.accent, 0));
        g.addColorStop(0.45, rgba(pal.accent, 0.26 * k));
        g.addColorStop(0.82, rgba(pal.far, 0.5 * k));
        g.addColorStop(0.92, rgba(hexMix(pal.far, '#ffffff', 0.45), 0.7 * k));
        g.addColorStop(1, rgba(pal.far, 0));
        c.fillStyle = g;
        c.fillRect(x, y - len, 3, len + 12);
      }
    }
  });

  // far: jagged glacier peaks with lit faces
  const farCol = hexMix(pal.skyBottom, pal.skyTop, 0.55);
  const pts: [number, number][] = [];
  for (let x = -30, up = true; x < 960; up = !up) {
    pts.push([x, 230 - (up ? 80 + r() * 95 : 30 + r() * 45)]);
    x += 24 + r() * 46;
  }
  const far = layer(900, 230 + FOOT, (c) => {
    wrap(900, 0, (off) => {
      c.save();
      c.translate(off, 0);
      c.fillStyle = farCol;
      c.beginPath();
      c.moveTo(pts[0][0], 230 + FOOT);
      for (const [x, y] of pts) c.lineTo(x, y);
      c.lineTo(pts[pts.length - 1][0], 230 + FOOT);
      c.closePath();
      c.fill();
      c.fillStyle = rgba(pal.far, 0.13);
      for (let i = 1; i < pts.length - 1; i++) {
        const [x, y] = pts[i];
        const [px, py] = pts[i - 1];
        const [nx] = pts[i + 1];
        if (y >= py) continue;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(px, py);
        c.lineTo(px + (x - px) * 0.6, 230);
        c.lineTo(x + (nx - x) * 0.2, 230);
        c.closePath();
        c.fill();
        // snow cap
        c.fillStyle = rgba(snow, 0.22);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - 14, y + 20);
        c.lineTo(x - 4, y + 15);
        c.lineTo(x + 3, y + 24);
        c.lineTo(x + 12, y + 17);
        c.closePath();
        c.fill();
        c.fillStyle = rgba(pal.far, 0.13);
      }
      c.strokeStyle = rgba(pal.far, 0.35);
      c.lineWidth = 1.2;
      c.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
      c.stroke();
      c.restore();
    });
    const haze = c.createLinearGradient(0, 90, 0, 230);
    haze.addColorStop(0, rgba(pal.far, 0));
    haze.addColorStop(1, rgba(pal.far, 0.2));
    c.fillStyle = haze;
    c.fillRect(0, 90, 900, 140);
    c.fillStyle = rgba(pal.far, 0.2);
    c.fillRect(0, 230, 900, FOOT);
  });

  // mid: crystal clusters, an ice arch and a frozen waterfall; their glow lives in midLights
  const MW = 1000;
  const MH = 330;
  const ic: Facets = {
    lit: hexMix(pal.block, pal.far, 0.5),
    body: hexMix(pal.block, pal.far, 0.2),
    dark: hexMix(pal.block, pal.skyTop, 0.45),
    edge: rgba(pal.line, 0.5),
  };
  const shards: Shard[] = [];
  for (const [cx, big] of [
    [40, 190],
    [175, 110],
    [290, 240],
    [640, 150],
    [730, 100],
    [955, 150],
  ] as const) {
    const n = 3 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const h = k === 0 ? big : big * (0.28 + r() * 0.45);
      shards.push({ x: cx + (k === 0 ? 0 : (r() - 0.5) * 60), h, w: 10 + h * 0.15, lean: k === 0 ? (r() - 0.5) * 0.2 : (r() - 0.5) * 1.2, main: k === 0 });
    }
  }
  shards.sort((a, b) => b.h - a.h);
  const tips = shards.filter((s) => s.main || s.h > 70).map((s) => [s.x + Math.sin(s.lean) * s.h, MH - 4 - Math.cos(s.lean) * s.h] as const);
  const ARCH = { x: 470, rx: 92, ry: 190 };
  const FALL = { x: 845, top: 70, w: 54 };
  const mid = layer(MW, MH + FOOT, (c) => {
    // cliff with the frozen waterfall
    c.fillStyle = ic.dark;
    c.beginPath();
    c.moveTo(FALL.x - 80, MH + FOOT);
    c.lineTo(FALL.x - 74, FALL.top + 40);
    c.lineTo(FALL.x - 50, FALL.top + 6);
    c.lineTo(FALL.x - 20, FALL.top - 8);
    c.lineTo(FALL.x + 30, FALL.top + 2);
    c.lineTo(FALL.x + 62, FALL.top - 14);
    c.lineTo(FALL.x + 88, FALL.top + 30);
    c.lineTo(FALL.x + 96, MH + FOOT);
    c.closePath();
    c.fill();
    const fg2 = c.createLinearGradient(0, FALL.top, 0, MH);
    fg2.addColorStop(0, hexMix(pal.far, pal.block, 0.35));
    fg2.addColorStop(1, hexMix(pal.far, pal.block, 0.65));
    c.fillStyle = fg2;
    c.beginPath();
    c.moveTo(FALL.x - FALL.w / 2, FALL.top);
    c.lineTo(FALL.x + FALL.w / 2, FALL.top + 2);
    c.quadraticCurveTo(FALL.x + FALL.w / 2 + 6, MH - 60, FALL.x + FALL.w / 2 + 26, MH);
    c.lineTo(FALL.x - FALL.w / 2 - 24, MH);
    c.quadraticCurveTo(FALL.x - FALL.w / 2 - 6, MH - 60, FALL.x - FALL.w / 2, FALL.top);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.16)';
    c.lineWidth = 1.5;
    for (let k = 0; k < 8; k++) {
      const x0 = FALL.x - FALL.w / 2 + 5 + k * ((FALL.w - 10) / 7);
      c.beginPath();
      c.moveTo(x0, FALL.top + 4);
      c.quadraticCurveTo(x0 + Math.sin(k * 2) * 4, MH - 80, x0 + (x0 - FALL.x) * 0.8, MH);
      c.stroke();
    }
    // ice arch
    c.strokeStyle = ic.body;
    c.lineWidth = 26;
    c.beginPath();
    c.ellipse(ARCH.x, MH, ARCH.rx, ARCH.ry, 0, Math.PI, 0);
    c.stroke();
    c.strokeStyle = ic.lit;
    c.lineWidth = 6;
    c.beginPath();
    c.ellipse(ARCH.x, MH, ARCH.rx + 10, ARCH.ry + 10, 0, Math.PI, Math.PI * 1.45);
    c.stroke();
    c.fillStyle = ic.body;
    for (let k = 0; k < 11; k++) {
      const a = Math.PI + 0.2 + (k / 10) * (Math.PI - 0.4);
      const x = ARCH.x + Math.cos(a) * (ARCH.rx - 12);
      const y = MH + Math.sin(a) * (ARCH.ry - 12);
      const len = 10 + hash(k * 3.7) * 30;
      c.beginPath();
      c.moveTo(x - 4, y - 2);
      c.lineTo(x + 4, y - 2);
      c.lineTo(x, y + len);
      c.closePath();
      c.fill();
    }
    // crystals
    for (const s of shards) wrap(MW, s.x, (x) => crystal(c, x, MH - 4, s.h, s.w, s.lean, ic));
    // snow mound along the foot
    c.fillStyle = ic.dark;
    for (let x = 0; x < MW; x += 2) {
      const h = 22 + ridge(MW, x, [[4, 8, 0.5], [9, 5, 2], [23, 2, 0]]);
      c.fillRect(x, MH - h, 2, h + FOOT);
    }
    c.fillStyle = rgba(snow, 0.3);
    for (let x = 0; x < MW; x += 2) {
      const h = 22 + ridge(MW, x, [[4, 8, 0.5], [9, 5, 2], [23, 2, 0]]);
      c.fillRect(x, MH - h, 2, 1.5);
    }
  });
  const midLights = layer(MW, MH, (c) => {
    for (const s of shards) {
      if (s.h < 40) continue;
      wrap(MW, s.x, (x) => {
        c.save();
        c.translate(x, MH - 4);
        c.rotate(s.lean);
        softBlob(c, 0, -s.h * 0.35, s.w * 1.6, rgba(pal.far, 0.2));
        if (s.h < 75) {
          c.restore();
          return;
        }
        c.strokeStyle = rgba(hexMix(pal.far, '#ffffff', 0.3), 0.38);
        c.lineWidth = Math.max(1, s.w * 0.07);
        c.beginPath();
        c.moveTo(-s.w * 0.12, -4);
        c.lineTo(-s.w * 0.12, -s.h + s.w * 0.81);
        c.lineTo(0, -s.h);
        c.stroke();
        c.restore();
      });
    }
    softBlob(c, FALL.x, MH - 40, 80, rgba(pal.far, 0.25));
    c.strokeStyle = rgba(pal.far, 0.35);
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(ARCH.x, MH, ARCH.rx - 12, ARCH.ry - 12, 0, Math.PI, 0);
    c.stroke();
  });

  // near: snow drift with small crystal shards
  const nf: Facets = {
    lit: hexMix(pal.ground, pal.far, 0.32),
    body: hexMix(pal.ground, pal.block, 0.7),
    dark: hexMix(pal.ground, pal.skyTop, 0.3),
    edge: rgba(pal.line, 0.3),
  };
  const near = layer(700, 100 + FOOT, (c) => {
    for (let i = 0; i < 16; i++) {
      const x = r() * 700;
      const h = 12 + r() * r() * 60;
      const lean = (r() - 0.5) * 1.1;
      wrap(700, x, (xx) => crystal(c, xx, 92, h, 5 + h * 0.2, lean, nf));
    }
    const col = hexMix(pal.ground, pal.block, 0.45);
    for (let x = 0; x < 700; x += 2) {
      const h = 16 + ridge(700, x, [[3, 8, 1], [7, 4, 0], [15, 2, 2]]);
      c.fillStyle = col;
      c.fillRect(x, 100 - h, 2, h + FOOT);
      c.fillStyle = rgba(snow, 0.28);
      c.fillRect(x, 100 - h, 2, 1.5);
    }
  });

  // cave ceiling with icicles (only in the cave version)
  const canopy = layer(800, 190, (c) => {
    const col = hexMix(pal.ground, pal.skyTop, 0.3);
    c.fillStyle = col;
    for (let x = 0; x < 800; x += 4) c.fillRect(x, 0, 4, 18 + ridge(800, x, [[3, 9, 0.4], [8, 5, 1.2], [17, 3, 0]]));
    for (let i = 0; i < 70; i++) {
      const x = r() * 800;
      const len = 8 + r() * r() * 150;
      const w = 3 + len * 0.07;
      const tip = (r() - 0.5) * 4;
      wrap(800, x, (xx) => {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(xx - w, 12);
        c.lineTo(xx + w, 12);
        c.lineTo(xx + tip, 12 + len);
        c.closePath();
        c.fill();
        c.fillStyle = rgba(pal.far, 0.2);
        c.beginPath();
        c.moveTo(xx - w, 14);
        c.lineTo(xx - w * 0.4, 14);
        c.lineTo(xx + tip, 12 + len);
        c.closePath();
        c.fill();
      });
    }
    for (let i = 0; i < 6; i++) {
      const x = r() * 800;
      const h = 40 + r() * 50;
      const lean = Math.PI + (r() - 0.5) * 0.6;
      wrap(800, x, (xx) => crystal(c, xx, 14, h, 9 + h * 0.15, lean, nf));
    }
  });

  return {
    back(ctx, v, t, beat) {
      const pulse = pulseOf(beat);
      sky(ctx, v, shade(pal.skyTop, -0.4), pal.skyTop, pal.skyBottom);
      drawTiled(ctx, stars, v.camX * 0.02, -40 + v.camY * 0.03);
      // aurora: two copies drifting apart, the second one slowly stretching
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const ay = -60 + v.camY * 0.05;
      const strength = (open ? 0.95 : 0.5) + pulse * 0.12;
      ctx.globalAlpha = strength;
      drawTiled(ctx, aurora, v.camX * 0.02 + t * 7, ay);
      ctx.globalAlpha = strength * 0.5;
      const st = 1 + Math.sin(t * 0.4) * 0.12;
      for (let x = -mod(v.camX * 0.03 - t * 4 + 450, AW); x < W; x += AW) drawSprite(ctx, aurora, x, ay - 70 - (st - 1) * AH, AW, AH * st);
      ctx.restore();
      if (!open) {
        // pale light falling through cracks in the cave roof
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) {
          const x = tileX(v, 0.1, 900, 120 + i * 300) - 200;
          beam(ctx, x, -30 + v.camY * 0.1, Math.PI / 2 - 0.18 + Math.sin(t * 0.25 + i) * 0.03, 720, 0.06, pal.far, 0.07 + pulse * 0.03);
        }
        ctx.restore();
      }
      drawStanding(ctx, far, v, 0.06, 150);
      band(ctx, v.groundY + v.camY - 240, 140, pal.far, 0.1);
      drawStanding(ctx, mid, v, 0.2, 32);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5 + pulse * 0.5;
      const midTop = footY(v, 0.2, 32) - MH;
      drawTiled(ctx, midLights, v.camX * 0.2, midTop);
      ctx.restore();
      // crystal tips sparkle on the beat
      const b = Math.floor(beat);
      tips.forEach(([tx, ty], i) => {
        const on = hash(b * 7.3 + i * 1.9) < 0.35 ? pulse : 0;
        const idle = 0.25 + 0.25 * Math.sin(t * 2.3 + i * 1.7);
        eachCopy(v, 0.2, MW, tx, 20, (x) => {
          if (on > 0.05) glow(ctx, x, midTop + ty, 16, pal.far, on * 0.7);
          sparkle(ctx, x, midTop + ty, 3 + on * 9, '#ffffff', Math.max(idle * 0.5, on));
        });
      });
      band(ctx, v.groundY + v.camY - 110, 130, pal.far, 0.13);
      drawStanding(ctx, near, v, 0.45, -8);
      if (!open) drawTiled(ctx, canopy, v.camX * 0.45, -16 + v.camY * 0.45);
      // snow
      specks(ctx, v, t, { count: 22, seed: 17, p: 0.25, vx: -10, vy: 24, color: snow, size: 1, top: 0 });
      specks(ctx, v, t, { count: 10, seed: 23, p: 0.5, vx: -16, vy: 42, color: '#ffffff', size: 1.7, top: 0 });
      specks(ctx, v, t, { count: 10, seed: 27, p: 0.3, vx: 3, vy: -4, color: pal.accent, size: 1, glow: true, flicker: 2.5 });
    },
    front(ctx, v, t) {
      specks(ctx, v, t, { count: 5, seed: 29, p: 1.3, vx: -24, vy: 60, color: '#f4fcff', size: 2.4, top: 0 });
      vignette(ctx, 0.45);
    },
  };
}

// ============================================================== 8: drum temple in the desert

function temple(pal: Palette): Backdrop {
  const r = rng(88);
  const dusk = hexMix(pal.skyTop, '#24103c', 0.4);
  const stars = layer(900, 240, (c) => paintStars(c, 900, 240, 60, r, '#fff4e0'));
  const sun = layer(220, 220, (c) => {
    softBlob(c, 110, 110, 110, rgba(pal.far, 0.5));
    const g = c.createRadialGradient(100, 96, 8, 110, 110, 64);
    g.addColorStop(0, '#fffbe6');
    g.addColorStop(0.6, hexMix(pal.far, '#ffffff', 0.4));
    g.addColorStop(1, pal.far);
    drawCircle(c, 110, 110, 60, g);
    c.fillStyle = rgba(pal.skyBottom, 0.6);
    for (let k = 0; k < 4; k++) {
      const y = 124 + k * 11;
      const half = Math.sqrt(Math.max(0, 60 * 60 - (y - 110) * (y - 110)));
      c.fillRect(110 - half - 14 + k * 6, y, half * 2 + 20, 2 + k * 0.9);
    }
  });

  // far: dunes with sunlit crests and two small pyramids
  const duneBack = hexMix(pal.skyBottom, pal.skyTop, 0.35);
  const duneFront = hexMix(pal.skyBottom, pal.skyTop, 0.55);
  const dunes = layer(900, 180 + FOOT, (c) => {
    c.fillStyle = hexMix(pal.skyBottom, pal.skyTop, 0.22);
    for (const [x, s] of [
      [150, 60],
      [225, 38],
      [640, 50],
    ] as const) {
      wrap(900, x, (xx) => {
        c.beginPath();
        c.moveTo(xx - s, 110);
        c.lineTo(xx, 110 - s * 0.9);
        c.lineTo(xx + s, 110);
        c.fill();
      });
    }
    const rows: [string, number, [number, number, number][]][] = [
      [duneBack, 100, [[2, 26, 0.5], [5, 12, 1.4], [11, 4, 0.2]]],
      [duneFront, 55, [[3, 20, 2.1], [7, 9, 0.3], [13, 3, 1]]],
    ];
    for (const [col, base, waves] of rows) {
      for (let x = 0; x < 900; x += 2) {
        const y = 180 - base - ridge(900, x, waves);
        const slope = 180 - base - ridge(900, x + 2, waves) - y;
        c.fillStyle = col;
        c.fillRect(x, y, 2, 180 + FOOT - y);
        c.fillStyle = slope > 0 ? 'rgba(0,0,0,0.1)' : rgba(pal.far, 0.07);
        c.fillRect(x, y, 2, 24);
        c.fillStyle = rgba(pal.far, slope > 0 ? 0.18 : 0.42);
        c.fillRect(x, y, 2, 1.3);
      }
    }
  });

  // the temple: stepped pyramid, shrine with a huge gong, drums on the terraces, banners
  const TW = 1200;
  const TH = 400;
  const CX = 600;
  const STEP = 28;
  const STEPS = 8;
  const tier = (k: number) => ({ w: 560 - k * 58, y: TH - (k + 1) * STEP });
  const TOP = TH - STEPS * STEP;
  const GONG = { x: CX, y: TOP - 40, r: 25 };
  const drums = [-1, 1].map((side) => ({ x: CX + side * 190, y: tier(1).y, r: 24 }));
  const torches: [number, number][] = [];
  for (const k of [1, 4]) for (const side of [-1, 1]) torches.push([CX + side * (tier(k).w / 2 - 12), tier(k).y]);
  for (const side of [-1, 1]) torches.push([CX + side * 92, TOP]);
  const stone = hexMix(pal.skyTop, pal.block, 0.42);
  const cloth = hexMix(pal.block, pal.accent, 0.45);
  const temple = layer(TW, TH + FOOT, (c) => {
    // obelisks beside the temple
    for (const side of [-1, 1]) {
      const ox = CX + side * 340;
      c.fillStyle = stone;
      c.beginPath();
      c.moveTo(ox - 13, TH + FOOT);
      c.lineTo(ox - 10, TH - 170);
      c.lineTo(ox, TH - 188);
      c.lineTo(ox + 10, TH - 170);
      c.lineTo(ox + 13, TH + FOOT);
      c.fill();
      c.fillStyle = rgba(pal.far, 0.3);
      c.fillRect(ox - 10, TH - 170, 1.5, 170);
      c.fillStyle = rgba(pal.line, 0.18);
      for (let y = TH - 150; y < TH - 20; y += 18) c.fillRect(ox - 4, y, 8, 3);
    }
    // terraces
    for (let k = 0; k < STEPS; k++) {
      const { w, y } = tier(k);
      c.fillStyle = k % 2 ? shade(stone, 0.04) : stone;
      c.fillRect(CX - w / 2, y, w, STEP + (k === 0 ? FOOT : 0));
      c.fillStyle = rgba(pal.far, 0.35);
      c.fillRect(CX - w / 2, y, w, 1.5);
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.fillRect(CX - w / 2, y + STEP - 5, w, 5);
      // carved glyph row
      c.fillStyle = rgba(pal.line, 0.12);
      c.strokeStyle = rgba(pal.line, 0.12);
      c.lineWidth = 1.5;
      for (let x = CX - w / 2 + 12; x < CX + w / 2 - 14; x += 24) {
        if (Math.abs(x - CX) < 44) continue;
        const gy = y + 13;
        const kind = Math.floor(hash(x * 0.37 + k * 11) * 4);
        c.beginPath();
        if (kind === 0) c.arc(x + 4, gy, 4, 0, Math.PI * 1.6);
        else if (kind === 1) {
          c.moveTo(x, gy + 3);
          c.lineTo(x + 3, gy - 3);
          c.lineTo(x + 5, gy + 3);
          c.lineTo(x + 8, gy - 3);
        } else if (kind === 2) {
          c.ellipse(x + 4, gy, 5, 2.6, 0, 0, Math.PI * 2);
          c.fillRect(x + 3, gy - 1, 2, 2);
        } else {
          c.moveTo(x + 4, gy - 5);
          c.lineTo(x + 4, gy + 5);
          c.moveTo(x, gy - 2);
          c.lineTo(x + 8, gy - 2);
        }
        c.stroke();
      }
    }
    // stairs in the middle
    c.fillStyle = shade(stone, 0.08);
    c.fillRect(CX - 32, TOP, 64, TH - TOP + FOOT);
    c.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = TOP + 6; y < TH; y += 7) c.fillRect(CX - 32, y, 64, 2);
    c.fillStyle = stone;
    c.fillRect(CX - 38, TOP, 6, TH - TOP);
    c.fillRect(CX + 32, TOP, 6, TH - TOP);
    // shrine
    c.fillStyle = stone;
    c.fillRect(CX - 70, TOP - 84, 140, 84);
    c.fillRect(CX - 82, TOP - 96, 164, 14);
    c.fillRect(CX - 62, TOP - 106, 124, 10);
    c.fillRect(CX - 40, TOP - 114, 80, 8);
    c.fillStyle = rgba(pal.far, 0.35);
    c.fillRect(CX - 82, TOP - 96, 164, 1.5);
    c.fillRect(CX - 62, TOP - 106, 124, 1.5);
    c.fillStyle = hexMix(pal.skyTop, '#000000', 0.45);
    c.fillRect(CX - 36, TOP - 72, 72, 72);
    // gong frame and gong
    c.fillStyle = stone;
    c.fillRect(CX - 33, TOP - 72, 4, 72);
    c.fillRect(CX + 29, TOP - 72, 4, 72);
    c.fillRect(CX - 33, TOP - 72, 66, 4);
    c.strokeStyle = rgba(pal.line, 0.5);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(GONG.x - 10, TOP - 68);
    c.lineTo(GONG.x - 8, GONG.y - GONG.r + 2);
    c.moveTo(GONG.x + 10, TOP - 68);
    c.lineTo(GONG.x + 8, GONG.y - GONG.r + 2);
    c.stroke();
    const gg = c.createRadialGradient(GONG.x - 6, GONG.y - 6, 2, GONG.x, GONG.y, GONG.r);
    gg.addColorStop(0, hexMix(pal.line, '#ffffff', 0.4));
    gg.addColorStop(0.5, hexMix(pal.far, pal.block, 0.2));
    gg.addColorStop(1, hexMix(pal.far, pal.block, 0.6));
    drawCircle(c, GONG.x, GONG.y, GONG.r, gg);
    c.strokeStyle = 'rgba(0,0,0,0.25)';
    for (const rr of [GONG.r * 0.35, GONG.r * 0.7]) {
      c.beginPath();
      c.arc(GONG.x, GONG.y, rr, 0, Math.PI * 2);
      c.stroke();
    }
    drawCircle(c, GONG.x, GONG.y, 5, hexMix(pal.far, pal.block, 0.5));
    // banners hanging from the shrine roof
    for (const side of [-1, 1]) {
      const bx = CX + side * 60 - 8;
      c.fillStyle = cloth;
      c.beginPath();
      c.moveTo(bx, TOP - 82);
      c.lineTo(bx + 16, TOP - 82);
      c.lineTo(bx + 16, TOP + 30);
      c.lineTo(bx + 8, TOP + 20);
      c.lineTo(bx, TOP + 30);
      c.closePath();
      c.fill();
      c.fillStyle = rgba(pal.line, 0.45);
      c.fillRect(bx + 2, TOP - 78, 12, 1.5);
      for (let y = TOP - 66; y < TOP + 10; y += 18) {
        c.fillRect(bx + 5, y, 6, 2);
        c.fillRect(bx + 7, y - 3, 2, 8);
      }
    }
    // long banners on the lowest terrace
    for (const side of [-1, 1]) {
      const bx = CX + side * 120 - 7;
      c.fillStyle = cloth;
      c.fillRect(bx, tier(2).y + 4, 14, 58);
      c.fillStyle = rgba(pal.line, 0.35);
      c.fillRect(bx + 3, tier(2).y + 14, 8, 2);
      c.fillRect(bx + 3, tier(2).y + 30, 8, 2);
    }
    // drums
    for (const d of drums) {
      // barrel with a slight bulge, two rims and zigzag lacing
      const top = d.y - 44;
      c.fillStyle = hexMix(pal.block, pal.skyTop, 0.2);
      c.beginPath();
      c.moveTo(d.x - d.r, top);
      c.quadraticCurveTo(d.x - d.r - 6, top + 22, d.x - d.r + 3, d.y);
      c.lineTo(d.x + d.r - 3, d.y);
      c.quadraticCurveTo(d.x + d.r + 6, top + 22, d.x + d.r, top);
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.fillRect(d.x + d.r * 0.3, top + 4, d.r * 0.6, 38);
      c.fillStyle = rgba(pal.far, 0.18);
      c.fillRect(d.x - d.r + 2, top + 4, 3, 38);
      c.fillStyle = hexMix(pal.line, pal.block, 0.5);
      c.fillRect(d.x - d.r - 1, top + 2, d.r * 2 + 2, 4);
      c.fillRect(d.x - d.r + 2, d.y - 6, d.r * 2 - 4, 4);
      c.strokeStyle = rgba(pal.line, 0.45);
      c.lineWidth = 1.2;
      c.beginPath();
      for (let k = 0; k < 6; k++) {
        const x0 = d.x - d.r + 3 + (k / 6) * (d.r * 2 - 6);
        const x1 = x0 + (d.r * 2 - 6) / 12;
        c.moveTo(x0, top + 6);
        c.lineTo(x1, d.y - 6);
        c.lineTo(x0 + (d.r * 2 - 6) / 6, top + 6);
      }
      c.stroke();
      c.beginPath();
      c.ellipse(d.x, top + 1, d.r + 1, 7, 0, 0, Math.PI * 2);
      c.fillStyle = hexMix(pal.far, pal.block, 0.3);
      c.fill();
      c.strokeStyle = hexMix(pal.line, pal.block, 0.4);
      c.lineWidth = 2;
      c.stroke();
    }
    // torch poles
    c.fillStyle = hexMix(pal.skyTop, '#000000', 0.3);
    for (const [x, y] of torches) {
      c.fillRect(x - 1.5, y - 16, 3, 16);
      c.fillRect(x - 5, y - 19, 10, 4);
    }
  });
  const templeLights = layer(TW, TH, (c) => {
    softBlob(c, GONG.x, GONG.y, 60, rgba(pal.far, 0.45));
    c.strokeStyle = rgba(hexMix(pal.line, '#ffffff', 0.4), 0.7);
    c.lineWidth = 2;
    c.beginPath();
    c.arc(GONG.x, GONG.y, GONG.r - 1, 0, Math.PI * 2);
    c.stroke();
    for (const d of drums) {
      c.beginPath();
      c.ellipse(d.x, d.y - 43, d.r - 3, 4.5, 0, 0, Math.PI * 2);
      c.fillStyle = rgba(pal.line, 0.45);
      c.fill();
    }
  });

  // mid: ruined colonnade with braziers
  const MW = 1000;
  const MH = 240;
  const colCol = hexMix(pal.ground, pal.block, 0.55);
  const braziers: [number, number][] = [];
  const pillars: { x: number; h: number; broken: boolean }[] = [];
  for (let x = 30; x < MW - 30; ) {
    const broken = r() < 0.35;
    pillars.push({ x, h: broken ? 50 + r() * 70 : 130 + r() * 50, broken });
    x += 70 + r() * 90;
  }
  const colonnade = layer(MW, MH + FOOT, (c) => {
    pillars.forEach((p, i) => {
      wrap(MW, p.x, (x) => {
        const top = MH - p.h;
        c.fillStyle = colCol;
        c.fillRect(x - 19, MH - 12, 38, 12 + FOOT);
        c.fillRect(x - 13, top, 26, p.h);
        if (p.broken) {
          c.beginPath();
          c.moveTo(x - 13, top);
          c.lineTo(x - 6, top - 8);
          c.lineTo(x + 2, top - 3);
          c.lineTo(x + 8, top - 12);
          c.lineTo(x + 13, top);
          c.fill();
        } else {
          c.fillRect(x - 19, top - 10, 38, 10);
          c.fillRect(x - 15, top - 14, 30, 4);
        }
        c.fillStyle = 'rgba(0,0,0,0.2)';
        for (let k = -8; k <= 8; k += 8) c.fillRect(x + k - 1, top + 2, 2, p.h - 14);
        c.fillStyle = rgba(pal.far, 0.2);
        c.fillRect(x - 13, top, 2, p.h);
        if (!p.broken) c.fillRect(x - 19, top - 14, 38, 1.2);
      });
      if (!p.broken && i % 2 === 0) braziers.push([p.x, MH - p.h - 14]);
    });
    // fallen stones
    c.fillStyle = colCol;
    for (let i = 0; i < 9; i++) {
      const x = r() * MW;
      const w = 14 + r() * 26;
      const h = 8 + r() * 10;
      wrap(MW, x, (xx) => {
        c.save();
        c.translate(xx, MH - h / 2 - 2);
        c.rotate((r() - 0.5) * 0.4);
        c.fillRect(-w / 2, -h / 2, w, h);
        c.restore();
      });
    }
    // sand piled against the pillars
    c.fillStyle = hexMix(pal.ground, pal.far, 0.12);
    for (let x = 0; x < MW; x += 2) {
      const h = 10 + Math.abs(ridge(MW, x, [[5, 10, 0.5], [11, 5, 2]]));
      c.fillRect(x, MH - h, 2, h + FOOT);
    }
  });
  const bowls = layer(MW, MH, (c) => {
    c.fillStyle = colCol;
    for (const [bx, by] of braziers) {
      wrap(MW, bx, (x) => {
        c.beginPath();
        c.moveTo(x - 14, by - 10);
        c.lineTo(x + 14, by - 10);
        c.lineTo(x + 8, by);
        c.lineTo(x - 8, by);
        c.closePath();
        c.fill();
      });
    }
  });

  // near: sand drift with stones
  const near = layer(700, 110 + FOOT, (c) => {
    const col = hexMix(pal.ground, pal.block, 0.4);
    c.fillStyle = shade(col, -0.1);
    for (let i = 0; i < 12; i++) {
      const x = r() * 700;
      const w = 8 + r() * 20;
      wrap(700, x, (xx) => {
        c.beginPath();
        c.ellipse(xx, 96, w, w * 0.6, 0, Math.PI, 0);
        c.fill();
      });
    }
    for (let x = 0; x < 700; x += 2) {
      const h = 14 + ridge(700, x, [[2, 10, 1], [5, 5, 0], [13, 2, 2]]);
      c.fillStyle = col;
      c.fillRect(x, 110 - h, 2, h + FOOT);
      c.fillStyle = rgba(pal.far, 0.2);
      c.fillRect(x, 110 - h, 2, 1.2);
    }
    c.fillStyle = rgba(pal.far, 0.06);
    for (let i = 0; i < 40; i++) c.fillRect(r() * 700, 104 + r() * 20, 8 + r() * 14, 1);
  });

  const flame = (ctx: Ctx, x: number, y: number, t: number, i: number, s: number) => {
    const f = 0.85 + 0.15 * Math.sin(t * 13 + i * 1.7) + 0.1 * Math.sin(t * 23 + i);
    const sway = Math.sin(t * 7 + i * 2.3) * 2.5 * s;
    glow(ctx, x, y - 8 * s, 34 * s * f, pal.far, 0.4);
    ctx.fillStyle = rgba(pal.far, 0.9);
    teardrop(ctx, x, y, 6 * s, 20 * s * f, sway);
    ctx.fillStyle = rgba(hexMix(pal.line, '#ffffff', 0.5), 0.95);
    teardrop(ctx, x, y, 3.2 * s, 11 * s * f, sway * 0.5);
  };

  return {
    back(ctx, v, t, beat) {
      const pulse = pulseOf(beat);
      const bar = Math.exp(-mod(beat, 4) * 1.6);
      sky(ctx, v, dusk, mix(pal.skyTop, pal.skyBottom, 0.45), pal.skyBottom);
      drawTiled(ctx, stars, v.camX * 0.01, -20 + v.camY * 0.03);
      const sunY = v.groundY + v.camY * 0.05 - 330;
      glow(ctx, W * 0.5, sunY, 300, pal.far, 0.3);
      drawSprite(ctx, sun, W * 0.5 - 110, sunY - 110);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        beam(ctx, W * 0.5, sunY, -Math.PI / 2 + (i - 2.5) * 0.42 + Math.sin(t * 0.15 + i) * 0.04, 520, 0.05, pal.far, 0.05 + pulse * 0.02);
      }
      ctx.restore();
      drawStanding(ctx, dunes, v, 0.05, 160);
      band(ctx, v.groundY + v.camY - 250, 90, pal.far, 0.18);
      // temple with glowing gong and drums
      // (shifted, so the temple stands in front of the sun when a level starts)
      const tTop = footY(v, 0.12, 60) - TH;
      const tScroll = v.camX * 0.12 + 350;
      drawTiled(ctx, temple, tScroll, tTop);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.3 + bar * 0.7;
      drawTiled(ctx, templeLights, tScroll, tTop);
      ctx.restore();
      const drumHit = [Math.exp(-mod(beat, 2) * 5), Math.exp(-mod(beat + 1, 2) * 5)];
      const gx = mod(GONG.x - tScroll, TW);
      [gx, gx - TW].forEach((x) => {
        if (x < -320 || x > W + 320) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, x, tTop + GONG.y, 50 + bar * 40, pal.far, 0.3 + bar * 0.5);
        // sound rings spread from the gong on every bar
        const k = mod(beat, 4) / 4;
        ctx.lineWidth = 2;
        for (let j = 0; j < 2; j++) {
          const kk = k + j * 0.12;
          if (kk > 1) continue;
          ctx.strokeStyle = rgba(pal.line, 0.5 * (1 - kk) * (1 - kk));
          ctx.beginPath();
          ctx.arc(x, tTop + GONG.y, GONG.r + kk * 120, 0, Math.PI * 2);
          ctx.stroke();
        }
        drums.forEach((d, i) => glow(ctx, x + d.x - GONG.x, tTop + d.y - 43, 26 + drumHit[i] * 16, pal.line, 0.15 + drumHit[i] * 0.6));
        ctx.restore();
        torches.forEach(([tx, ty], i) => flame(ctx, x + tx - GONG.x, tTop + ty - 18, t, i, 0.6));
      });
      band(ctx, v.groundY + v.camY - 160, 130, pal.far, 0.14);
      drawStanding(ctx, colonnade, v, 0.25, 26);
      const cTop = footY(v, 0.25, 26) - MH;
      braziers.forEach(([bx, by], i) => eachCopy(v, 0.25, MW, bx, 40, (x) => flame(ctx, x, cTop + by - 8, t, i + 10, 1)));
      drawTiled(ctx, bowls, v.camX * 0.25, cTop);
      drawStanding(ctx, near, v, 0.45, -8);
      // drifting sand and embers
      const gy = v.groundY + v.camY;
      specks(ctx, v, t, { count: 34, seed: 41, p: 0.3, vx: -70, vy: 6, color: pal.far, size: 0.8, top: gy - 330 });
      specks(ctx, v, t, { count: 12, seed: 43, p: 0.25, vx: -10, vy: -26, color: pal.line, size: 1.1, glow: true, flicker: 5, top: gy - 420 });
    },
    front(ctx, v, t) {
      specks(ctx, v, t, { count: 7, seed: 47, p: 1.3, vx: -150, vy: 10, color: pal.far, size: 1.5, top: v.groundY + v.camY - 260 });
      vignette(ctx, 0.45);
    },
  };
}

// ============================================================== 9: marble moon in space

function space(pal: Palette): Backdrop {
  const r = rng(99);
  const nebula = layer(900, 560, (c) => {
    // a glowing band of gas across the sky, with dark dust lanes
    for (let i = 0; i < 34; i++) {
      const x = r() * 900;
      const y = 250 + ridge(900, x, [[1, 110, 0.5], [2, 40, 1]]) + (r() - 0.5) * 90;
      const rad = 50 + r() * 130;
      const col = i % 3 === 0 ? pal.accent : i % 3 === 1 ? pal.far : hexMix(pal.skyBottom, pal.far, 0.45);
      const a = i % 3 === 0 ? 0.05 + r() * 0.05 : 0.09 + r() * 0.11;
      wrap(900, x, (xx) => softBlob(c, xx, y, rad, rgba(col, a)));
    }
    for (let i = 0; i < 9; i++) {
      const x = r() * 900;
      const y = 250 + ridge(900, x, [[1, 110, 0.5], [2, 40, 1]]) + (r() - 0.5) * 40;
      const rad = 30 + r() * 60;
      wrap(900, x, (xx) => softBlob(c, xx, y, rad, 'rgba(0,0,0,0.35)'));
    }
    paintStars(c, 900, 560, 260, r, '#ffffff');
  });
  const stars = layer(900, 520, (c) => paintStars(c, 900, 520, 70, r, hexMix(pal.line, '#ffffff', 0.6)));
  const twinkles = Array.from({ length: 14 }, (_, i) => ({ x: hash(i * 4.7 + 1) * 900, y: 30 + hash(i * 8.3 + 2) * 380 }));

  // ringed planet
  const PR = 52;
  const planet = layer(270, 200, (c) => {
    const cx = 135;
    const cy = 100;
    softBlob(c, cx, cy, 110, rgba(pal.far, 0.16));
    const ring = (front: boolean) => {
      c.save();
      c.translate(cx, cy);
      c.rotate(-0.32);
      c.beginPath();
      c.rect(-140, front ? 0 : -100, 280, 100);
      c.clip();
      for (const [rx, lw, a, col] of [
        [80, 2, 0.35, pal.accent],
        [94, 7, 0.6, hexMix(pal.far, '#ffffff', 0.5)],
        [106, 3, 0.35, pal.far],
        [117, 6, 0.45, hexMix(pal.accent, '#ffffff', 0.3)],
      ] as const) {
        c.strokeStyle = rgba(col, a);
        c.lineWidth = lw;
        c.beginPath();
        c.ellipse(0, 0, rx, rx * 0.24, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    };
    ring(false);
    const g = c.createRadialGradient(cx - 18, cy - 20, 6, cx, cy, PR);
    g.addColorStop(0, hexMix(pal.far, '#ffffff', 0.55));
    g.addColorStop(0.55, pal.far);
    g.addColorStop(1, hexMix(pal.far, pal.skyTop, 0.6));
    drawCircle(c, cx, cy, PR, g);
    c.save();
    c.beginPath();
    c.arc(cx, cy, PR, 0, Math.PI * 2);
    c.clip();
    c.translate(cx, cy);
    c.rotate(-0.32);
    for (let k = 0; k < 8; k++) {
      c.fillStyle = k % 2 ? rgba(pal.accent, 0.14) : 'rgba(0,0,0,0.12)';
      c.fillRect(-PR - 10, -PR + k * 13 + r() * 5, PR * 2 + 20, 3 + r() * 6);
    }
    c.rotate(0.32);
    const night = c.createLinearGradient(-PR * 0.2, -PR * 0.2, PR, PR);
    night.addColorStop(0, 'rgba(0,0,0,0)');
    night.addColorStop(1, 'rgba(0,0,0,0.6)');
    c.fillStyle = night;
    c.fillRect(-PR, -PR, PR * 2, PR * 2);
    c.restore();
    ring(true);
  });
  const smallMoon = layer(60, 60, (c) => {
    softBlob(c, 30, 30, 30, rgba(pal.accent, 0.2));
    const g = c.createRadialGradient(24, 24, 2, 30, 30, 15);
    g.addColorStop(0, hexMix(pal.accent, '#ffffff', 0.6));
    g.addColorStop(1, hexMix(pal.accent, pal.skyTop, 0.5));
    drawCircle(c, 30, 30, 14, g);
    drawCircle(c, 26, 27, 3, 'rgba(0,0,0,0.15)');
    drawCircle(c, 35, 34, 2, 'rgba(0,0,0,0.15)');
  });

  // glass marbles and rocks drifting through space
  const marble = (col: string) =>
    layer(48, 48, (c) => {
      const g = c.createRadialGradient(18, 16, 2, 24, 24, 22);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.25, hexMix(col, '#ffffff', 0.45));
      g.addColorStop(0.8, col);
      g.addColorStop(1, hexMix(col, '#000000', 0.55));
      drawCircle(c, 24, 24, 21, g);
      c.save();
      c.beginPath();
      c.arc(24, 24, 21, 0, Math.PI * 2);
      c.clip();
      c.strokeStyle = rgba(hexMix(col, '#000000', 0.4), 0.7);
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(4, 32);
      c.bezierCurveTo(16, 10, 30, 46, 44, 16);
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.35)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(6, 38);
      c.bezierCurveTo(18, 18, 32, 48, 44, 26);
      c.stroke();
      c.restore();
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.beginPath();
      c.ellipse(16, 14, 6, 3.2, -0.6, 0, Math.PI * 2);
      c.fill();
    });
  const marbles = [marble(pal.far), marble(pal.accent), marble(pal.line)];
  const rockCol = hexMix(pal.block, pal.skyTop, 0.3);
  const rock = layer(40, 40, (c) => {
    c.fillStyle = rockCol;
    c.beginPath();
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      const d = 13 + r() * 6;
      if (k === 0) c.moveTo(20 + Math.cos(a) * d, 20 + Math.sin(a) * d);
      else c.lineTo(20 + Math.cos(a) * d, 20 + Math.sin(a) * d);
    }
    c.closePath();
    c.fill();
    c.strokeStyle = rgba(pal.far, 0.4);
    c.lineWidth = 1.5;
    c.stroke();
    drawCircle(c, 16, 18, 3.5, 'rgba(0,0,0,0.3)');
    drawCircle(c, 25, 25, 2.5, 'rgba(0,0,0,0.3)');
  });
  const drifters = Array.from({ length: 8 }, (_, i) => ({
    seed: i * 3.7,
    y: 70 + hash(i * 2.9) * 300,
    size: i < 5 ? 10 + hash(i * 6.1) * 14 : 14 + hash(i * 6.1) * 10,
    p: 0.04 + hash(i * 1.3) * 0.1,
    speed: 6 + hash(i * 5.5) * 10,
    kind: i < 5 ? i % 3 : -1,
  }));

  // far: the moon's horizon with crater rims
  const moonRock = hexMix(pal.far, pal.skyTop, 0.76);
  const horizon = (x: number) => 64 + ridge(1000, x, [[2, 18, 0.3], [5, 9, 1.1], [13, 4, 0]]) + Math.max(0, 34 - Math.abs(mod(x, 250) - 125) * 0.9) * (hash(Math.floor(x / 250)) < 0.6 ? 1 : 0);
  const farMoon = layer(1000, 200 + FOOT, (c) => {
    for (let x = 0; x < 1000; x += 2) {
      const h = horizon(x);
      c.fillStyle = moonRock;
      c.fillRect(x, 200 - h, 2, h + FOOT);
      c.fillStyle = rgba(pal.line, 0.35);
      c.fillRect(x, 200 - h, 2, 1.5);
    }
    for (let i = 0; i < 26; i++) {
      const x = r() * 1000;
      const y = 160 + r() * 38;
      const w = 10 + r() * 40 * ((y - 150) / 50);
      wrap(1000, x, (xx) => {
        c.fillStyle = 'rgba(0,0,0,0.22)';
        c.beginPath();
        c.ellipse(xx, y, w, w * 0.22, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = rgba(pal.far, 0.22);
        c.lineWidth = 1;
        c.beginPath();
        c.ellipse(xx, y, w, w * 0.22, 0, 0.1, Math.PI - 0.1);
        c.stroke();
      });
    }
    const haze = c.createLinearGradient(0, 120, 0, 200);
    haze.addColorStop(0, rgba(pal.far, 0.12));
    haze.addColorStop(1, rgba(pal.far, 0));
    c.fillStyle = haze;
    c.fillRect(0, 120, 1000, 80);
  });

  // mid: closer ground with big craters, glass domes with marbles inside and an antenna
  const MW = 1000;
  const MH = 180;
  const midRock = hexMix(pal.block, pal.skyTop, 0.35);
  const domes = [
    { x: 260, r: 44 },
    { x: 330, r: 26 },
    { x: 760, r: 36 },
  ];
  const ANT = { x: 420, h: 110 };
  const mid = layer(MW, MH + FOOT, (c) => {
    const edge = (x: number) => 34 + ridge(MW, x, [[3, 10, 0.5], [7, 6, 2], [17, 2, 0]]);
    // antenna mast with dish
    c.strokeStyle = midRock;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(ANT.x - 12, MH - 20);
    c.lineTo(ANT.x, MH - ANT.h);
    c.lineTo(ANT.x + 12, MH - 20);
    c.moveTo(ANT.x - 8, MH - 50);
    c.lineTo(ANT.x + 8, MH - 50);
    c.moveTo(ANT.x - 5, MH - 80);
    c.lineTo(ANT.x + 5, MH - 80);
    c.stroke();
    c.fillStyle = midRock;
    c.beginPath();
    c.ellipse(ANT.x + 8, MH - ANT.h + 18, 18, 7, -0.6, 0, Math.PI);
    c.fill();
    c.strokeStyle = rgba(pal.line, 0.35);
    c.lineWidth = 1;
    c.stroke();
    // domes
    for (const d of domes) {
      const base = MH - edge(d.x) + 6;
      c.fillStyle = rgba(pal.far, 0.12);
      c.beginPath();
      c.arc(d.x, base, d.r, Math.PI, 0);
      c.fill();
      c.strokeStyle = rgba(pal.line, 0.55);
      c.lineWidth = 1.5;
      c.stroke();
      c.lineWidth = 0.8;
      c.strokeStyle = rgba(pal.line, 0.25);
      c.beginPath();
      for (const k of [0.4, 0.75]) {
        c.moveTo(d.x - d.r * k, base);
        c.quadraticCurveTo(d.x - d.r * k * 0.6, base - d.r * 1.05, d.x, base - d.r);
        c.moveTo(d.x + d.r * k, base);
        c.quadraticCurveTo(d.x + d.r * k * 0.6, base - d.r * 1.05, d.x, base - d.r);
      }
      c.moveTo(d.x - d.r * 0.92, base - d.r * 0.4);
      c.lineTo(d.x + d.r * 0.92, base - d.r * 0.4);
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.3)';
      c.beginPath();
      c.ellipse(d.x - d.r * 0.45, base - d.r * 0.62, d.r * 0.18, d.r * 0.08, -0.7, 0, Math.PI * 2);
      c.fill();
    }
    // ground with craters
    for (let x = 0; x < MW; x += 2) {
      const h = edge(x);
      c.fillStyle = midRock;
      c.fillRect(x, MH - h, 2, h + FOOT);
      c.fillStyle = rgba(pal.far, 0.3);
      c.fillRect(x, MH - h, 2, 1.5);
    }
    for (let i = 0; i < 14; i++) {
      const x = r() * MW;
      if (domes.some((d) => Math.abs(d.x - x) < d.r + 20)) continue;
      const y = MH - 8 - r() * 14;
      const w = 14 + r() * 36;
      wrap(MW, x, (xx) => {
        c.fillStyle = 'rgba(0,0,0,0.25)';
        c.beginPath();
        c.ellipse(xx, y, w, w * 0.25, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = rgba(pal.far, 0.28);
        c.lineWidth = 1.2;
        c.beginPath();
        c.ellipse(xx, y, w, w * 0.25, 0, 0.15, Math.PI - 0.15);
        c.stroke();
        c.strokeStyle = 'rgba(0,0,0,0.3)';
        c.beginPath();
        c.ellipse(xx, y - 1, w, w * 0.25, 0, Math.PI + 0.15, -0.15);
        c.stroke();
      });
    }
  });
  const domeLights = layer(MW, MH, (c) => {
    domes.forEach((d, i) => {
      const base = MH - 34 - ridge(MW, d.x, [[3, 10, 0.5], [7, 6, 2], [17, 2, 0]]) + 6;
      const col = [pal.accent, pal.far, pal.line][i % 3];
      softBlob(c, d.x, base - d.r * 0.4, d.r * 1.1, rgba(col, 0.3));
      drawCircle(c, d.x, base - d.r * 0.3, d.r * 0.24, rgba(hexMix(col, '#ffffff', 0.2), 0.65));
    });
  });

  const near = layer(700, 90 + FOOT, (c) => {
    const col = hexMix(pal.ground, pal.block, 0.5);
    for (let i = 0; i < 10; i++) {
      const x = r() * 700;
      const w = 10 + r() * 24;
      wrap(700, x, (xx) => {
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(xx, 80, w, w * 0.65, 0, Math.PI, 0);
        c.fill();
        c.fillStyle = rgba(pal.far, 0.18);
        c.beginPath();
        c.ellipse(xx - w * 0.25, 80 - w * 0.4, w * 0.45, w * 0.18, -0.3, 0, Math.PI * 2);
        c.fill();
      });
    }
    for (let x = 0; x < 700; x += 2) {
      const h = 14 + ridge(700, x, [[3, 6, 1], [8, 4, 0], [19, 2, 2]]);
      c.fillStyle = col;
      c.fillRect(x, 90 - h, 2, h + FOOT);
      c.fillStyle = rgba(pal.far, 0.22);
      c.fillRect(x, 90 - h, 2, 1.2);
    }
  });

  return {
    back(ctx, v, t, beat) {
      const pulse = pulseOf(beat);
      sky(ctx, v, pal.skyTop, mix(pal.skyTop, pal.skyBottom, 0.35), pal.skyBottom);
      drawTiled(ctx, nebula, v.camX * 0.015 + t * 1.5, -60 + v.camY * 0.02);
      drawTiled(ctx, stars, v.camX * 0.03, -30 + v.camY * 0.04);
      // twinkling stars: a few flash on every beat
      const b = Math.floor(beat);
      twinkles.forEach((s, i) => {
        const x = tileX(v, 0.03, 900, s.x);
        if (x > W + 10) return;
        const on = (i + b) % 4 === 0 ? pulse : 0;
        const a = 0.3 + 0.2 * Math.sin(t * 3 + i * 2.1) + on * 0.7;
        sparkle(ctx, x, s.y + v.camY * 0.04, 2.5 + on * 7, '#ffffff', Math.min(1, a));
      });
      drawSprite(ctx, smallMoon, W * 0.16 - 30, 96 + v.camY * 0.02);
      drawSprite(ctx, planet, W * 0.7 - 135, 70 + v.camY * 0.035);
      // star storm: fast streaks falling diagonally
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = rgba(pass ? pal.accent : pal.far, (pass ? 0.22 : 0.36) + pulse * 0.14);
        ctx.lineWidth = pass ? 1 : 1.4;
        ctx.beginPath();
        for (let i = 0; i < 11; i++) {
          const k = i + pass * 11;
          const speed = 220 + hash(k * 1.7) * 260;
          const x = mod(hash(k * 3.3) * (W + 300) - t * speed - v.camX * 0.1, W + 300) - 100;
          const y = mod(hash(k * 5.1) * 640 + t * speed * 0.35, 640) - 40 + v.camY * 0.05;
          const len = 16 + hash(k * 7.7) * 40;
          ctx.moveTo(x, y);
          ctx.lineTo(x + len, y - len * 0.35);
        }
        ctx.stroke();
      }
      ctx.restore();
      // a shooting star now and then
      const k = mod(t, 4.3) / 0.6;
      if (k < 1) {
        const x = 420 - k * 280;
        const y = 50 + k * 110;
        const g = ctx.createLinearGradient(x, y, x + 70, y - 28);
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 70, y - 28);
        ctx.stroke();
      }
      // marbles and rocks
      drifters.forEach((d, i) => {
        const x = mod(hash(d.seed) * (W + 200) - t * d.speed - v.camX * d.p, W + 200) - 100;
        const y = d.y + Math.sin(t * 0.6 + i) * 10 + v.camY * d.p;
        if (d.kind < 0) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(t * (0.3 + hash(i) * 0.5) + i);
          drawSprite(ctx, rock, -d.size / 2, -d.size / 2, d.size, d.size);
          ctx.restore();
        } else {
          drawSprite(ctx, marbles[d.kind], x - d.size / 2, y - d.size / 2, d.size, d.size);
        }
      });
      drawStanding(ctx, farMoon, v, 0.07, 110);
      band(ctx, v.groundY + v.camY - 160, 120, pal.far, 0.1);
      drawStanding(ctx, mid, v, 0.2, 28);
      const mTop = footY(v, 0.2, 28) - MH;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55 + pulse * 0.45;
      drawTiled(ctx, domeLights, v.camX * 0.2, mTop);
      ctx.restore();
      eachCopy(v, 0.2, MW, ANT.x, 20, (x) => {
        const on = b % 2 === 0 ? 0.3 + pulse * 0.7 : 0.25;
        glow(ctx, x, mTop + MH - ANT.h, 10, '#ff4d6a', on);
        drawCircle(ctx, x, mTop + MH - ANT.h, 1.6, '#ffc0cc');
      });
      drawStanding(ctx, near, v, 0.45, -8);
      specks(ctx, v, t, { count: 18, seed: 51, p: 0.25, vx: -6, vy: -3, color: pal.line, size: 0.9, glow: true, flicker: 2 });
    },
    front(ctx, v, t) {
      specks(ctx, v, t, { count: 4, seed: 57, p: 1.3, vx: -30, vy: 4, color: pal.accent, size: 2, glow: true, flicker: 2 });
      vignette(ctx, 0.5);
    },
  };
}

// ============================================================== 11: above the clouds

function clouds(pal: Palette): Backdrop {
  const r = rng(111);
  const lit = hexMix('#ffffff', pal.skyBottom, 0.15);

  /** A cumulus: many round puffs, a shaded underside and a lit top. */
  const cumulus = (c: Ctx, x: number, baseY: number, w: number, h: number, top: string, under: string, rr: () => number) => {
    const n = Math.max(4, Math.ceil(w / 16));
    const puffs: [number, number, number][] = [];
    for (let i = 0; i < n; i++) {
      const q = i / (n - 1);
      const dome = Math.sin(Math.PI * q);
      const rad = (0.35 + 0.65 * dome) * h * (0.55 + 0.45 * rr());
      puffs.push([x + (q - 0.5) * w, baseY - rad * 0.55 - dome * h * 0.35, rad]);
    }
    c.save();
    c.beginPath();
    c.rect(x - w, baseY - h * 3, w * 2, h * 3);
    c.clip();
    for (const [px, py, rad] of puffs) drawCircle(c, px, py, rad, under);
    c.fillRect(x - w / 2, baseY - h * 0.3, w, h * 0.3);
    for (const [px, py, rad] of puffs) drawCircle(c, px - rad * 0.08, py - rad * 0.2, rad * 0.82, top);
    c.restore();
  };

  const sun = layer(160, 160, (c) => {
    softBlob(c, 80, 80, 80, 'rgba(255,255,255,0.5)');
    drawCircle(c, 80, 80, 34, '#fffdf0');
    softBlob(c, 80, 80, 44, rgba(pal.line, 0.35));
  });
  const cirrus = layer(900, 280, (c) => {
    for (let i = 0; i < 26; i++) {
      const x = r() * 900;
      const y = 20 + r() * 240;
      const w = 60 + r() * 140;
      const a = 0.1 + r() * 0.2;
      wrap(900, x, (xx) => {
        c.fillStyle = `rgba(255,255,255,${a})`;
        c.beginPath();
        c.ellipse(xx, y, w, 4 + r() * 5, (r() - 0.5) * 0.1, 0, Math.PI * 2);
        c.fill();
      });
    }
  });
  const rainbow = layer(640, 340, (c) => {
    const cols = ['#ff5a5a', '#ffa64d', '#ffe74d', '#6fe36f', '#5ab8ff', '#9a7bff'];
    c.lineWidth = 7;
    cols.forEach((col, i) => {
      c.strokeStyle = rgba(col, 0.55);
      c.beginPath();
      c.arc(320, 340, 300 - i * 7, Math.PI, 0);
      c.stroke();
    });
    // fade both feet
    c.globalCompositeOperation = 'destination-out';
    const g = c.createLinearGradient(0, 120, 0, 340);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,1)');
    c.fillStyle = g;
    c.fillRect(0, 120, 640, 220);
  });

  // far cloud towers, tinted by the horizon colour
  const farClouds = layer(1000, 240 + FOOT, (c) => {
    const top = hexMix('#ffffff', pal.skyBottom, 0.45);
    const under = hexMix(pal.skyTop, pal.skyBottom, 0.6);
    for (let i = 0; i < 10; i++) {
      const x = i * 100 + r() * 50;
      const w = 80 + r() * 100;
      const h = 34 + r() * 44;
      const seed = r() * 100;
      wrap(1000, x, (xx) => cumulus(c, xx, 236, w, h, top, under, rng(seed)));
    }
    c.fillStyle = under;
    c.fillRect(0, 230, 1000, 10 + FOOT);
  });

  // floating islands (they bob gently)
  const rockCol = hexMix(pal.block, pal.skyBottom, 0.3);
  const rockDark = hexMix(pal.block, pal.ground, 0.35);
  const grass = hexMix('#63d46e', pal.skyTop, 0.12);
  const island = (w: number, seed: number) =>
    layer(w + 40, w * 1.2 + 60, (c) => {
      const rr = rng(seed);
      const cx = (w + 40) / 2;
      const top = 34;
      // little waterfall off the edge
      const fx = cx + w * 0.3;
      const fall = c.createLinearGradient(0, top, 0, top + w * 1.1);
      fall.addColorStop(0, 'rgba(230,248,255,0.85)');
      fall.addColorStop(1, 'rgba(230,248,255,0)');
      c.fillStyle = fall;
      c.fillRect(fx - 3, top + 4, 6, w * 1.1);
      // rock body
      const body = () => {
        c.beginPath();
        c.moveTo(cx - w / 2, top + 6);
        const n = 10;
        for (let i = 0; i <= n; i++) {
          const q = i / n;
          c.lineTo(cx - w / 2 + w * q, top + 12 + Math.sin(q * Math.PI) * w * 0.55 * (0.7 + 0.3 * rr()) * (i % 2 ? 0.85 : 1));
        }
        c.lineTo(cx + w / 2, top + 6);
        c.closePath();
      };
      c.fillStyle = rockCol;
      body();
      c.fill();
      c.save();
      body();
      c.clip();
      c.fillStyle = rockDark;
      c.fillRect(cx + w * 0.05, top, w, w);
      c.fillStyle = 'rgba(0,0,0,0.12)';
      for (let k = 0; k < 4; k++) c.fillRect(cx - w / 2, top + 18 + k * w * 0.11, w, 2);
      c.restore();
      // hanging roots
      c.strokeStyle = rockDark;
      c.lineWidth = 1.2;
      for (let k = 0; k < 5; k++) {
        const x = cx - w * 0.3 + rr() * w * 0.5;
        const y = top + 12 + Math.sin(((x - cx + w / 2) / w) * Math.PI) * w * 0.4;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + 4, y + 12, x - 2, y + 18 + rr() * 16);
        c.stroke();
      }
      // grass cap and trees
      c.fillStyle = grass;
      c.beginPath();
      c.ellipse(cx, top + 8, w / 2 + 3, 9, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = hexMix('#ffffff', grass, 0.55);
      c.beginPath();
      c.ellipse(cx - w * 0.08, top + 4, w * 0.35, 3, 0, 0, Math.PI * 2);
      c.fill();
      for (let k = 0; k < Math.max(1, Math.floor(w / 50)); k++) {
        const tx = cx - w * 0.3 + rr() * w * 0.5;
        const th = 14 + rr() * 14;
        c.fillStyle = rockDark;
        c.fillRect(tx - 1.5, top + 4 - th, 3, th);
        drawCircle(c, tx, top + 2 - th, 9 + rr() * 4, hexMix('#3da85a', pal.skyTop, 0.15));
        drawCircle(c, tx - 3, top - th, 5, hexMix('#7ee08a', pal.skyTop, 0.1));
      }
    });
  const islands = [
    { L: island(130, 3), tx: 160, y: 330, phase: 0 },
    { L: island(80, 7), tx: 560, y: 400, phase: 2 },
    { L: island(170, 11), tx: 900, y: 300, phase: 4 },
  ];

  // mid clouds: softer, so the play area stays calm
  const midClouds = layer(900, 190 + FOOT, (c) => {
    const top = hexMix(pal.skyTop, lit, 0.5);
    const under = hexMix(pal.skyTop, pal.block, 0.15);
    for (let i = 0; i < 8; i++) {
      const x = i * 112 + r() * 40;
      const w = 90 + r() * 110;
      const h = 40 + r() * 60;
      const seed = r() * 100;
      wrap(900, x, (xx) => cumulus(c, xx, 190, w, h, top, under, rng(seed)));
    }
    c.fillStyle = under;
    c.fillRect(0, 186, 900, 4 + FOOT);
  });
  // the sea of clouds right behind the track: mid blue, so white spikes stand out
  const sea = layer(800, 90 + FOOT, (c) => {
    const top = hexMix(pal.skyTop, '#ffffff', 0.12);
    const under = hexMix(pal.skyTop, pal.block, 0.75);
    for (let i = 0; i < 12; i++) {
      const x = i * 68 + r() * 30;
      const w = 70 + r() * 70;
      const h = 26 + r() * 34;
      const seed = r() * 100;
      wrap(800, x, (xx) => cumulus(c, xx, 90, w, h, top, under, rng(seed)));
    }
    c.fillStyle = under;
    c.fillRect(0, 84, 800, 6 + FOOT);
  });
  const planeCol = '#ffffff';

  return {
    back(ctx, v, t, beat) {
      const pulse = pulseOf(beat);
      sky(ctx, v, hexMix(pal.skyTop, '#0b2a80', 0.35), pal.skyTop, hexMix(pal.skyTop, pal.skyBottom, 0.55));
      const sx0 = W * 0.24;
      const sy0 = 110 + v.camY * 0.04;
      glow(ctx, sx0, sy0, 240, '#ffffff', 0.3);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) {
        beam(ctx, sx0, sy0, 0.15 + i * 0.36 + t * 0.03, 700, 0.06, '#fff6d0', 0.06 + pulse * 0.03);
      }
      ctx.restore();
      drawSprite(ctx, sun, sx0 - 80, sy0 - 80);
      drawTiled(ctx, cirrus, v.camX * 0.02 + t * 3, 10 + v.camY * 0.03);
      ctx.globalAlpha = 0.42;
      eachCopy(v, 0.03, 1600, 300, 340, (x) => drawSprite(ctx, rainbow, x - 320, v.groundY + v.camY * 0.05 - 520));
      ctx.globalAlpha = 1;
      // warm glow where the cloud sea meets the sky
      band(ctx, v.groundY + v.camY * 0.05 - 280, 160, pal.skyBottom, 0.55);
      ctx.globalAlpha = 0.9;
      drawStanding(ctx, farClouds, v, 0.05, 200);
      ctx.globalAlpha = 1;
      islands.forEach((isl) => {
        eachCopy(v, 0.1, 1300, isl.tx, isl.L.w, (x) => {
          drawSprite(ctx, isl.L, x - isl.L.w / 2, v.groundY + v.camY * 0.1 - isl.y + Math.sin(t * 0.7 + isl.phase) * 6);
        });
      });
      // birds
      ctx.strokeStyle = hexMix(pal.ground, pal.skyTop, 0.35);
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const fx = mod(-t * 22 - v.camX * 0.15 + 300, W + 200) - 100;
      const fy = 200 + Math.sin(t * 0.5) * 20 + v.camY * 0.1;
      for (let i = 0; i < 5; i++) {
        const bx = fx + i * 16 + (i % 2) * 4;
        const by = fy + Math.abs(i - 2) * 7;
        const flap = Math.sin(t * 9 + i * 1.3) * 3.5;
        ctx.moveTo(bx - 6, by - flap);
        ctx.quadraticCurveTo(bx - 2, by - 2, bx, by);
        ctx.quadraticCurveTo(bx + 2, by - 2, bx + 6, by - flap);
      }
      ctx.stroke();
      drawStanding(ctx, midClouds, v, 0.18, 86);
      // paper planes gliding by
      for (let i = 0; i < 2; i++) {
        const px = mod(t * (30 + i * 14) - v.camX * 0.25 + i * 320, W + 160) - 80;
        const py = 250 + i * 70 + Math.sin(t * 0.9 + i * 2) * 22 + v.camY * 0.2;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.cos(t * 0.9 + i * 2) * 0.18);
        ctx.fillStyle = planeCol;
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-10, -6);
        ctx.lineTo(-6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = hexMix(pal.accent, '#ffffff', 0.3);
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-9, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      drawStanding(ctx, sea, v, 0.35, -2);
      specks(ctx, v, t, { count: 14, seed: 61, p: 0.3, vx: -8, vy: -6, color: '#ffffff', size: 1.1, glow: true, flicker: 3, top: 60 });
      specks(ctx, v, t, { count: 6, seed: 67, p: 0.3, vx: -6, vy: 5, color: pal.accent, size: 1.2, glow: true, flicker: 2 });
    },
    front(ctx) {
      vignette(ctx, 0.2);
    },
  };
}

// ============================================================== cache

const MAKERS: Record<Scenery, (pal: Palette) => Backdrop> = {
  city,
  party,
  ocean,
  jungle,
  synth,
  volcano,
  ice,
  temple,
  space,
  clouds,
};

/** Painting a scenery takes a moment, so the two most recent ones are kept. */
const cache: { key: string; pal: Palette; backdrop: Backdrop }[] = [];

export function getBackdrop(scenery: Scenery, pal: Palette): Backdrop {
  const hit = cache.find((c) => c.key === scenery && c.pal === pal);
  if (hit) return hit.backdrop;
  const backdrop = MAKERS[scenery](pal);
  cache.unshift({ key: scenery, pal, backdrop });
  cache.length = Math.min(cache.length, 2);
  return backdrop;
}
