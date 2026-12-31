import { describe, expect, it } from 'vitest';
import { DASH_CUT_FLAG, DASH_RECORD_CUT, DASH_RESTORE_FLAG, defaultSave, parseSave } from './storage';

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

  it('keeps and repairs the save data of the newer games', () => {
    const parsed = parseSave(
      JSON.stringify({
        beat: {
          coins: 12,
          best: 3,
          level: 4,
          owned: ['ufo'],
          selected: 'ufo',
          progress: { 'level-1': 100, bad: 'x' },
          picks: { pet: 'cat', broken: 5 },
        },
        spin: { coins: -5, level: 0, owned: 'kaputt', selected: 'nope' },
        hop: 'kaputt',
        lastGame: 'hop',
      }),
    );
    expect(parsed.beat).toEqual({
      coins: 12,
      best: 3,
      level: 4,
      owned: ['classic', 'ufo'],
      selected: 'ufo',
      progress: { 'level-1': 100, bad: 0 },
      picks: { pet: 'cat' },
    });
    expect(parsed.spin).toEqual({
      coins: 0,
      best: 0,
      level: 1,
      owned: ['classic'],
      selected: 'classic',
      progress: {},
      picks: {},
    });
    expect(parsed.hop.owned).toEqual(['classic']);
    expect(parsed.lastGame).toBe('hop');
    expect(parseSave(JSON.stringify({ lastGame: 'tetris' })).lastGame).toBe('beat');
  });

  it('keeps and repairs the Kick Flick save data', () => {
    const parsed = parseSave(
      JSON.stringify({
        kick: { coins: 450, best: 7, level: 12, owned: ['beach', 3], selected: 'beach', progress: { 'stars-1': 3, 'points-1': 1200 } },
        lastGame: 'kick',
      }),
    );
    expect(parsed.kick).toEqual({
      coins: 450,
      best: 7,
      level: 12,
      owned: ['classic', 'beach'],
      selected: 'beach',
      progress: { 'stars-1': 3, 'points-1': 1200 },
      picks: {},
    });
    expect(parsed.lastGame).toBe('kick');
    const broken = parseSave(JSON.stringify({ kick: 'kaputt' }));
    expect(broken.kick.coins).toBe(0);
    expect(broken.kick.level).toBe(1);
    expect(broken.kick.selected).toBe('classic');
  });

  it('gives back the 20000 that version 6 cut from a Street Dash record, once', () => {
    const cut = {
      dash: { coins: 4321, best: 37_500, level: 1, owned: ['mila'], selected: 'mila', progress: { runs: 12, [DASH_CUT_FLAG]: 1 }, picks: { pet: 'cat' } },
      beat: { coins: 5, best: 30_000, level: 2 },
    };
    const once = parseSave(JSON.stringify(cut));
    expect(DASH_RECORD_CUT).toBe(20_000);
    expect(once.dash.best).toBe(57_500);
    expect(once.dash.coins).toBe(4321);
    expect(once.dash.owned).toEqual(['classic', 'mila']);
    expect(once.dash.selected).toBe('mila');
    expect(once.dash.picks).toEqual({ pet: 'cat' });
    expect(once.dash.progress.runs).toBe(12);
    expect(once.dash.progress[DASH_RESTORE_FLAG]).toBe(1);
    // other games are not touched
    expect(once.beat.best).toBe(30_000);
    // loading again does not add a second time
    expect(parseSave(JSON.stringify(once)).dash.best).toBe(57_500);
  });

  it('leaves records alone that were never cut, and a cut to 0 stays 0', () => {
    // a device that never loaded version 6
    const never = parseSave(JSON.stringify({ dash: { best: 45_000 } }));
    expect(never.dash.best).toBe(45_000);
    expect(never.dash.progress[DASH_CUT_FLAG]).toBe(1);
    expect(parseSave(JSON.stringify(never)).dash.best).toBe(45_000);
    // version 6 cut it to 0: the old value is unknown
    expect(parseSave(JSON.stringify({ dash: { best: 0, progress: { [DASH_CUT_FLAG]: 1 } } })).dash.best).toBe(0);
    // a new device
    const fresh = defaultSave();
    expect(fresh.dash.progress[DASH_RESTORE_FLAG]).toBe(1);
    fresh.dash.best = 25_000;
    expect(parseSave(JSON.stringify(fresh)).dash.best).toBe(25_000);
    // a save from before Street Dash existed
    expect(parseSave(JSON.stringify({ pilotCoins: 3 })).dash.best).toBe(0);
  });
});
