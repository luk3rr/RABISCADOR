/*
 * Filename: src/core/shapes.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import type { Item, Point, Rect, ShapeKind } from './types';

const ELLIPSE_SEGMENTS = 72;

/** The outline vertices of a shape that fills `box`, in order, as a closed polygon. */
export function shapeVertices(shape: ShapeKind, box: Rect): Point[] {
  const { x, y, w, h } = box;
  if (shape === 'rect') {
    return [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ];
  }
  if (shape === 'triangle') {
    return [
      [x + w / 2, y],
      [x + w, y + h],
      [x, y + h],
    ];
  }
  const cx = x + w / 2;
  const cy = y + h / 2;
  const points: Point[] = [];
  for (let i = 0; i < ELLIPSE_SEGMENTS; i++) {
    const angle = (i / ELLIPSE_SEGMENTS) * Math.PI * 2;
    points.push([cx + (w / 2) * Math.cos(angle), cy + (h / 2) * Math.sin(angle)]);
  }
  return points;
}

/** The points that stand for an item when testing proximity (the polyline or the closed outline). */
export function itemPolyline(item: Item): { points: readonly Point[]; closed: boolean } {
  if (item.kind === 'freehand') return { points: item.points, closed: false };
  return { points: shapeVertices(item.shape, item.box), closed: true };
}
