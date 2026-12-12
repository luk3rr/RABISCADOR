/*
 * Filename: tests/e2e/drawing.e2e.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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
  // Settings are remembered between page loads (FR-17), so every test starts from a known state.
  await h.settings({
    inputMode: 'penAndFinger',
    tool: 'pen',
    temporary: false,
    seconds: 3,
    glow: 0,
    forcePen: false,
  });
}

/** Non-transparent pixels of the committed layer inside a viewport band (CSS pixels). */
async function inkIn(x: number, y: number, w: number, hgt: number): Promise<number> {
  return h.driver.executeScript<number>(
    `
    const [x, y, w, hgt] = arguments;
    const c = document.querySelector('canvas');
    const k = c.width / window.innerWidth;
    const d = c.getContext('2d').getImageData(x * k, y * k, w * k, hgt * k).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return n;
  `,
    x,
    y,
    w,
    hgt,
  );
}

/** Waits until the committed layer shows (or stops showing) ink in a band; painting is async. */
async function waitInk(box: [number, number, number, number], present: boolean): Promise<void> {
  await h.driver.wait(async () => (await inkIn(...box)) > 0 === present, 5000);
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

describe('drawing engine (FR-2..FR-8)', () => {
  beforeEach(async () => {
    await open('index.html');
  });

  it('keeps both canvases one to one with the visible area, also after the viewport changes', async () => {
    // Regression: the canvas used 100vw/100vh with a buffer sized from innerHeight, so on Firefox
    // for Android (toolbar visible) the ink was stretched and landed below the pen.
    const geometry = (): Promise<number[]> =>
      h.driver.executeScript<number[]>(`
        const out = [];
        for (const c of document.querySelectorAll('canvas')) {
          const r = c.getBoundingClientRect();
          out.push(r.width - innerWidth, r.height - innerHeight,
            c.width - Math.round(innerWidth * devicePixelRatio),
            c.height - Math.round(innerHeight * devicePixelRatio));
        }
        return out;
      `);
    expect(await geometry()).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    const original = await h.driver.manage().window().getRect();
    try {
      await h.driver.manage().window().setRect({ width: 1000, height: 700 });
      await h.driver.wait(async () => (await geometry()).every((d) => d === 0), 5000);
      await h.drag('mouse', [100, 150], [260, 150]);
      // The ink sits at the pointer's row (the line is 3px wide at y=150).
      await waitInk([100, 146, 160, 8], true);
      expect(await inkIn(100, 190, 160, 8)).toBe(0);
    } finally {
      await h.driver.manage().window().setRect(original);
    }
  });

  it.each(['rect', 'ellipse', 'triangle'] as const)('draws a %s by dragging', async (tool) => {
    await h.settings({ tool });
    await h.drag('mouse', [100, 150], [260, 260]);
    expect(await h.items()).toBe(1);
    expect(await h.ink()).toBeGreaterThan(0);
  });

  it('moves a shape by holding its center and dragging, in the same tool (FR-22)', async () => {
    await h.settings({ tool: 'rect' });
    await h.drag('mouse', [100, 150], [260, 260]); // center (180, 205), now selected
    expect(await h.items()).toBe(1);
    await waitInk([95, 190, 10, 30], true); // the left edge is at x=100
    await h.drag('mouse', [180, 205], [300, 205]); // grab the center grip, move 120 px right
    expect(await h.items()).toBe(1);
    await waitInk([95, 190, 10, 30], false); // nothing left at the old left edge
    await waitInk([215, 190, 10, 30], true); // the left edge is now at x=220
  });

  it('selects everything inside a dragged area with the Select tool and deletes it (FR-27)', async () => {
    await h.settings({ tool: 'rect' });
    await h.drag('mouse', [100, 150], [260, 260]);
    await h.settings({ tool: 'pen' });
    await h.drag('mouse', [100, 300], [300, 300]);
    await h.drag('mouse', [900, 150], [1000, 200]); // outside the area
    expect(await h.items()).toBe(3);
    await h.settings({ tool: 'select' });
    await h.drag('mouse', [60, 100], [400, 340]);
    const deleteButton =
      "return document.getElementById('rabiscador-host').shadowRoot.querySelector('button[title=\"Delete selected shape\"]')";
    await h.driver.wait(
      async () =>
        !(await h.driver.executeScript<boolean>(`return ${deleteButton.slice(7)}.hidden`)),
      5000,
      'the delete button did not show for the selection',
    );
    await h.driver.executeScript(`${deleteButton.slice(7)}.click()`);
    await h.driver.wait(async () => (await h.items()) === 1, 5000, 'the group was not deleted');
  });

  it('draws with the highlighter', async () => {
    await h.settings({ tool: 'highlighter' });
    await h.drag('pen', [100, 200], [300, 200]);
    expect(await h.items()).toBe(1);
  });

  it('erases the whole stroke while the pen button is held', async () => {
    await h.drag('pen', [100, 200], [300, 200]);
    expect(await h.items()).toBe(1);
    await h.drag('pen', [200, 190], [200, 215], 2);
    expect(await h.items()).toBe(0);
  });

  it('erases with the barrel button reported as 32', async () => {
    await h.drag('pen', [100, 200], [300, 200]);
    await h.drag('pen', [200, 190], [200, 215], 5);
    expect(await h.items()).toBe(0);
  });

  it('lets temporary ink fade away on its own', async () => {
    await h.settings({ temporary: true, seconds: 1 });
    await h.drag('pen', [100, 200], [300, 260]);
    expect(await h.items()).toBe(1);
    await sleep(1200);
    await h.driver.wait(async () => (await h.items()) === 0, 5000);
    expect(await h.ink()).toBe(0);
  });

  /** Records, on the page side, whether the touchmove events reached it still cancelable. */
  async function watchTouchMoves(): Promise<void> {
    await h.driver.executeScript(`
      window.__moves = { total: 0, prevented: 0 };
      document.addEventListener('touchmove', (e) => {
        window.__moves.total++;
        if (e.defaultPrevented) window.__moves.prevented++;
      }, { passive: true });
    `);
  }
  const moves = (): Promise<{ total: number; prevented: number }> =>
    h.driver.executeScript('return window.__moves');

  it('leaves a finger drag to the page in pen-only mode (it scrolls)', async () => {
    await h.settings({ inputMode: 'penOnly' });
    await watchTouchMoves();
    await h.drag('touch', [200, 500], [200, 200]);
    expect(await h.items()).toBe(0);
    const seen = await moves();
    expect(seen.total).toBeGreaterThan(0);
    expect(seen.prevented).toBe(0);
    await h.drag('pen', [100, 200], [300, 200]);
    expect(await h.items()).toBe(1);
  });

  it('holds the page still (cancels touchmove) while a finger draws', async () => {
    await watchTouchMoves();
    await h.drag('touch', [200, 500], [200, 200]);
    expect(await h.items()).toBe(1);
    const seen = await moves();
    expect(seen.total).toBeGreaterThan(0);
    expect(seen.prevented).toBe(seen.total);
  });

  it('still lets a tap click a link', async () => {
    await h.driver.executeScript(
      "window.__clicked = false; document.getElementById('link').addEventListener('click', (e) => { e.preventDefault(); window.__clicked = true; })",
    );
    const rect = await h.driver.executeScript<{ x: number; y: number }>(
      "const r = document.getElementById('link').getBoundingClientRect(); return { x: r.x + 5, y: r.y + 5 }",
    );
    await h.perform('mouse', [
      { type: 'pointerMove', x: Math.round(rect.x), y: Math.round(rect.y), duration: 0 },
      { type: 'pointerDown', button: 0 },
      { type: 'pointerUp', button: 0 },
    ]);
    expect(await h.driver.executeScript<boolean>('return window.__clicked')).toBe(true);
    expect(await h.items()).toBe(0);
  });

  it('anchors a stroke to the page when it scrolls', async () => {
    await h.drag('pen', [100, 300], [300, 300]);
    await waitInk([0, 290, 400, 20], true);
    await h.driver.executeScript('window.scrollTo(0, 250)');
    await waitInk([0, 290, 400, 20], false);
    await waitInk([0, 40, 400, 20], true);
    expect(await h.items()).toBe(1);
  });
});

describe('anchors in boxes and frames (D11)', () => {
  beforeEach(async () => {
    await open('scroll.html');
  });

  it('anchors a stroke inside a scroll box to the box content', async () => {
    await h.drag('mouse', [450, 200], [650, 200]);
    await waitInk([440, 190, 240, 20], true);
    await h.driver.executeScript("document.getElementById('box').scrollTop = 120");
    await waitInk([440, 190, 240, 20], false);
    await waitInk([440, 60, 240, 20], false); // clipped above the box, not drawn
    await h.driver.executeScript("document.getElementById('box').scrollTop = 0");
    await waitInk([440, 190, 240, 20], true);
  });

  it('draws inside a same-origin iframe and follows it', async () => {
    await h.drag('mouse', [450, 520], [650, 520]);
    expect(await h.items()).toBe(1);
    await waitInk([440, 510, 240, 20], true);
    await h.driver.executeScript('window.scrollTo(0, 100)');
    await waitInk([440, 410, 240, 20], true);
  });
});

describe('shape selection and resize (FR-6, FR-8)', () => {
  beforeEach(async () => {
    await open('index.html');
    await h.settings({ tool: 'rect' });
  });

  async function committedBox(): Promise<{ right: number; bottom: number }> {
    // The committed layer is the first canvas; the second one holds the handles.
    return h.driver.executeScript(`
      const c = document.querySelectorAll('canvas')[0];
      const k = c.width / window.innerWidth;
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let right = -1, bottom = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        if (d[(y * c.width + x) * 4 + 3] > 0) { right = Math.max(right, x); bottom = Math.max(bottom, y); }
      }
      return { right: right / k, bottom: bottom / k };
    `);
  }

  it('resizes a new shape by its corner handle and undoes it', async () => {
    await h.drag('mouse', [100, 100], [200, 160]);
    await h.driver.wait(async () => (await committedBox()).right > 0, 5000);
    const before = await committedBox();
    expect(before.right).toBeGreaterThan(195);
    expect(before.right).toBeLessThan(210);
    await h.drag('mouse', [200, 160], [320, 240]);
    await h.driver.wait(async () => (await committedBox()).right > 300, 5000);
    expect(await h.items()).toBe(1);
    await h.driver.executeScript(
      "document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }))",
    );
    await h.driver.wait(async () => (await committedBox()).right < 210, 5000);
  });

  it('moves a shape with the select tool and deletes the selected shape', async () => {
    await h.drag('mouse', [100, 100], [200, 160]);
    await h.settings({ tool: 'select' });
    await h.drag('mouse', [150, 130], [350, 330]);
    await h.driver.wait(
      async () => (await committedBox()).right > 340,
      5000,
      'move did not repaint',
    );
    expect(await h.items()).toBe(1);
    await h.driver.executeScript(
      "document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))",
    );
    await h.driver.wait(async () => (await h.items()) === 0, 5000, 'delete did not remove');
  });
});
