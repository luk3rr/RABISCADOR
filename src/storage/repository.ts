/*
 * Filename: src/storage/repository.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import {
  EMPTY_INDEX,
  STORAGE_LIMIT_BYTES,
  parsePage,
  planForget,
  planSave,
  serializePage,
  type PageData,
  type PageIndex,
} from '../core/serialize';
import type { Item } from '../core/types';

const PAGE_PREFIX = 'page:';
const INDEX_KEY = 'pageIndex';

/** The part of `browser.storage.local` the repository uses; a fake in tests. */
export interface StorageArea {
  get(keys: string | string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
}

export type SaveResult =
  { readonly ok: true } | { readonly ok: false; readonly reason: 'quota' | 'error' };

function readIndex(raw: unknown): PageIndex {
  if (typeof raw !== 'object' || raw === null) return EMPTY_INDEX;
  const value = raw as Partial<PageIndex>;
  if (value.v !== 1 || typeof value.totalBytes !== 'number' || typeof value.pages !== 'object') {
    return EMPTY_INDEX;
  }
  return value as PageIndex;
}

/**
 * Saved drawings, one record per page plus an index with the sizes (NFR-12). A save writes the
 * page first and the index second, and undoes the page if the index cannot be written, so the
 * data already saved is never corrupted. Everything stays in `storage.local` (NFR-3).
 */
export class PageRepository {
  constructor(
    private readonly area: StorageArea,
    private readonly now: () => number = () => Date.now(),
    private readonly limit = STORAGE_LIMIT_BYTES,
  ) {}

  async index(): Promise<PageIndex> {
    const stored = await this.area.get(INDEX_KEY);
    return readIndex(stored[INDEX_KEY]);
  }

  /** The saved drawings of a page, or null when there are none (or the data is unreadable). */
  async load(key: string): Promise<PageData | null> {
    const stored = await this.area.get(PAGE_PREFIX + key);
    return parsePage(stored[PAGE_PREFIX + key]);
  }

  /** Saves the permanent items of a page; an empty page is forgotten instead. */
  async save(key: string, items: readonly Item[]): Promise<SaveResult> {
    const data = serializePage(items, this.now());
    if (data.items.length === 0) {
      await this.forget(key);
      return { ok: true };
    }
    try {
      const index = await this.index();
      const plan = planSave(index, key, data.bytes, data.updatedAt, this.limit);
      if (!plan.ok) return { ok: false, reason: 'quota' };
      const previous = (await this.area.get(PAGE_PREFIX + key))[PAGE_PREFIX + key];
      await this.area.set({ [PAGE_PREFIX + key]: data });
      try {
        await this.area.set({ [INDEX_KEY]: plan.index });
      } catch (error) {
        // Put the old page back so the index and the data keep agreeing.
        if (previous === undefined) await this.area.remove(PAGE_PREFIX + key);
        else await this.area.set({ [PAGE_PREFIX + key]: previous });
        throw error;
      }
      return { ok: true };
    } catch {
      return { ok: false, reason: 'error' };
    }
  }

  /** Forgets one page (FR-14). */
  async forget(key: string): Promise<void> {
    const index = await this.index();
    await this.area.remove(PAGE_PREFIX + key);
    const next = planForget(index, key);
    if (next !== index) await this.area.set({ [INDEX_KEY]: next });
  }

  /** Forgets every saved page; the settings are not touched. */
  async forgetAll(): Promise<void> {
    const index = await this.index();
    await this.area.remove([...Object.keys(index.pages).map((k) => PAGE_PREFIX + k), INDEX_KEY]);
  }
}
