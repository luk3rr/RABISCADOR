/*
 * Filename: tests/e2e/pages.e2e.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';

let h: Harness;

beforeAll(async () => {
  h = await startHarness();
});

afterAll(async () => {
  await h.close();
});

async function open(page: string): Promise<void> {
  await h.driver.get(`${h.baseUrl}/${page}`);
  await h.activate();
  await h.driver.wait(async () => (await h.items()) === 0, 5000);
  await h.settings({ inputMode: 'penAndFinger', saveEnabled: false });
}

/** Size of the first visible button of the bar, 0 when none is shown. */
const BAR_BUTTON = `
  const root = document.getElementById('rabiscador-host').shadowRoot;
  const b = [...root.querySelectorAll('button')].map((x) => x.getBoundingClientRect())
    .filter((r) => r.width > 0);
  return b.length ? Math.min(...b.map((r) => Math.min(r.width, r.height))) : 0;
`;

describe('hostile page styles (NFR-10)', () => {
  it('keeps the bar usable and still draws', async () => {
    await open('hostile.html');
    expect(await h.driver.executeScript<number>(BAR_BUTTON)).toBeGreaterThanOrEqual(40);
    await h.drag('mouse', [120, 200], [320, 260]);
    await h.driver.wait(async () => (await h.items()) === 1, 5000);
  });

  it('adds nothing to the page outside its own host element', async () => {
    const extra = await h.driver.executeScript<string[]>(`
      return [...document.body.children].map((e) => e.id || e.tagName);
    `);
    expect(extra).toEqual([]);
  });
});

describe('strict content security policy (BL-9)', () => {
  it('shows a styled bar on a page that forbids inline styles', async () => {
    await open('csp.html');
    expect(await h.driver.executeScript<number>(BAR_BUTTON)).toBeGreaterThanOrEqual(40);
    await h.drag('mouse', [120, 200], [320, 260]);
    await h.driver.wait(async () => (await h.items()) === 1, 5000);
  });
});
