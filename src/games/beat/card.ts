import { rgba } from '../../core/color';
import { mod } from '../../core/math';
import { drawGlow } from '../../core/ui';
import type { GameCard } from '../types';
import { drawSpike } from './draw';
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
    // the newest open level's colors
    let n = 1;
    while (n < LEVELS.length && isUnlocked(save.beat.progress, n + 1)) n++;
    const pal = LEVELS[n - 1].palette;
    const s = Math.min(1, box.h / 150);
    const bpm = 128;
    const beat = (t * bpm) / 60;
    const pulse = Math.exp(-mod(beat, 1) * 5);
    const ground = box.y + box.h * 0.78;

    const sky = ctx.createLinearGradient(0, box.y, 0, ground);
    sky.addColorStop(0, rgba(pal.skyTop, 0.9));
    sky.addColorStop(1, rgba(pal.skyBottom, 0.9));
    ctx.fillStyle = sky;
    ctx.fillRect(box.x, box.y, box.w, ground - box.y);
    drawGlow(ctx, box.x + box.w * 0.72, box.y + box.h * 0.3, 70 * s + pulse * 10, rgba(pal.far, 0.5));
    // equalizer bars
    const bar = 14 * s;
    for (let i = 0; i * bar < box.w + bar; i++) {
      const x = box.x + i * bar - mod(t * 20, bar);
      const h = (12 + ((i * 53) % 29) + pulse * 16 * (((i * 7 + Math.floor(beat)) % 5) / 4)) * s;
      ctx.fillStyle = rgba(pal.far, 0.35);
      ctx.fillRect(x + 2, ground - h, bar - 4, h);
    }
    ctx.fillStyle = pal.ground;
    ctx.fillRect(box.x, ground, box.w, box.y + box.h - ground);
    ctx.fillStyle = pal.line;
    ctx.fillRect(box.x, ground - 1, box.w, 2.5);

    // spikes come by on every second beat, the cube jumps over them on the beat
    const speed = 64 * s;
    const px = box.x + box.w * 0.3;
    const spikeEvery = 2;
    ctx.save();
    ctx.translate(0, ground);
    ctx.scale(s * 0.8, s * 0.8);
    for (let k = -1; k < 4; k++) {
      const b = Math.floor(beat / spikeEvery) * spikeEvery + k * spikeEvery + 1;
      const x = px + (b - beat) * speed * 1.0;
      if (x < box.x - 30 || x > box.x + box.w + 30) continue;
      drawSpike(ctx, pal, x / (s * 0.8) - 16, 0, 1, 1, pulse);
    }
    ctx.restore();
    const phase = mod(beat, spikeEvery);
    const jumpLen = 0.9;
    const k = phase >= 1 - jumpLen / 2 && phase <= 1 + jumpLen / 2 ? (phase - (1 - jumpLen / 2)) / jumpLen : -1;
    const size = 30 * s;
    const hop = k >= 0 ? Math.sin(k * Math.PI) * 44 * s : 0;
    const jumps = Math.floor((beat - 1 - jumpLen / 2) / spikeEvery) + 1;
    const rot = (jumps + (k >= 0 ? k : 0)) * (Math.PI / 2);
    drawGlow(ctx, px, ground - size / 2 - hop, 40 * s, 'rgba(255,63,164,0.45)');
    drawSkin(ctx, save.beat.selected, px, ground - size / 2 - hop, size, rot, t, 0, pulse);
  },
  open: (app) => new BeatHubScene(app),
};
