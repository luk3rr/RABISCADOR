/*
 * Filename: tests/unit/repository.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { beforeEach, describe, expect, it } from 'vitest';
import type { Item } from '../../src/core/types';
import { PageRepository, type StorageArea } from '../../src/storage/repository';

class FakeArea implements StorageArea {
  data: Record<string, unknown> = {};
  failOn: ((items: Record<string, unknown>) => boolean) | null = null;
  get(keys: string | string[]): Promise<Record<string, unknown>> {
    const list = Array.isArray(keys) ? keys : [keys];
    return Promise.resolve(
      Object.fromEntries(list.filter((k) => k in this.data).map((k) => [k, this.data[k]])),
    );
  }
  set(items: Record<string, unknown>): Promise<void> {
    if (this.failOn?.(items)) return Promise.reject(new Error('quota exceeded'));
    Object.assign(this.data, structuredClone(items));
    return Promise.resolve();
  }
  remove(keys: string | string[]): Promise<void> {
    for (const k of Array.isArray(keys) ? keys : [keys]) Reflect.deleteProperty(this.data, k);
    return Promise.resolve();
  }
}

const stroke = (id: string, points = 5, extra: Partial<Item> = {}): Item =>
  ({
    id,
    kind: 'freehand',
    anchor: { kind: 'page' },
    style: { color: '#000000', width: 3, alpha: 1, glow: 0 },
    points: Array.from({ length: points }, (_, i) => [i, i]),
    ...extra,
  }) as Item;

let area: FakeArea;
let repo: PageRepository;

beforeEach(() => {
  area = new FakeArea();
  repo = new PageRepository(area, () => 1000);
});

describe('PageRepository (FR-13, FR-14, NFR-12)', () => {
  it('saves and loads the permanent items of a page', async () => {
    expect(
      await repo.save('https://a.test/x', [stroke('a'), stroke('t', 3, { expiresAt: 5 })]),
    ).toEqual({ ok: true });
    const loaded = await repo.load('https://a.test/x');
    expect(loaded?.items.map((i) => i.id)).toEqual(['a']);
    const index = await repo.index();
    expect(index.pages['https://a.test/x']?.bytes).toBe(loaded?.bytes);
    expect(index.totalBytes).toBe(loaded?.bytes);
  });

  it('returns null for a page with nothing saved or with unreadable data', async () => {
    expect(await repo.load('https://nothing.test/')).toBeNull();
    area.data['page:https://bad.test/'] = { v: 99 };
    expect(await repo.load('https://bad.test/')).toBeNull();
  });

  it('does not double count a page that is saved again', async () => {
    await repo.save('k', [stroke('a', 50)]);
    const first = (await repo.index()).totalBytes;
    await repo.save('k', [stroke('a', 50)]);
    expect((await repo.index()).totalBytes).toBe(first);
  });

  it('refuses a save over the limit and leaves the old data alone', async () => {
    const small = new PageRepository(area, () => 1, 1500);
    expect(await small.save('k', [stroke('a', 10)])).toEqual({ ok: true });
    const before = structuredClone(area.data);
    expect(await small.save('other', [stroke('big', 500)])).toEqual({
      ok: false,
      reason: 'quota',
    });
    expect(area.data).toEqual(before);
  });

  it('puts the old page back when the index cannot be written', async () => {
    await repo.save('k', [stroke('old')]);
    const before = structuredClone(area.data);
    area.failOn = (items) => 'pageIndex' in items;
    expect(await repo.save('k', [stroke('new', 40)])).toEqual({ ok: false, reason: 'error' });
    expect(area.data).toEqual(before);
  });

  it('removes the page record when the first save of a page fails on the index', async () => {
    area.failOn = (items) => 'pageIndex' in items;
    expect((await repo.save('fresh', [stroke('a')])).ok).toBe(false);
    expect(area.data['page:fresh']).toBeUndefined();
  });

  it('reports an error when the page cannot be written', async () => {
    area.failOn = () => true;
    expect(await repo.save('k', [stroke('a')])).toEqual({ ok: false, reason: 'error' });
  });

  it('forgets a page when it is saved empty, or on request', async () => {
    await repo.save('k', [stroke('a')]);
    await repo.save('k', []);
    expect(await repo.load('k')).toBeNull();
    expect((await repo.index()).totalBytes).toBe(0);
    await repo.save('k', [stroke('a')]);
    await repo.forget('k');
    expect(await repo.load('k')).toBeNull();
    await repo.forget('never-saved'); // no-op
  });

  it('forgets every page but keeps other stored values such as the settings', async () => {
    await repo.save('a', [stroke('1')]);
    await repo.save('b', [stroke('2')]);
    area.data['settings'] = { v: 1 };
    await repo.forgetAll();
    expect(Object.keys(area.data)).toEqual(['settings']);
  });

  it('treats a damaged index as empty', async () => {
    area.data['pageIndex'] = 'garbage';
    expect((await repo.index()).totalBytes).toBe(0);
    area.data['pageIndex'] = { v: 2, totalBytes: 1, pages: {} };
    expect((await repo.index()).pages).toEqual({});
  });
});
