/*
 * Filename: tests/unit/core/viewport.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { describe, expect, it } from 'vitest';
import { canvasSizeFor, sameMetrics } from '../../../src/core/viewport';

describe('canvasSizeFor', () => {
  it('maps one canvas pixel to one device pixel, whatever the toolbar does', () => {
    // Firefox for Android, SM-X620 sized: toolbar visible (innerHeight 624) and hidden (744).
    const shown = canvasSizeFor({ width: 1280, height: 624, ratio: 2 });
    expect(shown).toEqual({
      cssWidth: 1280,
      cssHeight: 624,
      bufferWidth: 2560,
      bufferHeight: 1248,
    });
    const hidden = canvasSizeFor({ width: 1280, height: 744, ratio: 2 });
    expect(hidden.cssHeight).toBe(744);
    expect(hidden.bufferHeight).toBe(1488);
  });

  it('never stretches: the buffer over the CSS box is the pixel ratio on both axes', () => {
    for (const ratio of [1, 1.5, 2, 2.625, 3]) {
      const size = canvasSizeFor({ width: 1280, height: 624, ratio });
      expect(size.bufferWidth / size.cssWidth).toBeCloseTo(ratio, 2);
      expect(size.bufferHeight / size.cssHeight).toBeCloseTo(ratio, 2);
    }
  });

  it('falls back to a ratio of 1 and a 1px minimum for degenerate metrics', () => {
    expect(canvasSizeFor({ width: 0, height: 0, ratio: 0 })).toEqual({
      cssWidth: 1,
      cssHeight: 1,
      bufferWidth: 1,
      bufferHeight: 1,
    });
  });
});

describe('sameMetrics', () => {
  it('compares width, height and ratio', () => {
    const a = { width: 10, height: 20, ratio: 2 };
    expect(sameMetrics(null, a)).toBe(false);
    expect(sameMetrics(a, { ...a })).toBe(true);
    expect(sameMetrics(a, { ...a, height: 21 })).toBe(false);
    expect(sameMetrics(a, { ...a, ratio: 3 })).toBe(false);
  });
});
