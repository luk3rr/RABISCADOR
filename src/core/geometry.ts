/*
 * Filename: src/core/geometry.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import type { Point, Rect } from './types';

export type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export const HANDLES: readonly Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

/** The box spanned by two corner points, whatever their order. */
export function rectFromPoints(a: Point, b: Point): Rect {
  return {
    x: Math.min(a[0], b[0]),
    y: Math.min(a[1], b[1]),
    w: Math.abs(a[0] - b[0]),
    h: Math.abs(a[1] - b[1]),
  };
}

/** The smallest box containing all points, grown by `pad` on every side. Empty input gives null. */
export function boundsOfPoints(points: readonly Point[], pad = 0): Rect | null {
  let first = true;
  let minX = 0;
  let minY = 0;
  let maxX = 0;
  let maxY = 0;
  for (const [x, y] of points) {
    if (first) {
      minX = maxX = x;
      minY = maxY = y;
      first = false;
    } else {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (first) return null;
  return { x: minX - pad, y: minY - pad, w: maxX - minX + 2 * pad, h: maxY - minY + 2 * pad };
}

export function inflateRect(rect: Rect, pad: number): Rect {
  return { x: rect.x - pad, y: rect.y - pad, w: rect.w + 2 * pad, h: rect.h + 2 * pad };
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
}

export function pointInRect(rect: Rect, p: Point): boolean {
  return p[0] >= rect.x && p[0] <= rect.x + rect.w && p[1] >= rect.y && p[1] <= rect.y + rect.h;
}

export function translateRect(rect: Rect, dx: number, dy: number): Rect {
  return { x: rect.x + dx, y: rect.y + dy, w: rect.w, h: rect.h };
}

/** Distance from point `p` to the segment `a`-`b`. */
export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSquared));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Distance from `p` to a polyline (or to its only point). Infinity for an empty one. */
export function distanceToPolyline(p: Point, points: readonly Point[], closed = false): number {
  const first = points[0];
  if (first === undefined) return Infinity;
  if (points.length === 1) return Math.hypot(p[0] - first[0], p[1] - first[1]);
  let best = Infinity;
  const last = closed ? points.length : points.length - 1;
  for (let i = 0; i < last; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (a && b) best = Math.min(best, distanceToSegment(p, a, b));
  }
  return best;
}

/** Centers of the eight handles of a box, keyed by handle. */
export function handlePositions(box: Rect): Record<Handle, Point> {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const r = box.x + box.w;
  const b = box.y + box.h;
  return {
    nw: [box.x, box.y],
    n: [cx, box.y],
    ne: [r, box.y],
    e: [r, cy],
    se: [r, b],
    s: [cx, b],
    sw: [box.x, b],
    w: [box.x, cy],
  };
}

/** The handle under `p` (within `radius`), preferring the closest one; null when none. */
export function hitHandle(box: Rect, p: Point, radius: number): Handle | null {
  const positions = handlePositions(box);
  let best: Handle | null = null;
  let bestDistance = radius;
  for (const handle of HANDLES) {
    const [x, y] = positions[handle];
    const distance = Math.hypot(p[0] - x, p[1] - y);
    if (distance <= bestDistance) {
      best = handle;
      bestDistance = distance;
    }
  }
  return best;
}

/** The smallest box containing all `rects`, or null for none. */
export function unionRects(rects: readonly Rect[]): Rect | null {
  let result: Rect | null = null;
  for (const r of rects) {
    if (!result) {
      result = r;
      continue;
    }
    const x = Math.min(result.x, r.x);
    const y = Math.min(result.y, r.y);
    result = {
      x,
      y,
      w: Math.max(result.x + result.w, r.x + r.w) - x,
      h: Math.max(result.y + result.h, r.y + r.h) - y,
    };
  }
  return result;
}

/** True when `inner` lies entirely inside `outer`. */
export function rectContains(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

/** The center of a box: where the move grip of a selected shape sits. */
export function centerOf(box: Rect): Point {
  return [box.x + box.w / 2, box.y + box.h / 2];
}

/** True when `p` is within `radius` of the center of `box`. */
export function hitCenter(box: Rect, p: Point, radius: number): boolean {
  const [cx, cy] = centerOf(box);
  return Math.hypot(p[0] - cx, p[1] - cy) <= radius;
}

export interface ResizeOptions {
  /** Keep the width/height ratio of the starting box (Shift on desktop). */
  readonly keepRatio?: boolean;
  /** Smallest width and height the box may take. Defaults to 4. */
  readonly minSize?: number;
}

/**
 * Drags `handle` of `box` to the pointer position `to`. The opposite edges stay fixed and the
 * box never flips or shrinks below `minSize`: it stops at the minimum instead.
 */
export function resizeBox(box: Rect, handle: Handle, to: Point, options: ResizeOptions = {}): Rect {
  const min = options.minSize ?? 4;
  let left = box.x;
  let top = box.y;
  let right = box.x + box.w;
  let bottom = box.y + box.h;

  if (handle.includes('w')) left = Math.min(to[0], right - min);
  if (handle.includes('e')) right = Math.max(to[0], left + min);
  if (handle.includes('n')) top = Math.min(to[1], bottom - min);
  if (handle.includes('s')) bottom = Math.max(to[1], top + min);

  if (options.keepRatio && box.w > 0 && box.h > 0) {
    const ratio = box.w / box.h;
    const dragged = { width: right - left, height: bottom - top };
    let width: number;
    let height: number;
    if (handle.length === 2) {
      // Corner: the side that moved further wins; the other follows.
      const scale = Math.max(dragged.width / box.w, dragged.height / box.h);
      width = box.w * scale;
      height = box.h * scale;
    } else if (handle === 'n' || handle === 's') {
      height = dragged.height;
      width = height * ratio;
    } else {
      width = dragged.width;
      height = width / ratio;
    }
    // Both sides must reach the minimum without breaking the ratio.
    const grow = Math.max(1, min / width, min / height);
    width *= grow;
    height *= grow;
    if (handle.length === 2) {
      if (handle.includes('w')) left = right - width;
      else right = left + width;
      if (handle.includes('n')) top = bottom - height;
      else bottom = top + height;
    } else if (handle === 'n' || handle === 's') {
      const center = box.x + box.w / 2;
      left = center - width / 2;
      right = center + width / 2;
      if (handle === 'n') top = bottom - height;
      else bottom = top + height;
    } else {
      const center = box.y + box.h / 2;
      top = center - height / 2;
      bottom = center + height / 2;
      if (handle === 'w') left = right - width;
      else right = left + width;
    }
  }
  return { x: left, y: top, w: right - left, h: bottom - top };
}
