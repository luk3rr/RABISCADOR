/*
 * Filename: tests/unit/screenshot.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { describe, expect, it, vi } from 'vitest';
import { captureForTab, type CaptureApi } from '../../src/background/capture';
import { isCaptureMessage } from '../../src/shared/messages';
import {
  MAX_AREA_PX,
  MAX_SIDE_PX,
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
});

describe('planFullPage (FR-16)', () => {
  it('captures a normal page whole at the device ratio', () => {
    const plan = planFullPage(1200, 4000, 2);
    expect(plan.rect).toEqual({ x: 0, y: 0, w: 1200, h: 4000 });
    expect(plan.scale).toBe(2);
    expect(plan.truncated).toBe(false);
  });

  it('lowers the scale before it cuts anything', () => {
    const plan = planFullPage(1000, 12000, 3);
    expect(plan.truncated).toBe(false);
    expect(plan.rect.h).toBe(12000);
    expect(plan.scale).toBeLessThan(3);
    expect(plan.scale).toBeGreaterThanOrEqual(1);
    expect(plan.rect.w * plan.scale).toBeLessThanOrEqual(MAX_SIDE_PX);
    expect(plan.rect.h * plan.scale).toBeLessThanOrEqual(MAX_SIDE_PX);
  });

  it('cuts the height of a page too tall for a scale of 1', () => {
    const plan = planFullPage(1000, 40000, 2);
    expect(plan.truncated).toBe(true);
    expect(plan.rect.h).toBeLessThan(40000);
    expect(plan.scale).toBeGreaterThanOrEqual(1);
    expect(plan.rect.h * plan.scale).toBeLessThanOrEqual(MAX_SIDE_PX);
    expect(plan.rect.w * plan.scale * plan.rect.h * plan.scale).toBeLessThanOrEqual(MAX_AREA_PX);
  });

  it('shrinks a page that is too wide instead of cutting it', () => {
    const plan = planFullPage(30000, 1000, 1);
    expect(plan.truncated).toBe(false);
    expect(plan.scale).toBeLessThan(1);
    expect(plan.rect.w * plan.scale).toBeLessThanOrEqual(MAX_SIDE_PX);
  });

  it('never returns an empty plan', () => {
    const plan = planFullPage(0, 0, 0);
    expect(plan.rect.w).toBe(1);
    expect(plan.rect.h).toBe(1);
    expect(plan.scale).toBeGreaterThan(0);
  });
});

describe('captureForTab', () => {
  const api = (): { [K in keyof CaptureApi]: ReturnType<typeof vi.fn> } => ({
    captureVisible: vi.fn(() => Promise.resolve('data:image/png;base64,AAA')),
    captureRect: vi.fn(() => Promise.resolve('data:image/png;base64,BBB')),
  });

  it('captures the visible area of the window', async () => {
    const fake = api();
    const response = await captureForTab(
      fake as unknown as CaptureApi,
      { id: 4, windowId: 9 },
      {
        type: 'capture',
      },
    );
    expect(response).toEqual({ ok: true, dataUrl: 'data:image/png;base64,AAA' });
    expect(fake.captureVisible).toHaveBeenCalledWith(9, undefined);
  });

  it('captures a rectangle of the page of the tab', async () => {
    const fake = api();
    const rect = { x: 0, y: 0, w: 100, h: 5000 };
    const response = await captureForTab(
      fake as unknown as CaptureApi,
      { id: 4, windowId: 9 },
      {
        type: 'capture',
        rect,
        scale: 2,
      },
    );
    expect(response).toEqual({ ok: true, dataUrl: 'data:image/png;base64,BBB' });
    expect(fake.captureRect).toHaveBeenCalledWith(4, rect, 2);
  });

  it('answers with the error instead of throwing', async () => {
    const fake = api();
    fake.captureVisible.mockRejectedValue(new Error('denied'));
    expect(
      await captureForTab(fake as unknown as CaptureApi, { windowId: 1 }, { type: 'capture' }),
    ).toEqual({ ok: false, error: 'denied' });
    fake.captureVisible.mockRejectedValue('plain');
    expect(
      await captureForTab(fake as unknown as CaptureApi, { windowId: 1 }, { type: 'capture' }),
    ).toEqual({ ok: false, error: 'plain' });
  });

  it('refuses a message from something that is not a tab', async () => {
    const fake = api();
    const rect = { x: 0, y: 0, w: 1, h: 1 };
    expect(
      (await captureForTab(fake as unknown as CaptureApi, {}, { type: 'capture', rect })).ok,
    ).toBe(false);
    expect((await captureForTab(fake as unknown as CaptureApi, {}, { type: 'capture' })).ok).toBe(
      false,
    );
  });

  it('recognizes capture messages', () => {
    expect(isCaptureMessage({ type: 'capture' })).toBe(true);
    expect(isCaptureMessage({ type: 'toggle' })).toBe(false);
    expect(isCaptureMessage(null)).toBe(false);
  });
});
