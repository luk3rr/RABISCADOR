/*
 * Filename: tests/unit/screenshotter.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Renderer } from '../../src/content/renderer';
import {
  dataUrlToBlob,
  downloadBlob,
  Screenshotter,
  type ScreenshotDeps,
} from '../../src/content/screenshot';
import type { CaptureMessage, CaptureResponse } from '../../src/shared/messages';

const PNG_URL = `data:image/png;base64,${btoa('PNGDATA')}`;

let oneFile: boolean;
let renderer: { setHidden: ReturnType<typeof vi.fn>; paintPage: ReturnType<typeof vi.fn> };
let barHidden: boolean[];
let delivered: { blob: Blob; name: string }[];
let sent: CaptureMessage[];
let reply: (message: CaptureMessage) => CaptureResponse;

function make(): Screenshotter {
  const deps: ScreenshotDeps = {
    doc: document,
    win: window,
    renderer: renderer as unknown as Renderer,
    setBarHidden: (hidden) => barHidden.push(hidden),
    send: (message) => {
      sent.push(message);
      return Promise.resolve(reply(message));
    },
    deliver: (blob, name) => delivered.push({ blob, name }),
    now: () => new Date(2026, 4, 6, 7, 8, 9),
    oneFile: () => Promise.resolve(oneFile),
  };
  return new Screenshotter(deps);
}

beforeEach(() => {
  renderer = { setHidden: vi.fn(), paintPage: vi.fn() };
  oneFile = false;
  barHidden = [];
  delivered = [];
  sent = [];
  reply = () => ({ ok: true, dataUrl: PNG_URL });
  // Paints settle on animation frames and a short timer; run them at once.
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    cb(0);
    return 0;
  });
  vi.spyOn(window, 'setTimeout').mockImplementation(((cb: () => void) => {
    cb();
    return 0;
  }) as never);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('dataUrlToBlob and downloadBlob', () => {
  it('decodes a data URL into a blob of the same type and bytes', async () => {
    const blob = dataUrlToBlob(PNG_URL);
    expect(blob.type).toBe('image/png');
    expect(await blob.text()).toBe('PNGDATA');
  });

  it('falls back to a generic type', () => {
    expect(dataUrlToBlob(`data:;base64,${btoa('x')}`).type).toBe('application/octet-stream');
  });

  it('saves through a link marked as ours and removes it afterwards', () => {
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: vi.fn() });
    let link: HTMLAnchorElement | null = null;
    document.addEventListener(
      'click',
      (event) => {
        link = event.target as HTMLAnchorElement;
        event.preventDefault();
      },
      { once: true },
    );
    downloadBlob(document, new Blob(['x']), 'a.png');
    const seen = link as HTMLAnchorElement | null;
    expect(seen?.download).toBe('a.png');
    expect(seen?.getAttribute('data-rabiscador')).toBe('download');
    expect(document.querySelector('a[download]')).toBeNull();
  });
});

describe('Screenshotter', () => {
  it('captures the visible area with the bar and the handles hidden, then shows them again', async () => {
    const outcome = await make().capture('visible');
    expect(outcome).toEqual({ status: 'saved', name: 'rabiscador-2026-05-06-07-08-09.png' });
    expect(sent).toEqual([{ type: 'capture' }]);
    expect(barHidden).toEqual([true, false]);
    expect(renderer.setHidden).toHaveBeenNthCalledWith(1, { fixed: false, live: true });
    expect(renderer.setHidden).toHaveBeenLastCalledWith({ fixed: false, live: false });
    expect(delivered).toHaveLength(1);
  });

  it('reports the reason and restores the screen when the capture fails', async () => {
    reply = () => ({ ok: false, error: 'Missing activeTab permission' });
    const shooter = make();
    expect(await shooter.capture('visible')).toEqual({
      status: 'failed',
      reason: 'Missing activeTab permission',
    });
    expect(barHidden).toEqual([true, false]);
    expect(delivered).toHaveLength(0);
    expect(shooter.working).toBe(false);
  });

  it('ignores a second request while one is running', async () => {
    const shooter = make();
    const first = shooter.capture('visible');
    expect(await shooter.capture('visible')).toEqual({ status: 'failed', reason: 'busy' });
    await first;
    expect(delivered).toHaveLength(1);
  });

  describe('full page', () => {
    let pageHeight: number;
    let scrolls: number[];

    beforeEach(() => {
      pageHeight = 2000;
      scrolls = [];
      const root = document.documentElement;
      vi.spyOn(root, 'scrollHeight', 'get').mockImplementation(() => pageHeight);
      vi.spyOn(root, 'scrollWidth', 'get').mockReturnValue(1000);
      vi.spyOn(window, 'scrollTo').mockImplementation(((to: ScrollToOptions) => {
        scrolls.push(to.top ?? 0);
      }) as never);
      vi.stubGlobal('scrollY', 300);
      vi.stubGlobal(
        'createImageBitmap',
        vi.fn(() => Promise.resolve({ width: 2000, height: 400, close: vi.fn() })),
      );
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => ({
        drawImage: vi.fn(),
      })) as never);
      vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb: BlobCallback) => {
        cb(new Blob(['png'], { type: 'image/png' }));
      });
    });

    const rects = () => sent.map((m) => m.rect);

    it('walks the page, captures it from the top and puts the scroll back', async () => {
      const outcome = await make().capture('full');
      expect(outcome).toEqual({ status: 'saved', name: 'rabiscador-2026-05-06-07-08-09.png' });
      expect(rects()).toEqual([{ x: 0, y: 0, w: 1000, h: 2000 }]);
      expect(scrolls[0]).toBe(0);
      expect(Math.max(...scrolls.slice(0, -2))).toBeGreaterThan(window.innerHeight);
      expect(scrolls.at(-1)).toBe(300);
      expect(renderer.setHidden).toHaveBeenNthCalledWith(1, { fixed: true, live: true });
      expect(renderer.paintPage).toHaveBeenCalledWith(expect.anything(), 2, 0);
    });

    it('saves a long page as numbered images, each with its own drawings', async () => {
      pageHeight = 20000;
      const outcome = await make().capture('full');
      expect(outcome).toEqual({ status: 'parts', name: String(delivered.length) });
      expect(delivered.length).toBeGreaterThan(1);
      expect(delivered[0]?.name).toMatch(/-part1of\d\.png$/);
      const tops = renderer.paintPage.mock.calls.map((c) => (c as [unknown, number, number])[2]);
      expect(tops).toEqual(rects().map((r) => r?.y));
    });

    it('saves a long page as one smaller image where only one file can be saved', async () => {
      oneFile = true;
      pageHeight = 20000;
      expect((await make().capture('full')).status).toBe('saved');
      expect(rects()).toEqual([{ x: 0, y: 0, w: 1000, h: 20000 }]);
      expect(sent[0]?.scale).toBeCloseTo(16384 / 20000);
    });

    it('stops at twice the starting height on a page that keeps growing', async () => {
      vi.spyOn(window, 'scrollTo').mockImplementation(() => {
        pageHeight += 1000;
      });
      const outcome = await make().capture('full');
      expect(outcome.status).toBe('truncated');
      expect(rects().reduce((sum, r) => sum + (r?.h ?? 0), 0)).toBe(4000);
    });

    it('warns when the page only scrolls inside a box', async () => {
      pageHeight = window.innerHeight;
      document.body.innerHTML = '<div id="box" style="overflow-y: auto"></div>';
      const box = document.getElementById('box') as HTMLElement;
      vi.spyOn(box, 'clientHeight', 'get').mockReturnValue(window.innerHeight);
      vi.spyOn(box, 'clientWidth', 'get').mockReturnValue(window.innerWidth);
      vi.spyOn(box, 'scrollHeight', 'get').mockReturnValue(window.innerHeight * 3);
      expect((await make().capture('full')).status).toBe('boxed');
      document.body.innerHTML = '';
    });

    it('falls back to the visible area when the rectangle cannot be captured', async () => {
      reply = (message) =>
        message.rect ? { ok: false, error: 'not supported' } : { ok: true, dataUrl: PNG_URL };
      const outcome = await make().capture('full');
      expect(outcome.status).toBe('fallback');
      expect(sent.map((m) => m.rect !== undefined)).toEqual([true, false]);
      expect(renderer.setHidden).toHaveBeenCalledWith({ fixed: false, live: true });
      expect(scrolls.at(-1)).toBe(300);
    });

    it('fails, and restores the scroll, when a later image cannot be captured', async () => {
      pageHeight = 20000;
      reply = (message) =>
        message.rect?.y ? { ok: false, error: 'gone' } : { ok: true, dataUrl: PNG_URL };
      expect(await make().capture('full')).toEqual({ status: 'failed', reason: 'gone' });
      expect(delivered).toHaveLength(1);
      expect(scrolls.at(-1)).toBe(300);
    });

    it('waits for the images of each screen, up to a limit', async () => {
      const img = document.createElement('img');
      document.body.append(img);
      vi.spyOn(img, 'complete', 'get').mockReturnValue(false);
      vi.spyOn(img, 'getBoundingClientRect').mockReturnValue({ top: 0, bottom: 10 } as DOMRect);
      expect((await make().capture('full')).status).toBe('saved');
      img.remove();
    });
  });
});
