/*
 * Filename: tests/unit/core/scene.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { describe, expect, it } from 'vitest';
import { itemBounds, Scene } from '../../../src/core/scene';
import { SpatialIndex } from '../../../src/core/spatial';
import { shapeVertices } from '../../../src/core/shapes';
import { freehand, shape } from './helpers';

describe('shapeVertices', () => {
  const box = { x: 0, y: 0, w: 100, h: 50 };
  it('gives the corners of a rectangle and the apex plus base of a triangle', () => {
    expect(shapeVertices('rect', box)).toEqual([
      [0, 0],
      [100, 0],
      [100, 50],
      [0, 50],
    ]);
    expect(shapeVertices('triangle', box)).toEqual([
      [50, 0],
      [100, 50],
      [0, 50],
    ]);
  });
  it('samples an ellipse on its radii', () => {
    const points = shapeVertices('ellipse', box);
    expect(points).toHaveLength(72);
    expect(points[0]).toEqual([100, 25]);
    for (const [x, y] of points) {
      expect(((x - 50) / 50) ** 2 + ((y - 25) / 25) ** 2).toBeCloseTo(1);
    }
  });
});

describe('SpatialIndex', () => {
  it('finds boxes that touch the query area, including across cells', () => {
    const index = new SpatialIndex(100);
    index.insert('a', { x: 10, y: 10, w: 20, h: 20 });
    index.insert('b', { x: 90, y: 90, w: 120, h: 20 });
    index.insert('c', { x: 1000, y: 1000, w: 5, h: 5 });
    expect(index.query({ x: 0, y: 0, w: 50, h: 50 })).toEqual(['a']);
    expect(index.query({ x: 195, y: 95, w: 1, h: 1 })).toEqual(['b']);
    expect(index.query({ x: 0, y: 0, w: 2000, h: 2000 }).sort()).toEqual(['a', 'b', 'c']);
    expect(index.size).toBe(3);
  });
  it('forgets removed and re-inserted items and can be cleared', () => {
    const index = new SpatialIndex(100);
    index.insert('a', { x: 0, y: 0, w: 10, h: 10 });
    index.insert('a', { x: 500, y: 500, w: 10, h: 10 });
    expect(index.query({ x: 0, y: 0, w: 20, h: 20 })).toEqual([]);
    expect(index.query({ x: 500, y: 500, w: 1, h: 1 })).toEqual(['a']);
    index.remove('a');
    index.remove('missing');
    expect(index.size).toBe(0);
    index.insert('b', { x: 0, y: 0, w: 1, h: 1 });
    index.clear();
    expect(index.size).toBe(0);
  });
});

describe('Scene', () => {
  it('adds, gets, lists in order and rejects duplicate ids', () => {
    const scene = new Scene();
    scene.add(
      freehand('a', [
        [0, 0],
        [10, 10],
      ]),
    );
    scene.add(shape('b', 'rect', { x: 0, y: 0, w: 5, h: 5 }));
    expect(scene.list().map((i) => i.id)).toEqual(['a', 'b']);
    expect(scene.has('a')).toBe(true);
    expect(scene.get('b')?.kind).toBe('shape');
    expect(scene.size).toBe(2);
    expect(() => {
      scene.add(freehand('a', [[0, 0]]));
    }).toThrow('Duplicate');
  });

  it('inserts at a position and reports the position on removal', () => {
    const scene = new Scene();
    scene.add(freehand('a', [[0, 0]]));
    scene.add(freehand('c', [[0, 0]]));
    scene.add(freehand('b', [[0, 0]]), 1);
    expect(scene.list().map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(scene.remove('b')).toBe(1);
    expect(scene.remove('b')).toBe(-1);
  });

  it('queries per anchor, back to front, and tracks replaced geometry', () => {
    const scene = new Scene();
    scene.add(
      freehand('p', [
        [10, 10],
        [20, 20],
      ]),
    );
    scene.add(
      freehand(
        'q',
        [
          [10, 10],
          [20, 20],
        ],
        '#box',
      ),
    );
    scene.add(shape('s', 'rect', { x: 15, y: 15, w: 10, h: 10 }));
    expect(scene.anchorKeys().sort()).toEqual(['box:#box', 'page']);
    expect(scene.query('page', { x: 0, y: 0, w: 30, h: 30 }).map((i) => i.id)).toEqual(['p', 's']);
    expect(scene.query('box:#box', { x: 0, y: 0, w: 30, h: 30 }).map((i) => i.id)).toEqual(['q']);
    expect(scene.query('nope', { x: 0, y: 0, w: 30, h: 30 })).toEqual([]);
    scene.replace(shape('s', 'rect', { x: 500, y: 500, w: 10, h: 10 }));
    expect(scene.query('page', { x: 0, y: 0, w: 30, h: 30 }).map((i) => i.id)).toEqual(['p']);
    expect(scene.query('page', { x: 495, y: 495, w: 20, h: 20 }).map((i) => i.id)).toEqual(['s']);
    expect(() => {
      scene.replace(shape('zzz', 'rect', { x: 0, y: 0, w: 1, h: 1 }));
    }).toThrow('Unknown');
  });

  it('clears everything and returns what was there', () => {
    const scene = new Scene();
    scene.add(freehand('a', [[0, 0]]));
    expect(scene.clear().map((i) => i.id)).toEqual(['a']);
    expect(scene.size).toBe(0);
    expect(scene.anchorKeys()).toEqual([]);
  });

  it('pads bounds by the line width and glow, and outlines items', () => {
    expect(itemBounds(shape('s', 'rect', { x: 10, y: 10, w: 10, h: 10 }))).toEqual({
      x: 7,
      y: 7,
      w: 16,
      h: 16,
    });
    expect(itemBounds(freehand('f', []))).toEqual({ x: 0, y: 0, w: 0, h: 0 });
    const scene = new Scene();
    expect(scene.outline(freehand('f', [[1, 2]]))).toEqual([[1, 2]]);
    expect(scene.outline(shape('s', 'rect', { x: 0, y: 0, w: 1, h: 1 }))).toHaveLength(4);
  });

  it('indexes 2000 items and queries a small area quickly', () => {
    const scene = new Scene();
    for (let i = 0; i < 2000; i++) {
      const x = (i % 50) * 120;
      const y = Math.floor(i / 50) * 120;
      scene.add(
        freehand(`f${String(i)}`, [
          [x, y],
          [x + 50, y + 50],
        ]),
      );
    }
    const start = performance.now();
    for (let i = 0; i < 100; i++) scene.query('page', { x: 600, y: 600, w: 30, h: 30 });
    const perQuery = (performance.now() - start) / 100;
    expect(scene.query('page', { x: 600, y: 600, w: 30, h: 30 }).length).toBeLessThan(5);
    expect(perQuery).toBeLessThan(2);
  });
});
