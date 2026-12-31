import { describe, expect, it } from 'vitest';
import { defaultGameSave } from '../../core/storage';
import { DRONES } from './drones';
import { PETS } from './pets';
import { QUESTS, checkQuests, questDone, questProgress, questRewards, questsReachedLive, recordRun, type RunResult } from './quests';
import { RUNNERS } from './runners';

function run(over: Partial<RunResult> = {}): RunResult {
  return {
    distance: 1000,
    coins: 50,
    score: 2000,
    world: 2,
    stats: { jumps: 20, doubleJumps: 0, hovers: 0, rolls: 10, powers: 2, jetpacks: 0, roofs: 3, shields: 0, pogos: 0, clean: 800 },
    ...over,
  };
}

describe('Street Dash quests', () => {
  it('every quest has a unique id and every quest item points to a real quest', () => {
    expect(new Set(QUESTS.map((q) => q.id)).size).toBe(QUESTS.length);
    for (const list of [RUNNERS, DRONES, PETS]) {
      for (const item of list) {
        if (!item.quest) continue;
        expect(QUESTS.map((q) => q.id)).toContain(item.quest);
        expect(item.price).toBe(0);
      }
    }
  });

  it('a run adds to the totals and keeps the bests', () => {
    const save = defaultGameSave();
    recordRun(save, run());
    recordRun(save, run({ distance: 400, coins: 10, world: 1 }));
    expect(save.progress.runs).toBe(2);
    expect(save.progress.distance).toBe(1000);
    expect(save.progress['best-coins']).toBe(50);
    expect(save.progress['best-world']).toBe(2);
    expect(save.progress['stat-jumps']).toBe(40);
    expect(save.progress['stat-coins']).toBe(60);
    expect(save.best).toBe(2000);
  });

  it('reaching a quest marks it done once, pays coins and unlocks its reward', () => {
    const save = defaultGameSave();
    recordRun(save, run({ distance: 2100 }));
    const done = checkQuests(save);
    expect(done.map((q) => q.id)).toContain('run-2000');
    expect(questDone(save, 'run-2000')).toBe(true);
    for (const r of questRewards('run-2000')) expect(save.owned).toContain(r.owned);
    const coins = save.coins;
    expect(checkQuests(save)).toEqual([]);
    expect(save.coins).toBe(coins);
  });

  it('shows progress and reports quests reached during a run without saving them', () => {
    const save = defaultGameSave();
    save.progress['stat-jumps'] = 490;
    const jumps = QUESTS.find((q) => q.id === 'jumps-500')!;
    expect(questProgress(save, jumps)).toBeCloseTo(0.98);
    const live = questsReachedLive(save, run({ stats: { ...run().stats, jumps: 12 } }), new Set());
    expect(live.map((q) => q.id)).toContain('jumps-500');
    expect(questDone(save, 'jumps-500')).toBe(false);
    expect(questsReachedLive(save, run({ stats: { ...run().stats, jumps: 12 } }), new Set(['jumps-500']))).toEqual([]);
  });

  it('the endless world quest needs world 11', () => {
    const save = defaultGameSave();
    recordRun(save, run({ world: 10 }));
    checkQuests(save);
    expect(questDone(save, 'world-10')).toBe(true);
    expect(questDone(save, 'endless')).toBe(false);
    recordRun(save, run({ world: 11 }));
    checkQuests(save);
    expect(questDone(save, 'endless')).toBe(true);
  });
});
