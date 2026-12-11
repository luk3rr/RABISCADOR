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

/** Applies settings given as a JSON string (a string crosses the page/content-script boundary). */
document.addEventListener('rabiscador-test-settings', (event) => {
  const detail: unknown = (event as CustomEvent<unknown>).detail;
  if (typeof detail === 'string') globalThis.__rabiscador?.setSettings(JSON.parse(detail));
});

// Tells the test that the hook is listening (a toggle sent earlier would be lost).
document.documentElement.dataset['rabiscadorHook'] = '1';
