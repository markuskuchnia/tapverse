/** Small synthesizer building blocks on top of Web Audio. */

export function createNoise(ctx: BaseAudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function createImpulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  return buffer;
}

function envelope(g: GainNode, t: number, peak: number, attack: number, hold: number, release: number): number {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.setValueAtTime(peak, t + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
  return t + attack + hold + release + 0.02;
}

export function kick(ctx: AudioContext, out: AudioNode, t: number, gain = 1): void {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(155, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.95 * gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.42);
}

export interface NoiseOpts {
  type: BiquadFilterType;
  freq: number;
  q?: number;
  dur: number;
  gain: number;
}

export function noiseHit(ctx: AudioContext, out: AudioNode, noise: AudioBuffer, t: number, o: NoiseOpts): void {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = o.type;
  f.frequency.value = o.freq;
  f.Q.value = o.q ?? 0.8;
  const g = ctx.createGain();
  const end = envelope(g, t, o.gain, 0.002, 0, o.dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.5);
  src.stop(end);
}

export function snare(ctx: AudioContext, out: AudioNode, noise: AudioBuffer, t: number, gain = 1): void {
  noiseHit(ctx, out, noise, t, { type: 'bandpass', freq: 1900, q: 0.7, dur: 0.18, gain: 0.45 * gain });
  sweep(ctx, out, t, 200, 140, 0.09, 'triangle', 0.3 * gain);
}

export function clap(ctx: AudioContext, out: AudioNode, noise: AudioBuffer, t: number): void {
  for (let i = 0; i < 3; i++) {
    noiseHit(ctx, out, noise, t + i * 0.012, { type: 'bandpass', freq: 1300, q: 1.2, dur: 0.03, gain: 0.35 });
  }
  noiseHit(ctx, out, noise, t + 0.036, { type: 'bandpass', freq: 1200, q: 1, dur: 0.16, gain: 0.3 });
}

export function hat(ctx: AudioContext, out: AudioNode, noise: AudioBuffer, t: number, open: boolean, gain: number): void {
  noiseHit(ctx, out, noise, t, { type: 'highpass', freq: 7500, dur: open ? 0.22 : 0.035, gain });
}

export interface VoiceOpts {
  wave: OscillatorType;
  cutoff: number;
  gain: number;
  attack?: number;
  release?: number;
  /** Second, detuned oscillator (cents) for a fatter sound. */
  detune?: number;
  fx?: AudioNode;
  fxAmount?: number;
}

/** One synthesizer note with a plucky filter. */
export function voice(ctx: AudioContext, out: AudioNode, t: number, freq: number, dur: number, o: VoiceOpts): void {
  const g = ctx.createGain();
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.Q.value = 2;
  f.frequency.setValueAtTime(Math.min(18000, o.cutoff * 2.2), t);
  f.frequency.exponentialRampToValueAtTime(o.cutoff, t + Math.min(0.25, dur));
  const end = envelope(g, t, o.gain, o.attack ?? 0.005, Math.max(0, dur - (o.attack ?? 0.005)), o.release ?? 0.08);

  const oscs: OscillatorNode[] = [];
  const a = ctx.createOscillator();
  a.type = o.wave;
  a.frequency.value = freq;
  oscs.push(a);
  if (o.detune) {
    const b = ctx.createOscillator();
    b.type = o.wave;
    b.frequency.value = freq;
    b.detune.value = o.detune;
    oscs.push(b);
  }
  for (const osc of oscs) {
    osc.connect(f);
    osc.start(t);
    osc.stop(end);
  }
  f.connect(g).connect(out);
  if (o.fx && o.fxAmount) {
    const send = ctx.createGain();
    send.gain.value = o.fxAmount;
    g.connect(send).connect(o.fx);
  }
}

export function sweep(
  ctx: AudioContext,
  out: AudioNode,
  t: number,
  from: number,
  to: number,
  dur: number,
  wave: OscillatorType,
  gain: number,
): void {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = wave;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  const end = envelope(g, t, gain, 0.004, dur * 0.3, dur * 0.7);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(end);
}
