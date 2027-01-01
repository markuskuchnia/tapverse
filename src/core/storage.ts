export type Device = 'computer' | 'touch';

export type GameId = 'stack' | 'pilot' | 'beat' | 'spin' | 'hop' | 'rico' | 'dash' | 'slam' | 'kick' | 'nose';
export const GAME_IDS: readonly GameId[] = ['stack', 'pilot', 'beat', 'spin', 'hop', 'rico', 'dash', 'slam', 'kick', 'nose'];

/**
 * Save data of one of the newer games (Beat Rush, Spin Drop, Hop Town, Rico Shot, Street Dash, Slam Hop, Kick Flick, Nose Up).
 * Every game uses the fields it needs and ignores the rest.
 */
export interface GameSave {
  /** This game's own coins. */
  coins: number;
  /** Best score (or best level, as the game defines it). */
  best: number;
  /** Current or highest unlocked level, as the game defines it. Starts at 1. */
  level: number;
  /** Bought items; always contains 'classic'. */
  owned: string[];
  /** Selected item, one of owned. */
  selected: string;
  /** Free per-game numbers, e.g. best percent per level: { 'level-1': 100 }. */
  progress: Record<string, number>;
  /**
   * Extra selections per category besides `selected`, e.g. { drone: 'classic', pet: 'none' }.
   * Items of extra categories go into `owned` with a prefix, e.g. 'drone:rocket'.
   */
  picks: Record<string, string>;
}

export interface SaveData {
  device: Device | null;
  /** Each game has its own coins. */
  stackCoins: number;
  pilotCoins: number;
  stackBest: number;
  pilotBest: number;
  ownedSkins: string[];
  selectedSkin: string;
  selectedWorld: string;
  ownedBlocks: string[];
  selectedBlock: string;
  beat: GameSave;
  spin: GameSave;
  hop: GameSave;
  rico: GameSave;
  dash: GameSave;
  slam: GameSave;
  kick: GameSave;
  /** Nose Up (since 2027-01-01). Older saves get a fresh one; `picks.steer` = 'tilt' | 'touch'. */
  nose: GameSave;
  /** Game opened last; shown big on the home screen. */
  lastGame: GameId;
  musicOn: boolean;
  sfxOn: boolean;
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const KEY = 'tapverse.save.v1';
const DEFAULT_SKIN = 'classic';
const DEFAULT_BLOCK = 'classic';
const DEFAULT_ITEM = 'classic';

export function defaultGameSave(): GameSave {
  return { coins: 0, best: 0, level: 1, owned: [DEFAULT_ITEM], selected: DEFAULT_ITEM, progress: {}, picks: {} };
}

/**
 * Street Dash version 6 cut old records once by 20000 (flag `record-cut-v6`). The player wanted
 * them back, so version 7 adds the 20000 again, once, to every save that was cut (flag
 * `record-restore-v7`). A record that the cut set to 0 stays 0: its old value is unknown.
 */
export const DASH_RECORD_CUT = 20_000;
export const DASH_CUT_FLAG = 'record-cut-v6';
export const DASH_RESTORE_FLAG = 'record-restore-v7';

function defaultDashSave(): GameSave {
  const dash = defaultGameSave();
  // a new save has nothing to cut or restore
  dash.progress[DASH_CUT_FLAG] = 1;
  dash.progress[DASH_RESTORE_FLAG] = 1;
  return dash;
}

/** Gives back the 20000 that version 6 took from an old record, once (coins and items stay). */
function migrateDash(dash: GameSave): GameSave {
  if ((dash.progress[DASH_RESTORE_FLAG] ?? 0) >= 1) return dash;
  const wasCut = (dash.progress[DASH_CUT_FLAG] ?? 0) >= 1;
  if (wasCut && dash.best > 0) dash.best += DASH_RECORD_CUT;
  dash.progress[DASH_CUT_FLAG] = 1;
  dash.progress[DASH_RESTORE_FLAG] = 1;
  return dash;
}

/**
 * Slam Hop replaced the Daumen-Duell (save key `thumb`). Its bronze coins move over to
 * Slam Hop once (flag `thumb-coins` in `slam.progress`); the hand designs are dropped.
 * The `thumb` key is no longer written, so the old save disappears with the next save.
 */
export const SLAM_THUMB_FLAG = 'thumb-coins';

function defaultSlamSave(): GameSave {
  const slam = defaultGameSave();
  // a new save has no Daumen-Duell coins to take over
  slam.progress[SLAM_THUMB_FLAG] = 1;
  return slam;
}

/** Adds the coins of the old Daumen-Duell save to Slam Hop, once. */
function migrateSlam(slam: GameSave, oldThumb: unknown): GameSave {
  if ((slam.progress[SLAM_THUMB_FLAG] ?? 0) >= 1) return slam;
  slam.coins += parseGameSave(oldThumb).coins;
  slam.progress[SLAM_THUMB_FLAG] = 1;
  return slam;
}

export function defaultSave(): SaveData {
  return {
    device: null,
    stackCoins: 0,
    pilotCoins: 0,
    stackBest: 0,
    pilotBest: 0,
    ownedSkins: [DEFAULT_SKIN],
    selectedSkin: DEFAULT_SKIN,
    selectedWorld: 'meadow',
    ownedBlocks: [DEFAULT_BLOCK],
    selectedBlock: DEFAULT_BLOCK,
    beat: defaultGameSave(),
    spin: defaultGameSave(),
    hop: defaultGameSave(),
    rico: defaultGameSave(),
    dash: defaultDashSave(),
    slam: defaultSlamSave(),
    kick: defaultGameSave(),
    nose: defaultGameSave(),
    lastGame: 'beat',
    musicOn: true,
    sfxOn: true,
  };
}

function nonNegativeInt(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

function ownedList(v: unknown, always: string): string[] {
  const list = Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : [];
  return Array.from(new Set([always, ...list]));
}

function selection(v: unknown, owned: string[], fallback: string): string {
  return typeof v === 'string' && owned.includes(v) ? v : fallback;
}

function parseGameSave(v: unknown): GameSave {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return defaultGameSave();
  const o = v as Record<string, unknown>;
  const owned = ownedList(o.owned, DEFAULT_ITEM);
  const progress: Record<string, number> = {};
  if (typeof o.progress === 'object' && o.progress !== null && !Array.isArray(o.progress)) {
    for (const [k, n] of Object.entries(o.progress as Record<string, unknown>)) progress[k] = nonNegativeInt(n);
  }
  const picks: Record<string, string> = {};
  if (typeof o.picks === 'object' && o.picks !== null && !Array.isArray(o.picks)) {
    for (const [k, n] of Object.entries(o.picks as Record<string, unknown>)) if (typeof n === 'string') picks[k] = n;
  }
  return {
    coins: nonNegativeInt(o.coins),
    best: nonNegativeInt(o.best),
    level: Math.max(1, nonNegativeInt(o.level)),
    owned,
    selected: selection(o.selected, owned, DEFAULT_ITEM),
    progress,
    picks,
  };
}

/** Parses stored data defensively: anything broken falls back to defaults. */
export function parseSave(raw: string | null): SaveData {
  const fallback = defaultSave();
  if (!raw) return fallback;
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    const ownedSkins = ownedList(o.ownedSkins, DEFAULT_SKIN);
    const ownedBlocks = ownedList(o.ownedBlocks, DEFAULT_BLOCK);
    return {
      device: o.device === 'computer' || o.device === 'touch' ? o.device : null,
      stackCoins: nonNegativeInt(o.stackCoins),
      // Version 1 had one shared coin balance: it now belongs to Pixel Pilot.
      pilotCoins: nonNegativeInt(o.pilotCoins ?? o.coins),
      stackBest: nonNegativeInt(o.stackBest),
      pilotBest: nonNegativeInt(o.pilotBest),
      ownedSkins,
      selectedSkin: selection(o.selectedSkin, ownedSkins, DEFAULT_SKIN),
      selectedWorld: typeof o.selectedWorld === 'string' ? o.selectedWorld : fallback.selectedWorld,
      ownedBlocks,
      selectedBlock: selection(o.selectedBlock, ownedBlocks, DEFAULT_BLOCK),
      beat: parseGameSave(o.beat),
      spin: parseGameSave(o.spin),
      hop: parseGameSave(o.hop),
      rico: parseGameSave(o.rico),
      dash: migrateDash(parseGameSave(o.dash)),
      slam: migrateSlam(parseGameSave(o.slam), o.thumb),
      kick: parseGameSave(o.kick),
      // a save from before Nose Up has no `nose` key: it starts fresh, everything else stays
      nose: parseGameSave(o.nose),
      // the Daumen-Duell's tile now holds Slam Hop
      lastGame: o.lastGame === 'thumb' ? 'slam' : GAME_IDS.includes(o.lastGame as GameId) ? (o.lastGame as GameId) : fallback.lastGame,
      musicOn: o.musicOn !== false,
      sfxOn: o.sfxOn !== false,
    };
  } catch {
    return fallback;
  }
}

export function loadSave(store: KeyValueStore): SaveData {
  try {
    return parseSave(store.getItem(KEY));
  } catch {
    return defaultSave();
  }
}

export function writeSave(store: KeyValueStore, data: SaveData): void {
  try {
    store.setItem(KEY, JSON.stringify(data));
  } catch {
    // Storage can be unavailable (e.g. private mode); the game still works without saving.
  }
}
