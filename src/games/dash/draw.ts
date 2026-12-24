/** Pseudo-3D drawing of the track: projection, ground, obstacles, coins, power-ups, drone. */
import { shade } from '../../core/color';
import { clamp01 } from '../../core/math';
import { W, drawCircle, drawCoin, drawGlow, drawText, fillRoundRect } from '../../core/ui';
import { DASH } from './config';
import { laneX, type Obstacle, type PowerKind } from './logic';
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

function fillPath(ctx: CanvasRenderingContext2D, color: string | CanvasGradient, build: () => void): void {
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
  else if (x0 > v.x) fillPath(ctx, c.side, () => pathSide(ctx, v, x0, y0, y1, z0, z1));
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
    const next = Math.min(end, (Math.floor(z / DASH.zoneLength) + 1) * DASH.zoneLength);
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
  const detail = v.z + 70;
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
    fillPath(ctx, L.curb, () => {
      pathFlat(ctx, v, 0, -th - 0.25, -th, s.z0, s.z1);
      pathFlat(ctx, v, 0, th, th + 0.25, s.z0, s.z1);
    });

    const dz0 = s.z0;
    const dz1 = Math.min(s.z1, detail);
    if (dz1 > dz0) {
      // sidewalk tiles
      fillPath(ctx, L.sidewalkLine, () => {
        for (let z = Math.ceil(dz0 / 2) * 2; z < dz1; z += 2) {
          pathFlat(ctx, v, 0, -bx, -th - 0.25, z, z + 0.08);
          pathFlat(ctx, v, 0, th + 0.25, bx, z, z + 0.08);
        }
      });
      if (L.sleeper) {
        fillPath(ctx, L.sleeper, () => {
          for (let z = Math.ceil(dz0 / 0.9) * 0.9; z < dz1; z += 0.9) {
            for (const lane of [-1, 0, 1]) pathFlat(ctx, v, 0, laneX(lane) - 0.85, laneX(lane) + 0.85, z, z + 0.28);
          }
        });
      } else {
        fillPath(ctx, L.bedLine, () => {
          const step = L.id === 'neon' ? 1.6 : 0.7;
          for (let z = Math.ceil(dz0 / step) * step; z < dz1; z += step) {
            if (L.id === 'neon') {
              for (const bxl of [-1, 1]) pathFlat(ctx, v, 0, bxl * 1 - 0.05, bxl * 1 + 0.05, z, z + 0.7);
            } else {
              pathFlat(ctx, v, 0, -th, th, z, z + 0.06);
            }
          }
        });
      }
    }
    // rails or glowing lines
    if (L.railGlow) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      fillPath(ctx, 'rgba(46,242,255,0.18)', () => {
        for (const x of [-3, 3]) pathFlat(ctx, v, 0.01, x - 0.22, x + 0.22, s.z0, s.z1);
      });
      fillPath(ctx, L.rail, () => {
        for (const x of [-3, 3]) pathFlat(ctx, v, 0.01, x - 0.06, x + 0.06, s.z0, s.z1);
      });
      const pulse = 0.5 + 0.5 * Math.sin(t * 4);
      fillPath(ctx, `rgba(255,61,240,${0.35 + pulse * 0.3})`, () => {
        for (const lane of [-1, 0, 1]) pathFlat(ctx, v, 0.01, laneX(lane) - 0.04, laneX(lane) + 0.04, s.z0, s.z1);
      });
      ctx.restore();
    } else {
      fillPath(ctx, shade(L.rail, -0.35), () => {
        for (const lane of [-1, 0, 1]) {
          for (const off of [-0.55, 0.55]) pathFlat(ctx, v, 0.01, laneX(lane) + off - 0.07, laneX(lane) + off + 0.07, s.z0, s.z1);
        }
      });
      fillPath(ctx, L.rail, () => {
        for (const lane of [-1, 0, 1]) {
          for (const off of [-0.55, 0.55]) pathFlat(ctx, v, 0.02, laneX(lane) + off - 0.035, laneX(lane) + off + 0.035, s.z0, s.z1);
        }
      });
    }
  }
}

// ---------------------------------------------------------------- shadows

export function drawShadow(ctx: CanvasRenderingContext2D, v: View, x: number, ground: number, z: number, width: number, alpha: number): void {
  if (z < nearZ(v) || alpha <= 0) return;
  const k = kAt(v, z);
  ctx.fillStyle = `rgba(0,0,0,${0.28 * alpha})`;
  ctx.beginPath();
  ctx.ellipse(px(v, x, z), py(v, ground, z), (width * k) / 2, width * k * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------- obstacles

/** Draws one obstacle. brokenAge: seconds since it was knocked over (or undefined). */
export function drawObstacle(ctx: CanvasRenderingContext2D, v: View, o: Obstacle, front: number, t: number, brokenAge?: number): void {
  const L = ZONES[lookIndex(o.z)];
  if (brokenAge !== undefined && o.kind !== 'hurdle') return; // smashed by the shield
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

const DESTINATIONS: Record<ZoneLook['id'], string[]> = {
  harbor: ['7 HAFEN', '3 STRAND', '12 MARKT'],
  neon: ['EXPRESS', 'ZENTRUM', 'NACHT 9'],
  desert: ['WEST', 'OASE', 'CANYON'],
  snow: ['GIPFEL', 'TAL', 'HÜTTE'],
};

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
  const far = z0 - v.z > 70;

  // side
  const sx = visibleSide(v, x0, x1);
  if (sx !== null) {
    fillPath(ctx, shade(vl.body, -0.14), () => pathSide(ctx, v, sx, 0.35, H, z0, z1));
    fillPath(ctx, '#1b1e24', () => pathSide(ctx, v, sx, 0, 0.42, z0 + 0.2, z1 - 0.2));
    if (!far) {
      fillPath(ctx, vl.stripe, () => pathSide(ctx, v, sx, 0.85, 1.05, z0, z1));
      if (vl.kind === 'passenger') {
        fillPath(ctx, vl.window, () => {
          for (let z = z0 + 0.9; z + 1.1 < z1 - 0.5; z += 1.6) pathSide(ctx, v, sx, 1.3, 2.1, z, z + 1.1);
        });
        if (L.night) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          fillPath(ctx, 'rgba(120,200,255,0.25)', () => {
            for (let z = z0 + 0.9; z + 1.1 < z1 - 0.5; z += 1.6) pathSide(ctx, v, sx, 1.3, 2.1, z, z + 1.1);
          });
          ctx.restore();
        }
      } else if (vl.kind === 'cargo') {
        fillPath(ctx, shade(vl.body, -0.3), () => {
          for (let z = z0 + 0.4; z < z1 - 0.3; z += 0.7) pathSide(ctx, v, sx, 0.5, H - 0.15, z, z + 0.08);
        });
      } else {
        fillPath(ctx, shade(vl.body, 0.18), () => pathSide(ctx, v, sx, 1.9, 2.3, z0 + 0.3, z1 - 0.3));
        fillPath(ctx, shade(vl.body, -0.28), () => pathSide(ctx, v, sx, 0.45, 0.75, z0 + 0.3, z1 - 0.3));
      }
      // wheels
      fillPath(ctx, '#0e1013', () => {
        pathSide(ctx, v, sx, 0, 0.5, z0 + 1, z0 + 3);
        pathSide(ctx, v, sx, 0, 0.5, z1 - 3, z1 - 1);
      });
    }
  }
  // roof
  if (v.y > H) {
    fillPath(ctx, vl.roof, () => pathFlat(ctx, v, H, x0, x1, z0, z1));
    if (!far) {
      fillPath(ctx, shade(vl.roof, -0.18), () => {
        for (let z = z0 + 2; z + 1.4 < z1 - 1; z += 5) pathFlat(ctx, v, H + 0.01, cx - 0.5, cx + 0.5, z, z + 1.4);
      });
      if (L.railGlow) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        fillPath(ctx, vl.stripe, () => {
          pathFlat(ctx, v, H + 0.01, x0, x0 + 0.07, z0, z1);
          pathFlat(ctx, v, H + 0.01, x1 - 0.07, x1, z0, z1);
        });
        ctx.restore();
      }
    }
  }
  // front
  const r = frontRect(v, z0, x0, x1, 0, H);
  if (!r) return;
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  const k = r.k;
  const g = ctx.createLinearGradient(0, r.y0, 0, r.y1);
  g.addColorStop(0, shade(vl.body, 0.12));
  g.addColorStop(1, shade(vl.body, -0.1));
  fillRoundRect(ctx, r.x0, r.y0, w, h * 0.92, Math.min(w, h) * 0.12, g);
  ctx.fillStyle = '#1b1e24';
  ctx.fillRect(r.x0 + w * 0.04, r.y0 + h * 0.86, w * 0.92, h * 0.14);
  if (k < 6) return;
  ctx.fillStyle = vl.stripe;
  ctx.fillRect(r.x0, r.y0 + h * 0.6, w, h * 0.07);
  if (vl.kind === 'passenger') {
    fillRoundRect(ctx, r.x0 + w * 0.1, r.y0 + h * 0.2, w * 0.8, h * 0.32, w * 0.06, vl.window);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(r.x0 + w * 0.2, r.y0 + h * 0.52);
    ctx.lineTo(r.x0 + w * 0.42, r.y0 + h * 0.2);
    ctx.lineTo(r.x0 + w * 0.55, r.y0 + h * 0.2);
    ctx.lineTo(r.x0 + w * 0.33, r.y0 + h * 0.52);
    ctx.fill();
    fillRoundRect(ctx, r.x0 + w * 0.22, r.y0 + h * 0.06, w * 0.56, h * 0.1, 2, '#141418');
    if (k > 26) {
      const dest = DESTINATIONS[L.id][o.style % 3];
      drawText(ctx, dest, r.x0 + w / 2, r.y0 + h * 0.112, { size: Math.max(6, h * 0.065), color: '#ffb02e', weight: 900 });
    }
  } else if (vl.kind === 'cargo') {
    ctx.fillStyle = shade(vl.body, -0.28);
    for (let i = 1; i < 6; i++) ctx.fillRect(r.x0 + (w * i) / 6 - w * 0.012, r.y0 + h * 0.08, w * 0.024, h * 0.5);
    ctx.fillStyle = '#c9ced6';
    ctx.fillRect(r.x0 + w * 0.3, r.y0 + h * 0.12, w * 0.03, h * 0.45);
    ctx.fillRect(r.x0 + w * 0.67, r.y0 + h * 0.12, w * 0.03, h * 0.45);
  } else {
    drawCircle(ctx, r.x0 + w / 2, r.y0 + h * 0.4, w * 0.4, shade(vl.body, 0.08));
    ctx.strokeStyle = shade(vl.body, -0.3);
    ctx.lineWidth = Math.max(1, k * 0.05);
    ctx.beginPath();
    ctx.arc(r.x0 + w / 2, r.y0 + h * 0.4, w * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#6b6b6b';
    for (let i = 0; i < 5; i++) ctx.fillRect(r.x0 + w * 0.46, r.y0 + h * (0.12 + i * 0.1), w * 0.08, h * 0.02);
  }
  // lights
  const ly = r.y0 + h * 0.76;
  const lr = Math.max(1.2, k * 0.12);
  if (o.moving) {
    const blink = Math.sin(t * 10) > 0;
    for (const lx of [r.x0 + w * 0.18, r.x0 + w * 0.82]) {
      drawGlow(ctx, lx, ly, lr * 6, 'rgba(255,250,200,0.55)');
      drawCircle(ctx, lx, ly, lr, '#fffbe0');
    }
    drawCircle(ctx, r.x0 + w / 2, r.y0 + h * 0.02, lr * 0.9, blink ? '#ff3b30' : '#ffb02e');
  } else {
    for (const lx of [r.x0 + w * 0.18, r.x0 + w * 0.82]) drawCircle(ctx, lx, ly, lr * 0.8, '#d32f2f');
  }
  if (L.railGlow) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = vl.stripe;
    ctx.lineWidth = Math.max(1, k * 0.04);
    ctx.strokeRect(r.x0 + 1, r.y0 + 1, w - 2, h * 0.86);
    ctx.restore();
  }
  if (L.id === 'snow') fillRoundRect(ctx, r.x0 - w * 0.02, r.y0 - h * 0.03, w * 1.04, h * 0.07, h * 0.03, '#ffffff');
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
  // side triangle
  const sx = visibleSide(v, x0, x1);
  if (sx !== null) {
    ctx.fillStyle = shade(L.ramp, -0.3);
    ctx.beginPath();
    ctx.moveTo(...P(sx, 0, k0));
    ctx.lineTo(...P(sx, ya, k0));
    ctx.lineTo(...P(sx, H, k1));
    ctx.lineTo(...P(sx, 0, k1));
    ctx.closePath();
    ctx.fill();
  }
  // slope
  ctx.fillStyle = L.ramp;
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
  // edges with hazard color
  ctx.strokeStyle = L.id === 'neon' ? '#2ef2ff' : '#ffd02e';
  ctx.lineWidth = Math.max(1, k0 * 0.06);
  ctx.beginPath();
  for (const x of [x0 + 0.04, x1 - 0.04]) {
    ctx.moveTo(...P(x, ya, k0));
    ctx.lineTo(...P(x, H, k1));
  }
  ctx.stroke();
}

function drawHurdle(ctx: CanvasRenderingContext2D, v: View, o: Obstacle, front: number, L: ZoneLook, t: number, brokenAge?: number): void {
  const cx = laneX(o.lane);
  const [c1, c2] = L.hurdle;
  if (brokenAge !== undefined) {
    // knocked over, lying flat
    const fall = clamp01(brokenAge / 0.25);
    const top = DASH.hurdleH * (1 - fall) + 0.05;
    const zf = front + fall * 0.9;
    const r = frontRect(v, zf, cx - 0.95, cx + 0.95, 0, top);
    if (!r) return;
    fillPath(ctx, c2, () => pathFlat(ctx, v, 0.04, cx - 0.95, cx + 0.95, front, front + 0.9 * fall + 0.1));
    ctx.fillStyle = c1;
    ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, Math.max(2, r.y1 - r.y0) * 0.4);
    return;
  }
  const r = frontRect(v, front, cx - 0.95, cx + 0.95, 0, DASH.hurdleH);
  if (!r) return;
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  if (L.id === 'neon') {
    // two emitters and a laser beam
    fillRoundRect(ctx, r.x0, r.y0, w * 0.1, h, 2, '#2a2540');
    fillRoundRect(ctx, r.x1 - w * 0.1, r.y0, w * 0.1, h, 2, '#2a2540');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flick = 0.7 + Math.sin(t * 30) * 0.3;
    for (const yy of [0.2, 0.55]) {
      ctx.fillStyle = `rgba(255,61,240,${0.35 * flick})`;
      ctx.fillRect(r.x0 + w * 0.08, r.y0 + h * yy - h * 0.08, w * 0.84, h * 0.16);
      ctx.fillStyle = '#ffd6fb';
      ctx.fillRect(r.x0 + w * 0.08, r.y0 + h * yy - h * 0.02, w * 0.84, h * 0.04);
    }
    ctx.restore();
    return;
  }
  // posts
  ctx.fillStyle = shade(c2, -0.35);
  ctx.fillRect(r.x0 + w * 0.06, r.y0, w * 0.06, h);
  ctx.fillRect(r.x1 - w * 0.12, r.y0, w * 0.06, h);
  ctx.fillRect(r.x0, r.y1 - h * 0.06, w * 0.18, h * 0.06);
  ctx.fillRect(r.x1 - w * 0.18, r.y1 - h * 0.06, w * 0.18, h * 0.06);
  if (L.id === 'desert') {
    // wooden fence rails
    fillRoundRect(ctx, r.x0, r.y0 + h * 0.05, w, h * 0.2, h * 0.1, c1);
    fillRoundRect(ctx, r.x0, r.y0 + h * 0.45, w, h * 0.2, h * 0.1, shade(c1, -0.1));
    return;
  }
  // striped board
  const by = r.y0;
  const bh = h * 0.45;
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x0, by, w, bh);
  ctx.clip();
  ctx.fillStyle = c1;
  ctx.fillRect(r.x0, by, w, bh);
  ctx.fillStyle = c2;
  const stripe = w / 6;
  ctx.beginPath();
  for (let i = -1; i < 7; i += 2) {
    const x = r.x0 + i * stripe;
    ctx.moveTo(x, by + bh);
    ctx.lineTo(x + stripe, by + bh);
    ctx.lineTo(x + stripe * 2, by);
    ctx.lineTo(x + stripe, by);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
  if (r.k > 20) {
    const on = Math.sin(t * 6 + o.z) > 0;
    drawCircle(ctx, r.x0 + w * 0.09, by - h * 0.06, h * 0.07, on ? '#ffb02e' : '#7a4a10');
  }
}

function drawBarrier(ctx: CanvasRenderingContext2D, v: View, o: Obstacle, front: number, L: ZoneLook, t: number): void {
  const cx = laneX(o.lane);
  const [c1, c2] = L.barrier;
  const x0 = cx - 0.92;
  const x1 = cx + 0.92;
  const H = DASH.barrierH;
  const r = drawBox(ctx, v, x0, x1, 0, H, front, front + o.len, {
    front: c1,
    side: shade(c1, -0.25),
    top: shade(c1, 0.1),
  });
  if (!r || r.k < 5) return;
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  switch (L.id) {
    case 'harbor': {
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
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(r.x0, r.y0 + h * 0.75, w, h * 0.25);
      const on = Math.sin(t * 5 + o.z) > 0;
      if (on) drawGlow(ctx, r.x0 + w / 2, r.y0 - h * 0.05, h * 0.4, 'rgba(255,170,40,0.7)');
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
    case 'desert': {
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
    case 'snow': {
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(r.x0 + w * 0.08, r.y0 + h * 0.1, w * 0.12, h * 0.6);
      ctx.strokeStyle = c2;
      ctx.lineWidth = Math.max(1, r.k * 0.03);
      ctx.beginPath();
      ctx.moveTo(r.x0 + w * 0.5, r.y0);
      ctx.lineTo(r.x0 + w * 0.6, r.y0 + h * 0.4);
      ctx.lineTo(r.x0 + w * 0.52, r.y0 + h * 0.7);
      ctx.stroke();
      fillRoundRect(ctx, r.x0 - w * 0.03, r.y0 - h * 0.08, w * 1.06, h * 0.16, h * 0.08, '#ffffff');
      break;
    }
  }
}

function drawBar(ctx: CanvasRenderingContext2D, v: View, o: Obstacle, front: number, L: ZoneLook, t: number): void {
  const cx = laneX(o.lane);
  const [c1, c2] = L.bar;
  const post = shade(c1, -0.45);
  drawBox(ctx, v, cx - 1, cx - 0.88, 0, DASH.barTop, front, front + o.len, { front: post, side: shade(post, -0.2), top: post });
  drawBox(ctx, v, cx + 0.88, cx + 1, 0, DASH.barTop, front, front + o.len, { front: post, side: shade(post, -0.2), top: post });
  const r = drawBox(ctx, v, cx - 1, cx + 1, DASH.barBottom, DASH.barTop, front, front + o.len, {
    front: c1,
    side: shade(c1, -0.3),
    top: shade(c1, 0.15),
  });
  if (!r || r.k < 5) return;
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  if (L.id === 'neon') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,61,240,${0.25 + 0.15 * Math.sin(t * 8)})`;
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
  if (L.id === 'snow') {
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
  const sx = visibleSide(v, x0, x1);
  if (L.id === 'harbor' && sx !== null) {
    // stacked crates: draw the side in two crates
    fillPath(ctx, shade(c1, -0.25), () => pathSide(ctx, v, sx, 0, H, front, z1));
    fillPath(ctx, c2, () => {
      pathSide(ctx, v, sx, H / 2 - 0.05, H / 2 + 0.05, front, z1);
      pathSide(ctx, v, sx, 0, H, front + o.len / 2 - 0.05, front + o.len / 2 + 0.05);
    });
  }
  const r = drawBox(ctx, v, x0, x1, 0, H, front, z1, {
    front: c1,
    side: L.id === 'harbor' ? 'rgba(0,0,0,0)' : shade(c1, -0.25),
    top: shade(c1, 0.12),
  });
  if (!r || r.k < 5) return;
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  const lw = Math.max(1, r.k * 0.05);
  switch (L.id) {
    case 'harbor': {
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
      if (r.k > 22) drawText(ctx, 'FISCH', r.x0 + w * 0.25, r.y0 + h * 0.78, { size: h * 0.07, color: '#5a3a1a' });
      break;
    }
    case 'neon': {
      // vending machine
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
    case 'desert': {
      // stacked water barrels
      for (const [bx, by] of [
        [0.27, 0.73],
        [0.73, 0.73],
        [0.5, 0.27],
      ]) {
        fillRoundRect(ctx, r.x0 + w * (bx - 0.22), r.y0 + h * (by - 0.22), w * 0.44, h * 0.44, w * 0.08, shade(c1, 0.05));
        ctx.fillStyle = c2;
        ctx.fillRect(r.x0 + w * (bx - 0.22), r.y0 + h * (by - 0.1), w * 0.44, h * 0.04);
        ctx.fillRect(r.x0 + w * (bx - 0.22), r.y0 + h * (by + 0.08), w * 0.44, h * 0.04);
      }
      break;
    }
    case 'snow': {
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
  magnet: '#2ef2ff',
  jump: '#7cff4d',
  shield: '#9d8bff',
  double: '#ffc21a',
};

export const POWER_NAMES: Record<PowerKind, string> = {
  magnet: 'Münz-Sauger',
  jump: 'Sprungfedern',
  shield: 'Schutzblase',
  double: 'Doppelpunkte',
};

/** The symbol of a power-up, centered at x/y with radius r. */
export function drawPowerIcon(ctx: CanvasRenderingContext2D, kind: PowerKind, x: number, y: number, r: number, t: number): void {
  const c = POWER_COLORS[kind];
  ctx.save();
  ctx.translate(x, y);
  switch (kind) {
    case 'magnet': {
      // a vortex that sucks in a coin
      ctx.strokeStyle = c;
      ctx.lineCap = 'round';
      ctx.lineWidth = r * 0.16;
      ctx.rotate(t * 3);
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a0 = (i * Math.PI * 2) / 3;
        ctx.moveTo(Math.cos(a0) * r * 0.85, Math.sin(a0) * r * 0.85);
        ctx.quadraticCurveTo(Math.cos(a0 + 0.9) * r * 0.75, Math.sin(a0 + 0.9) * r * 0.75, Math.cos(a0 + 1.6) * r * 0.35, Math.sin(a0 + 1.6) * r * 0.35);
      }
      ctx.stroke();
      ctx.rotate(-t * 3);
      drawCoin(ctx, 0, 0, r * 0.32, t, 'silver');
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
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(0.5, 'rgba(157,139,255,0.55)');
      g.addColorStop(1, 'rgba(90,70,220,0.85)');
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + Math.PI / 6;
        ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = r * 0.08;
      ctx.stroke();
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
  drawCircle(ctx, sx, sy, r, 'rgba(10,20,40,0.55)');
  ctx.strokeStyle = POWER_COLORS[kind];
  ctx.lineWidth = Math.max(1, r * 0.12);
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  drawPowerIcon(ctx, kind, sx, sy, r * 0.75, t);
}

// ---------------------------------------------------------------- the chasing drone

/** The security drone "Wachi". s = pixels per world unit. grab = 0..1 claws closing. */
export function drawDrone(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, alert: boolean, grab = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 100, s / 100);
  ctx.rotate(Math.sin(t * 2.3) * 0.06);
  // searchlight
  if (alert) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, 10, 0, 260);
    g.addColorStop(0, 'rgba(255,60,60,0.35)');
    g.addColorStop(1, 'rgba(255,60,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, 14);
    ctx.lineTo(12, 14);
    ctx.lineTo(-60 + Math.sin(t * 2) * 30, 260);
    ctx.lineTo(-150 + Math.sin(t * 2) * 30, 260);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // arms and rotors
  for (const side of [-1, 1]) {
    fillRoundRect(ctx, side > 0 ? 30 : -78, -20, 48, 9, 4, '#2b2f3a');
    fillRoundRect(ctx, side * 76 - 6, -32, 12, 16, 3, '#2b2f3a');
    const spin = Math.abs(Math.cos(t * 40 + side));
    ctx.fillStyle = 'rgba(230,240,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(side * 76, -34, 42 * (0.4 + spin * 0.6), 6, 0, 0, Math.PI * 2);
    ctx.fill();
    drawCircle(ctx, side * 76, -34, 5, '#14161c');
  }
  // claws
  const open = 1 - grab;
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#3a3f4c';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(side * 12, 26);
    ctx.lineTo(side * (16 + open * 14), 48);
    ctx.lineTo(side * (8 + open * 8), 60);
    ctx.stroke();
  }
  // body
  const body = ctx.createLinearGradient(0, -40, 0, 34);
  body.addColorStop(0, '#ffb347');
  body.addColorStop(0.55, '#ff8f1f');
  body.addColorStop(1, '#c4600c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, -4, 52, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  fillRoundRect(ctx, -46, 10, 92, 20, 10, '#2b2f3a');
  // hazard stripes
  ctx.save();
  ctx.beginPath();
  ctx.rect(-44, 14, 88, 10);
  ctx.clip();
  ctx.fillStyle = '#ffd02e';
  for (let i = -6; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 16, 24);
    ctx.lineTo(i * 16 + 8, 24);
    ctx.lineTo(i * 16 + 16, 14);
    ctx.lineTo(i * 16 + 8, 14);
    ctx.fill();
  }
  ctx.restore();
  // eye
  drawCircle(ctx, 0, -6, 22, '#14161c');
  drawCircle(ctx, 0, -6, 17, '#2a0a0a');
  const look = Math.sin(t * 1.7) * 6;
  drawGlow(ctx, look, -6, 26, alert ? 'rgba(255,40,40,0.9)' : 'rgba(255,120,40,0.6)');
  drawCircle(ctx, look, -6, 8, alert ? '#ff3030' : '#ff8a3d');
  drawCircle(ctx, look - 3, -9, 2.5, '#ffffff');
  // siren
  const red = Math.sin(t * 12) > 0;
  fillRoundRect(ctx, -10, -44, 20, 10, 4, '#2b2f3a');
  drawCircle(ctx, -4, -46, 5, red ? '#ff3b30' : '#5a1010');
  drawCircle(ctx, 4, -46, 5, red ? '#103a8a' : '#2f8bff');
  if (alert) drawGlow(ctx, red ? -4 : 4, -46, 30, red ? 'rgba(255,59,48,0.8)' : 'rgba(47,139,255,0.8)');
  ctx.restore();
}
