/*
 * Filename: tests/e2e/skeleton.e2e.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';

let h: Harness;

beforeAll(async () => {
  h = await startHarness();
  await h.driver.get(`${h.baseUrl}/index.html`);
});

afterAll(async () => {
  await h.close();
});

/** Counts the non-transparent pixels of the overlay canvas, read from the page. */
async function inkPixels(): Promise<number> {
  return h.driver.executeScript<number>(`
    const c = document.querySelector('canvas');
    if (!c) return -1;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return n;
  `);
}

describe('walking skeleton (FR-1)', () => {
  it('turns on from the hook and shows the host and the canvas', async () => {
    await h.toggle();
    await h.driver.wait(
      async () =>
        await h.driver.executeScript<boolean>(
          "return !!document.getElementById('rabiscador-host')",
        ),
      5000,
    );
    expect(await inkPixels()).toBe(0);
  });

  it.each([
    ['pen', 200],
    ['mouse', 300],
    ['touch', 400],
  ] as const)('draws a line with the %s pointer', async (kind, y) => {
    await h.settings({ inputMode: 'penAndFinger' });
    const before = await inkPixels();
    await h.drag(kind, [100, y], [300, y + 60]);
    await h.driver.wait(async () => (await inkPixels()) > before, 5000);
    const seen = await h.driver.executeScript<string>(
      "return document.getElementById('rabiscador-host').dataset.lastPointerType",
    );
    expect(seen).toBe(kind);
  });

  it('turns off and removes everything', async () => {
    await h.toggle();
    await h.driver.wait(
      async () =>
        await h.driver.executeScript<boolean>("return !document.getElementById('rabiscador-host')"),
      5000,
    );
    expect(await inkPixels()).toBe(-1);
  });
});
