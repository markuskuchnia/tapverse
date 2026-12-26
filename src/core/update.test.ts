import { describe, expect, it } from 'vitest';
import { BUILD_ID, fetchLiveBuild, reloadUrl, shouldReload } from './update';

const reply = (ok: boolean, body: unknown) => async () => ({ ok, json: async () => body });

describe('update check', () => {
  it('reads the published build id, past the cache', async () => {
    let seen: { url: string; init: RequestInit } | null = null;
    const build = await fetchLiveBuild(async (url, init) => {
      seen = { url, init };
      return { ok: true, json: async () => ({ build: 'abc123' }) };
    }, 42);
    expect(build).toBe('abc123');
    expect(seen!.url).toBe('./version.json?t=42');
    expect(seen!.init.cache).toBe('no-store');
  });

  it('gives null when offline, missing or broken', async () => {
    expect(await fetchLiveBuild(reply(false, {}), 1)).toBeNull();
    expect(await fetchLiveBuild(reply(true, { build: 5 }), 1)).toBeNull();
    expect(await fetchLiveBuild(reply(true, null), 1)).toBeNull();
    expect(await fetchLiveBuild(async () => { throw new Error('offline'); }, 1)).toBeNull();
  });

  it('reloads only for a different build, once, and never on the dev server', () => {
    expect(shouldReload('a1', 'b2', null)).toBe(true);
    expect(shouldReload('a1', 'a1', null)).toBe(false);
    expect(shouldReload('a1', null, null)).toBe(false);
    expect(shouldReload('a1', 'b2', 'b2')).toBe(false); // already tried: no endless reloading
    expect(shouldReload('a1', 'c3', 'b2')).toBe(true);
    expect(shouldReload('dev', 'b2', null)).toBe(false);
  });

  it('builds a fresh address for the new version', () => {
    expect(reloadUrl('3bf58a6')).toBe('./?v=3bf58a6');
  });

  it('is "dev" in tests', () => {
    expect(BUILD_ID).toBe('dev');
  });
});
