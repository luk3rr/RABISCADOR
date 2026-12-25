/*
 * Filename: src/shared/screenshot.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/** Pure helpers for screenshots: file names and how a full-page capture is split into images. */

/** Largest side of a canvas Firefox can draw reliably, and a cap on the total pixels (memory). */
export const MAX_SIDE_PX = 16_384;
export const MAX_AREA_PX = 100_000_000;

const pad = (value: number, width = 2): string => String(value).padStart(width, '0');

/** Most images one full-page capture saves; a longer (or endless) page is cut there. */
export const MAX_PARTS = 10;

/** A single image is not shrunk below this: the text would be unreadable. The rest is cut. */
export const MIN_SCALE = 0.25;

/** `rabiscador-YYYY-MM-DD-HH-MM-SS[-partNofM].png`, in the local time of `date`. */
export function screenshotFileName(
  date: Date,
  part?: { readonly index: number; readonly count: number },
): string {
  const day = `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const time = `${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
  const suffix = part ? `-part${String(part.index)}of${String(part.count)}` : '';
  return `rabiscador-${day}-${time}${suffix}.png`;
}

/** A page area in CSS pixels from the top-left of the document. */
export interface PageRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface CapturePlan {
  /** Contiguous areas, top to bottom, one image each. */
  readonly parts: readonly PageRect[];
  /** Device pixels per CSS pixel to capture at (lowered only when the page is too wide). */
  readonly scale: number;
  /** True when the page was longer than all the parts together. */
  readonly truncated: boolean;
}

/**
 * Plans a full-page capture of a document of `width` x `height` CSS pixels at `ratio` device
 * pixels per CSS pixel, each image inside the canvas side and memory limits. The sharpness is
 * kept and a page too tall for one canvas is split into several images, unless `single` asks for
 * one image (Firefox for Android saves only one file at a time): then the scale drops instead.
 */
export function planFullPage(
  width: number,
  height: number,
  ratio: number,
  single = false,
): CapturePlan {
  const w = Math.max(1, Math.ceil(width));
  const h = Math.max(1, Math.ceil(height));
  const sharp = Math.min(Math.max(MIN_SCALE, ratio), MAX_SIDE_PX / w);
  const whole = Math.min(sharp, MAX_SIDE_PX / h, Math.sqrt(MAX_AREA_PX / (w * h)));
  const scale = single ? Math.max(whole, Math.min(MIN_SCALE, sharp)) : sharp;
  const partHeight = Math.max(
    1,
    Math.floor(Math.min(MAX_SIDE_PX / scale, MAX_AREA_PX / (w * scale * scale))),
  );
  const count = Math.min(single ? 1 : MAX_PARTS, Math.ceil(h / partHeight));
  const parts = Array.from({ length: count }, (_, i) => ({
    x: 0,
    y: i * partHeight,
    w,
    h: Math.min(partHeight, h - i * partHeight),
  }));
  return { parts, scale, truncated: h > count * partHeight };
}
