/*
 * Filename: src/core/spatial.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import type { Rect } from './types';

/**
 * A uniform grid over the plane that finds items whose boxes touch a query box without scanning
 * every item. Cells are keyed by integer coordinates; an item is listed in every cell it covers.
 */
export class SpatialIndex {
  private readonly cells = new Map<string, Set<string>>();
  private readonly boxes = new Map<string, Rect>();

  constructor(private readonly cellSize = 256) {}

  get size(): number {
    return this.boxes.size;
  }

  insert(id: string, box: Rect): void {
    this.remove(id);
    this.boxes.set(id, box);
    for (const key of this.keysOf(box)) {
      let cell = this.cells.get(key);
      if (!cell) {
        cell = new Set();
        this.cells.set(key, cell);
      }
      cell.add(id);
    }
  }

  remove(id: string): void {
    const box = this.boxes.get(id);
    if (!box) return;
    for (const key of this.keysOf(box)) {
      const cell = this.cells.get(key);
      if (!cell) continue;
      cell.delete(id);
      if (cell.size === 0) this.cells.delete(key);
    }
    this.boxes.delete(id);
  }

  clear(): void {
    this.cells.clear();
    this.boxes.clear();
  }

  /** Ids of the items whose box intersects `area`, in no particular order. */
  query(area: Rect): string[] {
    const found = new Set<string>();
    for (const key of this.keysOf(area)) {
      for (const id of this.cells.get(key) ?? []) {
        const box = this.boxes.get(id);
        if (
          box &&
          box.x <= area.x + area.w &&
          area.x <= box.x + box.w &&
          box.y <= area.y + area.h &&
          area.y <= box.y + box.h
        ) {
          found.add(id);
        }
      }
    }
    return [...found];
  }

  private keysOf(box: Rect): string[] {
    const keys: string[] = [];
    const x0 = Math.floor(box.x / this.cellSize);
    const x1 = Math.floor((box.x + box.w) / this.cellSize);
    const y0 = Math.floor(box.y / this.cellSize);
    const y1 = Math.floor((box.y + box.h) / this.cellSize);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) keys.push(`${String(cx)},${String(cy)}`);
    }
    return keys;
  }
}
