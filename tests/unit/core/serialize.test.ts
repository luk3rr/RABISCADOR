/*
 * Filename: tests/unit/core/serialize.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { describe, expect, it } from 'vitest';
import {
  EMPTY_INDEX,
  byteSize,
  parsePage,
  planForget,
  planSave,
  serializePage,
  withoutExpired,
} from '../../../src/core/serialize';
import { freehand, shape } from './helpers';

describe('serializePage / parsePage', () => {
  it('round-trips permanent items and drops temporary ones', () => {
    const permanent = [
      freehand('a', [
        [1, 2],
        [3, 4],
      ]),
      shape('b', 'ellipse', { x: 1, y: 2, w: 3, h: 4 }),
    ];
    const temporary = shape('t', 'rect', { x: 0, y: 0, w: 1, h: 1 }, { expiresAt: 99 });
    const page = serializePage([...permanent, temporary], 1234);
    expect(page.items).toHaveLength(2);
    expect(page.updatedAt).toBe(1234);
    expect(page.bytes).toBe(byteSize(permanent));
    const back = parsePage(JSON.parse(JSON.stringify(page)));
    expect(back?.items).toEqual(permanent);
  });

  it('keeps box anchors', () => {
    const item = freehand('a', [[0, 0]], '#scroller');
    expect(parsePage(serializePage([item], 1))?.items[0]?.anchor).toEqual({
      kind: 'box',
      selector: '#scroller',
    });
  });

  it('returns null for unreadable or newer data and an empty page for a missing item list', () => {
    expect(parsePage(null)).toBeNull();
    expect(parsePage({ v: 2, items: [] })).toBeNull();
    expect(parsePage({ v: 0 })).toBeNull();
    expect(parsePage({ items: [] })).toBeNull();
    expect(parsePage({ v: 1 })?.items).toEqual([]);
    expect(parsePage({ v: 1, items: [], updatedAt: 'x', bytes: 'y' })).toMatchObject({
      updatedAt: 0,
      bytes: 0,
    });
  });

  it('drops invalid items one by one and keeps the valid ones', () => {
    const good = freehand('g', [[1, 1]]);
    const style = { color: '#000000', width: 1, alpha: 1, glow: 0 };
    const page = parsePage({
      v: 1,
      items: [
        good,
        null,
        { id: 1 },
        { id: 'x', kind: 'freehand', points: [[1]], style, anchor: { kind: 'page' } },
        { id: 'y', kind: 'freehand', points: 'no', style, anchor: { kind: 'page' } },
        {
          id: 'z',
          kind: 'freehand',
          points: [[1, 2]],
          style: { color: 3 },
          anchor: { kind: 'page' },
        },
        { id: 'w', kind: 'freehand', points: [[1, 2]], style, anchor: { kind: 'nope' } },
        { id: 'v', kind: 'freehand', points: [[1, 'a']], style, anchor: { kind: 'page' } },
        {
          id: 's1',
          kind: 'shape',
          shape: 'star',
          box: { x: 0, y: 0, w: 1, h: 1 },
          style,
          anchor: { kind: 'page' },
        },
        {
          id: 's2',
          kind: 'shape',
          shape: 'rect',
          box: { x: 0, y: 0, w: -1, h: 1 },
          style,
          anchor: { kind: 'page' },
        },
        { id: 's3', kind: 'shape', shape: 'rect', box: 5, style, anchor: { kind: 'page' } },
        { id: 'k', kind: 'blob', style, anchor: { kind: 'page' } },
        { id: 'b', kind: 'freehand', points: [[0, 0]], style, anchor: { kind: 'box' } },
      ],
    });
    expect(page?.items.map((i) => i.id)).toEqual(['g']);
  });
});

describe('storage planning', () => {
  it('accepts a page within the limit and counts its bytes once when rewritten', () => {
    const first = planSave(EMPTY_INDEX, 'https://a/', 100, 1, 1000);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.index.totalBytes).toBe(100);
    const again = planSave(first.index, 'https://a/', 150, 2, 1000);
    expect(again.ok && again.index.totalBytes).toBe(150);
    const other = planSave(first.index, 'https://b/', 400, 3, 1000);
    expect(other.ok && other.index.totalBytes).toBe(500);
  });

  it('refuses when the total would pass the limit and leaves the index alone', () => {
    const first = planSave(EMPTY_INDEX, 'https://a/', 900, 1, 1000);
    if (!first.ok) throw new Error('unexpected');
    expect(planSave(first.index, 'https://b/', 101, 2, 1000)).toEqual({
      ok: false,
      reason: 'quota',
    });
    expect(planSave(first.index, 'https://a/', 1001, 2, 1000)).toEqual({
      ok: false,
      reason: 'quota',
    });
    expect(first.index.totalBytes).toBe(900);
  });

  it('forgets a page and its bytes, and ignores unknown pages', () => {
    const first = planSave(EMPTY_INDEX, 'https://a/', 100, 1);
    if (!first.ok) throw new Error('unexpected');
    const after = planForget(first.index, 'https://a/');
    expect(after.totalBytes).toBe(0);
    expect(after.pages).toEqual({});
    expect(planForget(after, 'https://zzz/')).toBe(after);
  });

  it('drops expired items', () => {
    const items = [
      shape('a', 'rect', { x: 0, y: 0, w: 1, h: 1 }, { expiresAt: 10 }),
      freehand('b', [[0, 0]]),
    ];
    expect(withoutExpired(items, 11).map((i) => i.id)).toEqual(['b']);
    expect(withoutExpired(items, 5)).toHaveLength(2);
  });
});
