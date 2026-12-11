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
  };
  return new Screenshotter(deps);
}

beforeEach(() => {
  renderer = { setHidden: vi.fn(), paintPage: vi.fn() };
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
    function stubImaging(): void {
      vi.stubGlobal(
        'createImageBitmap',
        vi.fn(() => Promise.resolve({ width: 200, height: 400, close: vi.fn() })),
      );
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => ({
        drawImage: vi.fn(),
      })) as never);
      vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb: BlobCallback) => {
        cb(new Blob(['png'], { type: 'image/png' }));
      });
    }

    it('captures a rectangle of the page and paints the drawings on top at the image ratio', async () => {
      stubImaging();
      const outcome = await make().capture('full');
      expect(outcome.status).toBe('saved');
      const request = sent[0];
      expect(request?.rect).toBeDefined();
      expect(renderer.setHidden).toHaveBeenNthCalledWith(1, { fixed: true, live: true });
      const ratio = (renderer.paintPage.mock.calls[0] as [unknown, number])[1];
      expect(ratio).toBeCloseTo(200 / (request?.rect?.w ?? 1));
    });

    it('falls back to the visible area when the rectangle cannot be captured', async () => {
      reply = (message) =>
        message.rect ? { ok: false, error: 'not supported' } : { ok: true, dataUrl: PNG_URL };
      const outcome = await make().capture('full');
      expect(outcome.status).toBe('fallback');
      expect(sent.map((m) => m.rect !== undefined)).toEqual([true, false]);
      expect(renderer.setHidden).toHaveBeenCalledWith({ fixed: false, live: true });
    });
  });
});
