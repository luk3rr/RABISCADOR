/*
 * Filename: vitest.config.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'happy-dom',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      // The pure core is measured; the DOM glue is covered by happy-dom and Firefox tests (M-1).
      include: [
        'src/core/**',
        'src/shared/**',
        'src/background/activate.ts',
        'src/background/capture.ts',
        'src/background/restore.ts',
        'src/storage/**',
      ],
      thresholds: { lines: 80, functions: 80 },
    },
  },
});
