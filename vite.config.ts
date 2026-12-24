/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths: the game works at any address, e.g. <name>.github.io/tapverse/
  base: './',
  test: {
    // Smoke and fairness tests simulate whole games; GitHub's machines are slower than a Mac.
    testTimeout: 60_000,
  },
});
