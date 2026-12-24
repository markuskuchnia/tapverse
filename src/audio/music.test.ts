import { describe, expect, it } from 'vitest';
import { STYLES, TRACKS, degreeToMidi, midiToFreq, stepEvents } from './music';

describe('music', () => {
  it('converts notes to frequencies', () => {
    expect(midiToFreq(69)).toBeCloseTo(440);
    expect(midiToFreq(81)).toBeCloseTo(880);
  });

  it('maps scale degrees across octaves', () => {
    const track = TRACKS.menu;
    expect(degreeToMidi(track, 0)).toBe(track.root);
    expect(degreeToMidi(track, 7)).toBe(track.root + 12);
    expect(degreeToMidi(track, -7)).toBe(track.root - 12);
  });

  it('only uses valid drum and note patterns', () => {
    for (const style of Object.values(STYLES)) {
      const patterns = [style.kick, style.snare, style.clap, style.hat, style.openHat, style.perc, style.bass.pattern];
      if (style.arp) patterns.push(style.arp.pattern);
      if (style.lead) patterns.push(style.lead.pattern);
      for (const p of patterns) expect(p).toMatch(/^([x.]{16})?$/);
    }
  });

  it('every track produces audible notes in a sensible range', () => {
    for (const [id, track] of Object.entries(TRACKS)) {
      const midis: number[] = [];
      let events = 0;
      for (let step = 0; step < 16 * 16; step++) {
        for (const e of stepEvents(track, step)) {
          events++;
          if (e.kind === 'note') midis.push(e.midi);
          if (e.kind === 'pad') midis.push(...e.midis);
        }
      }
      expect(events, id).toBeGreaterThan(50);
      expect(Math.min(...midis), id).toBeGreaterThanOrEqual(24);
      expect(Math.max(...midis), id).toBeLessThanOrEqual(100);
    }
  });

  it('is deterministic: the same step always gives the same notes', () => {
    expect(stepEvents(TRACKS['pilot-meadow'], 133)).toEqual(stepEvents(TRACKS['pilot-meadow'], 133));
  });
});
