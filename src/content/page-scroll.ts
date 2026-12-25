/*
 * Filename: src/content/page-scroll.ts
 * Created on: December 25, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/** Walking and measuring the page for a full-page capture. */

/** The walk gives up after this long, or this many screens, and captures what has loaded. */
const WALK_MS = 15_000;
const WALK_STEPS = 200;
/** Longest wait for the images of one screen. */
const IMAGE_MS = 1_500;

export function pageSize(doc: Document, win: Window): { width: number; height: number } {
  const root = doc.documentElement;
  return {
    width: Math.max(root.scrollWidth, root.clientWidth),
    height: Math.max(root.scrollHeight, win.innerHeight),
  };
}

/** Jumps, even on pages that ask for smooth scrolling. */
export function scrollPage(win: Window, x: number, y: number): void {
  win.scrollTo({ left: x, top: y, behavior: 'instant' });
}

function pendingImages(doc: Document, win: Window): HTMLImageElement[] {
  return Array.from(doc.querySelectorAll('img')).filter((img) => {
    if (img.complete) return false;
    const rect = img.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < win.innerHeight;
  });
}

function imagesLoaded(win: Window, images: HTMLImageElement[]): Promise<void> {
  if (images.length === 0) return Promise.resolve();
  const each = images.map(
    (img) =>
      new Promise<void>((resolve) => {
        img.addEventListener(
          'load',
          () => {
            resolve();
          },
          { once: true },
        );
        img.addEventListener(
          'error',
          () => {
            resolve();
          },
          { once: true },
        );
      }),
  );
  const limit = new Promise<void>((resolve) => win.setTimeout(resolve, IMAGE_MS));
  return Promise.race([Promise.all(each).then(() => undefined), limit]);
}

/**
 * Scrolls through the page one screen at a time, so that content loaded only when seen is there
 * for the capture. A page that keeps growing is followed up to twice its starting height.
 */
export async function loadWholePage(
  doc: Document,
  win: Window,
  settle: () => Promise<void>,
): Promise<void> {
  const limit = pageSize(doc, win).height * 2;
  const step = Math.max(1, win.innerHeight);
  const deadline = Date.now() + WALK_MS;
  for (let i = 0, y = 0; i < WALK_STEPS && Date.now() < deadline; i++, y += step) {
    if (y >= Math.min(pageSize(doc, win).height, limit)) break;
    scrollPage(win, 0, y);
    await settle();
    await imagesLoaded(win, pendingImages(doc, win));
  }
}

/**
 * Whether the page itself does not scroll and most of the screen is a box that scrolls on its
 * own: the capture then holds only what that box shows.
 */
export function scrollsInsideBox(doc: Document, win: Window): boolean {
  if (pageSize(doc, win).height > win.innerHeight + 1) return false;
  return Array.from(doc.body.querySelectorAll('*')).some(
    (el) =>
      el.clientHeight >= win.innerHeight / 2 &&
      el.clientWidth >= win.innerWidth / 2 &&
      el.scrollHeight > el.clientHeight * 1.2 &&
      /(auto|scroll)/.test(win.getComputedStyle(el).overflowY),
  );
}
