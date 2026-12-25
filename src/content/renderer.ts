/*
 * Filename: src/content/renderer.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { forceStyle } from './force-style';
import { fadeFactor, isExpired } from '../core/fade';
import type { Scene } from '../core/scene';
import { anchorFromKey, anchorKey, type Item, type Point, type Rect } from '../core/types';
import { frameOf, type Frame } from './anchor';
import { canPaintIncrementally, drawFreehandTail, drawItem } from './draw';
import { canvasSizeFor, sameMetrics, type ViewportMetrics } from '../core/viewport';

const Z_INDEX = '2147483646';

function makeCanvas(doc: Document): HTMLCanvasElement {
  const canvas = doc.createElement('canvas');
  forceStyle(canvas, {
    display: 'block',
    visibility: 'visible',
    position: 'fixed',
    left: '0',
    top: '0',
    // The size in px is set by `resize()` from the same numbers as the buffer (never 100vw/100vh).
    width: '0',
    height: '0',
    'pointer-events': 'none',
    'z-index': Z_INDEX,
  });
  return canvas;
}

/**
 * Paints the scene on two stacked canvases: a "fixed" one with the committed items (redrawn on
 * scroll, resize and scene changes, only for what is in view) and a "live" one with the stroke in
 * progress and the selection, so a moving pen never repaints the committed drawing (ADR-3).
 */
export class Renderer {
  readonly fixed: HTMLCanvasElement;
  readonly live: HTMLCanvasElement;
  private fixedPending = false;
  private livePending = false;
  private ratio = 1;
  private metrics: ViewportMetrics | null = null;
  /** The stroke painted on the live layer so far, and how many of its points are already there. */
  private liveDraftPoints: readonly Point[] | null = null;
  private liveDrawn = 0;
  private liveOrigin = '';
  /** The overlay drew something on the live layer last time (then it must be cleared first). */
  private overlayDrew = false;
  private mounted = false;
  /** Draws extra content on the live layer, with the context already scaled to CSS pixels. */
  liveOverlay: ((ctx: CanvasRenderingContext2D, frameFor: FrameLookup) => boolean) | null = null;
  /** Items shown on the live layer in addition to the overlay (the stroke being drawn). */
  drafts: readonly Item[] = [];
  /** Called after temporary items expired and were removed from the scene. */
  onExpired: (() => void) | null = null;

  constructor(
    private readonly doc: Document,
    private readonly win: Window,
    private readonly scene: Scene,
    private readonly now: () => number = () => Date.now(),
    private readonly schedule: (callback: () => void) => void = (cb) => {
      win.requestAnimationFrame(cb);
    },
  ) {
    this.fixed = makeCanvas(doc);
    this.live = makeCanvas(doc);
  }

  mount(): void {
    if (this.mounted) return;
    this.mounted = true;
    this.doc.documentElement.append(this.fixed, this.live);
    this.resize();
  }

  /** Hides the canvases (or only the live one) while a screenshot is taken. */
  setHidden(hidden: { readonly fixed: boolean; readonly live: boolean }): void {
    forceStyle(this.fixed, { visibility: hidden.fixed ? 'hidden' : 'visible' });
    forceStyle(this.live, { visibility: hidden.live ? 'hidden' : 'visible' });
  }

  /**
   * Paints every item in page coordinates onto `ctx` (a canvas covering the whole document, at
   * `ratio` device pixels per CSS pixel, starting `top` CSS pixels down), for full-page shots.
   */
  paintPage(ctx: CanvasRenderingContext2D, ratio: number, top = 0): void {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const sx = this.win.scrollX;
    const sy = this.win.scrollY - top;
    for (const key of this.scene.anchorKeys()) {
      const frame = this.frameLookup(anchorFromKey(key));
      if (!frame) continue;
      const pageFrame: Frame = {
        origin: [frame.origin[0] + sx, frame.origin[1] + sy],
        clip: frame.clip && { ...frame.clip, x: frame.clip.x + sx, y: frame.clip.y + sy },
      };
      for (const item of this.scene.list()) {
        if (anchorKey(item.anchor) !== key) continue;
        if (item.expiresAt !== undefined && isExpired(this.now(), item.expiresAt)) continue;
        drawItem(ctx, item, pageFrame, 1, ratio);
      }
    }
  }

  unmount(): void {
    this.mounted = false;
    this.fixed.remove();
    this.live.remove();
  }

  /** Sizes both canvases to the visible area, in CSS pixels and in device pixels. */
  resize(): void {
    const metrics = this.currentMetrics();
    const size = canvasSizeFor(metrics);
    this.metrics = metrics;
    this.ratio = metrics.ratio > 0 ? metrics.ratio : 1;
    for (const canvas of [this.fixed, this.live]) {
      forceStyle(canvas, {
        width: `${String(size.cssWidth)}px`,
        height: `${String(size.cssHeight)}px`,
      });
      canvas.width = size.bufferWidth;
      canvas.height = size.bufferHeight;
    }
    this.liveDraftPoints = null; // the buffers were cleared: paint the live layer whole
    this.invalidate();
    this.invalidateLive();
  }

  /**
   * Adds a just-committed permanent item to the committed layer by painting only that item,
   * instead of repainting everything (which grows with the drawing). Falls back to a full repaint
   * when one is already due or the item cannot be placed.
   */
  paintCommitted(item: Item): void {
    const ctx = this.fixed.getContext('2d');
    const frame = this.frameLookup(item.anchor);
    if (this.fixedPending || !ctx || !frame || item.expiresAt !== undefined) {
      this.invalidate();
      return;
    }
    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    drawItem(ctx, item, frame, 1, this.ratio);
  }

  /**
   * Resizes only when the visible area changed. Called on scroll and visual viewport events: on
   * Firefox for Android the toolbar slides away while scrolling and `innerHeight` grows without
   * always firing a window `resize`.
   */
  sync(): void {
    if (!sameMetrics(this.metrics, this.currentMetrics())) this.resize();
  }

  private currentMetrics(): ViewportMetrics {
    return {
      width: this.win.innerWidth,
      height: this.win.innerHeight,
      ratio: this.win.devicePixelRatio || 1,
    };
  }

  invalidate(): void {
    if (this.fixedPending) return;
    this.fixedPending = true;
    this.schedule(() => {
      this.fixedPending = false;
      this.paintFixed();
    });
  }

  invalidateLive(): void {
    if (this.livePending) return;
    this.livePending = true;
    this.schedule(() => {
      this.livePending = false;
      this.paintLive();
    });
  }

  /** Visible area of a frame in that frame's own coordinates. */
  private viewIn(frame: Frame): Rect {
    return {
      x: -frame.origin[0],
      y: -frame.origin[1],
      w: this.win.innerWidth,
      h: this.win.innerHeight,
    };
  }

  private frameLookup: FrameLookup = (anchor) => frameOf(this.win, this.doc, anchor);

  private paintFixed(): void {
    const ctx = this.fixed.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.fixed.width, this.fixed.height);
    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    const now = this.now();
    let animate = false;
    let expired = false;
    for (const key of this.scene.anchorKeys()) {
      const frame = this.frameLookup(anchorFromKey(key));
      if (!frame) continue;
      for (const item of this.scene.query(key, this.viewIn(frame))) {
        if (item.expiresAt !== undefined) {
          if (isExpired(now, item.expiresAt)) {
            this.scene.remove(item.id);
            expired = true;
            continue;
          }
          animate = true;
        }
        const factor = item.expiresAt === undefined ? 1 : fadeFactor(now, item.expiresAt);
        drawItem(ctx, item, frame, factor, this.ratio);
      }
    }
    if (animate) this.invalidate();
    if (expired) this.onExpired?.();
  }

  private paintLive(): void {
    const ctx = this.live.getContext('2d');
    if (!ctx) return;
    const draft = this.drafts.length === 1 ? this.drafts[0] : undefined;
    const frame = draft ? this.frameLookup(draft.anchor) : null;
    const origin = frame ? frame.origin.join(',') : '';
    // A freehand stroke in progress grows by a few points per frame: paint just the new ones
    // (when nothing else is on the layer and the page did not move under it).
    if (
      draft &&
      frame &&
      canPaintIncrementally(draft) &&
      draft.points === this.liveDraftPoints &&
      draft.points.length >= this.liveDrawn &&
      this.liveDrawn > 0 &&
      origin === this.liveOrigin &&
      !this.overlayDrew
    ) {
      ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
      drawFreehandTail(ctx, draft, frame, this.liveDrawn - 1);
      this.liveDrawn = draft.points.length;
      return;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.live.width, this.live.height);
    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    for (const item of this.drafts) {
      const itemFrame = this.frameLookup(item.anchor);
      if (itemFrame) drawItem(ctx, item, itemFrame, 1, this.ratio);
    }
    this.overlayDrew = this.liveOverlay?.(ctx, this.frameLookup) === true;
    this.liveDraftPoints = draft?.kind === 'freehand' ? draft.points : null;
    this.liveDrawn = draft?.kind === 'freehand' ? draft.points.length : 0;
    this.liveOrigin = origin;
  }
}

export type FrameLookup = (anchor: Item['anchor']) => Frame | null;
