/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';

// Node's process, without adding @types/node just for this
declare const process: { env: Record<string, string | undefined> };

/** Id of this build: the commit on GitHub, otherwise the time. See src/core/update.ts. */
const buildId = process.env.GITHUB_SHA?.slice(0, 7) ?? `local-${Date.now().toString(36)}`;

/** Writes version.json next to index.html; the game compares it with its own id. */
function versionFile(): Plugin {
  return {
    name: 'tapverse-version',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: buildId }) });
    },
  };
}

export default defineConfig(({ command }) => ({
  // Relative paths: the game works at any address, e.g. <name>.github.io/tapverse/
  base: './',
  // only the real build knows its id; dev server and tests run as 'dev' (no update checks)
  define: command === 'build' ? { __BUILD_ID__: JSON.stringify(buildId) } : {},
  plugins: [versionFile()],
  test: {
    // Smoke and fairness tests simulate whole games; GitHub's machines are slower than a Mac.
    testTimeout: 60_000,
    // agent worktrees (.claude/worktrees) are separate copies of the repo, not part of this one
    exclude: ['**/node_modules/**', '**/dist/**', '.claude/**'],
  },
}));
