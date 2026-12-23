import { describe, expect, it } from 'vitest';
import { defaultSave, parseSave } from './storage';

describe('parseSave', () => {
  it('returns defaults for missing or broken data', () => {
    expect(parseSave(null)).toEqual(defaultSave());
    expect(parseSave('kaputt{')).toEqual(defaultSave());
    expect(parseSave('null')).toEqual(defaultSave());
  });

  it('keeps valid values', () => {
    const data = { ...defaultSave(), device: 'touch', coins: 42, pilotBest: 17, ownedSkins: ['classic', 'ninja'], selectedSkin: 'ninja' };
    expect(parseSave(JSON.stringify(data))).toEqual(data);
  });

  it('repairs invalid values', () => {
    const parsed = parseSave(
      JSON.stringify({ device: 'toaster', coins: -5, stackBest: 'viel', ownedSkins: ['ninja'], selectedSkin: 'king' }),
    );
    expect(parsed.device).toBeNull();
    expect(parsed.coins).toBe(0);
    expect(parsed.stackBest).toBe(0);
    expect(parsed.ownedSkins).toEqual(['classic', 'ninja']);
    expect(parsed.selectedSkin).toBe('classic');
  });
});
