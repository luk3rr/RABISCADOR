/*
 * Filename: src/core/types.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/** Shared types of the drawing model (see design.md § 2.6). Pure data, no DOM. */

export type Point = readonly [number, number];

/** An axis-aligned box. `w` and `h` are never negative. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export type ShapeKind = 'rect' | 'ellipse' | 'triangle';

export type Tool = 'pen' | 'highlighter' | ShapeKind | 'eraser' | 'select';

/** The reference frame a stroke is stored in: the page, or a scrollable box found by selector. */
export type Anchor =
  { readonly kind: 'page' } | { readonly kind: 'box'; readonly selector: string };

export interface Style {
  readonly color: string;
  readonly width: number;
  /** Opacity from 0 to 1. */
  readonly alpha: number;
  /** Glow blur radius in CSS pixels; 0 means no glow. */
  readonly glow: number;
}

interface BaseItem {
  readonly id: string;
  readonly anchor: Anchor;
  readonly style: Style;
  /** Epoch milliseconds when a temporary item disappears; absent for permanent items. */
  readonly expiresAt?: number;
}

export interface FreehandItem extends BaseItem {
  readonly kind: 'freehand';
  readonly points: readonly Point[];
}

export interface ShapeItem extends BaseItem {
  readonly kind: 'shape';
  readonly shape: ShapeKind;
  readonly box: Rect;
}

export type Item = FreehandItem | ShapeItem;

/** Stable string for an anchor, used to group items and index them per reference frame. */
export function anchorKey(anchor: Anchor): string {
  return anchor.kind === 'page' ? 'page' : `box:${anchor.selector}`;
}

/** The inverse of {@link anchorKey}. */
export function anchorFromKey(key: string): Anchor {
  return key.startsWith('box:') ? { kind: 'box', selector: key.slice(4) } : { kind: 'page' };
}
