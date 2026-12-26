/**
 * New versions without a service worker.
 *
 * Every build writes version.json next to index.html and knows its own id (BUILD_ID).
 * A home-screen app on iOS is frozen in the background and resumes instead of reloading,
 * and GitHub Pages lets index.html be cached for 10 minutes. So the game asks for
 * version.json itself (on start, when it comes back to the foreground, every 10 minutes),
 * past every cache. Is there a newer build, it reloads as soon as the player is on a
 * menu screen (never in the middle of a run). The save stays: same address, same storage.
 */

declare const __BUILD_ID__: string;

/** Id of the running build; 'dev' on the dev server and in tests. */
export const BUILD_ID: string = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev';

const CHECK_EVERY_MS = 10 * 60 * 1000;
const RELOADED_KEY = 'tapverse.reloadedFor';

type FetchLike = (url: string, init: RequestInit) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

/** The build id of the published version, or null (offline, broken file, dev server). */
export async function fetchLiveBuild(fetchFn: FetchLike, now: number): Promise<string | null> {
  try {
    const res = await fetchFn(`./version.json?t=${now}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { build?: unknown };
    return typeof data?.build === 'string' && data.build.length > 0 ? data.build : null;
  } catch {
    return null;
  }
}

/**
 * Reload for `live`? Not when it is the running build, not on the dev server,
 * and only once per new build (no endless reloading if a cache still serves the old page).
 */
export function shouldReload(current: string, live: string | null, alreadyReloadedFor: string | null): boolean {
  if (!live || current === 'dev' || live === current) return false;
  return alreadyReloadedFor !== live;
}

/** The address that loads `build` fresh: the query string gets past cached copies of index.html. */
export function reloadUrl(build: string): string {
  return `./?v=${encodeURIComponent(build)}`;
}

/**
 * Watches for new versions. `canReloadNow` says whether the player is on a menu screen;
 * if not, the reload waits until `menuReached()` is called.
 */
export class UpdateWatcher {
  private pending: string | null = null;
  private checking = false;
  private readonly canReloadNow: () => boolean;

  constructor(canReloadNow: () => boolean) {
    this.canReloadNow = canReloadNow;
  }

  start(): void {
    if (BUILD_ID === 'dev') return;
    void this.check();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void this.check();
    });
    window.addEventListener('pageshow', () => void this.check());
    window.addEventListener('focus', () => void this.check());
    window.setInterval(() => void this.check(), CHECK_EVERY_MS);
  }

  /** Call when a menu screen opens. */
  menuReached(): void {
    if (this.pending) this.reload(this.pending);
  }

  private async check(): Promise<void> {
    if (this.checking || this.pending) return;
    this.checking = true;
    const live = await fetchLiveBuild((u, i) => fetch(u, i), Date.now());
    this.checking = false;
    if (!shouldReload(BUILD_ID, live, readReloaded())) return;
    this.pending = live;
    if (this.canReloadNow()) this.reload(live!);
  }

  private reload(build: string): void {
    try {
      window.sessionStorage.setItem(RELOADED_KEY, build);
    } catch {
      // private mode: reload anyway, shouldReload has no memory then
    }
    window.location.replace(reloadUrl(build));
  }
}

function readReloaded(): string | null {
  try {
    return window.sessionStorage.getItem(RELOADED_KEY);
  } catch {
    return null;
  }
}
