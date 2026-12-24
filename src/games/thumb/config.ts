/** All tuning values for Daumen-Duell in one place. Units: seconds and logical pixels. */
export const THUMB = {
  /** Wind-up before the thumb lands (anticipation). */
  windup: 0.1,
  /** How long a landed thumb stays down; a later thumb landing in this window pins it. */
  down: 0.45,
  /** Way back up after the down window. */
  back: 0.12,
  /** Short pause before the next strike is possible. */
  cooldown: 0.1,
  /** Two thumbs landing closer together than this clash: nobody scores. */
  clashWindow: 0.07,
  /** Both thumbs bounce back this long after a clash. */
  clashStun: 0.5,

  /** Seconds from an empty to a full tension bar; full = the thumb twitches and strikes on its own. */
  tensionTime: 2.5,
  /** Each round starts with a random tension between 0 and this value (one player feels the pressure first). */
  tensionStartMax: 0.4,
  /** After a clash the bars restart between 0 and this value. */
  tensionAfterClash: 0.25,
  /** A strike that survives its whole window pushes the other bar up by this much ("Druck!"). */
  pressureBonus: 0.35,
  /** ...but never higher than this (the other player still gets a moment). */
  pressureCap: 0.92,
  /** From here on the thumb trembles (warning). */
  tensionWarn: 0.72,

  /** Center of both thumbs (logical x) and how far they sway left/right. */
  centerX: 225,
  swayAmp: 26,
  /** Sway speed range in radians per second (one period is about 1.6 to 2.4 seconds). */
  swaySpeedMin: 2.6,
  swaySpeedMax: 3.9,
  /** A pin needs the thumbs this close together (center distance). */
  pinRange: 30,

  /** "3, 2, 1": seconds per number; "LOS!" starts the fight. */
  countdownStep: 0.55,
  /** Pause after a point (with slow motion) before the next round. */
  pointTime: 1.9,
  winScore: 5,

  /** Online: a friend's press is moved back in time by its travel time, at most this much. */
  maxLagComp: 0.15,
};

export type BotLevelId = 'easy' | 'medium' | 'hard';

export interface BotLevel {
  id: BotLevelId;
  name: string;
  /** Reaction time to an opponent strike: mean, spread, fastest possible. */
  reaction: { mean: number; sd: number; min: number };
  /** Chance that the bot does not notice a strike at all. */
  missChance: number;
  /** Chance to wait until its thumb is lined up before reacting (0..1). */
  aim: number;
  /** The bot strikes on its own once its tension is somewhere in this range. */
  patience: [number, number];
  /** Chance per second of a careless early strike. */
  carelessPerSecond: number;
  /** Smart bots strike first only when the thumbs are far apart. */
  smartFirstStrike: boolean;
  /** Bronze coins for a win. */
  coins: number;
  color: string;
}

export const BOT_LEVELS: readonly BotLevel[] = [
  {
    id: 'easy',
    name: 'Leicht',
    reaction: { mean: 0.37, sd: 0.07, min: 0.24 },
    missChance: 0.12,
    aim: 0.2,
    patience: [0.35, 0.95],
    carelessPerSecond: 0.18,
    smartFirstStrike: false,
    coins: 12,
    color: '#6cf08f',
  },
  {
    id: 'medium',
    name: 'Mittel',
    reaction: { mean: 0.3, sd: 0.05, min: 0.2 },
    missChance: 0.06,
    aim: 0.55,
    patience: [0.75, 0.97],
    carelessPerSecond: 0.04,
    smartFirstStrike: true,
    coins: 25,
    color: '#ffcc33',
  },
  {
    id: 'hard',
    name: 'Schwer',
    reaction: { mean: 0.215, sd: 0.035, min: 0.15 },
    missChance: 0.02,
    aim: 0.95,
    patience: [0.9, 0.99],
    carelessPerSecond: 0,
    smartFirstStrike: true,
    coins: 45,
    color: '#ff5d73',
  },
];

/** Bronze coins outside bot matches. */
export const REWARDS = {
  localWin: 5,
  onlineWin: 15,
  /** Per point scored when a bot match is lost. */
  pointOnLoss: 1,
};

/** Peer id prefix of the online mode: 'tapverse-thumb-' + 5-digit code. */
export const PEER_PREFIX = 'tapverse-thumb-';
export const NET = {
  /** Connecting to a code gives up after this many seconds. */
  connectTimeout: 10,
  /** Host sends the thumb state this often (seconds). */
  syncEvery: 0.1,
  pingEvery: 1,
  /** No message for this long = connection lost. */
  silenceTimeout: 6,
};
