/** The runners of Street Dash: data and drawing. Looks only, never changes the rules. */
import { shade } from '../../core/color';
import { drawCircle, drawGlow, fillRoundRect } from '../../core/ui';
import { heroLook, type HeroFrame, type HeroLook } from './heroes';

export type HairStyle = 'short' | 'spiky' | 'ponytail' | 'long' | 'bun' | 'flame' | 'none';
export type Hat =
  | 'none'
  | 'cap'
  | 'capBack'
  | 'beanie'
  | 'headband'
  | 'hood'
  | 'helmet'
  | 'mane'
  | 'antenna'
  | 'headphones'
  | 'crown'
  | 'horns'
  | 'captain'
  | 'mask'
  | 'visor'
  | 'ears'
  | 'hardhat'
  | 'halo';
export type Extra = 'none' | 'backpack' | 'tail' | 'glow' | 'scarf' | 'chain' | 'spikes' | 'wings' | 'sparkle' | 'cape' | 'board' | 'orbit';

export interface RunnerDef {
  id: string;
  name: string;
  /** Silver coins; 0 for the free runner and for quest runners. */
  price: number;
  /** Quest that unlocks this runner (it cannot be bought). */
  quest?: string;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  hat: Hat;
  hatColor: string;
  top: string;
  accent: string;
  pants: string;
  shoes: string;
  sole: string;
  extra: Extra;
  extraColor: string;
  /** A hero runner with its own look (heroes.ts) and a special ability (abilities.ts). */
  hero?: boolean;
  /** Thicker arms and legs (1 = normal). Looks only. */
  muscle?: number;
}

export const RUNNERS: RunnerDef[] = [
  {
    id: 'classic',
    name: 'Flo',
    price: 0,
    skin: '#f2c19b',
    hair: '#5a3a22',
    hairStyle: 'short',
    hat: 'cap',
    hatColor: '#e53935',
    top: '#ff7a2f',
    accent: '#ffffff',
    pants: '#2f4f8f',
    shoes: '#ffffff',
    sole: '#ff5252',
    extra: 'backpack',
    extraColor: '#ffb300',
  },
  {
    id: 'mila',
    name: 'Mila',
    price: 500,
    skin: '#e8b48f',
    hair: '#2b1a12',
    hairStyle: 'ponytail',
    hat: 'headband',
    hatColor: '#ff4fa3',
    top: '#8e44ff',
    accent: '#ffd6f5',
    pants: '#222a44',
    shoes: '#ff4fa3',
    sole: '#ffffff',
    extra: 'none',
    extraColor: '#ffffff',
  },
  {
    id: 'kito',
    name: 'Kito',
    price: 900,
    skin: '#8d5a3b',
    hair: '#16110d',
    hairStyle: 'spiky',
    hat: 'headphones',
    hatColor: '#00d5ff',
    top: '#00b894',
    accent: '#e8fff8',
    pants: '#ffcf5c',
    shoes: '#24242c',
    sole: '#00d5ff',
    extra: 'none',
    extraColor: '#ffffff',
  },
  {
    id: 'skye',
    name: 'Skye',
    price: 1100,
    skin: '#f1c7a4',
    hair: '#7b3f1d',
    hairStyle: 'ponytail',
    hat: 'capBack',
    hatColor: '#2ec4b6',
    top: '#ff6b6b',
    accent: '#ffe66d',
    pants: '#1d3557',
    shoes: '#f1faee',
    sole: '#2ec4b6',
    extra: 'board',
    extraColor: '#2ec4b6',
  },
  {
    id: 'jule',
    name: 'Jule',
    price: 1400,
    skin: '#f6d0b1',
    hair: '#c56a2d',
    hairStyle: 'long',
    hat: 'hood',
    hatColor: '#ffd23f',
    top: '#ffd23f',
    accent: '#3d7bd9',
    pants: '#4a6fa5',
    shoes: '#2e9d4f',
    sole: '#1b5e20',
    extra: 'none',
    extraColor: '#ffffff',
  },
  {
    id: 'tomo',
    name: 'Tomo',
    price: 0,
    quest: 'run-2000',
    skin: '#e0ac7e',
    hair: '#151515',
    hairStyle: 'spiky',
    hat: 'headband',
    hatColor: '#e63946',
    top: '#f4a261',
    accent: '#264653',
    pants: '#264653',
    shoes: '#e9c46a',
    sole: '#e63946',
    extra: 'none',
    extraColor: '#ffffff',
  },
  {
    id: 'frosti',
    name: 'Frosti',
    price: 2000,
    skin: '#f3cfb3',
    hair: '#e9e2d0',
    hairStyle: 'short',
    hat: 'beanie',
    hatColor: '#ffffff',
    top: '#3fb6f0',
    accent: '#e6f7ff',
    pants: '#37474f',
    shoes: '#795548',
    sole: '#3e2723',
    extra: 'scarf',
    extraColor: '#e53935',
  },
  {
    id: 'ida',
    name: 'Kapitänin Ida',
    price: 2600,
    skin: '#eab896',
    hair: '#f2d16b',
    hairStyle: 'bun',
    hat: 'captain',
    hatColor: '#ffffff',
    top: '#1e3a8a',
    accent: '#ffcc33',
    pants: '#f4f4f4',
    shoes: '#1a1a24',
    sole: '#ffcc33',
    extra: 'none',
    extraColor: '#ffffff',
  },
  {
    id: 'leo',
    name: 'Leo',
    price: 3200,
    skin: '#ffcc80',
    hair: '#e08a1e',
    hairStyle: 'none',
    hat: 'mane',
    hatColor: '#d9731a',
    top: '#ffa726',
    accent: '#fff3e0',
    pants: '#ffa726',
    shoes: '#6d4c41',
    sole: '#3e2723',
    extra: 'tail',
    extraColor: '#8d4a12',
  },
  {
    id: 'zara',
    name: 'Zara',
    price: 0,
    quest: 'coins-total-5000',
    skin: '#6b4226',
    hair: '#1b1b1b',
    hairStyle: 'bun',
    hat: 'headphones',
    hatColor: '#ff9f1c',
    top: '#2b2d42',
    accent: '#ff9f1c',
    pants: '#8d99ae',
    shoes: '#ef233c',
    sole: '#ffffff',
    extra: 'chain',
    extraColor: '#ffd166',
  },
  {
    id: 'bolt',
    name: 'Bolt',
    price: 4000,
    skin: '#b8c4cc',
    hair: '#90a0ab',
    hairStyle: 'none',
    hat: 'antenna',
    hatColor: '#ff3d3d',
    top: '#607d8b',
    accent: '#00e5ff',
    pants: '#455a64',
    shoes: '#263238',
    sole: '#00e5ff',
    extra: 'glow',
    extraColor: '#00e5ff',
  },
  {
    id: 'ole',
    name: 'Ole',
    price: 4400,
    skin: '#f6cfae',
    hair: '#e9b44c',
    hairStyle: 'long',
    hat: 'horns',
    hatColor: '#f1e3c8',
    top: '#6b705c',
    accent: '#d4a373',
    pants: '#3a3a3a',
    shoes: '#7f5539',
    sole: '#432818',
    extra: 'cape',
    extraColor: '#9d0208',
  },
  {
    id: 'pixel',
    name: 'Pixel',
    price: 0,
    quest: 'powers-50',
    skin: '#9ad1d4',
    hair: '#5c7c80',
    hairStyle: 'none',
    hat: 'visor',
    hatColor: '#ff4ecd',
    top: '#3a0ca3',
    accent: '#4cc9f0',
    pants: '#480ca8',
    shoes: '#4cc9f0',
    sole: '#ff4ecd',
    extra: 'glow',
    extraColor: '#4cc9f0',
  },
  {
    id: 'rin',
    name: 'Rin',
    price: 4800,
    skin: '#f0c8a0',
    hair: '#141420',
    hairStyle: 'short',
    hat: 'mask',
    hatColor: '#e94560',
    top: '#1f1f33',
    accent: '#e94560',
    pants: '#1f1f33',
    shoes: '#14141f',
    sole: '#e94560',
    extra: 'none',
    extraColor: '#ffffff',
  },
  {
    id: 'finn',
    name: 'Finn',
    price: 5200,
    skin: '#e8b48f',
    hair: '#ffd166',
    hairStyle: 'spiky',
    hat: 'none',
    hatColor: '#ffffff',
    top: '#06d6a0',
    accent: '#118ab2',
    pants: '#ef476f',
    shoes: '#ffffff',
    sole: '#118ab2',
    extra: 'board',
    extraColor: '#ffd166',
  },
  {
    id: 'luna',
    name: 'Luna',
    price: 0,
    quest: 'world-4',
    skin: '#f3d1b5',
    hair: '#c8b6ff',
    hairStyle: 'long',
    hat: 'crown',
    hatColor: '#e0e7ff',
    top: '#3c096c',
    accent: '#e0aaff',
    pants: '#240046',
    shoes: '#e0aaff',
    sole: '#ffffff',
    extra: 'sparkle',
    extraColor: '#e0aaff',
  },
  {
    id: 'kaktus',
    name: 'Kaktus Karl',
    price: 5600,
    skin: '#7bc96f',
    hair: '#4f9a45',
    hairStyle: 'none',
    hat: 'crown',
    hatColor: '#ff6fb5',
    top: '#43a047',
    accent: '#a5d6a7',
    pants: '#2e7d32',
    shoes: '#c98d52',
    sole: '#8d5a2b',
    extra: 'spikes',
    extraColor: '#f1f8e9',
  },
  {
    id: 'brick',
    name: 'Brick',
    price: 6000,
    skin: '#c68642',
    hair: '#2b1a12',
    hairStyle: 'short',
    hat: 'hardhat',
    hatColor: '#ffb703',
    top: '#fb8500',
    accent: '#f1faee',
    pants: '#023047',
    shoes: '#6b4226',
    sole: '#3a2a1a',
    extra: 'none',
    extraColor: '#ffffff',
  },
  {
    id: 'maxx',
    name: 'DJ Maxx',
    price: 6500,
    skin: '#a86b47',
    hair: '#1a1210',
    hairStyle: 'short',
    hat: 'capBack',
    hatColor: '#151515',
    top: '#232323',
    accent: '#ffd700',
    pants: '#3a3a44',
    shoes: '#ff1744',
    sole: '#ffffff',
    extra: 'chain',
    extraColor: '#ffd700',
  },
  {
    id: 'kiki',
    name: 'Kiki',
    price: 0,
    quest: 'clean-3000',
    skin: '#f6d5c1',
    hair: '#f72585',
    hairStyle: 'short',
    hat: 'ears',
    hatColor: '#f72585',
    top: '#fff0f6',
    accent: '#f72585',
    pants: '#3a0ca3',
    shoes: '#f72585',
    sole: '#ffffff',
    extra: 'tail',
    extraColor: '#f72585',
  },
  {
    id: 'nova',
    name: 'Nova',
    price: 7500,
    skin: '#f1c9a5',
    hair: '#3b2a20',
    hairStyle: 'short',
    hat: 'helmet',
    hatColor: '#eef2f7',
    top: '#eef2f7',
    accent: '#ff7043',
    pants: '#e3e8ef',
    shoes: '#90a4ae',
    sole: '#ff7043',
    extra: 'backpack',
    extraColor: '#cfd8dc',
  },
  {
    id: 'nia',
    name: 'Neon Nia',
    price: 8500,
    skin: '#e9b993',
    hair: '#19f0ff',
    hairStyle: 'long',
    hat: 'none',
    hatColor: '#ff2fd6',
    top: '#150029',
    accent: '#ff2fd6',
    pants: '#150029',
    shoes: '#19f0ff',
    sole: '#ff2fd6',
    extra: 'glow',
    extraColor: '#ff2fd6',
  },
  {
    id: 'yuki',
    name: 'Yuki',
    price: 0,
    quest: 'run-5000',
    skin: '#f8e1d0',
    hair: '#ffffff',
    hairStyle: 'long',
    hat: 'hood',
    hatColor: '#ffffff',
    top: '#caf0f8',
    accent: '#00b4d8',
    pants: '#0077b6',
    shoes: '#ffffff',
    sole: '#00b4d8',
    extra: 'scarf',
    extraColor: '#00b4d8',
  },
  {
    id: 'lava',
    name: 'Lava',
    price: 10000,
    skin: '#e7a37a',
    hair: '#ff6a00',
    hairStyle: 'flame',
    hat: 'none',
    hatColor: '#ffea00',
    top: '#d32f0b',
    accent: '#ffea00',
    pants: '#3b0d05',
    shoes: '#ff9100',
    sole: '#ffea00',
    extra: 'glow',
    extraColor: '#ff9100',
  },
  {
    id: 'aurora',
    name: 'Aurora',
    price: 11000,
    skin: '#f6d0b1',
    hair: '#ff70a6',
    hairStyle: 'long',
    hat: 'headphones',
    hatColor: '#70d6ff',
    top: '#ff9770',
    accent: '#ffd670',
    pants: '#5e60ce',
    shoes: '#70d6ff',
    sole: '#ff70a6',
    extra: 'sparkle',
    extraColor: '#ffd670',
  },
  {
    id: 'mira',
    name: 'Mira',
    price: 0,
    quest: 'world-8',
    skin: '#f4c7a1',
    hair: '#2ec4b6',
    hairStyle: 'long',
    hat: 'headband',
    hatColor: '#ffd166',
    top: '#2ec4b6',
    accent: '#ffd6e0',
    pants: '#0081a7',
    shoes: '#f07167',
    sole: '#fed9b7',
    extra: 'sparkle',
    extraColor: '#9bf6ff',
  },
  {
    id: 'drako',
    name: 'Drako',
    price: 12000,
    skin: '#9ccc65',
    hair: '#558b2f',
    hairStyle: 'none',
    hat: 'horns',
    hatColor: '#fff3c4',
    top: '#7e57c2',
    accent: '#c5e1a5',
    pants: '#5e35b1',
    shoes: '#33691e',
    sole: '#c5e1a5',
    extra: 'wings',
    extraColor: '#9575cd',
  },
  {
    id: 'shadow',
    name: 'Schatten',
    price: 13500,
    skin: '#2b2d42',
    hair: '#14213d',
    hairStyle: 'spiky',
    hat: 'mask',
    hatColor: '#7b2cbf',
    top: '#14213d',
    accent: '#9d4edd',
    pants: '#0b090a',
    shoes: '#9d4edd',
    sole: '#e0aaff',
    extra: 'glow',
    extraColor: '#9d4edd',
  },
  {
    id: 'goldi',
    name: 'Goldi',
    price: 15000,
    skin: '#f5cfa8',
    hair: '#ffe082',
    hairStyle: 'spiky',
    hat: 'crown',
    hatColor: '#ffd54f',
    top: '#ffc107',
    accent: '#fff8e1',
    pants: '#ffb300',
    shoes: '#fff8e1',
    sole: '#ffd54f',
    extra: 'sparkle',
    extraColor: '#fff59d',
  },
  {
    id: 'king',
    name: 'König Konrad',
    price: 0,
    quest: 'run-10000',
    skin: '#f2c19b',
    hair: '#9c6644',
    hairStyle: 'short',
    hat: 'crown',
    hatColor: '#ffd700',
    top: '#6a040f',
    accent: '#ffd700',
    pants: '#370617',
    shoes: '#ffd700',
    sole: '#6a040f',
    extra: 'cape',
    extraColor: '#9d0208',
  },
  // ---- the hero runners: own characters with a special ability (look in heroes.ts, ability in abilities.ts)
  hero('stella', 'Stella', 18000, { skin: '#ffe0c2', hair: '#ff6fd8', hairStyle: 'none', top: '#3a1c9a', accent: '#7df9ff', pants: '#22105e', shoes: '#7df9ff', sole: '#ff6fd8' }),
  hero('bea', 'Blitz-Bea', 20000, { skin: '#f3c9a6', hair: '#fff176', hairStyle: 'none', top: '#fdd835', accent: '#1e88e5', pants: '#0d47a1', shoes: '#fdd835', sole: '#1e88e5' }),
  hero('kai', 'Korallen-Kai', 30000, { skin: '#c98b62', hair: '#ff7f6e', hairStyle: 'long', top: '#00897b', accent: '#ffab91', pants: '#00695c', shoes: '#ff7f6e', sole: '#ffffff' }),
  hero('sami', 'Sandsturm-Sami', 45000, { skin: '#b07850', hair: '#3e2a1c', hairStyle: 'none', top: '#8d6e4a', accent: '#e65100', pants: '#6d5236', shoes: '#5d4030', sole: '#e0c090' }),
  hero('frostbyte', 'Frostbyte', 65000, { skin: '#b8d4e6', hair: '#9fd3ee', hairStyle: 'none', top: '#cfe3f2', accent: '#29b6f6', pants: '#78909c', shoes: '#eceff1', sole: '#29b6f6' }),
  hero('magma', 'Magma-Mo', 90000, { skin: '#4e342e', hair: '#3e2723', hairStyle: 'none', top: '#3e2723', accent: '#ff9100', pants: '#2b1d1a', shoes: '#3e2723', sole: '#ff6d00' }),
  hero('nebula', 'Nebula', 125000, { skin: '#e7c4f5', hair: '#7c4dff', hairStyle: 'none', top: '#2a1660', accent: '#b388ff', pants: '#120a2a', shoes: '#7c4dff', sole: '#ea80fc' }),
  hero('pia', 'Phönix-Pia', 175000, { skin: '#f6cba4', hair: '#ff3d00', hairStyle: 'short', top: '#d84315', accent: '#ffc400', pants: '#4e1504', shoes: '#ffc400', sole: '#ff3d00' }),
  hero('jade', 'Jade-Drache', 250000, { skin: '#43a047', hair: '#1b5e20', hairStyle: 'none', top: '#1b5e20', accent: '#ffd54f', pants: '#0b3d0f', shoes: '#2e7d32', sole: '#ffd54f' }),
  hero('prisma', 'Prisma', 400000, { skin: '#f8dcc4', hair: '#ffffff', hairStyle: 'bun', top: '#e8f4ff', accent: '#ff4fd8', pants: '#3d5afe', shoes: '#00e5ff', sole: '#ff4fd8' }),
  hero('kosmo', 'Kosmo-Kaiser', 600000, { skin: '#d9a77c', hair: '#111111', hairStyle: 'short', top: '#2a1650', accent: '#ffd700', pants: '#140c24', shoes: '#ffd700', sole: '#2a1650' }),
  // the potato with the sixpack: the most expensive thing in the game
  {
    ...hero('papafrita', 'Papafrita', 1_000_000, { skin: '#e0aa5c', hair: '#ffc93c', hairStyle: 'none', top: '#e0aa5c', accent: '#ffd54a', pants: '#e0aa5c', shoes: '#ffd54a', sole: '#ffffff' }),
    muscle: 1.35,
  },
];

/** A hero runner: no hat and no extra, everything special comes from its look in heroes.ts. */
function hero(
  id: string,
  name: string,
  price: number,
  c: Pick<RunnerDef, 'skin' | 'hair' | 'hairStyle' | 'top' | 'accent' | 'pants' | 'shoes' | 'sole'>,
): RunnerDef {
  return { id, name, price, ...c, hat: 'none', hatColor: c.accent, extra: 'none', extraColor: c.accent, hero: true };
}

export function findRunner(id: string): RunnerDef {
  return RUNNERS.find((r) => r.id === id) ?? RUNNERS[0];
}

/**
 * 'fly': jetpack flight, leaning far forward (body almost flat, arms ahead), so the coins ahead stay visible.
 * 'pogo': standing on the pegs of a pogo stick, hands on the grips. 'board': riding the hoverboard.
 */
export type Pose = 'run' | 'jump' | 'roll' | 'idle' | 'fall' | 'fly' | 'pogo' | 'board';

export interface RunnerPose {
  /** Run cycle in radians. */
  phase: number;
  pose: Pose;
  /** 'back' in the game, 'front' in menus. */
  facing: 'back' | 'front';
  /** Sideways lean, -1..1. */
  lean?: number;
  /** Roll rotation in radians. */
  spin?: number;
  /** Time for small animations (blinking lights, fluttering). */
  t: number;
}

function limb(ctx: CanvasRenderingContext2D, color: string, width: number, pts: Array<[number, number]>): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, rot = 0): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Draws a runner standing on (x, y) with the given height in pixels.
 * Internally everything is drawn in a box 100 units high (feet at 0, head top at -100).
 */
export function drawRunner(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, height: number, p: RunnerPose): void {
  const d = findRunner(id);
  const hero = d.hero ? heroLook(d.id) : null;
  const s = height / 100;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (p.lean) ctx.rotate(p.lean * 0.22);
  const hf: HeroFrame = {
    front: p.facing === 'front',
    pose: p.pose,
    t: p.t,
    phase: p.phase,
    run: p.pose === 'run' ? 1 : p.pose === 'idle' ? 0.35 : 0,
    air: p.pose === 'jump' || p.pose === 'fly' || p.pose === 'pogo',
  };
  if (p.pose === 'roll') {
    hero?.aura?.(ctx, hf);
    drawRoll(ctx, d, p);
    hero?.roll?.(ctx, hf);
    ctx.restore();
    return;
  }
  if (p.pose === 'fly') {
    hero?.aura?.(ctx, hf);
    drawFly(ctx, d, p, hero, hf);
    ctx.restore();
    return;
  }
  const front = p.facing === 'front';
  const stance = p.pose === 'pogo' || p.pose === 'board';
  const run = p.pose === 'run' || p.pose === 'idle';
  const speed = p.pose === 'idle' ? 0.35 : 1;
  const a = stance ? 0 : Math.sin(p.phase);
  const bob = run
    ? -Math.abs(Math.cos(p.phase)) * 4 * speed
    : p.pose === 'jump'
      ? -6
      : p.pose === 'board'
        ? 3 + Math.sin(p.t * 3) * 1.5
        : p.pose === 'pogo'
          ? 2
          : 0;
  ctx.translate(0, bob);

  // behind everything
  hero?.aura?.(ctx, hf);
  if (front) hero?.rear?.(ctx, hf);
  if (d.extra === 'wings') drawWings(ctx, d, p, front);
  if (d.extra === 'tail') drawTail(ctx, d, p, front);
  if (front && (d.extra === 'cape' || d.extra === 'board')) drawBackItem(ctx, d, p, front);
  if (front && (d.hairStyle === 'long' || d.hairStyle === 'ponytail')) drawHairBack(ctx, d, p);

  // legs
  const tucked = p.pose === 'jump';
  const legs: Array<{ side: number; lift: number }> = [
    { side: -1, lift: tucked ? 1 : Math.max(0, a) * speed },
    { side: 1, lift: tucked ? 0.85 : Math.max(0, -a) * speed },
  ];
  for (const leg of legs) {
    const hx = leg.side * 8;
    // standing on a board or on pegs: knees a little bent and apart
    const kx = hx + leg.side * (stance ? 6 : tucked ? 6 : 2 + leg.lift * 2);
    const ky = -24 - leg.lift * (tucked ? 10 : 6) + (stance ? 2 : 0);
    const fx = hx + leg.side * (tucked ? 1 : stance ? 2 : 0);
    const fy = -leg.lift * (tucked ? 16 : 20) - 3 - bob * (stance ? 1 : 0);
    limb(ctx, d.pants, 12 * (d.muscle ?? 1), [
      [hx, -46],
      [kx, ky],
      [fx, fy],
    ]);
    // shoe: from behind a lifted foot shows its sole
    ellipse(ctx, fx, fy + 2, 7.5, 5, d.shoes);
    if (!front && leg.lift > 0.25) ellipse(ctx, fx, fy + 3.5, 6, 3, d.sole);
    else fillRoundRect(ctx, fx - 7, fy + 4, 14, 3, 1.5, d.sole);
  }

  if (stance) {
    // torso, then the arms: on the grips of the pogo stick, or out to the sides for balance on the board
    drawTorso(ctx, d, p, front);
    hero?.torso?.(ctx, hf);
    if (!front) hero?.rear?.(ctx, hf);
    if (!front && (d.extra === 'cape' || d.extra === 'board')) drawBackItem(ctx, d, p, front);
    for (const side of [-1, 1]) {
      if (p.pose === 'pogo') drawArmAt(ctx, d, side * 16, -73, side * 23, -63, side * 21, -55);
      else {
        const sway = Math.sin(p.t * 3 + side) * 3;
        drawArmAt(ctx, d, side * 16, -73, side * 27, -71 + sway, side * 37, -64 + sway);
      }
    }
    hero?.armor?.(ctx, hf);
    drawHead(ctx, d, p, front);
    hero?.head?.(ctx, hf);
    if (d.extra === 'sparkle') drawSparkles(ctx, d, p);
    if (d.extra === 'orbit') drawOrbit(ctx, d, p);
    hero?.fx?.(ctx, hf);
    ctx.restore();
    return;
  }

  // arms behind the body
  const arms = [
    { side: -1, fwd: run ? -a * speed : 0.9 },
    { side: 1, fwd: run ? a * speed : 0.9 },
  ];
  const armFwdBehind = (fwd: number) => (front ? fwd < 0 : fwd > 0);
  for (const arm of arms) if (armFwdBehind(arm.fwd)) drawArm(ctx, d, arm.side, arm.fwd, tucked, front);

  // torso
  drawTorso(ctx, d, p, front);
  hero?.torso?.(ctx, hf);
  if (!front) hero?.rear?.(ctx, hf);
  if (!front && (d.extra === 'cape' || d.extra === 'board')) drawBackItem(ctx, d, p, front);

  for (const arm of arms) if (!armFwdBehind(arm.fwd)) drawArm(ctx, d, arm.side, arm.fwd, tucked, front);
  hero?.armor?.(ctx, hf);

  // head
  drawHead(ctx, d, p, front);
  hero?.head?.(ctx, hf);
  if (d.extra === 'sparkle') drawSparkles(ctx, d, p);
  if (d.extra === 'orbit') drawOrbit(ctx, d, p);
  hero?.fx?.(ctx, hf);
  ctx.restore();
}

function drawArm(ctx: CanvasRenderingContext2D, d: RunnerDef, side: number, fwd: number, up: boolean, front: boolean): void {
  const sx = side * 16;
  const sy = -73;
  let ex: number;
  let ey: number;
  let hx: number;
  let hy: number;
  if (up) {
    ex = sx + side * 9;
    ey = sy - 6;
    hx = ex + side * 4;
    hy = ey - 13;
  } else {
    const toward = front ? fwd : -fwd; // > 0: hand comes towards the viewer
    ex = sx + side * (3 + Math.max(0, toward) * 2);
    ey = sy + 13 - Math.max(0, -toward) * 3;
    hx = ex - side * (Math.max(0, -toward) * 5) + side * Math.max(0, toward) * 3;
    hy = ey + 12 - Math.max(0, -toward) * 9 + Math.max(0, toward) * 2;
  }
  drawArmAt(ctx, d, sx, sy, ex, ey, hx, hy);
}

/** An arm from the shoulder over the elbow to the hand. */
function drawArmAt(ctx: CanvasRenderingContext2D, d: RunnerDef, sx: number, sy: number, ex: number, ey: number, hx: number, hy: number): void {
  const sleeve = d.extra === 'glow' ? shade(d.top, 0.1) : d.top;
  const m = d.muscle ?? 1;
  limb(ctx, sleeve, 10 * m, [
    [sx, sy],
    [ex, ey],
  ]);
  limb(ctx, d.hat === 'helmet' ? d.top : d.skin, 8 * m, [
    [ex, ey],
    [hx, hy],
  ]);
  if (m > 1) {
    // a bulging biceps with a shine, and a golden wristband
    const bx = (sx + ex) / 2;
    const by = (sy + ey) / 2;
    ellipse(ctx, bx, by, 6 * m, 4.2 * m, shade(d.top, 0.08), Math.atan2(ey - sy, ex - sx));
    drawCircle(ctx, bx - 1.5, by - 1.5, 1.6 * m, 'rgba(255,240,200,0.55)');
    limb(ctx, d.accent, 4, [
      [ex + (hx - ex) * 0.72, ey + (hy - ey) * 0.72],
      [ex + (hx - ex) * 0.86, ey + (hy - ey) * 0.86],
    ]);
  }
  drawCircle(ctx, hx, hy, 5 * Math.sqrt(m), d.hat === 'helmet' ? d.accent : d.skin);
  if (d.extra === 'glow') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    limb(ctx, d.extraColor, 2.2, [
      [sx, sy],
      [ex, ey],
      [hx, hy],
    ]);
    ctx.restore();
  }
}

function drawTorso(ctx: CanvasRenderingContext2D, d: RunnerDef, p: RunnerPose, front: boolean): void {
  // body
  const g = ctx.createLinearGradient(-18, 0, 18, 0);
  g.addColorStop(0, shade(d.top, 0.12));
  g.addColorStop(1, shade(d.top, -0.18));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-17, -78);
  ctx.quadraticCurveTo(0, -83, 17, -78);
  ctx.lineTo(15, -44);
  ctx.quadraticCurveTo(0, -40, -15, -44);
  ctx.closePath();
  ctx.fill();
  // belt / hem
  fillRoundRect(ctx, -15.5, -48, 31, 5, 2.5, shade(d.pants, -0.15));
  // heroes have their own outfit details (heroes.ts)
  if (d.hero) return;
  // accent stripe
  if (d.extra !== 'glow') {
    fillRoundRect(ctx, -16, -66, 32, 5, 2, d.accent);
  }
  if (front) {
    // zipper or logo
    fillRoundRect(ctx, -1, -76, 2, 28, 1, shade(d.top, -0.3));
    drawCircle(ctx, 8, -71, 3, d.accent);
  } else {
    // back logo: a little lightning arrow
    ctx.fillStyle = d.accent;
    ctx.beginPath();
    ctx.moveTo(-4, -60);
    ctx.lineTo(2, -60);
    ctx.lineTo(-1, -55);
    ctx.lineTo(4, -55);
    ctx.lineTo(-3, -47);
    ctx.lineTo(-1, -53);
    ctx.lineTo(-5, -53);
    ctx.closePath();
    ctx.fill();
  }
  if (d.extra === 'glow') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = d.extraColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-14, -74);
    ctx.lineTo(-11, -46);
    ctx.moveTo(14, -74);
    ctx.lineTo(11, -46);
    ctx.moveTo(-13, -62);
    ctx.lineTo(13, -62);
    ctx.stroke();
    ctx.restore();
  }
  if (d.extra === 'spikes') {
    ctx.fillStyle = d.extraColor;
    for (let i = 0; i < 9; i++) {
      const x = -12 + (i % 3) * 12 + (Math.floor(i / 3) % 2) * 5;
      const y = -74 + Math.floor(i / 3) * 11;
      ctx.fillRect(x - 0.8, y - 2.5, 1.6, 5);
    }
  }
  if (d.extra === 'chain' && front) {
    ctx.strokeStyle = d.extraColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -80, 11, 0.3, Math.PI - 0.3);
    ctx.stroke();
    drawCircle(ctx, 0, -69, 3.5, d.extraColor);
  }
  if (d.extra === 'backpack') {
    if (front) {
      limb(ctx, shade(d.extraColor, -0.2), 3.5, [
        [-10, -79],
        [-11, -56],
      ]);
      limb(ctx, shade(d.extraColor, -0.2), 3.5, [
        [10, -79],
        [11, -56],
      ]);
    } else {
      fillRoundRect(ctx, -13, -77, 26, 28, 7, d.extraColor);
      fillRoundRect(ctx, -9, -62, 18, 11, 4, shade(d.extraColor, -0.18));
      fillRoundRect(ctx, -8, -75, 16, 3, 1.5, shade(d.extraColor, 0.25));
    }
  }
  if (d.extra === 'scarf') {
    fillRoundRect(ctx, -12, -82, 24, 7, 3.5, d.extraColor);
    if (!front) {
      const flutter = Math.sin(p.t * 9) * 4;
      ctx.fillStyle = shade(d.extraColor, -0.1);
      ctx.beginPath();
      ctx.moveTo(-4, -78);
      ctx.quadraticCurveTo(-8 + flutter, -66, -6 + flutter * 1.5, -56);
      ctx.lineTo(1 + flutter * 1.5, -57);
      ctx.quadraticCurveTo(-1 + flutter, -67, 3, -78);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (d.hat === 'hood' && !front) {
    // the hood lies on the back when the head is covered by it anyway
    fillRoundRect(ctx, -12, -80, 24, 10, 5, shade(d.top, -0.12));
  }
}

function drawHairBack(ctx: CanvasRenderingContext2D, d: RunnerDef, p: RunnerPose): void {
  const sway = Math.sin(p.phase) * 3;
  if (d.hairStyle === 'long') {
    fillRoundRect(ctx, -15 + sway * 0.3, -94, 30, 32, 12, shade(d.hair, -0.08));
  } else {
    ctx.fillStyle = d.hair;
    ctx.beginPath();
    ctx.ellipse(10 + sway, -80, 5, 11, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHead(ctx: CanvasRenderingContext2D, d: RunnerDef, p: RunnerPose, front: boolean): void {
  const hy = -88;
  const r = 14;
  const sway = Math.sin(p.phase) * 4;
  // neck
  fillRoundRect(ctx, -5, -80, 10, 6, 2, shade(d.skin, -0.12));

  if (d.hat === 'mane') {
    ctx.fillStyle = d.hatColor;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const rr = i % 2 === 0 ? 22 : 17;
      const x = Math.cos(ang) * rr;
      const y = hy + Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  if (d.hat === 'hood') {
    drawCircle(ctx, 0, hy + 1, r + 4, shade(d.hatColor, -0.08));
  }

  // ears
  if (d.hat !== 'helmet' && d.hat !== 'hood') {
    drawCircle(ctx, -r, hy + 1, 3.6, shade(d.skin, -0.06));
    drawCircle(ctx, r, hy + 1, 3.6, shade(d.skin, -0.06));
  }

  if (front) {
    drawCircle(ctx, 0, hy, r, d.skin);
    // hair on top
    if (d.hairStyle !== 'none' && d.hat !== 'helmet' && d.hat !== 'hood') {
      ctx.fillStyle = d.hair;
      ctx.beginPath();
      ctx.arc(0, hy, r + 0.5, Math.PI * 1.02, Math.PI * 1.98);
      ctx.quadraticCurveTo(6, hy - 5, -2, hy - 7);
      ctx.quadraticCurveTo(-8, hy - 4, -r, hy - 1);
      ctx.fill();
      if (d.hairStyle === 'spiky') drawSpikes(ctx, d.hair, hy, r);
      if (d.hairStyle === 'flame') drawFlame(ctx, d, hy, r, p.t);
      if (d.hairStyle === 'bun') drawCircle(ctx, 0, hy - r - 2, 6, d.hair);
    }
    // face
    const blink = Math.sin(p.t * 1.7) > 0.97 ? 0.15 : 1;
    ellipse(ctx, -5, hy + 1, 2.6, 3.2 * blink, '#ffffff');
    ellipse(ctx, 5, hy + 1, 2.6, 3.2 * blink, '#ffffff');
    drawCircle(ctx, -4.6, hy + 1.6, 1.6 * blink, '#1a1a2e');
    drawCircle(ctx, 5.4, hy + 1.6, 1.6 * blink, '#1a1a2e');
    drawCircle(ctx, -8.5, hy + 6, 2.2, 'rgba(255,110,110,0.35)');
    drawCircle(ctx, 8.5, hy + 6, 2.2, 'rgba(255,110,110,0.35)');
    ctx.strokeStyle = '#5a2a1a';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, hy + 5, 4, 0.25, Math.PI - 0.25);
    ctx.stroke();
  } else {
    // seen from behind: mostly hair
    const backColor = d.hairStyle === 'none' ? d.skin : d.hair;
    drawCircle(ctx, 0, hy, r, backColor);
    if (d.hairStyle !== 'none') {
      ctx.fillStyle = shade(d.hair, 0.18);
      ctx.beginPath();
      ctx.arc(-3, hy - 5, 7, Math.PI * 1.1, Math.PI * 1.7);
      ctx.lineTo(-3, hy - 5);
      ctx.fill();
      // nape
      fillRoundRect(ctx, -9, hy + 8, 18, 5, 2.5, shade(d.hair, -0.1));
    }
    if (d.hairStyle === 'spiky') drawSpikes(ctx, d.hair, hy, r);
    if (d.hairStyle === 'flame') drawFlame(ctx, d, hy, r, p.t);
    if (d.hairStyle === 'bun') {
      drawCircle(ctx, 0, hy - 8, 7, shade(d.hair, -0.05));
      fillRoundRect(ctx, -6, hy - 3, 12, 2.5, 1, '#ff6fb5');
    }
    if (d.hairStyle === 'ponytail') {
      ctx.fillStyle = d.hair;
      ctx.beginPath();
      ctx.moveTo(-4, hy + 2);
      ctx.quadraticCurveTo(-6 + sway, hy + 18, sway * 1.8, hy + 26);
      ctx.quadraticCurveTo(6 + sway, hy + 18, 4, hy + 2);
      ctx.closePath();
      ctx.fill();
      fillRoundRect(ctx, -4.5, hy + 1, 9, 3.5, 1.5, d.hatColor);
    }
    if (d.hairStyle === 'long') {
      fillRoundRect(ctx, -14, hy - 4, 28, 24 + Math.abs(sway) * 0.3, 10, d.hair);
      ctx.strokeStyle = shade(d.hair, -0.18);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const x of [-7, 0, 7]) {
        ctx.moveTo(x, hy + 2);
        ctx.lineTo(x + sway * 0.3, hy + 18);
      }
      ctx.stroke();
    }
  }
  drawHat(ctx, d, p, front, hy, r);
}

function drawSpikes(ctx: CanvasRenderingContext2D, color: string, hy: number, r: number): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const x = -r + 3 + i * ((2 * r - 6) / 4);
    ctx.moveTo(x - 4, hy - r + 5);
    ctx.lineTo(x + (i - 2) * 1.5, hy - r - 7);
    ctx.lineTo(x + 4, hy - r + 5);
  }
  ctx.fill();
}

function drawFlame(ctx: CanvasRenderingContext2D, d: RunnerDef, hy: number, r: number, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = -10 + i * 5;
    const h = 12 + Math.sin(t * 14 + i * 1.7) * 4;
    ctx.fillStyle = i % 2 === 0 ? d.hair : d.hatColor;
    ctx.beginPath();
    ctx.moveTo(x - 5, hy - r + 6);
    ctx.quadraticCurveTo(x - 3, hy - r - h * 0.6, x + Math.sin(t * 9 + i) * 2, hy - r - h);
    ctx.quadraticCurveTo(x + 3, hy - r - h * 0.5, x + 5, hy - r + 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawHat(ctx: CanvasRenderingContext2D, d: RunnerDef, p: RunnerPose, front: boolean, hy: number, r: number): void {
  const c = d.hatColor;
  switch (d.hat) {
    case 'none':
    case 'mane':
      if (d.hat === 'mane') {
        drawCircle(ctx, -r + 2, hy - r + 2, 5, shade(c, -0.1));
        drawCircle(ctx, r - 2, hy - r + 2, 5, shade(c, -0.1));
        if (!front) drawCircle(ctx, 0, hy, r - 1, shade(c, 0.1));
      }
      return;
    case 'cap':
    case 'capBack': {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(0, hy - 1, r + 1, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      fillRoundRect(ctx, -r - 1, hy - 3, 2 * r + 2, 4, 2, shade(c, -0.2));
      drawCircle(ctx, 0, hy - r - 1, 2, shade(c, 0.3));
      const brimVisible = (d.hat === 'cap') === front;
      if (brimVisible) {
        ellipse(ctx, 0, hy - 4, r * 1.05, 3, shade(c, -0.15));
      } else {
        // strap opening
        fillRoundRect(ctx, -5, hy - 6, 10, 5, 2.5, d.hair);
      }
      return;
    }
    case 'beanie': {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(0, hy - 2, r + 1.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      fillRoundRect(ctx, -r - 2, hy - 4, 2 * r + 4, 6, 3, shade(c, -0.12));
      ctx.strokeStyle = shade(c, -0.08);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = -10; x <= 10; x += 4) {
        ctx.moveTo(x, hy - 4);
        ctx.lineTo(x * 0.6, hy - r);
      }
      ctx.stroke();
      drawCircle(ctx, 0, hy - r - 4 + Math.sin(p.phase * 2) * 1.2, 5, d.extraColor);
      return;
    }
    case 'headband':
      fillRoundRect(ctx, -r - 1, hy - 7, 2 * r + 2, 5, 2.5, c);
      return;
    case 'mask': {
      fillRoundRect(ctx, -r - 1, hy - 6, 2 * r + 2, 6, 3, c);
      if (!front) {
        const f = Math.sin(p.t * 10);
        limb(ctx, c, 3.5, [
          [0, hy - 3],
          [-6 + f * 2, hy + 6],
          [-10 + f * 4, hy + 14],
        ]);
        limb(ctx, c, 3.5, [
          [0, hy - 3],
          [5 - f * 2, hy + 7],
          [8 - f * 4, hy + 15],
        ]);
      } else {
        fillRoundRect(ctx, -r + 1, hy + 4, 2 * r - 2, 9, 4, shade(d.top, 0.05));
      }
      return;
    }
    case 'hood': {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(0, hy, r + 3, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(r + 2, hy + 8);
      ctx.lineTo(-r - 2, hy + 8);
      ctx.closePath();
      ctx.fill();
      if (front) {
        // face opening
        drawCircle(ctx, 0, hy + 2, r - 2, d.skin);
        ctx.fillStyle = d.hair;
        ctx.beginPath();
        ctx.arc(0, hy + 2, r - 2, Math.PI * 1.1, Math.PI * 1.9);
        ctx.fill();
        const blink = Math.sin(p.t * 1.7) > 0.97 ? 0.15 : 1;
        ellipse(ctx, -4.5, hy + 3, 2.3, 3 * blink, '#ffffff');
        ellipse(ctx, 4.5, hy + 3, 2.3, 3 * blink, '#ffffff');
        drawCircle(ctx, -4.2, hy + 3.5, 1.4, '#1a1a2e');
        drawCircle(ctx, 4.8, hy + 3.5, 1.4, '#1a1a2e');
        ctx.strokeStyle = '#5a2a1a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, hy + 7, 3, 0.3, Math.PI - 0.3);
        ctx.stroke();
      } else {
        ctx.strokeStyle = shade(c, -0.2);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, hy - r - 2);
        ctx.lineTo(0, hy + 8);
        ctx.stroke();
      }
      return;
    }
    case 'helmet': {
      drawCircle(ctx, 0, hy, r + 5, c);
      if (front) {
        const g = ctx.createLinearGradient(-12, hy - 10, 12, hy + 10);
        g.addColorStop(0, '#7fd8ff');
        g.addColorStop(1, '#1b3a6b');
        drawCircle(ctx, 0, hy + 1, r, g);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.ellipse(-5, hy - 5, 4, 2.5, -0.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        fillRoundRect(ctx, -8, hy - 4, 16, 10, 4, shade(c, -0.12));
        drawCircle(ctx, 0, hy - r - 2, 2.2, d.accent);
      }
      fillRoundRect(ctx, -r - 4, hy + 10, 2 * r + 8, 5, 2.5, shade(c, -0.18));
      return;
    }
    case 'antenna': {
      limb(ctx, '#78909c', 2, [
        [0, hy - r],
        [0, hy - r - 10],
      ]);
      const on = Math.sin(p.t * 6) > 0;
      drawCircle(ctx, 0, hy - r - 11, 3.5, on ? c : shade(c, -0.5));
      if (front) {
        fillRoundRect(ctx, -10, hy - 3, 20, 8, 4, '#102027');
        drawCircle(ctx, -5, hy + 1, 2.4, d.accent);
        drawCircle(ctx, 5, hy + 1, 2.4, d.accent);
      } else {
        fillRoundRect(ctx, -6, hy - 2, 12, 9, 2, shade(d.skin, -0.2));
        ctx.fillStyle = d.accent;
        ctx.fillRect(-4, hy + 1, 8, 1.5);
        ctx.fillRect(-4, hy + 4, 8, 1.5);
      }
      return;
    }
    case 'headphones': {
      ctx.strokeStyle = shade(c, -0.25);
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, hy, r + 2, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      fillRoundRect(ctx, -r - 5, hy - 5, 7, 12, 3, c);
      fillRoundRect(ctx, r - 2, hy - 5, 7, 12, 3, c);
      return;
    }
    case 'halo': {
      // a glowing ring floating above the head
      const bob = Math.sin(p.t * 3) * 1.5;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 0, hy - r - 8 + bob, 20, `${c}55`);
      ctx.strokeStyle = c;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(0, hy - r - 8 + bob, 12, 3.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
      return;
    }
    case 'crown': {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(-10, hy - r + 3);
      ctx.lineTo(-11, hy - r - 9);
      ctx.lineTo(-5, hy - r - 3);
      ctx.lineTo(0, hy - r - 11);
      ctx.lineTo(5, hy - r - 3);
      ctx.lineTo(11, hy - r - 9);
      ctx.lineTo(10, hy - r + 3);
      ctx.closePath();
      ctx.fill();
      drawCircle(ctx, 0, hy - r - 2, 2, '#e53935');
      drawCircle(ctx, -6, hy - r, 1.5, '#29b6f6');
      drawCircle(ctx, 6, hy - r, 1.5, '#66bb6a');
      return;
    }
    case 'horns': {
      ctx.fillStyle = c;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 6, hy - r + 3);
        ctx.quadraticCurveTo(side * 16, hy - r - 4, side * 13, hy - r - 13);
        ctx.quadraticCurveTo(side * 11, hy - r - 4, side * 2, hy - r + 4);
        ctx.closePath();
        ctx.fill();
      }
      if (!front) {
        // spine ridge
        ctx.fillStyle = d.accent;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(-3, hy - 6 + i * 6);
          ctx.lineTo(0, hy - 11 + i * 6);
          ctx.lineTo(3, hy - 6 + i * 6);
          ctx.fill();
        }
      }
      return;
    }
    case 'visor': {
      // robot head with a glowing visor
      fillRoundRect(ctx, -r - 2, hy - r - 2, 2 * r + 4, 2 * r + 4, 7, shade(d.skin, -0.05));
      if (front) {
        fillRoundRect(ctx, -r, hy - 6, 2 * r, 9, 4.5, '#0d0b1a');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const scan = Math.sin(p.t * 3) * (r - 4);
        fillRoundRect(ctx, scan - 4, hy - 4, 8, 5, 2.5, c);
        ctx.restore();
      } else {
        fillRoundRect(ctx, -9, hy - 6, 18, 12, 3, shade(d.skin, -0.2));
        for (let i = 0; i < 3; i++) fillRoundRect(ctx, -6, hy - 4 + i * 3.5, 12, 1.6, 0.8, c);
      }
      limb(ctx, '#78909c', 2, [
        [r - 2, hy - r],
        [r + 2, hy - r - 8],
      ]);
      drawCircle(ctx, r + 2, hy - r - 9, 2.6, Math.sin(p.t * 5) > 0 ? c : shade(c, -0.5));
      return;
    }
    case 'ears': {
      for (const side of [-1, 1]) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(side * 4, hy - r + 2);
        ctx.lineTo(side * 13, hy - r - 10);
        ctx.lineTo(side * 14, hy - r + 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = front ? '#ffd1e8' : shade(c, -0.2);
        ctx.beginPath();
        ctx.moveTo(side * 7, hy - r + 2);
        ctx.lineTo(side * 12, hy - r - 5);
        ctx.lineTo(side * 12.5, hy - r + 3);
        ctx.closePath();
        ctx.fill();
      }
      return;
    }
    case 'hardhat': {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(0, hy - 2, r + 2, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      fillRoundRect(ctx, -r - 5, hy - 4, 2 * r + 10, 4.5, 2, shade(c, -0.15));
      fillRoundRect(ctx, -2.5, hy - r - 3, 5, r, 2, shade(c, 0.25));
      return;
    }
    case 'captain': {
      fillRoundRect(ctx, -r - 3, hy - r - 6, 2 * r + 6, 9, 4, c);
      fillRoundRect(ctx, -r, hy - r + 1, 2 * r, 4, 2, '#1a1a24');
      if (front) {
        ellipse(ctx, 0, hy - r + 5, r + 2, 3.5, '#1a1a24');
        drawCircle(ctx, 0, hy - r - 2, 3, '#ffcc33');
      }
      return;
    }
  }
}

/** A cape or a surfboard on the back. */
function drawBackItem(ctx: CanvasRenderingContext2D, d: RunnerDef, p: RunnerPose, front: boolean): void {
  const c = d.extraColor;
  if (d.extra === 'cape') {
    const flutter = Math.sin(p.t * 8 + p.phase) * 4;
    const g = ctx.createLinearGradient(0, -80, 0, -26);
    g.addColorStop(0, shade(c, 0.1));
    g.addColorStop(1, shade(c, -0.3));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-14, -80);
    ctx.lineTo(14, -80);
    ctx.quadraticCurveTo(20 + flutter, -50, 18 + flutter * 1.6, -28);
    ctx.lineTo(8 + flutter, -32);
    ctx.lineTo(0 + flutter * 1.3, -26);
    ctx.lineTo(-8 + flutter, -32);
    ctx.lineTo(-18 + flutter * 1.6, -28);
    ctx.quadraticCurveTo(-20 + flutter, -50, -14, -80);
    ctx.closePath();
    ctx.fill();
    if (!front) {
      ctx.strokeStyle = shade(c, -0.4);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5, -76);
      ctx.lineTo(-7 + flutter, -34);
      ctx.moveTo(5, -76);
      ctx.lineTo(7 + flutter, -34);
      ctx.stroke();
      fillRoundRect(ctx, -15, -82, 30, 5, 2.5, d.accent);
    }
    return;
  }
  // surfboard, carried diagonally on the back
  ctx.save();
  ctx.translate(0, -60);
  ctx.rotate(0.38);
  const g = ctx.createLinearGradient(-9, 0, 9, 0);
  g.addColorStop(0, shade(c, 0.25));
  g.addColorStop(1, shade(c, -0.15));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-1.2, -36, 2.4, 72);
  ctx.fillStyle = shade(c, -0.35);
  ctx.beginPath();
  ctx.moveTo(-3, 30);
  ctx.lineTo(0, 40);
  ctx.lineTo(3, 30);
  ctx.fill();
  ctx.restore();
  if (!front) {
    limb(ctx, '#3a3a44', 3, [
      [-12, -77],
      [12, -50],
    ]);
  }
}

function drawWings(ctx: CanvasRenderingContext2D, d: RunnerDef, p: RunnerPose, front: boolean): void {
  const flap = Math.sin(p.t * 7) * 0.18;
  ctx.fillStyle = front ? shade(d.extraColor, -0.25) : d.extraColor;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 8, -70);
    ctx.rotate(side * flap);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(side * 22, -24, side * 38, -18);
    ctx.lineTo(side * 32, -6);
    ctx.lineTo(side * 34, 4);
    ctx.lineTo(side * 24, 2);
    ctx.lineTo(side * 22, 12);
    ctx.lineTo(side * 12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = shade(d.extraColor, -0.35);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(side * 32, -6);
    ctx.moveTo(0, 0);
    ctx.lineTo(side * 24, 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawTail(ctx: CanvasRenderingContext2D, d: RunnerDef, p: RunnerPose, front: boolean): void {
  if (front) return;
  const sway = Math.sin(p.phase) * 10;
  ctx.strokeStyle = d.top;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.quadraticCurveTo(sway, -30, sway * 1.6, -22);
  ctx.stroke();
  drawCircle(ctx, sway * 1.6, -21, 5.5, d.extraColor);
}

/** Three glowing balls circling around the body. */
function drawOrbit(ctx: CanvasRenderingContext2D, d: RunnerDef, p: RunnerPose): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const a = p.t * 2.6 + (i * Math.PI * 2) / 3;
    const x = Math.cos(a) * 30;
    const y = -52 + Math.sin(a) * 9 + Math.sin(p.t * 1.7 + i) * 6;
    const size = 3.4 + Math.sin(a) * 1.2;
    drawGlow(ctx, x, y, size * 4, `${d.extraColor}66`);
    drawCircle(ctx, x, y, size, d.extraColor);
    drawCircle(ctx, x - size * 0.3, y - size * 0.3, size * 0.4, '#ffffff');
  }
  ctx.restore();
}

function drawSparkles(ctx: CanvasRenderingContext2D, d: RunnerDef, p: RunnerPose): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = d.extraColor;
  for (let i = 0; i < 4; i++) {
    const k = (p.t * 0.8 + i / 4) % 1;
    const x = Math.sin(i * 2.3 + p.t) * 26;
    const y = -20 - k * 80;
    const s = 3 * Math.sin(k * Math.PI);
    ctx.fillRect(x - s, y - 0.6, s * 2, 1.2);
    ctx.fillRect(x - 0.6, y - s, 1.2, s * 2);
  }
  ctx.restore();
}

/**
 * Jetpack flight seen from behind and a little above: the body lies almost flat, head and arms point
 * forward down the track (up on the screen), the legs trail back towards the camera and show the soles.
 * The figure covers much less of the screen than standing, so the coins ahead stay visible.
 */
function drawFly(ctx: CanvasRenderingContext2D, d: RunnerDef, p: RunnerPose, hero: HeroLook | null, hf: HeroFrame): void {
  const flutter = Math.sin(p.t * 7);
  // a hero's wings and cape, flat behind the body
  if (hero?.rear) {
    ctx.save();
    ctx.translate(0, 34);
    ctx.scale(1, 0.8);
    hero.rear(ctx, hf);
    ctx.restore();
  }
  // wings spread wide
  if (d.extra === 'wings') {
    ctx.save();
    ctx.translate(0, 34);
    ctx.scale(1, 0.8);
    drawWings(ctx, d, p, false);
    ctx.restore();
  }
  // arms stretched forward, fists far ahead (higher on the screen than the head)
  for (const side of [-1, 1]) {
    const reach = side < 0 ? 0 : 3;
    drawArmAt(ctx, d, side * 13, -37, side * 15, -54 - reach, side * 8, -70 - reach);
  }
  // head, seen from behind and above; the shoulders hide its lower part
  ctx.save();
  ctx.translate(0, 42);
  drawHead(ctx, d, p, false);
  hero?.head?.(ctx, hf);
  ctx.restore();
  // the back, short because we look along it
  const g = ctx.createLinearGradient(-18, 0, 18, 0);
  g.addColorStop(0, shade(d.top, 0.14));
  g.addColorStop(1, shade(d.top, -0.2));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-17, -40);
  ctx.quadraticCurveTo(0, -45, 17, -40);
  ctx.quadraticCurveTo(17.5, -30, 14, -21);
  ctx.quadraticCurveTo(0, -17, -14, -21);
  ctx.quadraticCurveTo(-17.5, -30, -17, -40);
  ctx.closePath();
  ctx.fill();
  if (d.extra !== 'glow') fillRoundRect(ctx, -16.5, -35, 33, 4, 2, d.accent);
  else {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    limb(ctx, d.extraColor, 2.2, [
      [-14, -39],
      [-11, -23],
    ]);
    limb(ctx, d.extraColor, 2.2, [
      [14, -39],
      [11, -23],
    ]);
    ctx.restore();
  }
  fillRoundRect(ctx, -14, -24, 28, 4.5, 2.2, shade(d.pants, -0.15));
  if (d.extra === 'backpack') {
    fillRoundRect(ctx, -11, -40, 22, 14, 6, d.extraColor);
    fillRoundRect(ctx, -8, -33, 16, 5, 2.5, shade(d.extraColor, -0.18));
  }
  if (d.extra === 'scarf') {
    fillRoundRect(ctx, -11, -44, 22, 5, 2.5, d.extraColor);
    ctx.fillStyle = shade(d.extraColor, -0.1);
    ctx.beginPath();
    ctx.moveTo(-3, -41);
    ctx.quadraticCurveTo(-6 + flutter * 5, -28, -4 + flutter * 7, -14);
    ctx.lineTo(2 + flutter * 7, -15);
    ctx.quadraticCurveTo(0 + flutter * 5, -29, 3, -41);
    ctx.closePath();
    ctx.fill();
  }
  if (d.extra === 'spikes') {
    ctx.fillStyle = d.extraColor;
    for (let i = 0; i < 6; i++) ctx.fillRect(-11 + (i % 3) * 11 - 0.8, -38 + Math.floor(i / 3) * 8, 1.6, 4);
  }
  // legs trailing back towards the camera, slightly kicking; the soles face us
  for (const side of [-1, 1]) {
    const kick = side * flutter * 2;
    limb(ctx, d.pants, 13, [
      [side * 7, -22],
      [side * 9.5, -14 + kick],
      [side * 9.5, -8 - kick],
    ]);
    ellipse(ctx, side * 9.5, -5 - kick, 8.5, 6.5, d.shoes);
    ellipse(ctx, side * 9.5, -3.5 - kick, 7, 4.5, d.sole);
  }
  if (d.extra === 'tail') {
    ctx.strokeStyle = d.top;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.quadraticCurveTo(flutter * 6, -12, flutter * 9, -4);
    ctx.stroke();
    drawCircle(ctx, flutter * 9, -3, 5, d.extraColor);
  }
  // a cape blows back over the legs
  if (d.extra === 'cape') {
    const c = d.extraColor;
    const cg = ctx.createLinearGradient(0, -44, 0, 0);
    cg.addColorStop(0, shade(c, 0.1));
    cg.addColorStop(1, shade(c, -0.3));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(-14, -43);
    ctx.lineTo(14, -43);
    ctx.quadraticCurveTo(22 + flutter * 3, -22, 20 + flutter * 5, -2);
    ctx.lineTo(7 + flutter * 3, -7);
    ctx.lineTo(flutter * 4, 0);
    ctx.lineTo(-7 + flutter * 3, -7);
    ctx.lineTo(-20 + flutter * 5, -2);
    ctx.quadraticCurveTo(-22 + flutter * 3, -22, -14, -43);
    ctx.closePath();
    ctx.fill();
    fillRoundRect(ctx, -15, -45, 30, 4, 2, d.accent);
  }
  if (d.extra === 'board') {
    ctx.save();
    ctx.translate(0, -31);
    ctx.rotate(0.3);
    ellipse(ctx, 0, 0, 6, 15, d.extraColor);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1, -13, 2, 26);
    ctx.restore();
  }
  if (d.extra === 'sparkle') drawSparkles(ctx, d, p);
  if (d.extra === 'orbit') drawOrbit(ctx, d, p);
  hero?.fx?.(ctx, hf);
}

function drawRoll(ctx: CanvasRenderingContext2D, d: RunnerDef, p: RunnerPose): void {
  const spin = p.spin ?? p.t * 14;
  const cy = -24;
  ctx.save();
  ctx.translate(0, cy);
  // curled body
  const g = ctx.createRadialGradient(-6, -8, 2, 0, 0, 26);
  g.addColorStop(0, shade(d.top, 0.25));
  g.addColorStop(1, shade(d.top, -0.25));
  drawCircle(ctx, 0, 0, 24, g);
  ctx.rotate(spin);
  ctx.strokeStyle = d.accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0.2, 1.6);
  ctx.stroke();
  ctx.strokeStyle = d.pants;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 2.4, 3.6);
  ctx.stroke();
  drawCircle(ctx, Math.cos(4.2) * 16, Math.sin(4.2) * 16, 8, d.hairStyle === 'none' ? d.skin : d.hair);
  drawCircle(ctx, Math.cos(1.0) * 19, Math.sin(1.0) * 19, 5, d.shoes);
  ctx.restore();
  // speed swooshes
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, cy, 30, Math.PI * 1.15, Math.PI * 1.45);
  ctx.moveTo(30 * Math.cos(-0.5), cy + 30 * Math.sin(-0.5));
  ctx.arc(0, cy, 30, -0.5, -0.2);
  ctx.stroke();
}
