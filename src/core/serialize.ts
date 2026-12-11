/*
 * Filename: src/core/serialize.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { isExpired } from './fade';
import type { Anchor, Item, Point, Rect, ShapeKind, Style } from './types';

/** What is saved for one page (the contract in design § 2.8). */
export interface PageData {
  readonly v: 1;
  readonly updatedAt: number;
  readonly bytes: number;
  readonly items: readonly Item[];
}

/** The bookkeeping record kept next to the pages to enforce the size limit. */
export interface PageIndex {
  readonly v: 1;
  readonly totalBytes: number;
  readonly pages: Readonly<Record<string, { readonly updatedAt: number; readonly bytes: number }>>;
}

export const EMPTY_INDEX: PageIndex = { v: 1, totalBytes: 0, pages: {} };

/** Default total budget for saved drawings: about 5 MB. */
export const STORAGE_LIMIT_BYTES = 5 * 1024 * 1024;

const SHAPES: readonly ShapeKind[] = ['rect', 'ellipse', 'triangle'];

export function byteSize(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function parseStyle(raw: unknown): Style | null {
  if (!isRecord(raw)) return null;
  const { color, width, alpha, glow } = raw;
  if (typeof color !== 'string' || !finite(width) || !finite(alpha) || !finite(glow)) return null;
  return { color, width, alpha, glow };
}

function parseAnchor(raw: unknown): Anchor | null {
  if (!isRecord(raw)) return null;
  if (raw['kind'] === 'page') return { kind: 'page' };
  if (raw['kind'] === 'box' && typeof raw['selector'] === 'string') {
    return { kind: 'box', selector: raw['selector'] };
  }
  return null;
}

function parsePoints(raw: unknown): Point[] | null {
  if (!Array.isArray(raw)) return null;
  const points: Point[] = [];
  for (const entry of raw as unknown[]) {
    if (!Array.isArray(entry) || entry.length !== 2) return null;
    const [x, y] = entry as unknown[];
    if (!finite(x) || !finite(y)) return null;
    points.push([x, y]);
  }
  return points;
}

function parseBox(raw: unknown): Rect | null {
  if (!isRecord(raw)) return null;
  const { x, y, w, h } = raw;
  if (!finite(x) || !finite(y) || !finite(w) || !finite(h) || w < 0 || h < 0) return null;
  return { x, y, w, h };
}

function parseItem(raw: unknown): Item | null {
  if (!isRecord(raw) || typeof raw['id'] !== 'string') return null;
  const style = parseStyle(raw['style']);
  const anchor = parseAnchor(raw['anchor']);
  if (!style || !anchor) return null;
  const base = { id: raw['id'], anchor, style };
  if (raw['kind'] === 'freehand') {
    const points = parsePoints(raw['points']);
    return points ? { ...base, kind: 'freehand', points } : null;
  }
  if (raw['kind'] === 'shape') {
    const shape = SHAPES.find((candidate) => candidate === raw['shape']);
    const box = parseBox(raw['box']);
    return shape && box ? { ...base, kind: 'shape', shape, box } : null;
  }
  return null;
}

/**
 * Builds the record to save for a page. Temporary items are never saved. The `bytes` field holds
 * the size of the items themselves.
 */
export function serializePage(items: readonly Item[], now: number): PageData {
  const permanent = items.filter((item) => item.expiresAt === undefined);
  return { v: 1, updatedAt: now, bytes: byteSize(permanent), items: permanent };
}

/**
 * Reads a saved page. Returns null for data of a newer format (left untouched by the caller);
 * items that do not validate are dropped one by one rather than failing the whole page.
 */
export function parsePage(raw: unknown): PageData | null {
  if (!isRecord(raw)) return null;
  const version = raw['v'];
  if (typeof version !== 'number' || version > 1 || version < 1) return null;
  const rawItems = Array.isArray(raw['items']) ? (raw['items'] as unknown[]) : [];
  const items: Item[] = [];
  for (const entry of rawItems) {
    const item = parseItem(entry);
    if (item) items.push(item);
  }
  return {
    v: 1,
    updatedAt: finite(raw['updatedAt']) ? raw['updatedAt'] : 0,
    bytes: finite(raw['bytes']) ? raw['bytes'] : 0,
    items,
  };
}

export type SavePlan =
  | { readonly ok: true; readonly index: PageIndex }
  | { readonly ok: false; readonly reason: 'quota' };

/**
 * Plans saving a page of `bytes` bytes: the new index, or a refusal when the total would pass
 * `limit`. A page replaces its own earlier size, so rewriting a page never double counts.
 */
export function planSave(
  index: PageIndex,
  key: string,
  bytes: number,
  updatedAt: number,
  limit = STORAGE_LIMIT_BYTES,
): SavePlan {
  const previous = index.pages[key]?.bytes ?? 0;
  const total = index.totalBytes - previous + bytes;
  if (total > limit) return { ok: false, reason: 'quota' };
  return {
    ok: true,
    index: { v: 1, totalBytes: total, pages: { ...index.pages, [key]: { updatedAt, bytes } } },
  };
}

/** The index without the page `key`. */
export function planForget(index: PageIndex, key: string): PageIndex {
  const entry = index.pages[key];
  if (!entry) return index;
  const pages = Object.fromEntries(Object.entries(index.pages).filter(([k]) => k !== key));
  return { v: 1, totalBytes: index.totalBytes - entry.bytes, pages };
}

/** Drops temporary items that already expired (used when restoring or re-saving). */
export function withoutExpired(items: readonly Item[], now: number): Item[] {
  return items.filter((item) => !isExpired(now, item.expiresAt));
}
