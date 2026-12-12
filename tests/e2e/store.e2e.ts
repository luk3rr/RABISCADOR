/*
 * Filename: tests/e2e/store.e2e.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/** Regenerates the store screenshots into store/. Runs only with STORE_SHOTS=1. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { it } from 'vitest';
import { startHarness } from './harness';

it.runIf(process.env['STORE_SHOTS'] === '1')(
  'writes the store screenshots',
  async () => {
    const out = resolve(import.meta.dirname, '..', '..', 'store');
    mkdirSync(out, { recursive: true });
    const h = await startHarness();
    // Settings go through storage events, so give each change a moment to apply.
    const set = async (partial: Record<string, unknown>): Promise<void> => {
      // A style change also restyles the selected shape, so clear the selection first.
      await h.driver.executeScript(
        "document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))",
      );
      await h.settings(partial);
      await new Promise((r) => setTimeout(r, 300));
    };
    try {
      await h.driver.manage().window().setRect({ width: 1440, height: 800 });
      await h.driver.get(`${h.baseUrl}/demo.html`);
      await h.activate();
      await h.driver.wait(async () => (await h.items()) === 0, 5000);
      await new Promise((r) => setTimeout(r, 1000));
      await set({ inputMode: 'penAndFinger', saveEnabled: false, temporary: false });
      await set({
        tool: 'pen',
        colors: { pen: '#e53935', highlighter: '#ffe600', shape: '#e53935' },
        widths: { pen: 5, highlighter: 18, shape: 3 },
      });
      await h.drag('mouse', [100, 168], [560, 172]);
      await set({ colors: { pen: '#1e63d6', highlighter: '#ffe600', shape: '#e53935' } });
      await h.drag('mouse', [100, 262], [500, 266]);
      await set({
        tool: 'ellipse',
        colors: { pen: '#1e63d6', highlighter: '#ffe600', shape: '#2e7d32' },
      });
      await h.drag('mouse', [660, 250], [900, 360]);
      await set({
        tool: 'rect',
        colors: { pen: '#1e63d6', highlighter: '#ffe600', shape: '#ff9800' },
      });
      await h.drag('mouse', [120, 420], [420, 520]);
      await h.driver.executeScript(
        "document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))",
      );
      await new Promise((r) => setTimeout(r, 600));
      writeFileSync(
        resolve(out, 'drawing.png'),
        Buffer.from(await h.driver.takeScreenshot(), 'base64'),
      );
    } finally {
      await h.close();
    }
  },
  60000,
);
