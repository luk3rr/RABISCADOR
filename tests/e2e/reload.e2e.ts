/*
 * Filename: tests/e2e/reload.e2e.ts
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

const hostPresent = (): Promise<boolean> =>
  h.driver.executeScript<boolean>("return !!document.getElementById('rabiscador-host')");

async function waitHost(present: boolean, message: string): Promise<void> {
  await h.driver.wait(async () => (await hostPresent()) === present, 10000, message);
}

describe('keeping Rabiscador on after a reload (FR-26)', () => {
  it('brings the bar back by itself after a reload, and restores the saved drawing', async () => {
    await h.driver.get(`${h.baseUrl}/index.html`);
    await h.activate();
    await waitHost(true, 'the bar did not turn on');
    await h.settings({ inputMode: 'penAndFinger', saveEnabled: true, tool: 'pen' });
    await h.drag('mouse', [100, 200], [300, 200]);
    await h.driver.wait(async () => (await h.items()) === 1, 5000);
    await h.driver.wait(
      async () =>
        await h.driver.executeScript<boolean>(
          "return Number(document.getElementById('rabiscador-host')?.dataset.saves || 0) > 0",
        ),
      10000,
      'the page was not saved',
    );

    await h.driver.navigate().refresh();
    await waitHost(true, 'the bar did not come back after the reload');
    await h.driver.wait(
      async () => (await h.items()) === 1,
      10000,
      'the drawing did not come back',
    );
  });

  it('does not follow the user to another site, and forgets the tab there', async () => {
    const other = h.baseUrl.replace('127.0.0.1', 'localhost');
    await h.driver.get(`${other}/index.html`);
    await h.driver.sleep(1500);
    expect(await hostPresent()).toBe(false);
    // Back on the first site the memory is gone too (it was dropped when the site changed).
    await h.driver.get(`${h.baseUrl}/index.html`);
    await h.driver.sleep(1500);
    expect(await hostPresent()).toBe(false);
  });

  it('stays off after a reload when it was turned off with the close button', async () => {
    await h.driver.get(`${h.baseUrl}/index.html`);
    await h.activate();
    await waitHost(true, 'the bar did not turn on');
    await h.driver.executeScript(
      "document.getElementById('rabiscador-host').shadowRoot.querySelector('button[title=\"Turn Rabiscador off\"]').click()",
    );
    await waitHost(false, 'the bar did not turn off');
    await h.driver.sleep(500);
    await h.driver.navigate().refresh();
    await h.driver.sleep(1500);
    expect(await hostPresent()).toBe(false);
  });
});
