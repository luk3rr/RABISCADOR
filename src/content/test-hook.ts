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

/** Turns the extension on if it is off (a reload may already have brought it back by itself). */
document.addEventListener('rabiscador-test-on', () => {
  globalThis.__rabiscador?.activate();
});

/** Takes a screenshot of the given kind ('visible' or 'full'). */
document.addEventListener('rabiscador-test-shot', (event) => {
  const detail: unknown = (event as CustomEvent<unknown>).detail;
  void globalThis.__rabiscador?.takeScreenshot(detail === 'full' ? 'full' : 'visible');
});

/** Applies settings given as a JSON string (a string crosses the page/content-script boundary). */
document.addEventListener('rabiscador-test-settings', (event) => {
  const detail: unknown = (event as CustomEvent<unknown>).detail;
  if (typeof detail === 'string') globalThis.__rabiscador?.setSettings(JSON.parse(detail));
});

// Tells the test that the hook is listening (a toggle sent earlier would be lost).
document.documentElement.dataset['rabiscadorHook'] = '1';

/**
 * Appends a summary of every saved image to `data-rabiscador-shots` (a JSON array): its size, how
 * many pixels have each test color (ink #e53935, fixed header #0066cc, lazy block #ffdd00), the
 * first and last row with ink, and how many pixels of its bottom 80 CSS px are not white (the bar
 * would show there).
 */
if (globalThis.__rabiscador) {
  globalThis.__rabiscador.onScreenshot = (blob) => {
    void createImageBitmap(blob).then((bitmap) => {
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(bitmap, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const stripFrom = canvas.height - Math.round(80 * (window.devicePixelRatio || 1));
      let ink = 0;
      let header = 0;
      let lazy = 0;
      let bottomNonWhite = 0;
      let inkTop = -1;
      let inkBottom = -1;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i] ?? 0;
        const g = data[i + 1] ?? 0;
        const b = data[i + 2] ?? 0;
        const y = Math.floor(i / 4 / canvas.width);
        if (r === 229 && g === 57 && b === 53) {
          ink++;
          if (inkTop < 0) inkTop = y;
          inkBottom = y;
        }
        if (r === 0 && g === 102 && b === 204) header++;
        if (r === 255 && g === 221 && b === 0) lazy++;
        if (y >= stripFrom && (r < 250 || g < 250 || b < 250)) bottomNonWhite++;
      }
      const shots = JSON.parse(document.documentElement.dataset['rabiscadorShots'] ?? '[]') as [];
      document.documentElement.dataset['rabiscadorShots'] = JSON.stringify([
        ...shots,
        {
          w: canvas.width,
          h: canvas.height,
          ink,
          header,
          lazy,
          inkTop,
          inkBottom,
          bottomNonWhite,
          type: blob.type,
        },
      ]);
    });
  };
}

/** Writes values into storage.local (a JSON object string), as the options page would. */
document.addEventListener('rabiscador-test-storage', (event) => {
  const detail: unknown = (event as CustomEvent<unknown>).detail;
  if (typeof detail === 'string') void browser.storage.local.set(JSON.parse(detail) as object);
});
