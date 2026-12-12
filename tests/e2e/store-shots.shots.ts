/*
 * Filename: tests/e2e/store-shots.e2e.ts
 * Created on: December 12, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Command, Name } from 'selenium-webdriver/lib/command.js';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { startHarness, type Harness } from './harness';

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(async () => {
  await h.close();
});

const raw = process.env['SHOT_DIR'] ?? '.store-shots';
mkdirSync(raw, { recursive: true });
const out = (name: string): string => resolve(raw, name);
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function shot(name: string): Promise<void> {
  await sleep(400);
  writeFileSync(out(name), await h.driver.takeScreenshot(), 'base64');
}

describe('store screenshots', () => {
  it('captures the listing images', async () => {
    await h.driver.manage().window().setRect({ x: 0, y: 0, width: 1440, height: 900 });
    await h.driver.get(`${h.baseUrl}/demo.html`);
    await h.driver.manage().window().setRect({ x: 0, y: 0, width: 1440, height: 900 });
    const inner = await h.driver.executeScript<number[]>('return [innerWidth, innerHeight]');
    if (inner[0] !== 1440 || inner[1] !== 900) {
      await h.driver
        .manage()
        .window()
        .setRect({ width: 1440 + 1440 - (inner[0] ?? 0), height: 900 + 900 - (inner[1] ?? 0) });
    }
    await h.activate();
    await h.driver.wait(async () => (await h.items()) === 0, 5000);
    await h.settings({
      inputMode: 'penAndFinger',
      temporary: false,
      glow: 0,
      colors: { pen: '#1e63d6', highlighter: '#ffe600', shape: '#e53935' },
    });
    // 1: pen and highlighter on the text.
    await h.settings({ tool: 'highlighter' });
    await h.drag('mouse', [520, 262], [910, 262]);
    await h.settings({ tool: 'pen' });
    await h.drag('mouse', [520, 296], [840, 300]);
    await h.settings({
      glow: 10,
      colors: { pen: '#e53935', highlighter: '#ffe600', shape: '#e53935' },
    });
    await h.drag('mouse', [520, 440], [840, 446]);
    await h.settings({
      glow: 0,
      colors: { pen: '#1e63d6', highlighter: '#ffe600', shape: '#e53935' },
    });
    await shot('01-toolbar-pen-highlighter.png');
    // 2: shapes.
    await h.settings({
      tool: 'rect',
      colors: { pen: '#1e63d6', highlighter: '#ffe600', shape: '#2e7d32' },
    });
    await h.drag('mouse', [90, 180], [330, 300]);
    await h.settings({
      tool: 'ellipse',
      colors: { pen: '#1e63d6', highlighter: '#ffe600', shape: '#e53935' },
    });
    await h.drag('mouse', [1060, 150], [1310, 280]);
    await h.settings({
      tool: 'triangle',
      colors: { pen: '#1e63d6', highlighter: '#ffe600', shape: '#8e24aa' },
    });
    await h.drag('mouse', [1090, 360], [1290, 520]);
    await shot('02-shapes.png');
    // 3: select a shape: handles and the centre grip.
    await h.settings({ tool: 'select' });
    await h.drag('mouse', [1185, 215], [1185, 215]);
    await shot('03-select-resize-grip.png');
    // 4: area selection, mid-drag (the button stays down until the actions are cleared).
    await h.driver.execute(
      new Command(Name.ACTIONS).setParameter('actions', [
        {
          type: 'pointer',
          id: 'mouse-1',
          parameters: { pointerType: 'mouse' },
          actions: [
            { type: 'pointerMove', origin: 'viewport', x: 60, y: 120, duration: 0 },
            { type: 'pointerDown', button: 0 },
            { type: 'pointerMove', origin: 'viewport', x: 200, y: 250, duration: 50 },
            { type: 'pointerMove', origin: 'viewport', x: 400, y: 330, duration: 50 },
          ],
        },
      ]),
    );
    await shot('04-area-selection.png');
    await h.driver.execute(new Command(Name.CLEAR_ACTIONS));
    // 5: settings panel.
    await h.driver.executeScript(
      "document.getElementById('rabiscador-host').shadowRoot.querySelector('button[title=\"Settings\"]').click()",
    );
    await shot('05-settings.png');
  });
});
