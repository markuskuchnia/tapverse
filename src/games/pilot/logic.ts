import { PILOT, type PilotConfig } from './config';

export interface Pillar {
  /** Left edge. */
  x: number;
  /** Vertical center of the gap. */
  gapY: number;
  gapH: number;
  scored: boolean;
  /** Coin position inside the gap, or null if this pillar has no coin. */
  coinY: number | null;
  coinTaken: boolean;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function groundTop(cfg: PilotConfig = PILOT): number {
  return cfg.worldHeight - cfg.groundHeight;
}

/** Gets harder with every point: narrower gaps, higher speed, both capped. */
export function difficulty(score: number, cfg: PilotConfig = PILOT): { gap: number; speed: number } {
  return {
    gap: Math.max(cfg.gapMin, cfg.gapStart - cfg.gapShrinkPerPoint * score),
    speed: Math.min(cfg.speedMax, cfg.speedStart + cfg.speedPerPoint * score),
  };
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function playerRect(y: number, cfg: PilotConfig = PILOT): Rect {
  const s = cfg.playerSize - 2 * cfg.hitboxInset;
  return { x: cfg.playerX - s / 2, y: y - s / 2, w: s, h: s };
}

export function pillarRects(p: Pillar, cfg: PilotConfig = PILOT): [Rect, Rect] {
  const gapTop = p.gapY - p.gapH / 2;
  const gapBottom = p.gapY + p.gapH / 2;
  return [
    { x: p.x, y: -10000, w: cfg.pillarWidth, h: 10000 + gapTop },
    { x: p.x, y: gapBottom, w: cfg.pillarWidth, h: 10000 },
  ];
}

export function hitsPillar(y: number, p: Pillar, cfg: PilotConfig = PILOT): boolean {
  const me = playerRect(y, cfg);
  return pillarRects(p, cfg).some((r) => overlaps(me, r));
}

/** The ground uses the full size: touching it visibly ends the flight. */
export function hitsGround(y: number, cfg: PilotConfig = PILOT): boolean {
  return y + cfg.playerSize / 2 >= groundTop(cfg);
}

export function touchesCoin(y: number, p: Pillar, cfg: PilotConfig = PILOT): boolean {
  if (p.coinY === null || p.coinTaken) return false;
  const dx = cfg.playerX - (p.x + cfg.pillarWidth / 2);
  const dy = y - p.coinY;
  const reach = cfg.playerSize / 2 + cfg.coinSize / 2;
  return dx * dx + dy * dy <= reach * reach;
}

/** Picks the next gap position: inside the safe area and not too far from the previous one. */
export function nextGapY(
  prev: number | null,
  gapH: number,
  rand: () => number,
  cfg: PilotConfig = PILOT,
): number {
  const minY = cfg.gapMargin + gapH / 2;
  const maxY = groundTop(cfg) - cfg.gapMargin - gapH / 2;
  let lo = minY;
  let hi = maxY;
  if (prev !== null) {
    lo = Math.max(minY, prev - cfg.maxGapShift);
    hi = Math.min(maxY, prev + cfg.maxGapShift);
  }
  return lo + rand() * (hi - lo);
}
