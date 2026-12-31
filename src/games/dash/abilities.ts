/**
 * Special abilities of the hero runners (rules, no drawing). Each part triggers by itself during a run:
 * a protective bubble, spring shoes, a points multiplier or an extra life. Values are in config.ts.
 * Abilities never give more coins: the expensive runners must stay hard to earn.
 */
import { DASH } from './config';

export type AbilityKind = 'shield' | 'jump' | 'score' | 'life';

export interface AbilityPart {
  kind: AbilityKind;
  /** How often per run. */
  charges: number;
  /** Run time (seconds) of the first activation. */
  first: number;
  /** Seconds between two activations. */
  every: number;
  /** Seconds a timed part lasts (spring shoes, points). */
  duration?: number;
  /** Points multiplier of a 'score' part. */
  mult?: number;
}

/** Texts and color of an ability (German, short). */
export interface AbilityInfo {
  /** Name of the ability. */
  name: string;
  /** Two short lines for the shop card. */
  lines: [string, string];
  /** One sentence for the hub and the shop message. */
  text: string;
  /** Big banner when it activates. */
  banner: string;
  color: string;
}

export const ABILITY_INFO: Readonly<Record<string, AbilityInfo>> = {
  bea: {
    name: 'Blitzstart',
    lines: ['Startet jeden Lauf', 'mit Schutzblase'],
    text: 'Blitzstart: jeder Lauf beginnt mit einer Schutzblase',
    banner: 'BLITZSTART!',
    color: '#ffee58',
  },
  kai: {
    name: 'Wellensprung',
    lines: ['2× pro Lauf: 10 s', 'Sprungfedern'],
    text: 'Wellensprung: 2× pro Lauf 10 s Sprungfedern',
    banner: 'WELLENSPRUNG!',
    color: '#4df0d0',
  },
  sami: {
    name: 'Sandsturm',
    lines: ['2× pro Lauf: 12 s', 'doppelte Punkte'],
    text: 'Sandsturm: 2× pro Lauf 12 s doppelte Punkte',
    banner: 'SANDSTURM ×2!',
    color: '#ffb74d',
  },
  frostbyte: {
    name: 'Eispanzer',
    lines: ['3× pro Lauf eine', 'Schutzblase'],
    text: 'Eispanzer: 3× pro Lauf eine Schutzblase von selbst',
    banner: 'EISPANZER!',
    color: '#80e8ff',
  },
  magma: {
    name: 'Lavaherz',
    lines: ['Übersteht 1 Unfall', 'pro Lauf'],
    text: 'Lavaherz: übersteht einen Zusammenstoß pro Lauf',
    banner: 'LAVAHERZ!',
    color: '#ff7a1a',
  },
  nebula: {
    name: 'Sternenstaub',
    lines: ['3× pro Lauf: 10 s', 'dreifache Punkte'],
    text: 'Sternenstaub: 3× pro Lauf 10 s dreifache Punkte',
    banner: 'STERNENSTAUB ×3!',
    color: '#c48bff',
  },
  pia: {
    name: 'Phönix',
    lines: ['Start mit Schutzblase', '+ 1 Extra-Leben'],
    text: 'Phönix: startet mit Schutzblase und steht 1× pro Lauf wieder auf',
    banner: 'PHÖNIX!',
    color: '#ff8a3d',
  },
  jade: {
    name: 'Drachenschuppen',
    lines: ['Alle 45 s eine', 'neue Schutzblase'],
    text: 'Drachenschuppen: alle 45 Sekunden eine neue Schutzblase',
    banner: 'DRACHENSCHUPPEN!',
    color: '#6dff8f',
  },
  prisma: {
    name: 'Prisma-Strahl',
    lines: ['3× pro Lauf: 10 s ×4', 'Punkte + Schutzblase'],
    text: 'Prisma-Strahl: 3× pro Lauf 10 s vierfache Punkte und eine Schutzblase',
    banner: 'PRISMA-STRAHL ×4!',
    color: '#ff7cf2',
  },
  kosmo: {
    name: 'Kosmo-Krone',
    lines: ['3× pro Lauf: 10 s ×5', 'Punkte + 1 Extra-Leben'],
    text: 'Kosmo-Krone: 3× pro Lauf 10 s fünffache Punkte, dazu 1 Extra-Leben',
    banner: 'KOSMO-KRONE ×5!',
    color: '#ffd54a',
  },
  stella: {
    name: 'Sternschnuppe',
    lines: ['1× pro Lauf: 8 s', 'doppelte Punkte'],
    text: 'Sternschnuppe: 1× pro Lauf 8 s doppelte Punkte',
    banner: 'STERNSCHNUPPE ×2!',
    color: '#7df9ff',
  },
  papafrita: {
    name: 'Saft-Explosion',
    lines: ['4× pro Lauf: 12 s ×6 Punkte', '2 Leben · Schild · Federn'],
    text: 'Saft-Explosion: 4× 12 s ×6 Punkte, 2 Extra-Leben, Schild, Federn',
    banner: 'SAFT-EXPLOSION ×6!',
    color: '#ff9a1f',
  },
};

const TABLE = DASH.abilities as Readonly<Record<string, readonly AbilityPart[]>>;

/** The ability parts of a runner (empty for runners without an ability). */
export function abilitiesOf(runnerId: string): readonly AbilityPart[] {
  return TABLE[runnerId] ?? [];
}

export function abilityInfo(runnerId: string): AbilityInfo | null {
  return ABILITY_INFO[runnerId] ?? null;
}

/** Is a timed part due at this run time, after it was used `used` times? (Extra lives are never "due".) */
export function abilityDue(part: AbilityPart, used: number, time: number): boolean {
  if (part.kind === 'life' || used >= part.charges) return false;
  return time >= part.first + used * part.every;
}

/** Extra lives of a runner in one run. */
export function livesOf(parts: readonly AbilityPart[]): number {
  return parts.filter((p) => p.kind === 'life').reduce((n, p) => n + p.charges, 0);
}
