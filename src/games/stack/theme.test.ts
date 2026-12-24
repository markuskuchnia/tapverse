import { describe, expect, it } from 'vitest';
import { ZONES, featureAlpha, zoneIndexAt } from './theme';

describe('stack zones', () => {
  it('every feature is invisible at the start and visible in its own zone', () => {
    for (const zone of ZONES) {
      if (zone.feature === 'none') continue;
      expect(featureAlpha(zone.feature, 0)).toBe(0);
      expect(featureAlpha(zone.feature, zone.at + 1)).toBeGreaterThan(0.9);
    }
  });

  it('the last zone stays visible forever', () => {
    const last = ZONES[ZONES.length - 1];
    expect(featureAlpha(last.feature, last.at + 500)).toBe(1);
  });

  it('a feature never returns NaN', () => {
    for (const zone of ZONES) {
      for (let h = 0; h < 300; h += 7) expect(Number.isNaN(featureAlpha(zone.feature, h))).toBe(false);
    }
  });

  it('zones are found by height', () => {
    expect(zoneIndexAt(0)).toBe(0);
    expect(zoneIndexAt(ZONES[3].at)).toBe(3);
    expect(zoneIndexAt(9999)).toBe(ZONES.length - 1);
  });
});
