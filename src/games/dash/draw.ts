/** Pseudo-3D drawing of the track: projection, ground, obstacles, coins and power-ups. */
import { shade } from '../../core/color';
import { clamp01 } from '../../core/math';
import { W, drawCircle, drawCoin, drawGlow, drawText, fillRoundRect } from '../../core/ui';
import { DASH } from './config';
import { laneX, nextZoneStart, type Obstacle, type PowerKind } from './logic';
import { ZONES, lookIndex, type ZoneLook } from './zones';

/** Camera position in world units. */
export interface View {
  x: number;
  y: number;
  z: number;
}

const F = DASH.focal;
const HY = DASH.horizonY;
const CX = W / 2;

export function kAt(v: View, z: number): number {
  return F / Math.max(0.05, z - v.z);
}
export function px(v: View, x: number, z: number): number {
  return CX + (x - v.x) * kAt(v, z);
}
export function py(v: View, y: number, z: number): number {
  return HY + (v.y - y) * kAt(v, z);
}
export function nearZ(v: View): number {
  return v.z + DASH.near;
}

// ---------------------------------------------------------------- path helpers (add to the current path)

/** A rectangle on a vertical plane x = const, from z0 to z1. */
export function pathSide(ctx: CanvasRenderingContext2D, v: View, x: number, y0: number, y1: number, z0: number, z1: number): void {
  const n = nearZ(v);
  if (z1 <= n) return;
  const za = Math.max(z0, n);
  const ka = F / (za - v.z);
  const kb = F / (z1 - v.z);
  const xa = CX + (x - v.x) * ka;
  const xb = CX + (x - v.x) * kb;
  ctx.moveTo(xa, HY + (v.y - y0) * ka);
  ctx.lineTo(xa, HY + (v.y - y1) * ka);
  ctx.lineTo(xb, HY + (v.y - y1) * kb);
  ctx.lineTo(xb, HY + (v.y - y0) * kb);
  ctx.closePath();
}

/** A rectangle on a horizontal plane y = const. */
export function pathFlat(ctx: CanvasRenderingContext2D, v: View, y: number, x0: number, x1: number, z0: number, z1: number): void {
  const n = nearZ(v);
  if (z1 <= n) return;
  const za = Math.max(z0, n);
  const ka = F / (za - v.z);
  const kb = F / (z1 - v.z);
  const ya = HY + (v.y - y) * ka;
  const yb = HY + (v.y - y) * kb;
  ctx.moveTo(CX + (x0 - v.x) * ka, ya);
  ctx.lineTo(CX + (x1 - v.x) * ka, ya);
  ctx.lineTo(CX + (x1 - v.x) * kb, yb);
  ctx.lineTo(CX + (x0 - v.x) * kb, yb);
  ctx.closePath();
}

export interface ScreenRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  k: number;
}

/** Screen rectangle of a face that looks at the camera (z = const). y0 = top. */
export function frontRect(v: View, z: number, x0: number, x1: number, yBottom: number, yTop: number): ScreenRect | null {
  if (z < nearZ(v)) return null;
  const k = F / (z - v.z);
  return {
    x0: CX + (x0 - v.x) * k,
    x1: CX + (x1 - v.x) * k,
    y0: HY + (v.y - yTop) * k,
    y1: HY + (v.y - yBottom) * k,
    k,
  };
}

/** Screen bounds of a world box (for the painter's order). */
export function screenBox(v: View, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): { sx0: number; sy0: number; sx1: number; sy1: number } {
  const za = Math.max(z0, nearZ(v));
  const zb = Math.max(z1, za + 0.01);
  const ka = F / (za - v.z);
  const kb = F / (zb - v.z);
  const xs = [CX + (x0 - v.x) * ka, CX + (x1 - v.x) * ka, CX + (x0 - v.x) * kb, CX + (x1 - v.x) * kb];
  const ys = [HY + (v.y - y0) * ka, HY + (v.y - y1) * ka, HY + (v.y - y0) * kb, HY + (v.y - y1) * kb];
  return { sx0: Math.min(...xs), sx1: Math.max(...xs), sy0: Math.min(...ys), sy1: Math.max(...ys) };
}

export function fillPath(ctx: CanvasRenderingContext2D, color: string | CanvasGradient, build: () => void): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  build();
  ctx.fill();
}

interface BoxColors {
  front: string | CanvasGradient;
  side: string;
  top: string;
}

/** Side, top and front of a box, as far as the camera sees them. Returns the front rect. */
function drawBox(
  ctx: CanvasRenderingContext2D,
  v: View,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  c: BoxColors,
): ScreenRect | null {
  if (z1 <= nearZ(v)) return null;
  if (x1 < v.x) fillPath(ctx, c.side, () => pathSide(ctx, v, x1, y0, y1, z0, z1));
  else if (x0 > v.x) fillPath(ctx, shade(c.side, -0.08), () => pathSide(ctx, v, x0, y0, y1, z0, z1));
  if (v.y > y1) fillPath(ctx, c.top, () => pathFlat(ctx, v, y1, x0, x1, z0, z1));
  const r = frontRect(v, z0, x0, x1, y0, y1);
  if (r) {
    ctx.fillStyle = c.front;
    ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  }
  return r;
}

/** Which side face of a box at x0..x1 the camera sees (x of that face) or null. */
function visibleSide(v: View, x0: number, x1: number): number | null {
  if (x1 < v.x) return x1;
  if (x0 > v.x) return x0;
  return null;
}

/** Soft dark area on the ground under an object. */
export function groundShadow(ctx: CanvasRenderingContext2D, v: View, x0: number, x1: number, z0: number, z1: number, alpha = 0.24): void {
  fillPath(ctx, `rgba(0,0,0,${alpha * 0.55})`, () => pathFlat(ctx, v, 0.005, x0 - 0.18, x1 + 0.18, z0 - 0.3, z1 + 0.2));
  fillPath(ctx, `rgba(0,0,0,${alpha})`, () => pathFlat(ctx, v, 0.006, x0, x1, z0, z1));
}

// ---------------------------------------------------------------- ground

interface Segment {
  z0: number;
  z1: number;
  look: ZoneLook;
}

function segments(v: View): Segment[] {
  const list: Segment[] = [];
  let z = nearZ(v);
  const end = v.z + DASH.far;
  while (z < end) {
    const next = Math.min(end, nextZoneStart(z + 0.001));
    list.push({ z0: z, z1: next, look: ZONES[lookIndex(z + 0.01)] });
    z = next;
  }
  return list;
}

/** Ground, sidewalks, track bed, sleepers, rails and lines. */
export function drawGround(ctx: CanvasRenderingContext2D, v: View, t: number): void {
  const segs = segments(v);
  const th = DASH.trackHalf;
  const bx = DASH.buildingX + 1;
  const detail = v.z + 80;
  const fine = v.z + 40;
  // far to near
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i];
    const L = s.look;
    fillPath(ctx, L.ground, () => pathFlat(ctx, v, 0, -400, 400, s.z0, s.z1));
    fillPath(ctx, L.sidewalk, () => {
      pathFlat(ctx, v, 0, -bx, -th, s.z0, s.z1);
      pathFlat(ctx, v, 0, th, bx, s.z0, s.z1);
    });
    fillPath(ctx, L.bed, () => pathFlat(ctx, v, 0, -th, th, s.z0, s.z1));
    // darker strip between the lanes (ballast / gravel bed)
    fillPath(ctx, shade(L.bed, -0.08), () => {
      for (const lane of [-1, 0, 1]) pathFlat(ctx, v, 0.002, laneX(lane) - 0.95, laneX(lane) + 0.95, s.z0, s.z1);
    });
    // curb with a lit top edge
    fillPath(ctx, shade(L.curb, -0.18), () => {
      pathFlat(ctx, v, 0, -th - 0.3, -th, s.z0, s.z1);
      pathFlat(ctx, v, 0, th, th + 0.3, s.z0, s.z1);
    });
    fillPath(ctx, L.curb, () => {
      pathFlat(ctx, v, 0.01, -th - 0.3, -th - 0.12, s.z0, s.z1);
      pathFlat(ctx, v, 0.01, th + 0.12, th + 0.3, s.z0, s.z1);
    });

    const dz0 = s.z0;
    const dz1 = Math.min(s.z1, detail);
    if (dz1 > dz0) {
      // sidewalk tiles (cross lines and one long joint)
      fillPath(ctx, L.sidewalkLine, () => {
        for (let z = Math.ceil(dz0 / 2) * 2; z < dz1; z += 2) {
          pathFlat(ctx, v, 0.003, -bx, -th - 0.3, z, z + 0.07);
          pathFlat(ctx, v, 0.003, th + 0.3, bx, z, z + 0.07);
        }
        pathFlat(ctx, v, 0.003, -th - 1.55, -th - 1.5, dz0, dz1);
        pathFlat(ctx, v, 0.003, th + 1.5, th + 1.55, dz0, dz1);
      });
      drawBed(ctx, v, L, dz0, dz1, Math.min(s.z1, fine), t);
    }
    drawRails(ctx, v, L, s.z0, s.z1, t);
  }
}

function drawBed(ctx: CanvasRenderingContext2D, v: View, L: ZoneLook, z0: number, z1: number, zFine: number, t: number): void {
  const th = DASH.trackHalf;
  switch (L.bedStyle) {
    case 'sleepers':
    case 'planks': {
      const step = L.bedStyle === 'planks' ? 0.7 : 0.9;
      const w = L.bedStyle === 'planks' ? 0.42 : 0.26;
      const half = L.bedStyle === 'planks' ? 0.95 : 0.85;
      fillPath(ctx, shade(L.sleeper, -0.25), () => {
        for (let z = Math.ceil(z0 / step) * step; z < z1; z += step) {
          for (const lane of [-1, 0, 1]) pathFlat(ctx, v, 0.004, laneX(lane) - half, laneX(lane) + half, z - 0.04, z + w);
        }
      });
      fillPath(ctx, L.sleeper, () => {
        for (let z = Math.ceil(z0 / step) * step; z < z1; z += step) {
          for (const lane of [-1, 0, 1]) pathFlat(ctx, v, 0.006, laneX(lane) - half, laneX(lane) + half, z, z + w);
        }
      });
      if (zFine > z0) {
        // grain highlights close up
        fillPath(ctx, shade(L.sleeper, 0.15), () => {
          for (let z = Math.ceil(z0 / step) * step; z < zFine; z += step) {
            for (const lane of [-1, 0, 1]) pathFlat(ctx, v, 0.008, laneX(lane) - half + 0.1, laneX(lane) + half - 0.4, z + w * 0.3, z + w * 0.42);
          }
        });
      }
      break;
    }
    case 'lines': {
      fillPath(ctx, L.bedLine, () => {
        for (let z = Math.ceil(z0 / 0.7) * 0.7; z < z1; z += 0.7) pathFlat(ctx, v, 0.004, -th, th, z, z + 0.06);
      });
      break;
    }
    case 'neon': {
      fillPath(ctx, L.bedLine, () => {
        for (let z = Math.ceil(z0 / 1.6) * 1.6; z < z1; z += 1.6) {
          for (const bxl of [-1, 1]) pathFlat(ctx, v, 0.004, bxl - 0.05, bxl + 0.05, z, z + 0.7);
        }
      });
      break;
    }
    case 'glass':
    case 'grid': {
      fillPath(ctx, L.bedLine, () => {
        for (let z = Math.ceil(z0 / 2) * 2; z < z1; z += 2) pathFlat(ctx, v, 0.004, -th, th, z, z + 0.08);
        for (const x of [-3, -1, 1, 3]) pathFlat(ctx, v, 0.004, x - 0.04, x + 0.04, z0, z1);
      });
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pulse = 0.12 + 0.08 * Math.sin(t * 3);
      fillPath(ctx, L.bedStyle === 'glass' ? `rgba(120,240,255,${pulse})` : `rgba(255,255,255,${pulse * 0.6})`, () => {
        const off = (t * 6) % 6;
        for (let z = Math.ceil(z0 / 6) * 6 - off; z < z1; z += 6) if (z > z0) pathFlat(ctx, v, 0.005, -th, th, z, z + 0.25);
      });
      ctx.restore();
      break;
    }
  }
}

function drawRails(ctx: CanvasRenderingContext2D, v: View, L: ZoneLook, z0: number, z1: number, t: number): void {
  if (L.glow) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const c = L.rail;
    fillPath(ctx, `${c}22`, () => {
      for (const x of [-3.05, 3.05]) pathFlat(ctx, v, 0.01, x - 0.25, x + 0.25, z0, z1);
    });
    fillPath(ctx, c, () => {
      for (const x of [-3.05, 3.05]) pathFlat(ctx, v, 0.01, x - 0.06, x + 0.06, z0, z1);
    });
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    fillPath(ctx, `${L.curb}${Math.floor((0.35 + pulse * 0.3) * 255).toString(16).padStart(2, '0')}`, () => {
      for (const lane of [-1, 0, 1]) pathFlat(ctx, v, 0.01, laneX(lane) - 0.035, laneX(lane) + 0.035, z0, z1);
    });
    ctx.restore();
  }
  // steel rails: shadow, body, shine
  fillPath(ctx, 'rgba(0,0,0,0.28)', () => {
    for (const lane of [-1, 0, 1]) for (const off of [-0.55, 0.55]) pathFlat(ctx, v, 0.009, laneX(lane) + off - 0.02, laneX(lane) + off + 0.11, z0, z1);
  });
  fillPath(ctx, shade(L.rail, -0.38), () => {
    for (const lane of [-1, 0, 1]) for (const off of [-0.55, 0.55]) pathFlat(ctx, v, 0.012, laneX(lane) + off - 0.07, laneX(lane) + off + 0.07, z0, z1);
  });
  fillPath(ctx, L.rail, () => {
    for (const lane of [-1, 0, 1]) for (const off of [-0.55, 0.55]) pathFlat(ctx, v, 0.02, laneX(lane) + off - 0.035, laneX(lane) + off + 0.035, z0, z1);
  });
}

// ---------------------------------------------------------------- shadows

export function drawShadow(ctx: CanvasRenderingContext2D, v: View, x: number, ground: number, z: number, width: number, alpha: number): void {
  if (z < nearZ(v) || alpha <= 0) return;
  const k = kAt(v, z);
  ctx.fillStyle = `rgba(0,0,0,${0.3 * alpha})`;
  ctx.beginPath();
  ctx.ellipse(px(v, x, z), py(v, ground, z), (width * k) / 2, width * k * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------- obstacles

/** World box of an obstacle (for the painter's order). */
export function obstacleBox(o: Obstacle, front: number): { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number } {
  const cx = laneX(o.lane);
  const top = o.kind === 'vehicle' || o.kind === 'ramp' ? DASH.vehicleH + 0.2 : o.kind === 'bar' ? DASH.barTop : o.kind === 'block' ? DASH.blockH + 0.15 : o.kind === 'hurdle' ? DASH.hurdleH + 0.1 : DASH.barrierH + 0.2;
  const base = o.base ?? 0;
  return { x0: cx - 1, x1: cx + 1, y0: base, y1: base + top, z0: front, z1: front + o.len };
}

/** Draws one obstacle. brokenAge: seconds since it was knocked over or smashed (or undefined). */
export function drawObstacle(ctx: CanvasRenderingContext2D, view: View, o: Obstacle, front: number, t: number, brokenAge?: number): void {
  const L = ZONES[lookIndex(o.z)];
  if (brokenAge !== undefined && o.kind !== 'hurdle') return; // smashed
  // something on a roof: drawn like on the ground, with the camera that much lower
  const v = o.base ? { ...view, y: view.y - o.base } : view;
  switch (o.kind) {
    case 'vehicle':
      drawVehicle(ctx, v, o, front, L, t);
      break;
    case 'ramp':
      drawRamp(ctx, v, o, front, L);
      break;
    case 'hurdle':
      drawHurdle(ctx, v, o, front, L, t, brokenAge);
      break;
    case 'barrier':
      drawBarrier(ctx, v, o, front, L, t);
      break;
    case 'bar':
      drawBar(ctx, v, o, front, L, t);
      break;
    case 'block':
      drawBlock(ctx, v, o, front, L, t);
      break;
  }
}

function drawVehicle(ctx: CanvasRenderingContext2D, v: View, o: Obstacle, front: number, L: ZoneLook, t: number): void {
  const vl = L.vehicles[o.style % L.vehicles.length];
  const cx = laneX(o.lane);
  const hw = DASH.vehicleW / 2;
  const x0 = cx - hw;
  const x1 = cx + hw;
  const H = DASH.vehicleH;
  const z0 = front;
  const z1 = front + o.len;
  const n = nearZ(v);
  if (z1 <= n) return;
  const dist = Math.max(0, z0 - v.z);
  const far = dist > 75;
  const mid = dist > 40;

  groundShadow(ctx, v, x0, x1, z0, z1);
  if (o.moving && !far) {
    // headlights shine on the track ahead
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    fillPath(ctx, 'rgba(255,250,200,0.10)', () => pathFlat(ctx, v, 0.02, x0 + 0.1, x1 - 0.1, z0 - 9, z0));
    fillPath(ctx, 'rgba(255,250,200,0.10)', () => pathFlat(ctx, v, 0.021, x0 + 0.35, x1 - 0.35, z0 - 5, z0));
    ctx.restore();
  }

  // ---- side
  const sx = visibleSide(v, x0, x1);
  if (sx !== null) {
    const lit = sx === x0 ? -0.06 : -0.2; // light comes from the left
    const za = Math.max(z0, n);
    const g = ctx.createLinearGradient(px(v, sx, za), 0, px(v, sx, z1), 0);
    g.addColorStop(0, shade(vl.body, lit + 0.04));
    g.addColorStop(1, shade(vl.body, lit - 0.12));
    fillPath(ctx, g, () => pathSide(ctx, v, sx, 0.38, H, z0, z1));
    // undercarriage and bogies
    fillPath(ctx, '#1b1e24', () => pathSide(ctx, v, sx, 0.05, 0.45, z0 + 0.25, z1 - 0.25));
    if (!far) {
      fillPath(ctx, '#0b0c0f', () => {
        for (const bz of [z0 + 1.2, z1 - 3.2]) pathSide(ctx, v, sx, 0.02, 0.55, bz, bz + 2);
      });
      fillPath(ctx, '#5a5f6a', () => {
        for (const bz of [z0 + 1.2, z1 - 3.2]) {
          pathSide(ctx, v, sx, 0.22, 0.3, bz + 0.15, bz + 1.85);
          pathSide(ctx, v, sx, 0.12, 0.4, bz + 0.5, bz + 0.6);
          pathSide(ctx, v, sx, 0.12, 0.4, bz + 1.4, bz + 1.5);
        }
      });
      // top edge highlight and stripe
      fillPath(ctx, shade(vl.body, 0.22), () => pathSide(ctx, v, sx, H - 0.1, H, z0, z1));
      fillPath(ctx, vl.stripe, () => pathSide(ctx, v, sx, 0.82, 1.02, z0, z1));
      if (vl.kind === 'passenger') {
        const doors: number[] = [];
        for (let z = z0 + 3.4; z < z1 - 2; z += 6.5) doors.push(z);
        // windows with frames
        fillPath(ctx, shade(vl.body, -0.35), () => {
          for (let z = z0 + 0.8; z + 1.2 < z1 - 0.5; z += 1.6) {
            if (doors.some((d) => z + 1.2 > d - 0.1 && z < d + 1.3)) continue;
            pathSide(ctx, v, sx, 1.25, 2.15, z - 0.05, z + 1.15);
          }
        });
        fillPath(ctx, vl.window, () => {
          for (let z = z0 + 0.8; z + 1.2 < z1 - 0.5; z += 1.6) {
            if (doors.some((d) => z + 1.2 > d - 0.1 && z < d + 1.3)) continue;
            pathSide(ctx, v, sx, 1.3, 2.1, z, z + 1.1);
          }
        });
        // doors
        fillPath(ctx, shade(vl.body, -0.12), () => {
          for (const d of doors) pathSide(ctx, v, sx, 0.4, 2.3, d, d + 1.2);
        });
        fillPath(ctx, vl.window, () => {
          for (const d of doors) {
            pathSide(ctx, v, sx, 1.3, 2.1, d + 0.08, d + 0.55);
            pathSide(ctx, v, sx, 1.3, 2.1, d + 0.65, d + 1.12);
          }
        });
        if (!mid) {
          fillPath(ctx, 'rgba(255,255,255,0.22)', () => {
            for (let z = z0 + 0.8; z + 1.2 < z1 - 0.5; z += 1.6) pathSide(ctx, v, sx, 1.85, 2.05, z + 0.1, z + 0.5);
          });
        }
        if (L.night || L.glow) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          fillPath(ctx, 'rgba(255,230,160,0.22)', () => {
            for (let z = z0 + 0.8; z + 1.2 < z1 - 0.5; z += 1.6) pathSide(ctx, v, sx, 1.3, 2.1, z, z + 1.1);
          });
          ctx.restore();
        }
      } else if (vl.kind === 'cargo') {
        // corrugated container ribs and doors
        fillPath(ctx, shade(vl.body, -0.3), () => {
          for (let z = z0 + 0.4; z < z1 - 0.3; z += 0.55) pathSide(ctx, v, sx, 0.5, H - 0.15, z, z + 0.07);
        });
        fillPath(ctx, shade(vl.body, 0.12), () => {
          for (let z = z0 + 0.62; z < z1 - 0.3; z += 0.55) pathSide(ctx, v, sx, 0.5, H - 0.15, z, z + 0.04);
        });
        if (!mid) {
          fillPath(ctx, '#ffffff', () => pathSide(ctx, v, sx, 1.6, 1.9, z0 + 1.2, z0 + 3.2));
          fillPath(ctx, vl.stripe, () => pathSide(ctx, v, sx, 1.65, 1.85, z0 + 1.3, z0 + 3.1));
        }
      } else {
        // tank: rounded body with bands and a ladder
        fillPath(ctx, shade(vl.body, 0.2), () => pathSide(ctx, v, sx, 1.9, 2.3, z0 + 0.3, z1 - 0.3));
        fillPath(ctx, shade(vl.body, -0.28), () => {
          pathSide(ctx, v, sx, 0.45, 0.75, z0 + 0.3, z1 - 0.3);
          for (let z = z0 + 2; z < z1 - 1; z += 4) pathSide(ctx, v, sx, 0.75, H, z, z + 0.18);
        });
        if (!mid) {
          fillPath(ctx, '#3a3f48', () => {
            const lz = (z0 + z1) / 2;
            pathSide(ctx, v, sx, 0.5, H, lz, lz + 0.06);
            pathSide(ctx, v, sx, 0.5, H, lz + 0.5, lz + 0.56);
            for (let y = 0.7; y < H; y += 0.35) pathSide(ctx, v, sx, y, y + 0.05, lz, lz + 0.56);
          });
        }
      }
      if (L.glow) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        fillPath(ctx, vl.stripe, () => pathSide(ctx, v, sx, 0.88, 0.96, z0, z1));
        ctx.restore();
      }
      if (L.snowy) fillPath(ctx, '#ffffff', () => pathSide(ctx, v, sx, H - 0.12, H + 0.05, z0, z1));
    }
  }
  // ---- roof
  if (v.y > H) {
    fillPath(ctx, vl.roof, () => pathFlat(ctx, v, H, x0, x1, z0, z1));
    if (!far) {
      fillPath(ctx, shade(vl.roof, 0.14), () => {
        pathFlat(ctx, v, H + 0.005, x0, x0 + 0.12, z0, z1);
        pathFlat(ctx, v, H + 0.005, x1 - 0.12, x1, z0, z1);
      });
      if (vl.kind === 'cargo') {
        fillPath(ctx, shade(vl.roof, -0.12), () => {
          for (let z = z0 + 0.3; z < z1; z += 0.55) pathFlat(ctx, v, H + 0.006, x0 + 0.12, x1 - 0.12, z, z + 0.08);
        });
      } else {
        // roof units (air conditioners) with a dark top and a grille
        fillPath(ctx, shade(vl.roof, -0.22), () => {
          for (let z = z0 + 2; z + 1.4 < z1 - 1; z += 5) pathFlat(ctx, v, H + 0.01, cx - 0.55, cx + 0.55, z, z + 1.5);
        });
        fillPath(ctx, shade(vl.roof, -0.38), () => {
          for (let z = z0 + 2; z + 1.4 < z1 - 1; z += 5) for (let k = 0; k < 4; k++) pathFlat(ctx, v, H + 0.012, cx - 0.45, cx + 0.45, z + 0.2 + k * 0.32, z + 0.32 + k * 0.32);
        });
      }
      if (L.glow) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        fillPath(ctx, vl.stripe, () => {
          pathFlat(ctx, v, H + 0.01, x0, x0 + 0.07, z0, z1);
          pathFlat(ctx, v, H + 0.01, x1 - 0.07, x1, z0, z1);
        });
        ctx.restore();
      }
      if (L.snowy) fillPath(ctx, 'rgba(255,255,255,0.85)', () => pathFlat(ctx, v, H + 0.015, x0 + 0.1, x1 - 0.1, z0 + 0.4, z1 - 0.3));
    }
  }
  // ---- front
  const r = frontRect(v, z0, x0, x1, 0, H);
  if (!r) return;
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  const k = r.k;
  const g = ctx.createLinearGradient(r.x0, r.y0, r.x1, r.y1);
  g.addColorStop(0, shade(vl.body, 0.16));
  g.addColorStop(1, shade(vl.body, -0.12));
  fillRoundRect(ctx, r.x0, r.y0, w, h * 0.9, Math.min(w, h) * 0.12, g);
  ctx.fillStyle = '#1b1e24';
  ctx.fillRect(r.x0 + w * 0.04, r.y0 + h * 0.85, w * 0.92, h * 0.15);
  if (k < 5) return;
  // bumper and coupler
  fillRoundRect(ctx, r.x0 + w * 0.02, r.y0 + h * 0.8, w * 0.96, h * 0.06, h * 0.02, '#2a2e36');
  fillRoundRect(ctx, r.x0 + w * 0.44, r.y0 + h * 0.84, w * 0.12, h * 0.08, h * 0.02, '#4a4f5a');
  ctx.fillStyle = vl.stripe;
  ctx.fillRect(r.x0, r.y0 + h * 0.6, w, h * 0.07);
  // top edge light
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(r.x0 + w * 0.06, r.y0 + h * 0.015, w * 0.88, h * 0.025);
  if (vl.kind === 'passenger') {
    fillRoundRect(ctx, r.x0 + w * 0.08, r.y0 + h * 0.18, w * 0.84, h * 0.36, w * 0.07, shade(vl.body, -0.35));
    const wg = ctx.createLinearGradient(0, r.y0 + h * 0.2, 0, r.y0 + h * 0.52);
    wg.addColorStop(0, shade(vl.window, 0.25));
    wg.addColorStop(1, vl.window);
    fillRoundRect(ctx, r.x0 + w * 0.1, r.y0 + h * 0.2, w * 0.8, h * 0.32, w * 0.06, wg);
    // middle pillar, reflection, wipers
    ctx.fillStyle = shade(vl.body, -0.3);
    ctx.fillRect(r.x0 + w * 0.49, r.y0 + h * 0.2, w * 0.02, h * 0.32);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.moveTo(r.x0 + w * 0.16, r.y0 + h * 0.52);
    ctx.lineTo(r.x0 + w * 0.36, r.y0 + h * 0.2);
    ctx.lineTo(r.x0 + w * 0.46, r.y0 + h * 0.2);
    ctx.lineTo(r.x0 + w * 0.26, r.y0 + h * 0.52);
    ctx.fill();
    if (k > 12) {
      ctx.strokeStyle = '#15171c';
      ctx.lineWidth = Math.max(1, k * 0.025);
      ctx.beginPath();
      ctx.moveTo(r.x0 + w * 0.3, r.y0 + h * 0.5);
      ctx.lineTo(r.x0 + w * 0.2, r.y0 + h * 0.34);
      ctx.moveTo(r.x0 + w * 0.7, r.y0 + h * 0.5);
      ctx.lineTo(r.x0 + w * 0.6, r.y0 + h * 0.34);
      ctx.stroke();
    }
    fillRoundRect(ctx, r.x0 + w * 0.22, r.y0 + h * 0.05, w * 0.56, h * 0.1, 2, '#141418');
    if (k > 24) {
      const dest = L.destinations[o.style % L.destinations.length];
      drawText(ctx, dest, r.x0 + w / 2, r.y0 + h * 0.102, { size: Math.max(6, h * 0.062), color: '#ffb02e', weight: 900 });
    }
  } else if (vl.kind === 'cargo') {
    ctx.fillStyle = shade(vl.body, -0.28);
    for (let i = 1; i < 6; i++) ctx.fillRect(r.x0 + (w * i) / 6 - w * 0.012, r.y0 + h * 0.08, w * 0.024, h * 0.5);
    ctx.fillStyle = '#c9ced6';
    ctx.fillRect(r.x0 + w * 0.3, r.y0 + h * 0.12, w * 0.03, h * 0.45);
    ctx.fillRect(r.x0 + w * 0.67, r.y0 + h * 0.12, w * 0.03, h * 0.45);
    if (k > 10) {
      // hazard chevrons on the bumper
      ctx.fillStyle = '#ffd02e';
      ctx.fillRect(r.x0 + w * 0.06, r.y0 + h * 0.7, w * 0.88, h * 0.07);
      ctx.fillStyle = '#1b1e24';
      for (let i = 0; i < 8; i++) {
        const xx = r.x0 + w * (0.06 + i * 0.11);
        ctx.beginPath();
        ctx.moveTo(xx, r.y0 + h * 0.77);
        ctx.lineTo(xx + w * 0.05, r.y0 + h * 0.7);
        ctx.lineTo(xx + w * 0.08, r.y0 + h * 0.7);
        ctx.lineTo(xx + w * 0.03, r.y0 + h * 0.77);
        ctx.fill();
      }
    }
  } else {
    drawCircle(ctx, r.x0 + w / 2, r.y0 + h * 0.4, w * 0.4, shade(vl.body, 0.08));
    ctx.strokeStyle = shade(vl.body, -0.3);
    ctx.lineWidth = Math.max(1, k * 0.05);
    ctx.beginPath();
    ctx.arc(r.x0 + w / 2, r.y0 + h * 0.4, w * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    drawCircle(ctx, r.x0 + w * 0.42, r.y0 + h * 0.3, w * 0.12, 'rgba(255,255,255,0.18)');
    ctx.fillStyle = '#6b6b6b';
    for (let i = 0; i < 5; i++) ctx.fillRect(r.x0 + w * 0.46, r.y0 + h * (0.12 + i * 0.1), w * 0.08, h * 0.02);
  }
  // lights
  const ly = r.y0 + h * 0.74;
  const lr = Math.max(1.2, k * 0.11);
  if (o.moving) {
    const blink = Math.sin(t * 10) > 0;
    for (const lx of [r.x0 + w * 0.17, r.x0 + w * 0.83]) {
      drawGlow(ctx, lx, ly, lr * 7, 'rgba(255,250,200,0.6)');
      drawCircle(ctx, lx, ly, lr * 1.1, '#fffbe0');
    }
    drawCircle(ctx, r.x0 + w / 2, r.y0 + h * 0.025, lr * 0.9, blink ? '#ff3b30' : '#ffb02e');
    if (blink && k > 8) drawGlow(ctx, r.x0 + w / 2, r.y0 + h * 0.025, lr * 5, 'rgba(255,60,48,0.7)');
  } else {
    for (const lx of [r.x0 + w * 0.17, r.x0 + w * 0.83]) {
      drawCircle(ctx, lx, ly, lr * 0.95, '#3a0d0d');
      drawCircle(ctx, lx, ly, lr * 0.7, '#d32f2f');
    }
  }
  if (L.glow) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = vl.stripe;
    ctx.lineWidth = Math.max(1, k * 0.04);
    ctx.strokeRect(r.x0 + 1, r.y0 + 1, w - 2, h * 0.84);
    ctx.restore();
  }
  if (L.snowy) fillRoundRect(ctx, r.x0 - w * 0.02, r.y0 - h * 0.03, w * 1.04, h * 0.07, h * 0.03, '#ffffff');
}

function drawRamp(ctx: CanvasRenderingContext2D, v: View, o: Obstacle, front: number, L: ZoneLook): void {
  const cx = laneX(o.lane);
  const x0 = cx - DASH.vehicleW / 2;
  const x1 = cx + DASH.vehicleW / 2;
  const H = DASH.vehicleH;
  const z0 = front;
  const z1 = front + o.len;
  const n = nearZ(v);
  if (z1 <= n) return;
  const za = Math.max(z0, n);
  const ya = (H * (za - z0)) / o.len;
  const k0 = kAt(v, za);
  const k1 = kAt(v, z1);
  const P = (x: number, y: number, k: number): [number, number] => [CX + (x - v.x) * k, HY + (v.y - y) * k];
  groundShadow(ctx, v, x0, x1, z0 + o.len * 0.3, z1, 0.18);
  // side triangle with struts
  const sx = visibleSide(v, x0, x1);
  if (sx !== null) {
    ctx.fillStyle = shade(L.ramp, sx === x0 ? -0.22 : -0.34);
    ctx.beginPath();
    ctx.moveTo(...P(sx, 0, k0));
    ctx.lineTo(...P(sx, ya, k0));
    ctx.lineTo(...P(sx, H, k1));
    ctx.lineTo(...P(sx, 0, k1));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = shade(L.ramp, -0.5);
    ctx.lineWidth = Math.max(1, k1 * 0.05);
    ctx.beginPath();
    for (let i = 1; i < 4; i++) {
      const z = z0 + (o.len * i) / 4;
      if (z < n) continue;
      const k = kAt(v, z);
      ctx.moveTo(...P(sx, 0, k));
      ctx.lineTo(...P(sx, (H * i) / 4, k));
    }
    ctx.stroke();
  }
  // slope
  const g = ctx.createLinearGradient(0, P(x0, ya, k0)[1], 0, P(x0, H, k1)[1]);
  g.addColorStop(0, shade(L.ramp, 0.12));
  g.addColorStop(1, shade(L.ramp, -0.08));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(...P(x0, ya, k0));
  ctx.lineTo(...P(x1, ya, k0));
  ctx.lineTo(...P(x1, H, k1));
  ctx.lineTo(...P(x0, H, k1));
  ctx.closePath();
  ctx.fill();
  // planks
  ctx.fillStyle = L.rampLine;
  ctx.beginPath();
  for (let z = z0 + 0.4; z < z1; z += 0.55) {
    if (z < n) continue;
    const y = (H * (z - z0)) / o.len;
    const k = kAt(v, z);
    const k2 = kAt(v, z + 0.07);
    const y2 = (H * (z + 0.07 - z0)) / o.len;
    ctx.moveTo(...P(x0, y, k));
    ctx.lineTo(...P(x1, y, k));
    ctx.lineTo(...P(x1, y2, k2));
    ctx.lineTo(...P(x0, y2, k2));
    ctx.closePath();
  }
  ctx.fill();
  // painted arrows up the ramp
  if (k1 > 8) {
    ctx.fillStyle = L.glow ? L.rampLine : 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    for (const f of [0.35, 0.7]) {
      const z = z0 + o.len * f;
      if (z < n + 0.3) continue;
      const k = kAt(v, z);
      const kt = kAt(v, z + 0.6);
      const y = H * f;
      const yt = H * (f + 0.6 / o.len);
      ctx.moveTo(...P(cx - 0.5, y, k));
      ctx.lineTo(...P(cx, yt, kt));
      ctx.lineTo(...P(cx + 0.5, y, k));
      ctx.lineTo(...P(cx + 0.3, y, k));
      ctx.lineTo(...P(cx, yt - 0.25, kt));
      ctx.lineTo(...P(cx - 0.3, y, k));
      ctx.closePath();
    }
    ctx.fill();
  }
  // edges with hazard color
  ctx.strokeStyle = L.glow ? L.rail : '#ffd02e';
  ctx.lineWidth = Math.max(1, k0 * 0.06);
  ctx.beginPath();
  for (const x of [x0 + 0.04, x1 - 0.04]) {
    ctx.moveTo(...P(x, ya, k0));
    ctx.lineTo(...P(x, H, k1));
  }
  ctx.stroke();
}

/** Raised hurdle on two legs with a gap below: jump over it or roll under it. */
function drawHurdle(ctx: CanvasRenderingContext2D, v: View, o: Obstacle, front: number, L: ZoneLook, t: number, brokenAge?: number): void {
  const cx = laneX(o.lane);
  const [c1, c2] = L.hurdle;
  const bottom = DASH.hurdleBottom;
  const top = DASH.hurdleH;
  if (brokenAge !== undefined) {
    // knocked over, lying flat
    const fall = clamp01(brokenAge / 0.25);
    const zf = front + fall * 1.1;
    fillPath(ctx, shade(c2, -0.2), () => pathFlat(ctx, v, 0.04, cx - 0.95, cx + 0.95, front + 0.2, front + 0.2 + 1.1 * fall + 0.1));
    const r = frontRect(v, zf, cx - 0.95, cx + 0.95, 0, 0.12 + (top - 0.12) * (1 - fall));
    if (!r) return;
    ctx.fillStyle = c1;
    ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, Math.max(2, (r.y1 - r.y0) * 0.35));
    return;
  }
  const z0 = front;
  const z1 = front + o.len;
  groundShadow(ctx, v, cx - 1, cx + 1, z0 + 0.05, z1 - 0.05, 0.14);
  const legC = shade(c2, -0.35);
  // legs (thin boxes) with feet
  for (const lx of [cx - 0.98, cx + 0.86]) {
    drawBox(ctx, v, lx, lx + 0.12, 0, top, z0 + 0.08, z1 - 0.08, { front: legC, side: shade(legC, -0.2), top: legC });
    drawBox(ctx, v, lx - 0.06, lx + 0.18, 0, 0.08, z0 - 0.15, z1 + 0.15, { front: shade(legC, -0.15), side: shade(legC, -0.3), top: legC });
  }
  const r = frontRect(v, z0, cx - 0.9, cx + 0.9, bottom, top);
  if (!r) return;
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  // the board's top and its shadow side
  if (v.y > top) fillPath(ctx, shade(c1, -0.1), () => pathFlat(ctx, v, top, cx - 0.9, cx + 0.9, z0, z0 + 0.12));
  fillPath(ctx, 'rgba(0,0,0,0.25)', () => pathFlat(ctx, v, bottom, cx - 0.9, cx + 0.9, z0, z0 + 0.12));
  if (L.glow) {
    // a glowing beam board
    fillRoundRect(ctx, r.x0, r.y0, w, h, h * 0.25, 'rgba(20,16,40,0.85)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flick = 0.75 + Math.sin(t * 30 + o.z) * 0.25;
    ctx.fillStyle = `${c2}${Math.floor(90 * flick).toString(16).padStart(2, '0')}`;
    ctx.fillRect(r.x0, r.y0 - h * 0.3, w, h * 1.6);
    ctx.fillStyle = c1;
    ctx.fillRect(r.x0 + w * 0.02, r.y0 + h * 0.35, w * 0.96, h * 0.3);
    ctx.restore();
  } else {
    // striped board
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x0, r.y0, w, h);
    ctx.clip();
    ctx.fillStyle = c1;
    ctx.fillRect(r.x0, r.y0, w, h);
    ctx.fillStyle = c2;
    const stripe = w / 7;
    ctx.beginPath();
    for (let i = -1; i < 8; i += 2) {
      const x = r.x0 + i * stripe;
      ctx.moveTo(x, r.y1);
      ctx.lineTo(x + stripe, r.y1);
      ctx.lineTo(x + stripe * 2, r.y0);
      ctx.lineTo(x + stripe, r.y0);
      ctx.closePath();
    }
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(r.x0, r.y0, w, h * 0.18);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(r.x0, r.y1 - h * 0.15, w, h * 0.15);
    ctx.restore();
  }
  // blinking warning lights on top of the legs
  if (r.k > 14) {
    const on = Math.sin(t * 6 + o.z) > 0;
    for (const lx of [r.x0 + w * 0.02, r.x1 - w * 0.02]) {
      drawCircle(ctx, lx, r.y0 - h * 0.25, h * 0.2, on ? '#ffb02e' : '#7a4a10');
      if (on) drawGlow(ctx, lx, r.y0 - h * 0.25, h * 1.1, 'rgba(255,170,40,0.55)');
    }
  }
}

function drawBarrier(ctx: CanvasRenderingContext2D, v: View, o: Obstacle, front: number, L: ZoneLook, t: number): void {
  const cx = laneX(o.lane);
  const [c1, c2] = L.barrier;
  const x0 = cx - 0.92;
  const x1 = cx + 0.92;
  const H = DASH.barrierH;
  groundShadow(ctx, v, x0, x1, front, front + o.len, 0.22);
  const r = drawBox(ctx, v, x0, x1, 0, H, front, front + o.len, {
    front: c1,
    side: shade(c1, -0.25),
    top: shade(c1, 0.1),
  });
  if (!r || r.k < 5) return;
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(r.x0, r.y0, w, h * 0.06);
  switch (L.barrierStyle) {
    case 'stripes': {
      ctx.save();
      ctx.beginPath();
      ctx.rect(r.x0, r.y0 + h * 0.15, w, h * 0.3);
      ctx.clip();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(r.x0, r.y0 + h * 0.15, w, h * 0.3);
      ctx.fillStyle = c2;
      const s = w / 7;
      ctx.beginPath();
      for (let i = -1; i < 8; i += 2) {
        ctx.moveTo(r.x0 + i * s, r.y0 + h * 0.45);
        ctx.lineTo(r.x0 + (i + 1) * s, r.y0 + h * 0.45);
        ctx.lineTo(r.x0 + (i + 2) * s, r.y0 + h * 0.15);
        ctx.lineTo(r.x0 + (i + 1) * s, r.y0 + h * 0.15);
        ctx.closePath();
      }
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.fillRect(r.x0, r.y0 + h * 0.75, w, h * 0.25);
      // feet
      ctx.fillStyle = shade(c1, -0.35);
      ctx.fillRect(r.x0 + w * 0.08, r.y1 - h * 0.12, w * 0.18, h * 0.12);
      ctx.fillRect(r.x1 - w * 0.26, r.y1 - h * 0.12, w * 0.18, h * 0.12);
      const on = Math.sin(t * 5 + o.z) > 0;
      if (on) drawGlow(ctx, r.x0 + w / 2, r.y0 - h * 0.05, h * 0.45, 'rgba(255,170,40,0.7)');
      drawCircle(ctx, r.x0 + w / 2, r.y0 - h * 0.05, h * 0.08, on ? '#ffb02e' : '#8a5a10');
      break;
    }
    case 'neon': {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = c2;
      ctx.lineWidth = Math.max(1, r.k * 0.05);
      ctx.strokeRect(r.x0 + 2, r.y0 + 2, w - 4, h - 4);
      ctx.beginPath();
      ctx.moveTo(r.x0 + w * 0.3, r.y0 + h * 0.65);
      ctx.lineTo(r.x0 + w * 0.5, r.y0 + h * 0.3);
      ctx.lineTo(r.x0 + w * 0.7, r.y0 + h * 0.65);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'crate': {
      ctx.strokeStyle = c2;
      ctx.lineWidth = Math.max(1, r.k * 0.05);
      for (const [a, b] of [
        [0, 0.5],
        [0.5, 1],
      ]) {
        const xa = r.x0 + w * a;
        const xb = r.x0 + w * b;
        ctx.strokeRect(xa + 1, r.y0 + 1, xb - xa - 2, h - 2);
        ctx.beginPath();
        ctx.moveTo(xa + 2, r.y0 + 2);
        ctx.lineTo(xb - 2, r.y1 - 2);
        ctx.moveTo(xb - 2, r.y0 + 2);
        ctx.lineTo(xa + 2, r.y1 - 2);
        ctx.stroke();
      }
      break;
    }
    case 'ice': {
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(r.x0 + w * 0.08, r.y0 + h * 0.1, w * 0.12, h * 0.6);
      ctx.strokeStyle = c2;
      ctx.lineWidth = Math.max(1, r.k * 0.03);
      ctx.beginPath();
      ctx.moveTo(r.x0 + w * 0.5, r.y0);
      ctx.lineTo(r.x0 + w * 0.6, r.y0 + h * 0.4);
      ctx.lineTo(r.x0 + w * 0.52, r.y0 + h * 0.7);
      ctx.stroke();
      if (L.snowy) fillRoundRect(ctx, r.x0 - w * 0.03, r.y0 - h * 0.08, w * 1.06, h * 0.16, h * 0.08, '#ffffff');
      break;
    }
    case 'stone': {
      ctx.strokeStyle = shade(c1, -0.3);
      ctx.lineWidth = Math.max(1, r.k * 0.04);
      ctx.beginPath();
      for (const yy of [0.33, 0.66]) {
        ctx.moveTo(r.x0, r.y0 + h * yy);
        ctx.lineTo(r.x1, r.y0 + h * yy);
      }
      for (const [xx, y0, y1] of [
        [0.3, 0, 0.33],
        [0.7, 0, 0.33],
        [0.5, 0.33, 0.66],
        [0.2, 0.66, 1],
        [0.8, 0.66, 1],
      ]) {
        ctx.moveTo(r.x0 + w * xx, r.y0 + h * y0);
        ctx.lineTo(r.x0 + w * xx, r.y0 + h * y1);
      }
      ctx.stroke();
      // vines
      ctx.strokeStyle = c2;
      ctx.lineWidth = Math.max(1, r.k * 0.05);
      ctx.beginPath();
      ctx.moveTo(r.x0 + w * 0.1, r.y0);
      ctx.quadraticCurveTo(r.x0 + w * 0.25, r.y0 + h * 0.4, r.x0 + w * 0.15, r.y0 + h * 0.8);
      ctx.moveTo(r.x0 + w * 0.8, r.y0);
      ctx.quadraticCurveTo(r.x0 + w * 0.7, r.y0 + h * 0.3, r.x0 + w * 0.85, r.y0 + h * 0.55);
      ctx.stroke();
      break;
    }
    case 'tech': {
      fillRoundRect(ctx, r.x0 + w * 0.08, r.y0 + h * 0.2, w * 0.84, h * 0.3, h * 0.08, shade(c1, -0.3));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const scan = (t * 0.8 + o.z * 0.1) % 1;
      ctx.fillStyle = c2;
      ctx.fillRect(r.x0 + w * (0.1 + scan * 0.7), r.y0 + h * 0.24, w * 0.1, h * 0.22);
      ctx.fillRect(r.x0, r.y0 + h * 0.62, w, h * 0.05);
      ctx.restore();
      break;
    }
  }
}

function drawBar(ctx: CanvasRenderingContext2D, v: View, o: Obstacle, front: number, L: ZoneLook, t: number): void {
  const cx = laneX(o.lane);
  const [c1, c2] = L.bar;
  const post = shade(c1, -0.45);
  groundShadow(ctx, v, cx - 1, cx + 1, front + 0.3, front + o.len + 0.6, 0.12);
  drawBox(ctx, v, cx - 1, cx - 0.86, 0, DASH.barTop, front, front + o.len, { front: post, side: shade(post, -0.2), top: post });
  drawBox(ctx, v, cx + 0.86, cx + 1, 0, DASH.barTop, front, front + o.len, { front: post, side: shade(post, -0.2), top: post });
  const r = drawBox(ctx, v, cx - 1, cx + 1, DASH.barBottom, DASH.barTop, front, front + o.len, {
    front: c1,
    side: shade(c1, -0.3),
    top: shade(c1, 0.15),
  });
  // underside (seen from below the bar's top edge? no: from above we see the top, the underside is dark)
  if (!r || r.k < 5) return;
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(r.x0, r.y0, w, h * 0.07);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(r.x0, r.y1 - h * 0.1, w, h * 0.1);
  if (L.glow) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `${c1}${Math.floor((0.25 + 0.15 * Math.sin(t * 8)) * 255).toString(16).padStart(2, '0')}`;
    ctx.fillRect(r.x0, r.y0, w, h);
    ctx.restore();
  }
  // arrows pointing down: roll under!
  ctx.strokeStyle = c2;
  ctx.lineWidth = Math.max(1.2, h * 0.12);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const ax = r.x0 + w * (0.25 + i * 0.25);
    ctx.moveTo(ax - w * 0.07, r.y0 + h * 0.3);
    ctx.lineTo(ax, r.y0 + h * 0.62);
    ctx.lineTo(ax + w * 0.07, r.y0 + h * 0.3);
  }
  ctx.stroke();
  if (L.snowy) {
    ctx.fillStyle = '#e6f6ff';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const ix = r.x0 + w * (0.08 + i * 0.14);
      ctx.moveTo(ix - w * 0.025, r.y1);
      ctx.lineTo(ix, r.y1 + h * (0.25 + (i % 3) * 0.12));
      ctx.lineTo(ix + w * 0.025, r.y1);
    }
    ctx.fill();
  }
}

function drawBlock(ctx: CanvasRenderingContext2D, v: View, o: Obstacle, front: number, L: ZoneLook, t: number): void {
  const cx = laneX(o.lane);
  const [c1, c2] = L.block;
  const x0 = cx - 0.85;
  const x1 = cx + 0.85;
  const H = DASH.blockH;
  const z1 = front + o.len;
  groundShadow(ctx, v, x0, x1, front, z1, 0.26);
  const sx = visibleSide(v, x0, x1);
  const crates = L.blockStyle === 'crates';
  if (crates && sx !== null) {
    fillPath(ctx, shade(c1, -0.25), () => pathSide(ctx, v, sx, 0, H, front, z1));
    fillPath(ctx, c2, () => {
      pathSide(ctx, v, sx, H / 2 - 0.05, H / 2 + 0.05, front, z1);
      pathSide(ctx, v, sx, 0, H, front + o.len / 2 - 0.05, front + o.len / 2 + 0.05);
    });
  }
  const r = drawBox(ctx, v, x0, x1, 0, H, front, z1, {
    front: c1,
    side: crates ? 'rgba(0,0,0,0)' : shade(c1, -0.25),
    top: shade(c1, 0.12),
  });
  if (!r || r.k < 5) return;
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  const lw = Math.max(1, r.k * 0.05);
  switch (L.blockStyle) {
    case 'crates': {
      ctx.strokeStyle = c2;
      ctx.lineWidth = lw;
      for (const [cx0, cy0] of [
        [0, 0],
        [0.5, 0],
        [0, 0.5],
        [0.5, 0.5],
      ]) {
        const bx = r.x0 + w * cx0;
        const by = r.y0 + h * cy0;
        ctx.strokeRect(bx + lw / 2, by + lw / 2, w / 2 - lw, h / 2 - lw);
        ctx.beginPath();
        ctx.moveTo(bx + lw, by + lw);
        ctx.lineTo(bx + w / 2 - lw, by + h / 2 - lw);
        ctx.stroke();
      }
      if (r.k > 22) drawText(ctx, 'KISTE', r.x0 + w * 0.25, r.y0 + h * 0.78, { size: h * 0.07, color: shade(c2, -0.3) });
      break;
    }
    case 'vending': {
      fillRoundRect(ctx, r.x0 + w * 0.08, r.y0 + h * 0.08, w * 0.58, h * 0.62, 3, '#0d0b1a');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const cols = ['#2ef2ff', '#ff3df0', '#b6ff3d', '#ffd66b'];
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 3; col++) {
          ctx.fillStyle = cols[(row + col + o.style) % 4];
          ctx.fillRect(r.x0 + w * (0.13 + col * 0.17), r.y0 + h * (0.12 + row * 0.14), w * 0.1, h * 0.09);
        }
      }
      ctx.fillStyle = `rgba(46,242,255,${0.5 + 0.3 * Math.sin(t * 3)})`;
      ctx.fillRect(r.x0 + w * 0.72, r.y0 + h * 0.12, w * 0.18, h * 0.08);
      ctx.restore();
      fillRoundRect(ctx, r.x0 + w * 0.12, r.y0 + h * 0.78, w * 0.5, h * 0.1, 2, '#05040c');
      break;
    }
    case 'barrels': {
      for (const [bx, by] of [
        [0.27, 0.73],
        [0.73, 0.73],
        [0.5, 0.27],
      ]) {
        fillRoundRect(ctx, r.x0 + w * (bx - 0.22), r.y0 + h * (by - 0.22), w * 0.44, h * 0.44, w * 0.08, shade(c1, 0.05));
        ctx.fillStyle = c2;
        ctx.fillRect(r.x0 + w * (bx - 0.22), r.y0 + h * (by - 0.1), w * 0.44, h * 0.04);
        ctx.fillRect(r.x0 + w * (bx - 0.22), r.y0 + h * (by + 0.08), w * 0.44, h * 0.04);
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillRect(r.x0 + w * (bx - 0.16), r.y0 + h * (by - 0.2), w * 0.06, h * 0.38);
      }
      break;
    }
    case 'ice': {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(r.x0 + w * 0.1, r.y0 + h * 0.08, w * 0.1, h * 0.7);
      ctx.fillRect(r.x0 + w * 0.25, r.y0 + h * 0.08, w * 0.05, h * 0.4);
      ctx.strokeStyle = c2;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(r.x0 + w * 0.7, r.y0);
      ctx.lineTo(r.x0 + w * 0.6, r.y0 + h * 0.3);
      ctx.lineTo(r.x0 + w * 0.75, r.y0 + h * 0.5);
      ctx.lineTo(r.x0 + w * 0.65, r.y0 + h * 0.8);
      ctx.stroke();
      fillRoundRect(ctx, r.x0 - w * 0.03, r.y0 - h * 0.05, w * 1.06, h * 0.1, h * 0.05, '#ffffff');
      break;
    }
    case 'stone': {
      // carved stone block with a glowing rune or face
      ctx.strokeStyle = shade(c1, -0.3);
      ctx.lineWidth = lw;
      ctx.strokeRect(r.x0 + w * 0.08, r.y0 + h * 0.08, w * 0.84, h * 0.84);
      ctx.beginPath();
      ctx.moveTo(r.x0 + w * 0.08, r.y0 + h * 0.5);
      ctx.lineTo(r.x1 - w * 0.08, r.y0 + h * 0.5);
      ctx.stroke();
      ctx.save();
      if (L.glow) ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = c2;
      for (const ex of [0.33, 0.67]) {
        ctx.beginPath();
        ctx.arc(r.x0 + w * ex, r.y0 + h * 0.3, w * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillRect(r.x0 + w * 0.3, r.y0 + h * 0.68, w * 0.4, h * 0.06);
      ctx.restore();
      break;
    }
    case 'tech': {
      fillRoundRect(ctx, r.x0 + w * 0.1, r.y0 + h * 0.1, w * 0.8, h * 0.5, w * 0.05, shade(c1, -0.35));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = c2;
      for (let i = 0; i < 4; i++) {
        const on = Math.sin(t * 4 + i + o.z) > 0;
        if (on) ctx.fillRect(r.x0 + w * (0.17 + i * 0.18), r.y0 + h * 0.2, w * 0.1, h * 0.06);
      }
      ctx.fillRect(r.x0 + w * 0.15, r.y0 + h * 0.45, w * 0.7 * (0.5 + 0.5 * Math.sin(t * 2 + o.z)), h * 0.05);
      ctx.restore();
      ctx.fillStyle = '#ffd02e';
      ctx.fillRect(r.x0, r.y0 + h * 0.75, w, h * 0.08);
      break;
    }
  }
}

// ---------------------------------------------------------------- pickups

export function drawCoinAt(ctx: CanvasRenderingContext2D, v: View, x: number, y: number, z: number, t: number): void {
  if (z < nearZ(v)) return;
  const k = kAt(v, z);
  const r = 0.34 * k;
  if (r < 1) return;
  const sx = px(v, x, z);
  const sy = py(v, y, z);
  if (sx < -r || sx > W + r) return;
  if (r > 7) drawCircle(ctx, sx, sy, r * 1.35, 'rgba(255,255,255,0.14)');
  drawCoin(ctx, sx, sy, r, t + z * 0.15, 'silver');
}

export const POWER_COLORS: Record<PowerKind, string> = {
  magnet: '#c04dff',
  jump: '#7cff4d',
  shield: '#5ec8ff',
  double: '#ffc21a',
  jetpack: '#ff6a3a',
  pogo: '#ff4fa3',
  hover: '#3df5ff',
};

export const POWER_NAMES: Record<PowerKind, string> = {
  magnet: 'Münz-Sauger',
  jump: 'Sprungfedern',
  shield: 'Schutzblase',
  double: 'Doppelpunkte',
  jetpack: 'Jetpack',
  pogo: 'Sprungstab',
  hover: 'Hoverboard',
};

/** The symbol of a power-up, centered at x/y with radius r. */
export function drawPowerIcon(ctx: CanvasRenderingContext2D, kind: PowerKind, x: number, y: number, r: number, t: number): void {
  const c = POWER_COLORS[kind];
  ctx.save();
  ctx.translate(x, y);
  switch (kind) {
    case 'magnet': {
      // a horseshoe magnet pulling a coin
      ctx.lineCap = 'butt';
      ctx.lineWidth = r * 0.36;
      ctx.strokeStyle = c;
      ctx.beginPath();
      ctx.arc(0, -r * 0.05, r * 0.5, Math.PI, 0, true);
      ctx.moveTo(-r * 0.5, -r * 0.05);
      ctx.lineTo(-r * 0.5, -r * 0.55);
      ctx.moveTo(r * 0.5, -r * 0.05);
      ctx.lineTo(r * 0.5, -r * 0.55);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, -r * 0.42);
      ctx.lineTo(-r * 0.5, -r * 0.62);
      ctx.moveTo(r * 0.5, -r * 0.42);
      ctx.lineTo(r * 0.5, -r * 0.62);
      ctx.stroke();
      drawCoin(ctx, 0, -r * 0.62 + Math.sin(t * 6) * r * 0.06, r * 0.22, t, 'silver');
      break;
    }
    case 'jump': {
      // a spring under a sneaker
      ctx.strokeStyle = c;
      ctx.lineWidth = r * 0.14;
      ctx.lineJoin = 'round';
      const squash = 1 + Math.sin(t * 8) * 0.12;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const yy = r * 0.75 - i * r * 0.14 * squash;
        ctx.lineTo(i % 2 === 0 ? -r * 0.35 : r * 0.35, yy);
      }
      ctx.stroke();
      const top = r * 0.75 - 6 * r * 0.14 * squash;
      fillRoundRect(ctx, -r * 0.6, top - r * 0.42, r * 1.2, r * 0.42, r * 0.2, '#ffffff');
      fillRoundRect(ctx, -r * 0.6, top - r * 0.12, r * 1.2, r * 0.14, r * 0.07, c);
      break;
    }
    case 'shield': {
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.5, 'rgba(94,200,255,0.6)');
      g.addColorStop(1, 'rgba(40,120,220,0.9)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = r * 0.08;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, -r * 0.35, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'double': {
      ctx.fillStyle = c;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 === 0 ? r * 0.9 : r * 0.42;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      drawText(ctx, 'x2', 0, r * 0.06, { size: r * 0.62, weight: 900, color: '#5a3a00' });
      break;
    }
    case 'jetpack': {
      // two tanks with flames
      const flame = 0.8 + Math.sin(t * 30) * 0.2;
      for (const sx of [-1, 1]) {
        ctx.fillStyle = '#ffd24a';
        ctx.beginPath();
        ctx.moveTo(sx * r * 0.3 - r * 0.16, r * 0.45);
        ctx.lineTo(sx * r * 0.3, r * (0.45 + 0.5 * flame));
        ctx.lineTo(sx * r * 0.3 + r * 0.16, r * 0.45);
        ctx.fill();
        fillRoundRect(ctx, sx * r * 0.3 - r * 0.22, -r * 0.65, r * 0.44, r * 1.1, r * 0.2, sx < 0 ? c : shade(c, -0.15));
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fillRect(sx * r * 0.3 - r * 0.14, -r * 0.5, r * 0.08, r * 0.8);
      }
      fillRoundRect(ctx, -r * 0.12, -r * 0.4, r * 0.24, r * 0.6, r * 0.06, '#3a3f4c');
      break;
    }
    case 'pogo': {
      // a pogo stick: handlebar, pole, foot pegs and a bouncing spring
      const squash = 1 + Math.sin(t * 9) * 0.15;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#d9dde6';
      ctx.lineWidth = r * 0.16;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.7);
      ctx.lineTo(0, r * 0.25);
      ctx.stroke();
      ctx.strokeStyle = c;
      ctx.lineWidth = r * 0.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 0.7);
      ctx.lineTo(r * 0.45, -r * 0.7);
      ctx.moveTo(-r * 0.38, r * 0.12);
      ctx.lineTo(r * 0.38, r * 0.12);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = r * 0.09;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) ctx.lineTo(i % 2 === 0 ? -r * 0.16 : r * 0.16, r * 0.25 + i * r * 0.08 * squash);
      ctx.stroke();
      drawCircle(ctx, 0, r * 0.3 + r * 0.5 * squash, r * 0.12, '#2a2e36');
      break;
    }
    case 'hover': {
      // a glowing board seen from the side, floating
      const bob = Math.sin(t * 4) * r * 0.06;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 0, r * 0.35 + bob, r * 0.9, 'rgba(61,245,255,0.55)');
      ctx.restore();
      fillRoundRect(ctx, -r * 0.85, -r * 0.12 + bob, r * 1.7, r * 0.32, r * 0.16, '#1b2440');
      fillRoundRect(ctx, -r * 0.78, -r * 0.08 + bob, r * 1.56, r * 0.12, r * 0.06, c);
      fillRoundRect(ctx, -r * 0.5, r * 0.2 + bob, r * 0.25, r * 0.12, r * 0.05, '#ff4fd8');
      fillRoundRect(ctx, r * 0.25, r * 0.2 + bob, r * 0.25, r * 0.12, r * 0.05, '#ff4fd8');
      break;
    }
  }
  ctx.restore();
}

export function drawPowerAt(ctx: CanvasRenderingContext2D, v: View, kind: PowerKind, x: number, y: number, z: number, t: number): void {
  if (z < nearZ(v)) return;
  const k = kAt(v, z);
  const r = 0.55 * k;
  if (r < 1.5) return;
  const bob = Math.sin(t * 3 + z) * 0.15;
  const sx = px(v, x, z);
  const sy = py(v, y + bob, z);
  drawGlow(ctx, sx, sy, r * 2.2, `${POWER_COLORS[kind]}88`);
  drawCircle(ctx, sx, sy, r, 'rgba(10,20,40,0.6)');
  ctx.strokeStyle = POWER_COLORS[kind];
  ctx.lineWidth = Math.max(1, r * 0.12);
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  // rotating sparkle ring
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.beginPath();
  ctx.arc(sx, sy, r * 1.15, t * 3, t * 3 + 0.9);
  ctx.stroke();
  drawPowerIcon(ctx, kind, sx, sy, r * 0.75, t);
}
