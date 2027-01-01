import { noiseHit, sweep, voice } from './instruments';
import type { SfxName } from './types';

const PENTATONIC = [0, 2, 4, 7, 9];

function arpeggio(ctx: AudioContext, out: AudioNode, t: number, base: number, steps: number[], gap: number, wave: OscillatorType, gain: number): void {
  steps.forEach((semi, i) => {
    voice(ctx, out, t + i * gap, base * 2 ** (semi / 12), gap * 1.4, { wave, cutoff: 4000, gain, release: 0.15 });
  });
}

export function playSfx(ctx: AudioContext, out: AudioNode, noise: AudioBuffer, name: SfxName, pitch = 0): void {
  const t = ctx.currentTime + 0.005;
  switch (name) {
    case 'click':
      voice(ctx, out, t, 1500, 0.015, { wave: 'sine', cutoff: 8000, gain: 0.22, release: 0.03 });
      break;
    case 'flap':
      noiseHit(ctx, out, noise, t, { type: 'bandpass', freq: 1100, q: 1.5, dur: 0.09, gain: 0.18 });
      sweep(ctx, out, t, 360, 640, 0.08, 'triangle', 0.16);
      break;
    case 'place':
      sweep(ctx, out, t, 210, 85, 0.13, 'sine', 0.55);
      noiseHit(ctx, out, noise, t, { type: 'lowpass', freq: 900, dur: 0.05, gain: 0.3 });
      break;
    case 'placeGlass':
      voice(ctx, out, t, 2400, 0.04, { wave: 'triangle', cutoff: 9000, gain: 0.14, release: 0.25 });
      voice(ctx, out, t + 0.01, 3600, 0.03, { wave: 'sine', cutoff: 9000, gain: 0.1, release: 0.3 });
      noiseHit(ctx, out, noise, t, { type: 'highpass', freq: 5000, dur: 0.04, gain: 0.15 });
      break;
    case 'placeJelly': {
      const o = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = 260;
      lfo.frequency.value = 13;
      depth.gain.value = 70;
      lfo.connect(depth).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.35, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(out);
      o.start(t);
      lfo.start(t);
      o.stop(t + 0.4);
      lfo.stop(t + 0.4);
      break;
    }
    case 'placeMetal':
      [1200, 1810, 2650].forEach((f, i) =>
        voice(ctx, out, t, f, 0.02, { wave: 'sine', cutoff: 9000, gain: 0.12 / (i + 1), release: 0.5 }),
      );
      sweep(ctx, out, t, 180, 90, 0.1, 'sine', 0.35);
      break;
    case 'cut':
      noiseHit(ctx, out, noise, t, { type: 'bandpass', freq: 2400, q: 1, dur: 0.12, gain: 0.3 });
      sweep(ctx, out, t, 380, 140, 0.1, 'sawtooth', 0.1);
      break;
    case 'shatter':
      for (let i = 0; i < 6; i++) {
        noiseHit(ctx, out, noise, t + i * 0.018, { type: 'highpass', freq: 4000 + i * 500, dur: 0.05, gain: 0.16 });
        voice(ctx, out, t + i * 0.022, 2500 + Math.random() * 2500, 0.02, {
          wave: 'triangle',
          cutoff: 9000,
          gain: 0.07,
          release: 0.12,
        });
      }
      break;
    case 'perfect': {
      const p = Math.min(pitch, 14);
      const semi = PENTATONIC[p % 5] + 12 * Math.floor(p / 5);
      const f = 587 * 2 ** (semi / 12);
      voice(ctx, out, t, f, 0.08, { wave: 'triangle', cutoff: 6000, gain: 0.22, release: 0.3 });
      voice(ctx, out, t, f * 2, 0.05, { wave: 'sine', cutoff: 8000, gain: 0.08, release: 0.4 });
      break;
    }
    case 'grow':
      arpeggio(ctx, out, t, 587, [0, 4, 7, 12, 16], 0.055, 'square', 0.09);
      break;
    case 'coin':
      voice(ctx, out, t, 988, 0.05, { wave: 'square', cutoff: 5000, gain: 0.1, release: 0.02 });
      voice(ctx, out, t + 0.06, 1319, 0.12, { wave: 'square', cutoff: 5000, gain: 0.1, release: 0.15 });
      break;
    case 'point':
      voice(ctx, out, t, 880, 0.03, { wave: 'sine', cutoff: 6000, gain: 0.1, release: 0.08 });
      break;
    case 'crash':
      noiseHit(ctx, out, noise, t, { type: 'lowpass', freq: 1400, dur: 0.5, gain: 0.55 });
      sweep(ctx, out, t, 240, 38, 0.45, 'sawtooth', 0.25);
      break;
    case 'buy':
      arpeggio(ctx, out, t, 523, [0, 4, 7, 12], 0.07, 'triangle', 0.18);
      voice(ctx, out, t + 0.3, 2093, 0.05, { wave: 'sine', cutoff: 9000, gain: 0.08, release: 0.5 });
      break;
    case 'denied':
      voice(ctx, out, t, 220, 0.08, { wave: 'square', cutoff: 1200, gain: 0.1 });
      voice(ctx, out, t + 0.11, 175, 0.12, { wave: 'square', cutoff: 1200, gain: 0.1 });
      break;
    case 'unlock':
      arpeggio(ctx, out, t, 523, [0, 4, 7, 11, 12, 16, 19], 0.06, 'triangle', 0.16);
      break;
    case 'zone':
      sweep(ctx, out, t, 300, 1400, 0.45, 'sine', 0.12);
      arpeggio(ctx, out, t + 0.25, 440, [0, 7, 12], 0.09, 'triangle', 0.12);
      break;
    case 'jump':
      sweep(ctx, out, t, 300, 720, 0.07, 'square', 0.07);
      break;
    case 'orb':
      sweep(ctx, out, t, 600, 1500, 0.1, 'triangle', 0.14);
      voice(ctx, out, t, 1760, 0.04, { wave: 'sine', cutoff: 9000, gain: 0.08, release: 0.2 });
      break;
    case 'portal':
      sweep(ctx, out, t, 200, 1200, 0.25, 'sawtooth', 0.07);
      noiseHit(ctx, out, noise, t, { type: 'bandpass', freq: 3000, q: 2, dur: 0.25, gain: 0.12 });
      break;
    case 'win':
      arpeggio(ctx, out, t, 523, [0, 4, 7, 12, 7, 12, 16, 19, 24], 0.075, 'square', 0.1);
      break;
    case 'bounce': {
      const f = 330 * 2 ** ((Math.min(pitch, 12) * 2) / 12);
      sweep(ctx, out, t, f * 1.6, f, 0.08, 'sine', 0.35);
      noiseHit(ctx, out, noise, t, { type: 'lowpass', freq: 700, dur: 0.04, gain: 0.2 });
      break;
    }
    case 'smash':
      noiseHit(ctx, out, noise, t, { type: 'bandpass', freq: 1800 + Math.min(pitch, 10) * 150, q: 1, dur: 0.14, gain: 0.35 });
      sweep(ctx, out, t, 520 + Math.min(pitch, 10) * 40, 200, 0.1, 'square', 0.08);
      break;
    case 'fire':
      sweep(ctx, out, t, 150, 900, 0.35, 'sawtooth', 0.1);
      noiseHit(ctx, out, noise, t, { type: 'highpass', freq: 2500, dur: 0.35, gain: 0.18 });
      break;
    case 'hop':
      sweep(ctx, out, t, 420 + Math.min(pitch, 6) * 30, 760 + Math.min(pitch, 6) * 30, 0.05, 'triangle', 0.13);
      break;
    case 'splash':
      noiseHit(ctx, out, noise, t, { type: 'lowpass', freq: 2200, dur: 0.45, gain: 0.4 });
      sweep(ctx, out, t + 0.05, 500, 120, 0.3, 'sine', 0.15);
      break;
    case 'honk':
      voice(ctx, out, t, 392, 0.18, { wave: 'square', cutoff: 1400, gain: 0.08 });
      voice(ctx, out, t, 494, 0.18, { wave: 'square', cutoff: 1400, gain: 0.06 });
      break;
    case 'train':
      for (let i = 0; i < 4; i++) {
        voice(ctx, out, t + i * 0.22, 988, 0.1, { wave: 'triangle', cutoff: 5000, gain: 0.1, release: 0.05 });
      }
      break;
    case 'shoot':
      noiseHit(ctx, out, noise, t, { type: 'bandpass', freq: 1600, q: 0.8, dur: 0.12, gain: 0.5 });
      sweep(ctx, out, t, 900, 120, 0.12, 'square', 0.12);
      break;
    case 'ricochet':
      sweep(ctx, out, t, 2600 + Math.min(pitch, 5) * 200, 1200, 0.18, 'sine', 0.12);
      noiseHit(ctx, out, noise, t, { type: 'highpass', freq: 5000, dur: 0.03, gain: 0.15 });
      break;
    case 'boom':
      noiseHit(ctx, out, noise, t, { type: 'lowpass', freq: 900, dur: 0.8, gain: 0.7 });
      sweep(ctx, out, t, 120, 30, 0.7, 'sine', 0.5);
      break;
    case 'hit':
      sweep(ctx, out, t, 300, 90, 0.12, 'triangle', 0.35);
      noiseHit(ctx, out, noise, t, { type: 'bandpass', freq: 800, q: 1, dur: 0.08, gain: 0.3 });
      break;
    case 'star': {
      const p = Math.min(pitch, 2);
      arpeggio(ctx, out, t, 784 * 2 ** ((p * 4) / 12), [0, 7, 12], 0.06, 'triangle', 0.14);
      break;
    }
    case 'whoosh':
      noiseHit(ctx, out, noise, t, { type: 'bandpass', freq: 1400, q: 0.7, dur: 0.18, gain: 0.25 });
      break;
    case 'slide':
      noiseHit(ctx, out, noise, t, { type: 'lowpass', freq: 1800, dur: 0.3, gain: 0.22 });
      sweep(ctx, out, t, 500, 250, 0.25, 'sine', 0.06);
      break;
    case 'land':
      sweep(ctx, out, t, 160, 70, 0.08, 'sine', 0.4);
      break;
    case 'powerup':
      arpeggio(ctx, out, t, 440, [0, 4, 7, 12, 16, 19, 24], 0.045, 'square', 0.08);
      break;
    case 'rim': {
      // a metal clang, brighter for harder hits
      const p = Math.min(pitch, 5);
      [620, 937, 1380].forEach((f, i) =>
        voice(ctx, out, t, f * (1 + p * 0.04), 0.015, { wave: 'triangle', cutoff: 6000, gain: (0.16 + p * 0.02) / (i + 1), release: 0.28 }),
      );
      noiseHit(ctx, out, noise, t, { type: 'bandpass', freq: 2200, q: 2, dur: 0.04, gain: 0.15 });
      break;
    }
    case 'board':
      sweep(ctx, out, t, 180, 90, 0.09, 'sine', 0.4);
      noiseHit(ctx, out, noise, t, { type: 'bandpass', freq: 700, q: 1.2, dur: 0.07, gain: 0.3 });
      break;
    case 'swish': {
      // net whoosh plus a rising chime for a swish streak
      const p = Math.min(pitch, 5);
      noiseHit(ctx, out, noise, t, { type: 'highpass', freq: 2800, dur: 0.22, gain: 0.3 });
      noiseHit(ctx, out, noise, t + 0.03, { type: 'bandpass', freq: 5200, q: 0.8, dur: 0.16, gain: 0.16 });
      arpeggio(ctx, out, t + 0.04, 659 * 2 ** ((PENTATONIC[p % 5] + 12 * Math.floor(p / 5)) / 12), [0, 7, 12], 0.05, 'triangle', 0.1);
      break;
    }
    case 'dunk':
      sweep(ctx, out, t, 150, 60, 0.14, 'sine', 0.5);
      noiseHit(ctx, out, noise, t, { type: 'lowpass', freq: 900, dur: 0.18, gain: 0.35 });
      noiseHit(ctx, out, noise, t + 0.02, { type: 'highpass', freq: 3000, dur: 0.14, gain: 0.15 });
      break;
    case 'beep':
      voice(ctx, out, t, 880, 0.1, { wave: 'square', cutoff: 4000, gain: 0.1, release: 0.05 });
      break;
    case 'kick': {
      const p = Math.min(pitch, 10);
      sweep(ctx, out, t, 180 + p * 12, 60, 0.09, 'sine', 0.55);
      noiseHit(ctx, out, noise, t, { type: 'bandpass', freq: 900 + p * 120, q: 1.2, dur: 0.06, gain: 0.35 });
      break;
    }
    case 'whistle': {
      const o = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = 2900;
      lfo.frequency.value = 38;
      depth.gain.value = 140;
      lfo.connect(depth).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.02);
      g.gain.setValueAtTime(0.12, t + 0.12);
      g.gain.linearRampToValueAtTime(0.0001, t + 0.16);
      g.gain.linearRampToValueAtTime(0.12, t + 0.2);
      g.gain.setValueAtTime(0.12, t + 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
      o.connect(g).connect(out);
      o.start(t);
      lfo.start(t);
      o.stop(t + 0.65);
      lfo.stop(t + 0.65);
      break;
    }
    case 'net':
      noiseHit(ctx, out, noise, t, { type: 'lowpass', freq: 600, dur: 0.25, gain: 0.45 });
      noiseHit(ctx, out, noise, t + 0.02, { type: 'bandpass', freq: 2500, q: 0.6, dur: 0.18, gain: 0.18 });
      break;
    case 'cheer':
      for (let i = 0; i < 5; i++) {
        noiseHit(ctx, out, noise, t + i * 0.06, { type: 'bandpass', freq: 900 + i * 260, q: 0.9, dur: 1.3 - i * 0.12, gain: 0.12 });
      }
      arpeggio(ctx, out, t + 0.05, 523, [0, 4, 7, 12], 0.08, 'square', 0.06);
      break;
    case 'tackle':
      noiseHit(ctx, out, noise, t, { type: 'lowpass', freq: 1000, dur: 0.22, gain: 0.45 });
      sweep(ctx, out, t, 220, 70, 0.18, 'triangle', 0.3);
      break;
    case 'ankle': {
      // a comic slide whistle down, higher with a bigger combo
      const p = Math.min(pitch, 5);
      sweep(ctx, out, t, 1300 + p * 160, 380 + p * 40, 0.32, 'sine', 0.16);
      voice(ctx, out, t + 0.3, 196, 0.06, { wave: 'triangle', cutoff: 2000, gain: 0.2, release: 0.1 });
      noiseHit(ctx, out, noise, t + 0.3, { type: 'lowpass', freq: 500, dur: 0.12, gain: 0.3 });
      break;
    }
    case 'save':
      sweep(ctx, out, t, 260, 110, 0.12, 'sine', 0.45);
      noiseHit(ctx, out, noise, t, { type: 'lowpass', freq: 1500, dur: 0.1, gain: 0.35 });
      break;
    case 'zap':
      sweep(ctx, out, t, 1800, 120, 0.25, 'sawtooth', 0.12);
      noiseHit(ctx, out, noise, t, { type: 'highpass', freq: 3000, dur: 0.2, gain: 0.15 });
      break;
    case 'boing':
      sweep(ctx, out, t, 220, 620, 0.16, 'square', 0.08);
      sweep(ctx, out, t + 0.05, 620, 300, 0.14, 'sine', 0.12);
      break;
    case 'sneeze': {
      // a short "tschi!": a hiss burst plus a bubbly blip, a bit higher each time (pitch)
      const p = (pitch % 4) * 0.05;
      noiseHit(ctx, out, noise, t, { type: 'highpass', freq: 3800, dur: 0.09, gain: 0.22 });
      noiseHit(ctx, out, noise, t, { type: 'bandpass', freq: 2200, q: 2, dur: 0.05, gain: 0.16 });
      sweep(ctx, out, t + 0.01, 520 * (1 + p), 1250 * (1 + p), 0.08, 'sine', 0.16);
      break;
    }
    case 'bigSneeze': {
      // "Haaa ... TSCHI!": a rising, breathy vowel, then a big hiss and a boom
      const o = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(210, t);
      o.frequency.exponentialRampToValueAtTime(340, t + 0.32);
      f.type = 'bandpass';
      f.frequency.value = 900;
      f.Q.value = 3;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.12);
      g.gain.setValueAtTime(0.16, t + 0.28);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      o.connect(f).connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.4);
      noiseHit(ctx, out, noise, t + 0.02, { type: 'bandpass', freq: 1400, q: 0.7, dur: 0.3, gain: 0.08 });
      noiseHit(ctx, out, noise, t + 0.36, { type: 'highpass', freq: 3000, dur: 0.28, gain: 0.45 });
      sweep(ctx, out, t + 0.36, 180, 50, 0.3, 'sine', 0.5);
      break;
    }
    case 'boop': {
      // the bounce: a round rising "boop", a little higher on a higher streak
      const p = Math.min(pitch, 6);
      sweep(ctx, out, t, 330 + p * 25, 660 + p * 50, 0.09, 'triangle', 0.18);
      voice(ctx, out, t, 1320 + p * 100, 0.02, { wave: 'sine', cutoff: 8000, gain: 0.05, release: 0.08 });
      break;
    }
    case 'crumble':
      for (let i = 0; i < 5; i++) noiseHit(ctx, out, noise, t + i * 0.03, { type: 'bandpass', freq: 900 + i * 300, q: 1.5, dur: 0.05, gain: 0.22 });
      sweep(ctx, out, t, 260, 90, 0.2, 'triangle', 0.15);
      break;
    case 'puff':
      noiseHit(ctx, out, noise, t, { type: 'lowpass', freq: 1800, dur: 0.22, gain: 0.3 });
      sweep(ctx, out, t, 700, 1200, 0.12, 'sine', 0.06);
      break;
    case 'stomp':
      sweep(ctx, out, t, 420, 90, 0.16, 'square', 0.12);
      noiseHit(ctx, out, noise, t, { type: 'lowpass', freq: 700, dur: 0.15, gain: 0.45 });
      sweep(ctx, out, t + 0.06, 500, 1400, 0.14, 'triangle', 0.1);
      break;
    case 'splat':
      noiseHit(ctx, out, noise, t, { type: 'bandpass', freq: 600, q: 0.8, dur: 0.14, gain: 0.4 });
      sweep(ctx, out, t, 300, 120, 0.12, 'sine', 0.3);
      break;
    case 'growl': {
      const o = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = 95 + pitch * 20;
      lfo.frequency.value = 24;
      depth.gain.value = 30;
      lfo.connect(depth).connect(o.frequency);
      f.type = 'lowpass';
      f.frequency.value = 900;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      o.connect(f).connect(g).connect(out);
      o.start(t);
      lfo.start(t);
      o.stop(t + 0.5);
      lfo.stop(t + 0.5);
      break;
    }
    case 'ohno':
      // a long, sad slide whistle down
      sweep(ctx, out, t, 1400, 180, 0.9, 'sine', 0.16);
      sweep(ctx, out, t, 1410, 185, 0.9, 'triangle', 0.05);
      break;
    case 'fizz':
      for (let i = 0; i < 8; i++) {
        voice(ctx, out, t + i * 0.035, 1200 + Math.random() * 1800, 0.015, { wave: 'sine', cutoff: 9000, gain: 0.05, release: 0.05 });
      }
      noiseHit(ctx, out, noise, t, { type: 'highpass', freq: 5000, dur: 0.35, gain: 0.18 });
      sweep(ctx, out, t, 200, 900, 0.35, 'sawtooth', 0.05);
      break;
    case 'whirr': {
      const o = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = 520;
      lfo.frequency.value = 30;
      depth.gain.value = 120;
      lfo.connect(depth).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(out);
      o.start(t);
      lfo.start(t);
      o.stop(t + 0.55);
      lfo.stop(t + 0.55);
      break;
    }
    case 'gulp':
      sweep(ctx, out, t, 500, 60, 0.6, 'sine', 0.3);
      noiseHit(ctx, out, noise, t, { type: 'lowpass', freq: 500, dur: 0.5, gain: 0.3 });
      break;
    case 'bubble':
      sweep(ctx, out, t, 400, 1400, 0.18, 'sine', 0.14);
      sweep(ctx, out, t + 0.08, 700, 2000, 0.14, 'sine', 0.08);
      break;
    case 'tick':
      voice(ctx, out, t, 1900, 0.012, { wave: 'square', cutoff: 6000, gain: 0.06, release: 0.02 });
      break;
    case 'post':
      [880, 1320, 1975].forEach((f, i) => voice(ctx, out, t, f, 0.02, { wave: 'sine', cutoff: 9000, gain: 0.16 / (i + 1), release: 0.55 }));
      break;
  }
}
