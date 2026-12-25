/*
 * Filename: src/content/screenshot.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import type { CaptureMessage, CaptureResponse } from '../shared/messages';
import { planFullPage, screenshotFileName, type PageRect } from '../shared/screenshot';
import { scrollsInsideBox, loadWholePage, pageSize, scrollPage } from './page-scroll';
import type { Renderer } from './renderer';

export type ScreenshotKind = 'visible' | 'full';

/** What happened, for the toast the bar shows (`name` is the file, or the number of files). */
export type ScreenshotOutcome =
  | {
      readonly status: 'saved' | 'parts' | 'truncated' | 'boxed' | 'fallback';
      readonly name: string;
    }
  | { readonly status: 'failed'; readonly reason: string };

export interface ScreenshotDeps {
  readonly doc: Document;
  readonly win: Window;
  readonly renderer: Renderer;
  /** Hides or shows the bar (the page keeps its own content untouched). */
  readonly setBarHidden: (hidden: boolean) => void;
  readonly send: (message: CaptureMessage) => Promise<CaptureResponse>;
  readonly deliver: (blob: Blob, name: string) => void;
  /** Whether only one file can be saved per capture (Firefox for Android). */
  readonly oneFile: () => Promise<boolean>;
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
      return kind === 'full' ? await this.captureFull() : await this.captureVisible('saved');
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
  private async captureVisible(status: 'saved' | 'fallback'): Promise<ScreenshotOutcome> {
    const blob = await this.request({ type: 'capture' });
    const name = screenshotFileName(this.deps.now());
    this.deps.deliver(blob, name);
    return { status, name };
  }

  /**
   * The whole page: the page is scrolled through (lazy content), then captured from the top (so
   * fixed and sticky elements show once), in as many images as its length needs. The user's scroll
   * position is put back at the end.
   */
  private async captureFull(): Promise<ScreenshotOutcome> {
    const { doc, win } = this.deps;
    const home = { x: win.scrollX, y: win.scrollY };
    const boxed = scrollsInsideBox(doc, win);
    let saved = 0;
    try {
      const startHeight = pageSize(doc, win).height;
      await loadWholePage(doc, win, () => this.settle());
      scrollPage(win, 0, 0);
      await this.settle();
      const size = pageSize(doc, win);
      // An endless page grew while it was scrolled: stop at twice what there was.
      const plan = planFullPage(
        size.width,
        Math.min(size.height, startHeight * 2),
        win.devicePixelRatio || 1,
        await this.deps.oneFile(),
      );
      const date = this.deps.now();
      const count = plan.parts.length;
      let name = '';
      for (const [i, rect] of plan.parts.entries()) {
        const blob = await this.composePart(rect, plan.scale);
        name = screenshotFileName(date, count > 1 ? { index: i + 1, count } : undefined);
        this.deps.deliver(blob, name);
        saved++;
      }
      if (plan.truncated || size.height > startHeight * 2) return { status: 'truncated', name };
      if (count > 1) return { status: 'parts', name: String(count) };
      return { status: boxed ? 'boxed' : 'saved', name };
    } catch (error) {
      // Some parts are already saved: say it failed rather than add an unrelated picture.
      if (saved > 0) throw error;
      // The browser cannot capture beyond the viewport here: fall back to the visible area.
      scrollPage(win, home.x, home.y);
      this.deps.renderer.setHidden({ fixed: false, live: true });
      await this.settle();
      return await this.captureVisible('fallback');
    } finally {
      scrollPage(win, home.x, home.y);
    }
  }

  /** One image: the browser renders the area, then the drawings are painted on top of it. */
  private async composePart(rect: PageRect, scale: number): Promise<Blob> {
    const { doc, renderer } = this.deps;
    const shot = await this.request({ type: 'capture', rect, scale });
    const bitmap = await createImageBitmap(shot);
    const canvas = doc.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no 2d context');
    ctx.drawImage(bitmap, 0, 0);
    const ratio = bitmap.width / rect.w; // read before close(), which empties the bitmap
    bitmap.close();
    renderer.paintPage(ctx, ratio, rect.y);
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('could not encode the image'));
      }, 'image/png');
    });
  }
}
