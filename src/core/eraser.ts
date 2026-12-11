/*
 * Filename: src/core/eraser.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { distanceToPolyline, inflateRect } from './geometry';
import { itemPolyline } from './shapes';
import type { Scene } from './scene';
import type { Item, Point } from './types';

/**
 * The topmost item of the frame `key` that the eraser at `point` (in that frame) touches, or
 * undefined. An item is touched when the point is within `radius` plus half its line width of
 * its outline.
 */
export function findErasable(
  scene: Scene,
  key: string,
  point: Point,
  radius: number,
): Item | undefined {
  const area = inflateRect({ x: point[0], y: point[1], w: 0, h: 0 }, radius);
  const candidates = scene.query(key, area);
  for (let i = candidates.length - 1; i >= 0; i--) {
    const item = candidates[i];
    if (!item) continue;
    const { points, closed } = itemPolyline(item);
    if (distanceToPolyline(point, points, closed) <= radius + item.style.width / 2) return item;
  }
  return undefined;
}
