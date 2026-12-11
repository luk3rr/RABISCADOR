/*
 * Filename: src/content/screenshot.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import type { CaptureMessage, CaptureResponse } from '../shared/messages';
import { planFullPage, screenshotFileName } from '../shared/screenshot';
import type { Renderer } from './renderer';

export type ScreenshotKind = 'visible' | 'full';

/** What happened, for the toast the bar shows. */
export type ScreenshotOutcome =
  | { readonly status: 'saved'; readonly name: string }
  | { readonly status: 'truncated'; readonly name: string }
  | { readonly status: 'fallback'; readonly name: string }
  | { readonly status: 'failed'; readonly reason: string };

export interface ScreenshotDeps {
  readonly doc: Document;
  readonly win: Window;
  readonly renderer: Renderer;
  /** Hides or shows the bar (the page keeps its own content untouched). */
  readonly setBarHidden: (hidden: boolean) => void;
  readonly send: (message: CaptureMessage) => Promise<CaptureResponse>;
  readonly deliver: (blob: Blob, name: string) => void;
  readonly now: () => Date;
}

/** Decodes a `data:` URL into a Blob without going through `fetch` (a page CSP could block it). */
export function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',');
  const header = dataUrl.slice(0, comma);
  const type = /^data:([^;,]+)/.exec(header)?.[1] ?? 'application/octet-stream';
  const binary = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

/** Saves a blob through a temporary link, which needs no extra permission. */
export function downloadBlob(doc: Document, blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = doc.createElement('a');
  link.href = url;
  link.download = name;
  // Marks the link as ours, so the click guard of a recent stroke does not cancel the download.
  link.setAttribute('data-rabiscador', 'download');
  link.style.display = 'none';
  doc.documentElement.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}

/** Takes screenshots of the page with the drawings, and without the bar (FR-15, FR-16). */
export class Screenshotter {
  private busy = false;

  constructor(private readonly deps: ScreenshotDeps) {}

  get working(): boolean {
    return this.busy;
  }

  async capture(kind: ScreenshotKind): Promise<ScreenshotOutcome> {
    if (this.busy) return { status: 'failed', reason: 'busy' };
    this.busy = true;
    const { renderer } = this.deps;
    try {
      this.deps.setBarHidden(true);
      renderer.setHidden({ fixed: kind === 'full', live: true });
      await this.settle();
      const result =
        kind === 'full' ? await this.captureFull() : { blob: await this.captureVisible() };
      const name = screenshotFileName(this.deps.now());
      this.deps.deliver(result.blob, name);
      if ('fallback' in result) return { status: 'fallback', name };
      if ('truncated' in result && result.truncated) return { status: 'truncated', name };
      return { status: 'saved', name };
    } catch (error) {
      return { status: 'failed', reason: error instanceof Error ? error.message : String(error) };
    } finally {
      renderer.setHidden({ fixed: false, live: false });
      this.deps.setBarHidden(false);
      this.busy = false;
    }
  }

  /** Waits for the browser to paint without the bar before the picture is taken. */
  private settle(): Promise<void> {
    const { win } = this.deps;
    return new Promise((resolve) => {
      win.requestAnimationFrame(() => {
        win.requestAnimationFrame(() => {
          win.setTimeout(resolve, 60);
        });
      });
    });
  }

  private async request(message: CaptureMessage): Promise<Blob> {
    const response = await this.deps.send(message);
    if (!response.ok) throw new Error(response.error);
    return dataUrlToBlob(response.dataUrl);
  }

  /** The visible area, with the drawings already on the page's own canvas. */
  private captureVisible(): Promise<Blob> {
    return this.request({ type: 'capture' });
  }

  /**
   * The whole page: the browser renders the document area, then the drawings are painted on top
   * in page coordinates (the on-screen canvas only covers the viewport).
   */
  private async captureFull(): Promise<{ blob: Blob; truncated?: boolean; fallback?: true }> {
    const { doc, win, renderer } = this.deps;
    const root = doc.documentElement;
    const plan = planFullPage(
      Math.max(root.scrollWidth, win.innerWidth),
      Math.max(root.scrollHeight, win.innerHeight),
      win.devicePixelRatio || 1,
    );
    try {
      const shot = await this.request({ type: 'capture', rect: plan.rect, scale: plan.scale });
      const bitmap = await createImageBitmap(shot);
      const canvas = doc.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no 2d context');
      ctx.drawImage(bitmap, 0, 0);
      const ratio = bitmap.width / plan.rect.w; // read before close(), which empties the bitmap
      bitmap.close();
      renderer.paintPage(ctx, ratio);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => {
          if (b) resolve(b);
          else reject(new Error('could not encode the image'));
        }, 'image/png');
      });
      return plan.truncated ? { blob, truncated: true } : { blob };
    } catch {
      // The browser cannot capture beyond the viewport here: fall back to the visible area.
      renderer.setHidden({ fixed: false, live: true });
      await this.settle();
      return { blob: await this.captureVisible(), fallback: true };
    }
  }
}
