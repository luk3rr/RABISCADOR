/*
 * Filename: tests/e2e/screenshot.e2e.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';

let h: Harness;

beforeAll(async () => {
  h = await startHarness();
  await h.driver.get(`${h.baseUrl}/index.html`);
  await h.activate();
  await h.driver.wait(async () => (await h.items()) === 0, 5000);
  await h.settings({
    inputMode: 'penAndFinger',
    tool: 'pen',
    temporary: false,
    glow: 0,
    colors: { pen: '#e53935', highlighter: '#ffe600', shape: '#e53935' },
    widths: { pen: 6, highlighter: 18, shape: 3 },
  });
});

afterAll(async () => {
  await h.close();
});

interface Shot {
  w: number;
  h: number;
  ink: number;
  bottomNonWhite: number;
  type: string;
}

async function shoot(kind: 'visible' | 'full') {
  await h.driver.executeScript('delete document.documentElement.dataset.rabiscadorShot');
  if (kind === 'visible') {
    // The visible-area capture is the camera button of the bar (the only capture button).
    await h.driver.executeScript(
      "document.getElementById('rabiscador-host').shadowRoot.querySelector('button[title=\"Screenshot of the visible area\"]').click()",
    );
  } else {
    // The whole-page capture has no button (owner decision D3); it is kept and tested through a hook.
    await h.driver.executeScript(
      "document.dispatchEvent(new CustomEvent('rabiscador-test-shot', { detail: 'full' }))",
    );
  }
  await h.driver.wait(
    async () =>
      await h.driver.executeScript<boolean>(
        'return !!document.documentElement.dataset.rabiscadorShot',
      ),
    20000,
    'no screenshot was produced',
  );
  return JSON.parse(
    await h.driver.executeScript<string>('return document.documentElement.dataset.rabiscadorShot'),
  ) as Shot;
}

const pngFiles = (): string[] =>
  existsSync(h.downloadDir) ? readdirSync(h.downloadDir).filter((f) => f.endsWith('.png')) : [];
const allFiles = (): string[] => (existsSync(h.downloadDir) ? readdirSync(h.downloadDir) : []);

describe('screenshot (FR-15, FR-16)', () => {
  it('saves the visible area with the drawing and without the bar', async () => {
    await h.drag('mouse', [100, 200], [400, 200]);
    await h.driver.wait(async () => (await h.ink()) > 0, 5000);
    const shot = await shoot('visible');
    expect(shot.type).toBe('image/png');
    expect(shot.ink).toBeGreaterThan(500);
    expect(shot.bottomNonWhite).toBe(0);
    // The bar and the toast come back after the capture.
    const barShown = await h.driver.executeScript<string>(
      "return document.getElementById('rabiscador-host').style.display",
    );
    expect(barShown).toBe('');
  });

  it('downloads a PNG with a dated name', async () => {
    await h.driver.wait(
      () => Promise.resolve(pngFiles().length > 0),
      15000,
      `no file was downloaded (found: ${allFiles().join(', ')})`,
    );
    const [name] = pngFiles();
    expect(name).toMatch(/^rabiscador-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}\.png$/);
    // The browser may still be writing the file when its name first shows up.
    await h.driver.wait(
      () => Promise.resolve(readFileSync(join(h.downloadDir, name ?? '')).length > 8),
      10000,
      'the downloaded file stayed empty',
    );
    const bytes = readFileSync(join(h.downloadDir, name ?? ''));
    expect(bytes.subarray(1, 4).toString('latin1')).toBe('PNG');
  });

  it('captures the whole page including strokes below the first screen', async () => {
    await h.driver.executeScript('window.scrollTo(0, 1500)');
    await h.drag('mouse', [100, 200], [400, 200]);
    await h.driver.wait(async () => (await h.items()) === 2, 5000);
    await h.driver.executeScript('window.scrollTo(0, 0)');
    const shot = await shoot('full');
    const innerHeight = await h.driver.executeScript<number>('return window.innerHeight');
    expect(shot.h).toBeGreaterThan(innerHeight * 2);
    // Two strokes of the same size: the one at y=1700 is in the image as well.
    expect(shot.ink).toBeGreaterThan(1000);
  });
});
