import { describe, expect, it } from 'vitest';
import { defaultSave, parseSave } from './storage';

describe('parseSave', () => {
  it('returns defaults for missing or broken data', () => {
    expect(parseSave(null)).toEqual(defaultSave());
    expect(parseSave('kaputt{')).toEqual(defaultSave());
    expect(parseSave('null')).toEqual(defaultSave());
  });

  it('keeps valid values', () => {
    const data = {
      ...defaultSave(),
      device: 'touch',
      stackCoins: 7,
      pilotCoins: 42,
      pilotBest: 17,
      ownedSkins: ['classic', 'ninja'],
      selectedSkin: 'ninja',
      ownedBlocks: ['classic', 'glass'],
      selectedBlock: 'glass',
      musicOn: false,
    };
    expect(parseSave(JSON.stringify(data))).toEqual(data);
  });

  it('moves the shared coins of version 1 to Pixel Pilot', () => {
    const parsed = parseSave(JSON.stringify({ coins: 33, stackBest: 12 }));
    expect(parsed.pilotCoins).toBe(33);
    expect(parsed.stackCoins).toBe(0);
    expect(parsed.stackBest).toBe(12);
  });

  it('repairs invalid values', () => {
    const parsed = parseSave(
      JSON.stringify({
        device: 'toaster',
        pilotCoins: -5,
        stackBest: 'viel',
        ownedSkins: ['ninja'],
        selectedSkin: 'king',
        selectedBlock: 'gold',
      }),
    );
    expect(parsed.device).toBeNull();
    expect(parsed.pilotCoins).toBe(0);
    expect(parsed.stackBest).toBe(0);
    expect(parsed.ownedSkins).toEqual(['classic', 'ninja']);
    expect(parsed.selectedSkin).toBe('classic');
    expect(parsed.selectedBlock).toBe('classic');
    expect(parsed.musicOn).toBe(true);
  });
});
