import { describe, expect, it } from 'vitest';
import { DASH_CUT_FLAG, DASH_RECORD_CUT, DASH_RESTORE_FLAG, SLAM_THUMB_FLAG, defaultGameSave, defaultSave, parseSave } from './storage';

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

  it('moves the Daumen-Duell coins to Slam Hop once; hand designs are dropped, other games stay', () => {
    const old = {
      thumb: { coins: 345, best: 9, level: 3, owned: ['classic', 'tattoo', 'gold'], selected: 'gold', progress: { botLevel: 2 } },
      kick: { coins: 77, best: 4, level: 8, owned: ['beach'], selected: 'beach', progress: { 'stars-1': 3 } },
      dash: { coins: 1200, best: 5000, progress: { [DASH_CUT_FLAG]: 1, [DASH_RESTORE_FLAG]: 1 } },
      pilotCoins: 40,
      lastGame: 'thumb',
    };
    const once = parseSave(JSON.stringify(old));
    expect(once.slam.coins).toBe(345);
    expect(once.slam.best).toBe(0);
    expect(once.slam.owned).toEqual(['classic']);
    expect(once.slam.selected).toBe('classic');
    expect(once.slam.progress[SLAM_THUMB_FLAG]).toBe(1);
    expect(once.lastGame).toBe('slam');
    expect('thumb' in once).toBe(false);
    expect(once.kick.coins).toBe(77);
    expect(once.kick.owned).toEqual(['classic', 'beach']);
    expect(once.dash.coins).toBe(1200);
    expect(once.dash.best).toBe(5000);
    expect(once.pilotCoins).toBe(40);
    // saved and loaded again: no second transfer, the old key is gone
    const json = JSON.stringify(once);
    expect(json).not.toContain('"thumb"');
    once.slam.coins -= 100;
    expect(parseSave(JSON.stringify(once)).slam.coins).toBe(245);
  });

  it('does not transfer twice even if an old thumb key is still stored next to Slam Hop', () => {
    const both = {
      slam: { coins: 20, best: 80, owned: ['classic', 'neon'], selected: 'neon', progress: { [SLAM_THUMB_FLAG]: 1, played: 1 } },
      thumb: { coins: 500 },
    };
    const parsed = parseSave(JSON.stringify(both));
    expect(parsed.slam.coins).toBe(20);
    expect(parsed.slam.best).toBe(80);
    expect(parsed.slam.selected).toBe('neon');
  });

  it('a new device or a save from before the Daumen-Duell has nothing to transfer', () => {
    const fresh = defaultSave();
    expect(fresh.slam.coins).toBe(0);
    expect(fresh.slam.progress[SLAM_THUMB_FLAG]).toBe(1);
    expect(parseSave(JSON.stringify(fresh)).slam.coins).toBe(0);
    const older = parseSave(JSON.stringify({ pilotCoins: 3, thumb: 'kaputt' }));
    expect(older.slam.coins).toBe(0);
    expect(older.slam.progress[SLAM_THUMB_FLAG]).toBe(1);
    expect(older.pilotCoins).toBe(3);
  });
  it('a save from before Nose Up gets a fresh Nose Up save; the other games keep theirs', () => {
    const old = defaultSave() as unknown as Record<string, unknown>;
    delete old.nose;
    (old.kick as { coins: number }).coins = 321;
    (old.slam as { best: number }).best = 44;
    const parsed = parseSave(JSON.stringify(old));
    expect(parsed.nose).toEqual(defaultGameSave());
    expect(parsed.kick.coins).toBe(321);
    expect(parsed.slam.best).toBe(44);
    const kept = parseSave(
      JSON.stringify({ nose: { coins: 900, best: 5123, owned: ['mint', 7], selected: 'mint', progress: { played: 1, kills: 12 }, picks: { steer: 'touch' } } }),
    );
    expect(kept.nose).toMatchObject({ coins: 900, best: 5123, selected: 'mint', progress: { played: 1, kills: 12 }, picks: { steer: 'touch' } });
    expect(kept.nose.owned).toEqual(['classic', 'mint']);
    expect(parseSave(JSON.stringify({ nose: 'kaputt' })).nose).toEqual(defaultGameSave());
  });
});
