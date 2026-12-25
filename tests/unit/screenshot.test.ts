/*
 * Filename: tests/unit/screenshot.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { describe, expect, it, vi } from 'vitest';
import { captureForTab, type CaptureApi } from '../../src/background/capture';
import { isCaptureMessage, type CaptureMessage } from '../../src/shared/messages';
import {
  MAX_AREA_PX,
  MAX_PARTS,
  MAX_SIDE_PX,
  MIN_SCALE,
  planFullPage,
  screenshotFileName,
} from '../../src/shared/screenshot';

describe('screenshotFileName', () => {
  it('uses the local date and time with zero padding', () => {
    expect(screenshotFileName(new Date(2026, 0, 5, 7, 8, 9))).toBe(
      'rabiscador-2026-01-05-07-08-09.png',
    );
    expect(screenshotFileName(new Date(2026, 11, 31, 23, 59, 0))).toBe(
      'rabiscador-2026-12-31-23-59-00.png',
    );
  });

  it('numbers the parts of a split capture', () => {
    expect(screenshotFileName(new Date(2026, 0, 5, 7, 8, 9), { index: 2, count: 3 })).toBe(
      'rabiscador-2026-01-05-07-08-09-part2of3.png',
    );
  });
});

describe('planFullPage (FR-31, FR-34, FR-35)', () => {
  const fits = (w: number, h: number, ratio: number): void => {
    const plan = planFullPage(w, h, ratio);
    let next = 0;
    for (const part of plan.parts) {
      expect(part.y).toBe(next);
      next += part.h;
      expect(part.h * plan.scale).toBeLessThanOrEqual(MAX_SIDE_PX);
      expect(part.w * plan.scale).toBeLessThanOrEqual(MAX_SIDE_PX);
      expect(part.w * part.h * plan.scale * plan.scale).toBeLessThanOrEqual(MAX_AREA_PX);
    }
    if (!plan.truncated) expect(next).toBe(h);
  };

  it('captures a normal page as one image at the device ratio', () => {
    expect(planFullPage(1200, 4000, 2)).toEqual({
      parts: [{ x: 0, y: 0, w: 1200, h: 4000 }],
      scale: 2,
      truncated: false,
    });
  });

  it('splits a long page into contiguous images without lowering the sharpness', () => {
    const plan = planFullPage(1280, 20000, 2);
    expect(plan.scale).toBe(2);
    expect(plan.parts.map((p) => p.h)).toEqual([8192, 8192, 3616]);
    fits(1280, 20000, 2);
    fits(1366, 50000, 1.75);
    fits(4000, 30000, 2);
  });

  it('shrinks a long page into one image when asked for a single one', () => {
    const plan = planFullPage(1280, 20000, 2, true);
    expect(plan.parts).toEqual([{ x: 0, y: 0, w: 1280, h: 20000 }]);
    expect(plan.scale).toBeCloseTo(MAX_SIDE_PX / 20000);
    expect(plan.truncated).toBe(false);
    expect(planFullPage(1280, 4000, 2, true).scale).toBe(2);
  });

  it('cuts a single image at the smallest readable scale', () => {
    const plan = planFullPage(1280, 100_000, 2, true);
    expect(plan.scale).toBe(MIN_SCALE);
    expect(plan.parts).toEqual([{ x: 0, y: 0, w: 1280, h: MAX_SIDE_PX / MIN_SCALE }]);
    expect(plan.truncated).toBe(true);
  });

  it('cuts a page longer than all the parts', () => {
    const plan = planFullPage(1000, 1_000_000, 1);
    expect(plan.parts).toHaveLength(MAX_PARTS);
    expect(plan.truncated).toBe(true);
    fits(1000, 1_000_000, 1);
  });

  it('shrinks a page that is too wide instead of cutting it', () => {
    const plan = planFullPage(30000, 1000, 1);
    expect(plan.truncated).toBe(false);
    expect(plan.scale).toBeLessThan(1);
    fits(30000, 1000, 1);
  });

  it('never returns an empty plan', () => {
    const plan = planFullPage(0, 0, 0);
    expect(plan.parts).toEqual([{ x: 0, y: 0, w: 1, h: 1 }]);
    expect(plan.scale).toBeGreaterThan(0);
  });
});

describe('captureForTab', () => {
  const api = (): { [K in keyof CaptureApi]: ReturnType<typeof vi.fn> } => ({
    captureVisible: vi.fn(() => Promise.resolve('data:image/png;base64,AAA')),
    isActive: vi.fn(() => Promise.resolve(true)),
  });
  const tab = { id: 4, windowId: 9 };
  const run = (fake: ReturnType<typeof api>, message: CaptureMessage, from: object = tab) =>
    captureForTab(fake as unknown as CaptureApi, from, message);

  it('captures the visible area of the window', async () => {
    const fake = api();
    expect(await run(fake, { type: 'capture' })).toEqual({
      ok: true,
      dataUrl: 'data:image/png;base64,AAA',
    });
    expect(fake.captureVisible).toHaveBeenCalledWith(9, undefined, undefined);
  });

  it('captures a rectangle of the page', async () => {
    const fake = api();
    const rect = { x: 0, y: 100, w: 20, h: 30 };
    await run(fake, { type: 'capture', rect, scale: 2 });
    expect(fake.captureVisible).toHaveBeenCalledWith(9, 2, rect);
  });

  it('never returns the picture of another tab', async () => {
    const before = api();
    before.isActive.mockResolvedValue(false);
    expect((await run(before, { type: 'capture' })).ok).toBe(false);
    expect(before.captureVisible).not.toHaveBeenCalled();
    const during = api();
    during.isActive.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    expect((await run(during, { type: 'capture' })).ok).toBe(false);
  });

  it('reports errors and a missing tab', async () => {
    const fake = api();
    fake.captureVisible.mockRejectedValueOnce(new Error('denied')).mockRejectedValueOnce('plain');
    expect(await run(fake, { type: 'capture' })).toEqual({ ok: false, error: 'denied' });
    expect(await run(fake, { type: 'capture' })).toEqual({ ok: false, error: 'plain' });
    expect((await run(fake, { type: 'capture' }, {})).ok).toBe(false);
  });

  it('recognizes capture messages', () => {
    expect(isCaptureMessage({ type: 'capture' })).toBe(true);
    expect(isCaptureMessage({ type: 'toggle' })).toBe(false);
    expect(isCaptureMessage(null)).toBe(false);
  });
});
