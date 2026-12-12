/*
 * Filename: src/core/viewport.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/** The visible area the page reports (`innerWidth`, `innerHeight`) and the device pixel ratio. */
export interface ViewportMetrics {
  readonly width: number;
  readonly height: number;
  readonly ratio: number;
}

/** How big an overlay canvas must be: its CSS box and its pixel buffer. */
export interface CanvasSize {
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly bufferWidth: number;
  readonly bufferHeight: number;
}

/**
 * The size of a canvas that covers the visible area one to one. The CSS box is the viewport in CSS
 * pixels (never `100vw`/`100vh`: on Firefox for Android `100vh` is the viewport with the toolbar
 * hidden while `innerHeight` is the visible one, so the canvas was stretched and the ink landed
 * lower than the pen). The buffer is that box times the pixel ratio, so one canvas pixel is one
 * device pixel and the pointer's `clientX/clientY` are drawn at the same spot.
 */
export function canvasSizeFor(metrics: ViewportMetrics): CanvasSize {
  const ratio = metrics.ratio > 0 ? metrics.ratio : 1;
  const cssWidth = Math.max(1, metrics.width);
  const cssHeight = Math.max(1, metrics.height);
  return {
    cssWidth,
    cssHeight,
    bufferWidth: Math.round(cssWidth * ratio),
    bufferHeight: Math.round(cssHeight * ratio),
  };
}

/** True when two metrics call for the same canvas, so a resize can be skipped. */
export function sameMetrics(a: ViewportMetrics | null, b: ViewportMetrics): boolean {
  return a !== null && a.width === b.width && a.height === b.height && a.ratio === b.ratio;
}
