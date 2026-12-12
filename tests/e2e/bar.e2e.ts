/*
 * Filename: tests/e2e/bar.e2e.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';

let h: Harness;

beforeAll(async () => {
  h = await startHarness();
  await h.driver.get(`${h.baseUrl}/index.html`);
  await h.activate();
  await h.driver.wait(async () => (await h.items()) === 0, 5000);
});

afterAll(async () => {
  await h.close();
});

/** Runs a script against the bar's shadow root, from the page. */
function inBar<T>(body: string, ...args: unknown[]): Promise<T> {
  return h.driver.executeScript<T>(
    `const root = document.getElementById('rabiscador-host').shadowRoot; ${body}`,
    ...args,
  );
}

/** The most common color of the opaque pixels of the committed layer, as "r,g,b". */
async function dominantColor(): Promise<string> {
  return h.driver.executeScript<string>(`
    const c = document.querySelector('canvas');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const counts = {};
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 250) {
      const k = d[i] + ',' + d[i + 1] + ',' + d[i + 2];
      counts[k] = (counts[k] || 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'none';
  `);
}

describe('toolbar (FR-2, FR-17, FR-19)', () => {
  it('shows the controls in English with accessible names and 40 px targets', async () => {
    const labels = await inBar<string[]>(
      "return [...root.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))",
    );
    expect(labels).toContain('Pen');
    expect(labels).toContain('Undo');
    expect(labels).toContain('Turn Rabiscador off');
    const smallest = await inBar<number>(
      "return Math.min(...[...root.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height)))",
    );
    expect(smallest).toBeGreaterThanOrEqual(40);
  });

  it('uses the chosen color and width for the next stroke', async () => {
    await h.settings({ inputMode: 'penAndFinger' });
    await inBar('root.querySelector(\'button[title="Color #e53935"]\').click()');
    await h.drag('mouse', [100, 200], [300, 200]);
    await h.driver.wait(async () => (await h.ink()) > 0, 5000);
    expect(await dominantColor()).toBe('229,57,53');
    expect(await h.items()).toBe(1);
  });

  it('changes the glow from the settings panel', async () => {
    await inBar('root.querySelector(\'button[title="Settings"]\').click()');
    await inBar(
      `const s = root.querySelector('input[aria-label="Glow"]');
       s.value = '20'; s.dispatchEvent(new Event('input'));`,
    );
    await h.driver.wait(async () => {
      const shown = await h.driver.executeScript<string>(
        "return document.getElementById('rabiscador-host').shadowRoot.querySelector('input[aria-label=\"Glow\"]').value",
      );
      return shown === '20';
    }, 5000);
    await h.drag('mouse', [100, 150], [300, 150]); // above the settings panel
    expect(await h.items()).toBe(2);
  });

  it('lets the toolbar be used without drawing on the page', async () => {
    const before = await h.items();
    await inBar('root.querySelector(\'button[title="Rectangle"]\').click()');
    expect(await h.items()).toBe(before);
  });

  it('turns itself off from the close button', async () => {
    await inBar('root.querySelector(\'button[title="Turn Rabiscador off"]\').click()');
    await h.driver.wait(
      async () =>
        await h.driver.executeScript<boolean>("return !document.getElementById('rabiscador-host')"),
      5000,
    );
  });
});
