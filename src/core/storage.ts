export type Device = 'computer' | 'touch';

export interface SaveData {
  device: Device | null;
  coins: number;
  stackBest: number;
  pilotBest: number;
  ownedSkins: string[];
  selectedSkin: string;
  selectedWorld: string;
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const KEY = 'tapverse.save.v1';
const DEFAULT_SKIN = 'classic';

export function defaultSave(): SaveData {
  return {
    device: null,
    coins: 0,
    stackBest: 0,
    pilotBest: 0,
    ownedSkins: [DEFAULT_SKIN],
    selectedSkin: DEFAULT_SKIN,
    selectedWorld: 'meadow',
  };
}

function nonNegativeInt(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

/** Parses stored data defensively: anything broken falls back to defaults. */
export function parseSave(raw: string | null): SaveData {
  const fallback = defaultSave();
  if (!raw) return fallback;
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    const owned = Array.isArray(o.ownedSkins)
      ? o.ownedSkins.filter((s): s is string => typeof s === 'string')
      : [];
    const ownedSkins = Array.from(new Set([DEFAULT_SKIN, ...owned]));
    const selected = typeof o.selectedSkin === 'string' ? o.selectedSkin : DEFAULT_SKIN;
    return {
      device: o.device === 'computer' || o.device === 'touch' ? o.device : null,
      coins: nonNegativeInt(o.coins),
      stackBest: nonNegativeInt(o.stackBest),
      pilotBest: nonNegativeInt(o.pilotBest),
      ownedSkins,
      selectedSkin: ownedSkins.includes(selected) ? selected : DEFAULT_SKIN,
      selectedWorld: typeof o.selectedWorld === 'string' ? o.selectedWorld : fallback.selectedWorld,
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
