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
  header: number;
  lazy: number;
  inkTop: number;
  inkBottom: number;
  bottomNonWhite: number;
  type: string;
}

const bar = "document.getElementById('rabiscador-host').shadowRoot";

/** Picks an entry of the camera menu and waits for `count` images. */
async function shoot(kind: 'visible' | 'full', count = 1): Promise<Shot[]> {
  await h.driver.executeScript('delete document.documentElement.dataset.rabiscadorShots');
  const label =
    kind === 'visible' ? 'Screenshot of the visible area' : 'Screenshot of the whole page';
  await h.driver.executeScript(`
    const root = ${bar};
    root.querySelector('button[aria-haspopup="menu"]').click();
    [...root.querySelectorAll('.shots button')].find((b) => b.textContent === '${label}').click();
  `);
  const read = async (): Promise<Shot[]> =>
    JSON.parse(
      await h.driver.executeScript<string>(
        "return document.documentElement.dataset.rabiscadorShots ?? '[]'",
      ),
    ) as Shot[];
  await h.driver.wait(async () => (await read()).length >= count, 60000, 'missing screenshots');
  return read();
}

const only = (shots: Shot[]): Shot => {
  expect(shots).toHaveLength(1);
  return shots[0] as Shot;
};

async function open(path: string): Promise<void> {
  await h.driver.get(`${h.baseUrl}/${path}`);
  await h.activate();
  await h.driver.wait(async () => (await h.items()) === 0, 5000);
}

const view = (expression: string): Promise<number> =>
  h.driver.executeScript<number>(`return ${expression}`);

const pngFiles = (): string[] =>
  existsSync(h.downloadDir) ? readdirSync(h.downloadDir).filter((f) => f.endsWith('.png')) : [];
const allFiles = (): string[] => (existsSync(h.downloadDir) ? readdirSync(h.downloadDir) : []);

describe('screenshot (FR-15, FR-16, FR-30..FR-35)', () => {
  it('saves the visible area with the drawing and without the bar', async () => {
    await h.drag('mouse', [100, 200], [400, 200]);
    await h.driver.wait(async () => (await h.ink()) > 0, 5000);
    const shot = only(await shoot('visible'));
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
    await h.driver.executeScript('window.scrollTo(0, 40)');
    const shot = only(await shoot('full'));
    expect(shot.h).toBe(await view('document.documentElement.scrollHeight'));
    // The two strokes, where they were drawn (page y 200 and 1700), and no bar at the bottom.
    expect(Math.abs(shot.inkTop - 200)).toBeLessThan(10);
    expect(Math.abs(shot.inkBottom - 1700)).toBeLessThan(10);
    expect(shot.bottomNonWhite).toBe(0);
    expect(await view('window.scrollY')).toBe(40);
  });

  it('captures a short page without drawings as one screen', async () => {
    await open('long.html?sections=1');
    const shot = only(await shoot('full'));
    expect(shot.ink).toBe(0);
    expect(shot.h).toBe(
      await view('Math.max(document.documentElement.scrollHeight, window.innerHeight)'),
    );
  });

  it('shows a fixed header once and loads lazy content, from any scroll position', async () => {
    await open('long.html?sections=10');
    await h.driver.executeScript('window.scrollTo(0, 1800)');
    const shot = only(await shoot('full'));
    expect(shot.h).toBe(6000);
    // One header of 60 rows, at the top; five lazy sections of about 596 rows.
    expect(shot.header).toBe(shot.w * 60);
    expect(shot.lazy).toBeGreaterThan(shot.w * 590 * 4);
    expect(await view('window.scrollY')).toBe(1800);
  });

  it('splits a very long page into numbered images with the drawings in place', async () => {
    await open('long.html?sections=40');
    await h.drag('mouse', [100, 200], [400, 200]);
    await h.driver.executeScript('window.scrollTo(0, 20000)');
    await h.drag('mouse', [100, 300], [400, 300]);
    await h.driver.wait(async () => (await h.items()) === 2, 5000);
    const before = pngFiles().length;
    const shots = await shoot('full', 2);
    expect(shots.map((s) => s.h)).toEqual([16384, 24000 - 16384]);
    expect(shots[0]?.header).toBe((shots[0]?.w ?? 0) * 60);
    expect(shots[1]?.header).toBe(0);
    // Page y 200 in the first image and 20300 in the second.
    expect(Math.abs((shots[0]?.inkTop ?? 0) - 200)).toBeLessThan(10);
    expect(Math.abs((shots[1]?.inkTop ?? 0) - (20300 - 16384))).toBeLessThan(10);
    await h.driver.wait(() => Promise.resolve(pngFiles().length >= before + 2), 15000);
    const names = pngFiles().filter((f) => f.includes('-part'));
    expect(names.map((f) => f.replace(/^.*-part/, '')).sort()).toEqual(['1of2.png', '2of2.png']);
  });
});
