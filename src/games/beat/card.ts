import { rgba } from '../../core/color';
import { mod } from '../../core/math';
import { W, drawGlow } from '../../core/ui';
import type { GameCard } from '../types';
import { getBackdrop } from './backdrop';
import { drawGround, drawSpike } from './draw';
import { BeatHubScene } from './hub';
import { LEVELS } from './levels';
import { completedCount, isUnlocked } from './logic';
import { drawSkin } from './skins';

export const beatCard: GameCard = {
  id: 'beat',
  title: 'BEAT RUSH',
  tagline: 'Spring im Takt der Musik',
  accent: '#ff3fa4',
  coinKind: 'pink',
  coins: (save) => save.beat.coins,
  stat: (save) => `⭐ ${completedCount(save.beat.progress, LEVELS.length)} / ${LEVELS.length}`,
  isNew: (save) => save.beat.best === 0 && save.beat.level === 1 && save.beat.coins === 0,
  preview: (ctx, save, box, t) => {
    // the newest open level: its scenery, ground and spikes
    let n = 1;
    while (n < LEVELS.length && isUnlocked(save.beat.progress, n + 1)) n++;
    const spec = LEVELS[n - 1];
    const pal = spec.palette;
    const beat = (t * spec.bpm) / 60;
    const pulse = Math.exp(-mod(beat, 1) * 5);

    // the level's background, scaled so the skyline fills the box
    const k = box.w / W;
    const groundY = 600;
    const showTop = groundY - (box.h * 0.76) / k;
    const view = { camX: t * 140, camY: 0, groundY };
    ctx.save();
    ctx.translate(box.x, box.y);
    ctx.scale(k, k);
    ctx.translate(0, -showTop);
    getBackdrop(spec.scenery, pal).back(ctx, view, t, beat);
    drawGround(ctx, pal, view, beat, spec.scenery);
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(box.x, box.y, box.w, box.h);

    // spikes come by on every second beat, the cube jumps over them on the beat
    const ground = box.y + box.h * 0.76;
    const size = Math.max(14, box.h * 0.3);
    const s = size / 32;
    const speed = size * 2.6;
    const px = box.x + box.w * 0.3;
    const spikeEvery = 2;
    ctx.save();
    ctx.translate(0, ground);
    ctx.scale(s * 0.85, s * 0.85);
    for (let j = -1; j < 5; j++) {
      const b = Math.floor(beat / spikeEvery) * spikeEvery + j * spikeEvery + 1;
      const x = px + (b - beat) * speed;
      if (x < box.x - 30 || x > box.x + box.w + 30) continue;
      drawSpike(ctx, pal, x / (s * 0.85) - 16, 0, 1, 1, pulse);
    }
    ctx.restore();
    const phase = mod(beat, spikeEvery);
    const jumpLen = 0.9;
    const q = phase >= 1 - jumpLen / 2 && phase <= 1 + jumpLen / 2 ? (phase - (1 - jumpLen / 2)) / jumpLen : -1;
    const hop = q >= 0 ? Math.sin(q * Math.PI) * size * 1.3 : 0;
    const jumps = Math.floor((beat - 1 - jumpLen / 2) / spikeEvery) + 1;
    const rot = (jumps + (q >= 0 ? q : 0)) * (Math.PI / 2);
    drawGlow(ctx, px, ground - size / 2 - hop, size * 1.4, rgba('#ff3fa4', 0.35 + pulse * 0.2));
    drawSkin(ctx, save.beat.selected, px, ground - size / 2 - hop, size, rot, t, 0, pulse);
  },
  open: (app) => new BeatHubScene(app),
};
