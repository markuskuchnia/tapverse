import { clamp, clamp01, mod } from '../../core/math';
import { HOP, type HopConfig } from './config';
import type { Palette } from './palette';

// ------------------------------------------------------------ world data

export type RowKind = 'grass' | 'road' | 'rail' | 'river';
/** Obstacles on a meadow. They all block the same way; the kind is only the look. */
export type PropKind =
  | 'tree'
  | 'tallTree'
  | 'pine'
  | 'rock'
  | 'bush'
  | 'stump'
  | 'fence'
  | 'lamp'
  | 'mailbox'
  | 'bench'
  | 'pumpkin'
  | 'snowman';
export type VehicleKind = 'car' | 'taxi' | 'police' | 'sport' | 'van' | 'truck' | 'bus';
export type FloaterKind = 'log' | 'raft' | 'pad' | 'hippo';
export type ItemKind = VehicleKind | FloaterKind;

/** A vehicle or a floating thing. Its position comes from the time alone (see itemX). */
export interface LaneItem {
  /** Position on the lane's loop at time 0. */
  u: number;
  len: number;
  kind: ItemKind;
  /** Variation seed: color and model details come from it. */
  color: number;
  /** Diving hippos only: offset of the diving cycle in seconds. */
  sink?: number;
}

/**
 * Items move around a loop that is longer than the screen. The part outside the
 * screen (pad on each side) is longer than the longest item, so items never pop up.
 */
export interface Lane {
  dir: 1 | -1;
  /** Pixels per second; 0 for still lanes (lily pads). */
  speed: number;
  loop: number;
  pad: number;
  items: LaneItem[];
}

/**
 * A train comes every `period` seconds. Each cycle: warning light for trainWarn seconds,
 * then the train rushes through, then the rail is quiet.
 */
export interface Train {
  dir: 1 | -1;
  speed: number;
  /** Number of cars incl. the engine. */
  cars: number;
  len: number;
  period: number;
  phase: number;
  color: number;
}

interface RowBase {
  index: number;
  pal: Palette;
}

export interface GrassRow extends RowBase {
  kind: 'grass';
  /** One entry per column: an obstacle or null (walkable). */
  props: (PropKind | null)[];
  coins: boolean[];
}

export interface RoadRow extends RowBase {
  kind: 'road';
  lane: Lane;
  /** Position inside the group of road lanes (0 = nearest). */
  laneInGroup: number;
  groupSize: number;
}

export interface RailRow extends RowBase {
  kind: 'rail';
  train: Train;
}

export interface RiverRow extends RowBase {
  kind: 'river';
  lane: Lane;
  /** True: lily pads that do not move. */
  still: boolean;
}

export type Row = GrassRow | RoadRow | RailRow | RiverRow;

export type MoveDir = 'up' | 'left' | 'right';
export type Death = 'car' | 'train' | 'water' | 'edge' | 'storm' | 'sink';

// ------------------------------------------------------------ grid

export function colX(col: number, cfg: HopConfig = HOP): number {
  return col * cfg.tile + cfg.tile / 2;
}

/** Nearest column to a pixel position, always inside the field. */
export function snapCol(x: number, cfg: HopConfig = HOP): number {
  return clamp(Math.round((x - cfg.tile / 2) / cfg.tile), 0, cfg.cols - 1);
}

export function fieldWidth(cfg: HopConfig = HOP): number {
  return cfg.cols * cfg.tile;
}

// ------------------------------------------------------------ difficulty, pressure, music

/** 0 at the start, 1 at the hardest (capped). */
export function difficulty(row: number, cfg: HopConfig = HOP): number {
  return clamp01(row / cfg.difficultyRows);
}

export function lerpRange(range: readonly [number, number], d: number): number {
  return range[0] + (range[1] - range[0]) * d;
}

/** Speed of the pixel storm (camera scroll) in rows per second, after `time` seconds of play. */
export function scrollSpeed(time: number, cfg: HopConfig = HOP): number {
  return Math.min(cfg.scrollMax, cfg.scrollStart + cfg.scrollAccel * Math.max(0, time));
}

export function musicFor(score: number, cfg: HopConfig = HOP): string {
  let id = cfg.music[0].id;
  for (const m of cfg.music) if (score >= m.from) id = m.id;
  return id;
}

// ------------------------------------------------------------ lanes

/** Left edge of an item on screen at time t. */
export function itemX(lane: Lane, item: LaneItem, t: number): number {
  return mod(item.u + lane.dir * lane.speed * t, lane.loop) - lane.pad;
}

/** True if a vehicle touches the player (center px). */
export function vehicleHit(lane: Lane, t: number, px: number, cfg: HopConfig = HOP): boolean {
  const half = cfg.playerHalf;
  for (const item of lane.items) {
    const x = itemX(lane, item, t);
    if (px + half > x + cfg.vehicleInset && px - half < x + item.len - cfg.vehicleInset) return true;
  }
  return false;
}

export type SinkPhase = 'up' | 'warn' | 'down';

/**
 * Diving cycle of a hippo: up (safe), warn (still safe, bubbles and sinking),
 * down (under water, not safe). Items without `sink` are always up.
 */
export function sinkPhase(item: LaneItem, t: number, cfg: HopConfig = HOP): SinkPhase {
  if (item.sink === undefined) return 'up';
  const c = mod(t + item.sink, cfg.sinkPeriod);
  if (c < cfg.sinkPeriod - cfg.sinkWarn - cfg.sinkDown) return 'up';
  return c < cfg.sinkPeriod - cfg.sinkDown ? 'warn' : 'down';
}

/** 0 = fully up, 1 = fully under water (smooth, for drawing). */
export function sinkDepth(item: LaneItem, t: number, cfg: HopConfig = HOP): number {
  if (item.sink === undefined) return 0;
  const c = mod(t + item.sink, cfg.sinkPeriod);
  const warnStart = cfg.sinkPeriod - cfg.sinkWarn - cfg.sinkDown;
  if (c < warnStart) return c < 0.25 ? 1 - c / 0.25 : 0;
  if (c < warnStart + cfg.sinkWarn) return ((c - warnStart) / cfg.sinkWarn) * 0.55;
  return 1;
}

function onItem(lane: Lane, item: LaneItem, t: number, px: number, cfg: HopConfig): boolean {
  const x = itemX(lane, item, t);
  return px >= x - cfg.floaterTolerance && px <= x + item.len + cfg.floaterTolerance;
}

/** Index of the floating thing under the player, or -1 (water). Diving hippos under water do not count. */
export function floaterAt(lane: Lane, t: number, px: number, cfg: HopConfig = HOP): number {
  for (let i = 0; i < lane.items.length; i++) {
    if (sinkPhase(lane.items[i], t, cfg) === 'down') continue;
    if (onItem(lane, lane.items[i], t, px, cfg)) return i;
  }
  return -1;
}

/** True if a diving hippo is under water right here (for the death message). */
export function sunkAt(lane: Lane, t: number, px: number, cfg: HopConfig = HOP): boolean {
  return lane.items.some((it) => sinkPhase(it, t, cfg) === 'down' && onItem(lane, it, t, px, cfg));
}

/** Shortest free stretch between two items on the loop (cyclic). */
export function minGap(lane: Lane): number {
  return gaps(lane).reduce((m, g) => Math.min(m, g), Infinity);
}

export function maxGap(lane: Lane): number {
  return gaps(lane).reduce((m, g) => Math.max(m, g), 0);
}

function gaps(lane: Lane): number[] {
  const items = [...lane.items].sort((a, b) => a.u - b.u);
  return items.map((it, i) => {
    const next = items[(i + 1) % items.length];
    const nextU = i + 1 < items.length ? next.u : next.u + lane.loop;
    return nextU - (it.u + it.len);
  });
}

/** Seconds a fixed spot on the road stays free between two vehicles, at least. */
export function roadWindow(lane: Lane, cfg: HopConfig = HOP): number {
  if (lane.speed <= 0) return Infinity;
  return (minGap(lane) + 2 * cfg.vehicleInset - 2 * cfg.playerHalf) / lane.speed;
}

// ------------------------------------------------------------ trains

export function trainPassTime(train: Train, cfg: HopConfig = HOP): number {
  return (fieldWidth(cfg) + train.len) / train.speed;
}

export interface TrainState {
  /** Number of the current cycle (changes when a new warning starts). */
  cycle: number;
  /** Seconds since this cycle's warning started. */
  sinceWarn: number;
  /** The light blinks: from the warning until the train has left. */
  light: boolean;
  /** Train on screen: left and right edge, or null. */
  span: [number, number] | null;
}

export function trainState(train: Train, t: number, cfg: HopConfig = HOP): TrainState {
  const total = t + train.phase;
  const cycle = Math.floor(total / train.period);
  const c = total - cycle * train.period;
  const head = (c - cfg.trainWarn) * train.speed;
  const width = fieldWidth(cfg);
  let span: [number, number] | null = null;
  if (c >= cfg.trainWarn && head - train.len < width) {
    // head moves from 0 to the far side; mirrored for trains going left
    const a = head - train.len;
    span = train.dir > 0 ? [a, head] : [width - head, width - a];
  }
  return { cycle, sinceWarn: c, light: c < cfg.trainWarn + trainPassTime(train, cfg), span };
}

export function trainHit(train: Train, t: number, px: number, cfg: HopConfig = HOP): boolean {
  const s = trainState(train, t, cfg).span;
  return s !== null && px + cfg.playerHalf > s[0] && px - cfg.playerHalf < s[1];
}

// ------------------------------------------------------------ movement

export interface Target {
  row: number;
  x: number;
}

function isMovingRiver(row: Row): boolean {
  return row.kind === 'river' && !row.still;
}

export function isBlocked(row: Row, col: number): boolean {
  return row.kind === 'grass' && row.props[col] !== null;
}

/**
 * Where a move goes, or null if it is not allowed (tree in the way, edge of the field).
 * There is no backward move.
 */
export function planMove(
  current: Row,
  next: Row,
  x: number,
  dir: MoveDir,
  cfg: HopConfig = HOP,
): Target | null {
  if (dir === 'up') {
    if (isMovingRiver(next) && isMovingRiver(current)) return { row: next.index, x };
    const col = snapCol(x, cfg);
    if (isBlocked(next, col)) return null;
    return { row: next.index, x: colX(col, cfg) };
  }
  const step = dir === 'left' ? -1 : 1;
  if (isMovingRiver(current)) {
    const nx = x + step * cfg.tile;
    if (nx < cfg.tile * 0.4 || nx > fieldWidth(cfg) - cfg.tile * 0.4) return null;
    return { row: current.index, x: nx };
  }
  const col = snapCol(x, cfg) + step;
  if (col < 0 || col >= cfg.cols || isBlocked(current, col)) return null;
  return { row: current.index, x: colX(col, cfg) };
}

/** After landing: is there ground under the player? */
export function landsSafely(row: Row, x: number, t: number, cfg: HopConfig = HOP): boolean {
  return row.kind !== 'river' || floaterAt(row.lane, t, x, cfg) >= 0;
}

/** What kills a player standing (or hopping) in this row, if anything. */
export function hazardAt(row: Row, x: number, t: number, cfg: HopConfig = HOP): Death | null {
  if (row.kind === 'road' && vehicleHit(row.lane, t, x, cfg)) return 'car';
  if (row.kind === 'rail' && trainHit(row.train, t, x, cfg)) return 'train';
  return null;
}

/** Drift of a player standing on a log: new x, or null if carried off the edge. */
export function carry(row: Row, x: number, dt: number, cfg: HopConfig = HOP): number | null {
  if (row.kind !== 'river' || row.still) return x;
  const nx = x + row.lane.dir * row.lane.speed * dt;
  return nx < 0 || nx > fieldWidth(cfg) ? null : nx;
}
