/*
 * Filename: src/shared/screenshot.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/** Pure helpers for screenshots: the file name and the size limits of a full-page capture. */

/** Largest side of a canvas Firefox can draw reliably, and a cap on the total pixels (memory). */
export const MAX_SIDE_PX = 16_384;
export const MAX_AREA_PX = 100_000_000;

const pad = (value: number, width = 2): string => String(value).padStart(width, '0');

/** `rabiscador-YYYY-MM-DD-HH-MM-SS.png`, in the local time of `date`. */
export function screenshotFileName(date: Date): string {
  const day = `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const time = `${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
  return `rabiscador-${day}-${time}.png`;
}

export interface CapturePlan {
  /** The page area to capture, in CSS pixels from the top-left of the document. */
  readonly rect: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  /** Device pixels per CSS pixel to capture at (lowered when the page is huge). */
  readonly scale: number;
  /** True when the page was taller than the limit and only its top part is captured. */
  readonly truncated: boolean;
}

/**
 * Plans a full-page capture of a document of `width` x `height` CSS pixels at `ratio` device
 * pixels per CSS pixel, staying inside the canvas side and memory limits. The scale drops first;
 * the height is cut only when even a scale of 1 does not fit.
 */
export function planFullPage(width: number, height: number, ratio: number): CapturePlan {
  const w = Math.max(1, Math.ceil(width));
  const h = Math.max(1, Math.ceil(height));
  const wanted = Math.max(0.25, ratio);
  const fit = (cssW: number, cssH: number): number =>
    Math.min(
      wanted,
      MAX_SIDE_PX / cssW,
      MAX_SIDE_PX / cssH,
      Math.sqrt(MAX_AREA_PX / (cssW * cssH)),
    );

  const scale = fit(w, h);
  // A scale of 1 or more keeps the text sharp; a page too wide cannot do better than shrinking.
  if (scale >= Math.min(wanted, 1) || w > MAX_SIDE_PX)
    return { rect: { x: 0, y: 0, w, h }, scale, truncated: false };

  // Too tall at full size: keep the top part at a scale that still fits.
  const maxHeight = Math.floor(Math.min(MAX_SIDE_PX, MAX_AREA_PX / w));
  return { rect: { x: 0, y: 0, w, h: maxHeight }, scale: fit(w, maxHeight), truncated: true };
}
