/*
 * Filename: src/content/test-hook.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/**
 * Test-only entry point (ADR-8): lets WebDriver turn the extension on, because it cannot click
 * the toolbar button. It is bundled only by `make build-test`, never into the published package.
 */
document.addEventListener('rabiscador-test-toggle', () => {
  globalThis.__rabiscador?.toggle();
});
