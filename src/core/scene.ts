/*
 * Filename: src/core/scene.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { boundsOfPoints, inflateRect } from './geometry';
import { shapeVertices } from './shapes';
import { SpatialIndex } from './spatial';
import { anchorKey, type Item, type Rect } from './types';

/** The box that contains an item, grown by half its line width plus the glow. */
export function itemBounds(item: Item): Rect {
  const pad = item.style.width / 2 + item.style.glow + 1;
  if (item.kind === 'shape') return inflateRect(item.box, pad);
  return boundsOfPoints(item.points, pad) ?? { x: 0, y: 0, w: 0, h: 0 };
}

/**
 * The drawing: an ordered list of items (back to front) with one spatial index per anchor, so a
 * query in the coordinates of one reference frame only meets the items stored in that frame.
 */
export class Scene {
  private items: Item[] = [];
  private readonly byId = new Map<string, Item>();
  private readonly indexes = new Map<string, SpatialIndex>();

  get size(): number {
    return this.items.length;
  }

  list(): readonly Item[] {
    return this.items;
  }

  get(id: string): Item | undefined {
    return this.byId.get(id);
  }

  has(id: string): boolean {
    return this.byId.has(id);
  }

  /** Adds an item on top, or at `position` when given (used to restore on undo). */
  add(item: Item, position?: number): void {
    if (this.byId.has(item.id)) throw new Error(`Duplicate item id: ${item.id}`);
    if (position === undefined || position >= this.items.length) this.items.push(item);
    else this.items.splice(Math.max(0, position), 0, item);
    this.byId.set(item.id, item);
    this.indexOf(item).insert(item.id, itemBounds(item));
  }

  /** Removes an item and returns its former position, or -1 when it was not there. */
  remove(id: string): number {
    const item = this.byId.get(id);
    if (!item) return -1;
    const position = this.items.indexOf(item);
    this.items.splice(position, 1);
    this.byId.delete(id);
    this.indexOf(item).remove(id);
    return position;
  }

  /** Replaces an item by another with the same id, keeping its position. */
  replace(next: Item): void {
    const current = this.byId.get(next.id);
    if (!current) throw new Error(`Unknown item id: ${next.id}`);
    this.indexOf(current).remove(current.id);
    this.items[this.items.indexOf(current)] = next;
    this.byId.set(next.id, next);
    this.indexOf(next).insert(next.id, itemBounds(next));
  }

  clear(): Item[] {
    const removed = this.items;
    this.items = [];
    this.byId.clear();
    this.indexes.clear();
    return removed;
  }

  anchorKeys(): string[] {
    return [...this.indexes.entries()].filter(([, index]) => index.size > 0).map(([key]) => key);
  }

  /** Items stored in the frame `key` whose box touches `area` (given in that frame), back to front. */
  query(key: string, area: Rect): Item[] {
    const index = this.indexes.get(key);
    if (!index) return [];
    const ids = new Set(index.query(area));
    return this.items.filter((item) => ids.has(item.id));
  }

  /** Vertices that outline a shape item; convenience for hit tests. */
  outline(item: Item): readonly (readonly [number, number])[] {
    return item.kind === 'freehand' ? item.points : shapeVertices(item.shape, item.box);
  }

  private indexOf(item: Item): SpatialIndex {
    const key = anchorKey(item.anchor);
    let index = this.indexes.get(key);
    if (!index) {
      index = new SpatialIndex();
      this.indexes.set(key, index);
    }
    return index;
  }
}
