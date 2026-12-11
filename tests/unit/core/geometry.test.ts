/*
 * Filename: tests/unit/core/geometry.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { describe, expect, it } from 'vitest';
import {
  HANDLES,
  boundsOfPoints,
  distanceToPolyline,
  distanceToSegment,
  handlePositions,
  hitHandle,
  inflateRect,
  pointInRect,
  rectFromPoints,
  rectsIntersect,
  resizeBox,
  translateRect,
} from '../../../src/core/geometry';
import { seeded } from './helpers';

const box = { x: 100, y: 100, w: 200, h: 100 };

describe('rects and bounds', () => {
  it('builds a rect from two corners in any order', () => {
    expect(rectFromPoints([10, 40], [30, 20])).toEqual({ x: 10, y: 20, w: 20, h: 20 });
  });

  it('bounds points with padding, and returns null for none', () => {
    expect(
      boundsOfPoints(
        [
          [1, 2],
          [5, 8],
        ],
        1,
      ),
    ).toEqual({ x: 0, y: 1, w: 6, h: 8 });
    expect(boundsOfPoints([])).toBeNull();
  });

  it('inflates, translates, tests intersection and containment', () => {
    expect(inflateRect(box, 5)).toEqual({ x: 95, y: 95, w: 210, h: 110 });
    expect(translateRect(box, 1, -1)).toEqual({ x: 101, y: 99, w: 200, h: 100 });
    expect(rectsIntersect(box, { x: 300, y: 100, w: 5, h: 5 })).toBe(true);
    expect(rectsIntersect(box, { x: 301, y: 100, w: 5, h: 5 })).toBe(false);
    expect(pointInRect(box, [150, 150])).toBe(true);
    expect(pointInRect(box, [99, 150])).toBe(false);
  });
});

describe('distances', () => {
  it('measures to a segment, including beyond its ends', () => {
    expect(distanceToSegment([5, 3], [0, 0], [10, 0])).toBe(3);
    expect(distanceToSegment([-4, 3], [0, 0], [10, 0])).toBe(5);
    expect(distanceToSegment([3, 4], [0, 0], [0, 0])).toBe(5);
  });

  it('measures to a polyline, a lone point, an empty line and a closed outline', () => {
    expect(
      distanceToPolyline(
        [5, 2],
        [
          [0, 0],
          [10, 0],
          [10, 10],
        ],
      ),
    ).toBe(2);
    expect(distanceToPolyline([3, 4], [[0, 0]])).toBe(5);
    expect(distanceToPolyline([0, 0], [])).toBe(Infinity);
    const square: [number, number][] = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ];
    expect(distanceToPolyline([-2, 5], square, true)).toBe(2);
    expect(distanceToPolyline([-2, 5], square, false)).toBeCloseTo(Math.hypot(2, 5));
    expect(distanceToPolyline([5, 12], square, true)).toBe(2);
  });
});

describe('handles', () => {
  it('places the eight handles on the corners and side middles', () => {
    const p = handlePositions(box);
    expect(p.nw).toEqual([100, 100]);
    expect(p.n).toEqual([200, 100]);
    expect(p.se).toEqual([300, 200]);
    expect(p.w).toEqual([100, 150]);
    expect(HANDLES).toHaveLength(8);
  });

  it('hits the closest handle within the radius, and none outside', () => {
    expect(hitHandle(box, [302, 198], 10)).toBe('se');
    expect(hitHandle(box, [200, 104], 10)).toBe('n');
    expect(hitHandle(box, [200, 150], 10)).toBeNull();
  });
});

describe('resizeBox', () => {
  it('moves only the dragged edges and keeps the opposite ones fixed', () => {
    expect(resizeBox(box, 'se', [350, 260])).toEqual({ x: 100, y: 100, w: 250, h: 160 });
    expect(resizeBox(box, 'nw', [80, 90])).toEqual({ x: 80, y: 90, w: 220, h: 110 });
    expect(resizeBox(box, 'e', [400, 999])).toEqual({ x: 100, y: 100, w: 300, h: 100 });
    expect(resizeBox(box, 'n', [999, 50])).toEqual({ x: 100, y: 50, w: 200, h: 150 });
  });

  it('stops at the minimum size instead of flipping', () => {
    const r = resizeBox(box, 'e', [50, 0], { minSize: 10 });
    expect(r).toEqual({ x: 100, y: 100, w: 10, h: 100 });
    const s = resizeBox(box, 'nw', [500, 500], { minSize: 6 });
    expect(s.w).toBe(6);
    expect(s.h).toBe(6);
    expect(s.x + s.w).toBe(300);
    expect(s.y + s.h).toBe(200);
  });

  it('keeps the ratio on corners, anchoring the opposite corner', () => {
    const r = resizeBox(box, 'se', [500, 210], { keepRatio: true });
    expect(r.x).toBe(100);
    expect(r.y).toBe(100);
    expect(r.w / r.h).toBeCloseTo(2);
    const nw = resizeBox(box, 'nw', [0, 0], { keepRatio: true });
    expect(nw.x + nw.w).toBeCloseTo(300);
    expect(nw.y + nw.h).toBeCloseTo(200);
    expect(nw.w / nw.h).toBeCloseTo(2);
  });

  it('keeps the ratio on sides, growing the other axis around its center', () => {
    const v = resizeBox(box, 's', [0, 300], { keepRatio: true });
    expect(v.h).toBe(200);
    expect(v.w).toBeCloseTo(400);
    expect(v.x + v.w / 2).toBeCloseTo(200);
    const h = resizeBox(box, 'e', [500, 0], { keepRatio: true });
    expect(h.w).toBe(400);
    expect(h.h).toBeCloseTo(200);
    expect(h.y + h.h / 2).toBeCloseTo(150);
  });

  it('never yields a negative or tiny box for random drags (property)', () => {
    const random = seeded(42);
    for (let i = 0; i < 500; i++) {
      const handle = HANDLES[Math.floor(random() * HANDLES.length)];
      if (!handle) throw new Error('no handle');
      const to: [number, number] = [random() * 600 - 100, random() * 600 - 100];
      const keepRatio = random() < 0.5;
      const r = resizeBox(box, handle, to, { keepRatio, minSize: 8 });
      expect(r.w).toBeGreaterThanOrEqual(8 - 1e-9);
      expect(r.h).toBeGreaterThanOrEqual(8 - 1e-9);
      expect(Number.isFinite(r.x + r.y + r.w + r.h)).toBe(true);
    }
  });
});
