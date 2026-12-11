/*
 * Filename: src/core/selection.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { inflateRect, pointInRect, resizeBox, translateRect, type Handle } from './geometry';
import type { Point, ShapeItem } from './types';

/** The topmost shape (last in `items`) whose box, grown by `tolerance`, contains `p`. */
export function pickShape(
  items: readonly ShapeItem[],
  p: Point,
  tolerance: number,
): ShapeItem | null {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (item && pointInRect(inflateRect(item.box, tolerance), p)) return item;
  }
  return null;
}

/** The shape moved by (dx, dy). */
export function moveShape(item: ShapeItem, dx: number, dy: number): ShapeItem {
  return { ...item, box: translateRect(item.box, dx, dy) };
}

/** The shape with `handle` dragged to `to`; `keepRatio` holds the proportions (Shift). */
export function resizeShape(
  item: ShapeItem,
  handle: Handle,
  to: Point,
  keepRatio: boolean,
): ShapeItem {
  return { ...item, box: resizeBox(item.box, handle, to, { keepRatio }) };
}
