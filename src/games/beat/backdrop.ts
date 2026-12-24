/**
 * Detailed parallax backgrounds for Beat Rush: one scenery per level (neon city, pixel party,
 * deep sea, jungle, retro sunset, volcano). Everything that does not move by itself is painted
 * once into offscreen canvases ("layers") and only copied every frame. Moving details (lights,
 * plants, particles) are drawn live but kept cheap. Pure decoration: nothing here changes the rules.
 */
import { mix, rgba, shade } from '../../core/color';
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

// ============================================================== cache

const MAKERS: Record<Scenery, (pal: Palette) => Backdrop> = { city, party, ocean, jungle, synth, volcano };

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
