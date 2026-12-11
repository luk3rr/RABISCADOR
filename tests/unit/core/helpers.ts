/*
 * Filename: tests/unit/core/helpers.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import type { FreehandItem, Item, ShapeItem, ShapeKind, Style } from '../../../src/core/types';

export const style: Style = { color: '#112233', width: 4, alpha: 1, glow: 0 };

export function freehand(
  id: string,
  points: [number, number][],
  anchorSelector?: string,
): FreehandItem {
  return {
    id,
    kind: 'freehand',
    points,
    style,
    anchor: anchorSelector ? { kind: 'box', selector: anchorSelector } : { kind: 'page' },
  };
}

export function shape(
  id: string,
  kind: ShapeKind,
  box: { x: number; y: number; w: number; h: number },
  extra: Partial<Item> = {},
): ShapeItem {
  return {
    id,
    kind: 'shape',
    shape: kind,
    box,
    style,
    anchor: { kind: 'page' },
    ...extra,
  } as ShapeItem;
}

/** A small deterministic random generator (mulberry32) for property-style tests. */
export function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
