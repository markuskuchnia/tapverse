/**
 * Quests (Aufgaben) of Street Dash: long-term goals that unlock special runners, drones and
 * pets or give coins. Progress lives in save.dash.progress as plain numbers:
 * 'stat-*' = totals over all runs, 'best-*' = best of one run, 'quest-<id>' = 1 when done.
 */
import type { GameSave } from '../../core/storage';
import { DRONES } from './drones';
import { PETS } from './pets';
import { RUNNERS } from './runners';
import type { RunStats } from './sim';

export interface QuestDef {
  id: string;
  /** Short German text, e.g. "Lauf 5000 m in einem Lauf". */
  text: string;
  /** Progress key in save.progress. */
  key: string;
  target: number;
  /** Coins as reward (in addition to unlocked items). */
  coins: number;
}

export const QUESTS: QuestDef[] = [
  { id: 'run-2000', text: 'Lauf 2000 m in einem Lauf', key: 'distance', target: 2000, coins: 300 },
  { id: 'jumps-500', text: 'Spring 500 Mal', key: 'stat-jumps', target: 500, coins: 200 },
  { id: 'world-4', text: 'Erreiche Welt 4', key: 'best-world', target: 4, coins: 300 },
  { id: 'coins-300', text: 'Sammle 300 Münzen in einem Lauf', key: 'best-coins', target: 300, coins: 300 },
  { id: 'rolls-300', text: 'Roll 300 Mal', key: 'stat-rolls', target: 300, coins: 200 },
  { id: 'runs-50', text: 'Spiele 50 Läufe', key: 'runs', target: 50, coins: 500 },
  { id: 'powers-50', text: 'Sammle 50 Power-ups', key: 'stat-powers', target: 50, coins: 400 },
  { id: 'clean-3000', text: 'Lauf 3000 m ohne zu stolpern', key: 'best-clean', target: 3000, coins: 600 },
  { id: 'roofs-100', text: 'Lande 100 Mal auf einem Zugdach', key: 'stat-roofs', target: 100, coins: 400 },
  { id: 'run-5000', text: 'Lauf 5000 m in einem Lauf', key: 'distance', target: 5000, coins: 800 },
  { id: 'world-6', text: 'Erreiche Welt 6', key: 'best-world', target: 6, coins: 600 },
  { id: 'shield-10', text: 'Rette dich 10 Mal mit der Schutzblase', key: 'stat-shields', target: 10, coins: 400 },
  { id: 'jetpack-20', text: 'Benutze 20 Jetpacks', key: 'stat-jetpacks', target: 20, coins: 600 },
  { id: 'coins-total-5000', text: 'Sammle insgesamt 5000 Münzen', key: 'stat-coins', target: 5000, coins: 1000 },
  { id: 'world-8', text: 'Erreiche Welt 8', key: 'best-world', target: 8, coins: 1000 },
  { id: 'score-50000', text: 'Schaffe 50000 Punkte in einem Lauf', key: 'best', target: 50000, coins: 1500 },
  { id: 'run-10000', text: 'Lauf 10000 m in einem Lauf', key: 'distance', target: 10000, coins: 2000 },
  { id: 'world-10', text: 'Erreiche Welt 10', key: 'best-world', target: 10, coins: 2000 },
  { id: 'endless', text: 'Erreiche die Endlos-Welt', key: 'best-world', target: 11, coins: 3000 },
];

export function findQuest(id: string): QuestDef | undefined {
  return QUESTS.find((q) => q.id === id);
}

/** Current value of a quest's counter. */
export function questValue(save: GameSave, q: QuestDef): number {
  return q.key === 'best' ? save.best : (save.progress[q.key] ?? 0);
}

export function questDone(save: GameSave, id: string): boolean {
  return (save.progress[`quest-${id}`] ?? 0) >= 1;
}

/** 0..1 */
export function questProgress(save: GameSave, q: QuestDef): number {
  return Math.min(1, questValue(save, q) / q.target);
}

/** What a quest unlocks: owned ids (runners plain, others with prefix) and their names. */
export function questRewards(id: string): Array<{ owned: string; name: string; kind: 'Läufer' | 'Drohne' | 'Haustier' }> {
  const list: Array<{ owned: string; name: string; kind: 'Läufer' | 'Drohne' | 'Haustier' }> = [];
  for (const r of RUNNERS) if (r.quest === id) list.push({ owned: r.id, name: r.name, kind: 'Läufer' });
  for (const d of DRONES) if (d.quest === id) list.push({ owned: `drone:${d.id}`, name: d.name, kind: 'Drohne' });
  for (const p of PETS) if (p.quest === id) list.push({ owned: `pet:${p.id}`, name: p.name, kind: 'Haustier' });
  return list;
}

/** What a finished run adds to the counters. */
export interface RunResult {
  distance: number;
  coins: number;
  score: number;
  /** World number reached, 1..11 (11 = the endless world). */
  world: number;
  stats: RunStats;
}

function addTo(save: GameSave, key: string, n: number): void {
  save.progress[key] = Math.floor((save.progress[key] ?? 0) + n);
}

function bestOf(save: GameSave, key: string, n: number): void {
  save.progress[key] = Math.max(save.progress[key] ?? 0, Math.floor(n));
}

/** Adds the numbers of a run (totals and bests). Does not check the quests. */
export function recordRun(save: GameSave, run: RunResult): void {
  addTo(save, 'runs', 1);
  bestOf(save, 'distance', run.distance);
  bestOf(save, 'best-coins', run.coins);
  bestOf(save, 'best-world', run.world);
  bestOf(save, 'best-clean', run.stats.clean);
  addTo(save, 'stat-coins', run.coins);
  addTo(save, 'stat-jumps', run.stats.jumps);
  addTo(save, 'stat-rolls', run.stats.rolls);
  addTo(save, 'stat-powers', run.stats.powers);
  addTo(save, 'stat-jetpacks', run.stats.jetpacks);
  addTo(save, 'stat-roofs', run.stats.roofs);
  addTo(save, 'stat-shields', run.stats.shields);
  addTo(save, 'stat-pogos', run.stats.pogos);
  if (run.score > save.best) save.best = Math.floor(run.score);
}

/**
 * Marks every reached quest as done, unlocks its items and pays its coins.
 * Returns the quests that were finished just now. Safe to call any time (also for old saves).
 */
export function checkQuests(save: GameSave): QuestDef[] {
  const done: QuestDef[] = [];
  for (const q of QUESTS) {
    if (questDone(save, q.id) || questValue(save, q) < q.target) continue;
    save.progress[`quest-${q.id}`] = 1;
    save.coins += q.coins;
    for (const r of questRewards(q.id)) if (!save.owned.includes(r.owned)) save.owned.push(r.owned);
    done.push(q);
  }
  return done;
}

/**
 * Live check during a run (without touching the save): which open quests would be reached
 * with the numbers of the running run? Used for a "Aufgabe geschafft!" message in the game.
 */
export function questsReachedLive(save: GameSave, run: RunResult, already: ReadonlySet<string>): QuestDef[] {
  const live = (q: QuestDef): number => {
    const p = save.progress;
    switch (q.key) {
      case 'distance':
        return Math.max(p.distance ?? 0, run.distance);
      case 'best-coins':
        return Math.max(p['best-coins'] ?? 0, run.coins);
      case 'best-world':
        return Math.max(p['best-world'] ?? 0, run.world);
      case 'best-clean':
        return Math.max(p['best-clean'] ?? 0, run.stats.clean);
      case 'best':
        return Math.max(save.best, run.score);
      case 'stat-coins':
        return (p[q.key] ?? 0) + run.coins;
      case 'stat-jumps':
        return (p[q.key] ?? 0) + run.stats.jumps;
      case 'stat-rolls':
        return (p[q.key] ?? 0) + run.stats.rolls;
      case 'stat-powers':
        return (p[q.key] ?? 0) + run.stats.powers;
      case 'stat-jetpacks':
        return (p[q.key] ?? 0) + run.stats.jetpacks;
      case 'stat-roofs':
        return (p[q.key] ?? 0) + run.stats.roofs;
      case 'stat-shields':
        return (p[q.key] ?? 0) + run.stats.shields;
      default:
        return p[q.key] ?? 0;
    }
  };
  return QUESTS.filter((q) => !questDone(save, q.id) && !already.has(q.id) && live(q) >= q.target);
}
