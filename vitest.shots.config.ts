/*
 * Filename: vitest.shots.config.ts
 * Created on: December 12, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */
import { defineConfig } from 'vitest/config';

/** Runs only the store screenshot generator (`make store-shots`), never part of the test suite. */
export default defineConfig({
  test: {
    include: ['tests/e2e/**/*.shots.ts'],
    environment: 'node',
    testTimeout: 60_000,
    hookTimeout: 120_000,
    fileParallelism: false,
  },
});
