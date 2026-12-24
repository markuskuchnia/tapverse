import { clap, createImpulse, createNoise, hat, kick, noiseHit, snare, voice } from './instruments';
import { STYLES, TRACKS, midiToFreq, stepEvents, type MusicEvent, type Track } from './music';
import { playSfx } from './sfx';
import type { AudioApi, SfxName } from './types';

const MUSIC_VOLUME = 0.5;
const SFX_VOLUME = 0.8;
/** Notes are scheduled this far ahead, so the timing stays exact. */
const LOOKAHEAD = 0.15;
const TICK_MS = 25;
const FADE = 1.2;

interface Player {
  track: Track;
  out: GainNode;
  fx: GainNode;
  pad: GainNode;
  step: number;
  nextTime: number;
  /** Audio time of step 0. */
  startTime: number;
}

/** Plays the generated music and the sound effects with Web Audio. */
export class AudioEngine implements AudioApi {
  private ctx: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private fxIn: GainNode | null = null;
  private delay: DelayNode | null = null;
  private noise: AudioBuffer | null = null;
  private player: Player | null = null;
  private wanted: string | null = null;
  private musicOn = true;
  private sfxOn = true;

  unlock(): void {
    if (!this.ctx) {
      const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
      const Ctor = w.AudioContext ?? w.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.build(this.ctx);
      setInterval(() => this.schedule(), TICK_MS);
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) void this.ctx.suspend();
        else void this.ctx.resume();
      });
    }
    if (this.ctx.state !== 'running') void this.ctx.resume();
    // Older iOS versions only unlock audio after a sound was started inside the gesture.
    const silent = this.ctx.createBufferSource();
    silent.buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
    silent.connect(this.ctx.destination);
    silent.start();
    if (this.wanted && !this.player) this.start(this.wanted);
  }

  playMusic(id: string | null): void {
    if (id === this.wanted) return;
    this.wanted = id;
    if (!this.ctx) return;
    this.fadeOut();
    if (id) this.start(id);
  }

  restartMusic(id: string): void {
    this.wanted = id;
    if (!this.ctx) return;
    this.fadeOut(0.05);
    this.start(id, 0.01);
  }

  stopMusic(): void {
    this.wanted = null;
    this.fadeOut(0.08);
  }

  musicTime(): number | null {
    if (!this.ctx || !this.player || this.ctx.state !== 'running') return null;
    return this.ctx.currentTime - this.player.startTime;
  }

  sfx(name: SfxName, pitch = 0): void {
    if (!this.ctx || !this.sfxBus || !this.noise || !this.sfxOn) return;
    playSfx(this.ctx, this.sfxBus, this.noise, name, pitch);
  }

  setMusicOn(on: boolean): void {
    this.musicOn = on;
    if (this.ctx && this.musicBus) this.musicBus.gain.setTargetAtTime(on ? MUSIC_VOLUME : 0, this.ctx.currentTime, 0.1);
  }

  setSfxOn(on: boolean): void {
    this.sfxOn = on;
  }

  private build(ctx: AudioContext): void {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.musicOn ? MUSIC_VOLUME : 0;
    this.musicBus.connect(comp);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = SFX_VOLUME;
    this.sfxBus.connect(comp);

    // shared effects: echo (delay) and room (reverb)
    this.fxIn = ctx.createGain();
    this.delay = ctx.createDelay(1);
    const feedback = ctx.createGain();
    feedback.gain.value = 0.35;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2600;
    this.fxIn.connect(this.delay);
    this.delay.connect(damp);
    damp.connect(feedback).connect(this.delay);
    damp.connect(this.musicBus);
    const reverb = ctx.createConvolver();
    reverb.buffer = createImpulse(ctx, 2.2);
    const reverbGain = ctx.createGain();
    reverbGain.gain.value = 0.5;
    this.fxIn.connect(reverb).connect(reverbGain).connect(this.musicBus);

    this.noise = createNoise(ctx);
  }

  private start(id: string, fadeIn = FADE): void {
    const ctx = this.ctx;
    const track = TRACKS[id];
    if (!ctx || !track || !this.musicBus || !this.fxIn) return;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    const fx = ctx.createGain();
    const pad = ctx.createGain();
    for (const g of [out, fx]) {
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(1, now + fadeIn);
    }
    out.connect(this.musicBus);
    fx.connect(this.fxIn);
    pad.connect(out);
    this.delay?.delayTime.setValueAtTime((60 / track.bpm) * 0.75, now);
    const startTime = now + 0.06;
    this.player = { track, out, fx, pad, step: 0, nextTime: startTime, startTime };
  }

  private fadeOut(duration = FADE): void {
    const ctx = this.ctx;
    const p = this.player;
    if (!ctx || !p) return;
    const now = ctx.currentTime;
    for (const g of [p.out, p.fx]) {
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0, now + duration);
    }
    setTimeout(() => {
      p.out.disconnect();
      p.fx.disconnect();
    }, (duration + 3) * 1000);
    this.player = null;
  }

  private schedule(): void {
    const ctx = this.ctx;
    const p = this.player;
    if (!ctx || !p || ctx.state !== 'running') return;
    const stepDur = 60 / p.track.bpm / 4;
    if (p.nextTime < ctx.currentTime - 0.2) {
      const shift = ctx.currentTime + 0.05 - p.nextTime;
      p.nextTime += shift;
      p.startTime += shift;
    }
    const swing = STYLES[p.track.style].swing * stepDur;
    while (p.nextTime < ctx.currentTime + LOOKAHEAD) {
      if (this.musicOn) {
        const t = p.nextTime + (p.step % 2 === 1 ? swing : 0);
        for (const e of stepEvents(p.track, p.step)) this.play(ctx, e, p, t, stepDur);
      }
      p.step++;
      p.nextTime += stepDur;
    }
  }

  private play(ctx: AudioContext, e: MusicEvent, p: Player, t: number, stepDur: number): void {
    const noise = this.noise;
    if (!noise) return;
    switch (e.kind) {
      case 'kick':
        kick(ctx, p.out, t);
        break;
      case 'snare':
        snare(ctx, p.out, noise, t, e.gain);
        break;
      case 'clap':
        clap(ctx, p.out, noise, t);
        break;
      case 'hat':
        hat(ctx, p.out, noise, t, e.open, e.gain);
        break;
      case 'perc':
        noiseHit(ctx, p.out, noise, t, { type: 'bandpass', freq: e.freq, q: 5, dur: 0.07, gain: 0.35 });
        break;
      case 'pump':
        p.pad.gain.setValueAtTime(0.3, t);
        p.pad.gain.linearRampToValueAtTime(1, t + stepDur * 3);
        break;
      case 'pad':
        for (const m of e.midis) {
          voice(ctx, p.pad, t, midiToFreq(m), e.steps * stepDur, {
            wave: e.wave,
            cutoff: e.cutoff,
            gain: e.gain,
            attack: 0.3,
            release: 0.6,
            detune: 12,
            fx: p.fx,
            fxAmount: 0.4,
          });
        }
        break;
      case 'note':
        voice(ctx, p.out, t, midiToFreq(e.midi), e.steps * stepDur, {
          wave: e.wave,
          cutoff: e.cutoff,
          gain: e.gain,
          detune: e.part === 'lead' ? 8 : 0,
          release: e.part === 'bass' ? 0.06 : 0.12,
          fx: p.fx,
          fxAmount: e.fx,
        });
        break;
    }
  }
}
