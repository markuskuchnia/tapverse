export type Device = 'computer' | 'touch';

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
