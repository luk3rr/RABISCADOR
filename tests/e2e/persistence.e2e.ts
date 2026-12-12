/*
 * Filename: tests/e2e/persistence.e2e.ts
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
  await h.driver.wait(async () => (await h.items()) >= 0, 5000);
}

/** Waits until the page has been written to storage (the save is debounced). */
const waitSaved = (): Promise<unknown> =>
  h.driver.wait(
    async () =>
      await h.driver.executeScript<boolean>(
        "return Number(document.getElementById('rabiscador-host')?.dataset.saves || 0) > 0",
      ),
    10000,
    'the page was not saved',
  );

const inBar = <T>(body: string): Promise<T> =>
  h.driver.executeScript<T>(
    `const root = document.getElementById('rabiscador-host').shadowRoot; ${body}`,
  );

describe('saved drawings (FR-13, FR-14)', () => {
  it('saves, comes back after a reload when turned on, and can be forgotten', async () => {
    await open('index.html');
    await h.settings({ inputMode: 'penAndFinger', saveEnabled: true, tool: 'pen' });
    await h.drag('mouse', [100, 200], [300, 200]);
    await h.driver.wait(async () => (await h.items()) === 1, 5000);
    await waitSaved();

    await open('index.html');
    await h.driver.wait(async () => (await h.items()) === 1, 5000, 'the drawing did not come back');

    await inBar(
      "const b = [...root.querySelectorAll('button')].find((x) => x.textContent.startsWith('Forget this page'));b.click(); b.click();",
    );
    await h.driver.wait(async () => (await h.items()) >= 0, 2000);
    await h.driver.sleep(500);

    await open('index.html');
    await h.driver.sleep(800);
    expect(await h.items()).toBe(0);
  });

  it('does not save while the switch is off', async () => {
    await open('index.html');
    await h.settings({ inputMode: 'penAndFinger', saveEnabled: false });
    await h.drag('mouse', [100, 200], [300, 200]);
    await h.driver.sleep(1500);
    await open('index.html');
    await h.driver.sleep(800);
    expect(await h.items()).toBe(0);
  });

  it('shows saved drawings by itself after a reload once automatic restore is on', async () => {
    await open('index.html');
    await h.settings({ inputMode: 'penAndFinger', saveEnabled: true, tool: 'pen' });
    await h.drag('mouse', [100, 250], [300, 250]);
    await waitSaved();
    // The test build holds the host permission; the setting makes the background register restore.js.
    await h.storage({ autoRestore: true });
    await h.driver.sleep(1500);
    // Turned off first: a reload with the bar on would bring the whole bar back (FR-26), and this
    // test is about the drawing alone coming back without the bar.
    await inBar('root.querySelector(\'button[title="Turn Rabiscador off"]\').click()');
    await h.driver.wait(
      async () =>
        await h.driver.executeScript<boolean>("return !document.getElementById('rabiscador-host')"),
      5000,
    );
    await h.driver.sleep(500);

    await h.driver.get(`${h.baseUrl}/index.html`);
    await h.driver.wait(
      async () =>
        await h.driver.executeScript<boolean>(
          "return document.querySelectorAll('canvas').length > 0 && !document.getElementById('rabiscador-host')",
        ),
      10000,
      'restore.js did not show the saved drawing',
    );
  });
});
