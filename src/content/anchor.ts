/*
 * Filename: src/content/anchor.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import type { Anchor, Point, Rect } from '../core/types';

/** Where an anchor's content origin sits in viewport coordinates, and the box that clips it. */
export interface Frame {
  readonly origin: Point;
  /** The viewport box the anchored drawing is clipped to; null for the whole page. */
  readonly clip: Rect | null;
}

function isScrollable(win: Window, el: Element): boolean {
  const style = win.getComputedStyle(el);
  const overflow = `${style.overflowY} ${style.overflowX}`;
  return (
    /(auto|scroll)/.test(overflow) &&
    (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)
  );
}

/**
 * The nearest ancestor of `start` (crossing shadow roots) that scrolls on its own, or null when
 * the page itself scrolls. Strokes started inside such a box are anchored to it (FR-12).
 */
export function findScrollContainer(win: Window, start: Element | null): Element | null {
  let el: Element | null = start;
  while (el && el !== el.ownerDocument.body && el !== el.ownerDocument.documentElement) {
    if (isScrollable(win, el)) return el;
    const parent: Node | null = el.parentNode;
    el = parent instanceof ShadowRoot ? parent.host : (parent as Element | null);
  }
  return null;
}

/** Escapes an identifier for a CSS selector (the part of `CSS.escape` that ids need). */
export function cssEscape(value: string): string {
  return value
    .replace(/[^a-zA-Z0-9_\u00A0-\uFFFF-]/g, (char) => `\\${char}`)
    .replace(/^(-?)(\d)/, (_match, dash: string, digit: string) => `${dash}\\3${digit} `);
}

/**
 * A CSS selector that finds `el` again: its id when that is unique, otherwise a path of
 * `tag:nth-of-type()` steps from the nearest ancestor with a unique id (or from the body).
 */
export function selectorFor(win: Window, el: Element): string {
  const doc = el.ownerDocument;
  const steps: string[] = [];
  let node: Element | null = el;
  while (node && node !== doc.documentElement) {
    if (node.id && doc.querySelectorAll(`#${cssEscape(node.id)}`).length === 1) {
      steps.unshift(`#${cssEscape(node.id)}`);
      return steps.join(' > ');
    }
    if (node === doc.body) {
      steps.unshift('body');
      break;
    }
    const tag = node.tagName.toLowerCase();
    const siblings: Element[] = node.parentElement
      ? Array.from(node.parentElement.children).filter((c) => c.tagName === node?.tagName)
      : [];
    const index = siblings.indexOf(node) + 1;
    steps.unshift(siblings.length > 1 ? `${tag}:nth-of-type(${String(index)})` : tag);
    node = node.parentElement;
  }
  return steps.join(' > ');
}

export function anchorForElement(win: Window, el: Element | null): Anchor {
  return el ? { kind: 'box', selector: selectorFor(win, el) } : { kind: 'page' };
}

/** The element a box anchor points to, or null when it is gone or the selector is invalid. */
export function resolveAnchorElement(doc: Document, anchor: Anchor): Element | null {
  if (anchor.kind !== 'box') return null;
  try {
    const el = doc.querySelector(anchor.selector);
    return el?.isConnected ? el : null;
  } catch {
    return null;
  }
}

/**
 * The frame of an anchor right now, or null when a box anchor cannot be resolved (the drawing is
 * then hidden, never deleted). The page frame follows the document scroll; a box frame follows the
 * scroll of its element.
 */
export function frameOf(win: Window, doc: Document, anchor: Anchor): Frame | null {
  if (anchor.kind === 'page') {
    return { origin: [-win.scrollX, -win.scrollY], clip: null };
  }
  const el = resolveAnchorElement(doc, anchor);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  // A same-origin iframe scrolls its own document, not the element.
  const inner = el instanceof HTMLIFrameElement ? el.contentWindow : null;
  const scrollX = inner ? inner.scrollX : el.scrollLeft;
  const scrollY = inner ? inner.scrollY : el.scrollTop;
  return {
    origin: [rect.left + el.clientLeft - scrollX, rect.top + el.clientTop - scrollY],
    clip: { x: rect.left, y: rect.top, w: rect.width, h: rect.height },
  };
}

/** Converts a viewport point to the coordinates of a frame. */
export function toLocal(frame: Frame, clientX: number, clientY: number): Point {
  return [clientX - frame.origin[0], clientY - frame.origin[1]];
}
