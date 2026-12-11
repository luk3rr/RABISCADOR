/*
 * Filename: tests/unit/core/selection.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { describe, expect, it } from 'vitest';
import { moveShape, pickShape, resizeShape } from '../../../src/core/selection';
import type { ShapeItem } from '../../../src/core/types';

function shape(id: string, x: number, y: number, w: number, h: number): ShapeItem {
  return {
    id,
    kind: 'shape',
    shape: 'rect',
    anchor: { kind: 'page' },
    style: { color: '#000000', width: 3, alpha: 1, glow: 0 },
    box: { x, y, w, h },
  };
}

describe('pickShape', () => {
  const items = [shape('under', 0, 0, 100, 100), shape('over', 50, 50, 100, 100)];

  it('prefers the topmost shape where they overlap', () => {
    expect(pickShape(items, [75, 75], 0)?.id).toBe('over');
  });

  it('finds the lower shape where only it is', () => {
    expect(pickShape(items, [10, 10], 0)?.id).toBe('under');
  });

  it('allows a tolerance around the box and returns null outside it', () => {
    expect(pickShape(items, [-5, 50], 8)?.id).toBe('under');
    expect(pickShape(items, [-50, 50], 8)).toBeNull();
    expect(pickShape([], [0, 0], 8)).toBeNull();
  });
});

describe('moveShape and resizeShape', () => {
  it('moves without changing the size', () => {
    expect(moveShape(shape('a', 10, 10, 40, 30), 5, -4).box).toEqual({ x: 15, y: 6, w: 40, h: 30 });
  });

  it('resizes by a handle and keeps the ratio when asked', () => {
    const free = resizeShape(shape('a', 0, 0, 100, 50), 'se', [200, 60], false);
    expect(free.box).toEqual({ x: 0, y: 0, w: 200, h: 60 });
    const locked = resizeShape(shape('a', 0, 0, 100, 50), 'se', [200, 60], true);
    expect(locked.box.w / locked.box.h).toBeCloseTo(2);
  });

  it('keeps id, anchor and style', () => {
    const moved = moveShape(shape('keep', 0, 0, 10, 10), 1, 1);
    expect(moved.id).toBe('keep');
    expect(moved.style.color).toBe('#000000');
  });
});
