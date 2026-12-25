# Architecture

Manifest V3 extension, TypeScript bundled by esbuild into plain scripts (no minification, so
reviewers can read the output).

```
src/core      pure model: scene, shapes, selection, eraser, history, fade, input classifier,
              serialization, page keys (no DOM, no browser.*; unit tests, 80% coverage floor)
src/shared    messages, i18n helper, screenshot planning (pure)
src/storage   PageRepository over storage.local (page:* keys, an index, a ~5 MB limit)
src/content   the page side: renderer (two canvases), anchors, engine, pointer wiring, handles,
              toolbar (shadow root), screenshot, app that glues them, restore script
src/background  event page: injects on activation, takes screenshots, registers the restore script
src/options   options page (automatic restore, saved pages)
```

Key decisions

- **Injection on demand.** The toolbar action (or `Alt+Shift+R`) injects `content.js` into the
  active tab with `activeTab` + `scripting`. Nothing runs elsewhere.
- **Anchors.** Each stroke belongs to the page or to a scrollable box (found by a selector,
  including a same-origin iframe) and is stored relative to it, so it moves with the content.
- **Two canvases.** A fixed layer for committed items and a live layer for the stroke in progress;
  both are `position: fixed` and repainted from the scene on scroll and resize.
- **Input.** `classify(pointer, ...)` is pure: pen vs finger vs mouse, pen button = erase,
  pen-only/automatic modes. Pointer-down is not prevented; touch-move is prevented only while a
  stroke is engaged, so taps still click and the finger can scroll.
- **Screenshot.** The background page calls `captureVisibleTab` (with a `rect` for the whole page: `activeTab` is
  enough, unlike `captureTab`), only while the asking tab is in front; the content script paints the drawings on
  top. For the whole page it first scrolls through it (lazy content), captures from the top (fixed elements show
  once) and restores the scroll. Desktop splits a long page into images within 16384 px and 100 M px (at most 10);
  Firefox for Android saves only one file at a time, so there it is one image at a lower scale (not below 0.25).
- **Hostile pages.** The toolbar lives in a shadow root with a constructable stylesheet (works
  under a strict CSP); host and canvases use inline `!important` so page CSS cannot hide them.
- **Persistence.** Optional, per page, debounced; a failed write (quota) shows a message and keeps
  the previous copy.

Tests: Vitest unit tests with happy-dom; WebDriver tests in a real Firefox with a throwaway profile
using a test build (`dist-test/`, never published) that adds a hook content script. Desktop pen
input is synthetic (`PointerEvent` with `pointerType: "pen"`); the real pen pipeline was checked on
an Android emulator (`docs/android-validation.md`) and needs the real S Pen (`docs/owner-checklist.md`).

## Toolbar, selection and keep-on (261211-toolbar-and-pen)

- `src/content/icons.ts`: one inline-SVG icon set (`currentColor`, built with `createElementNS`, so it
  works in the shadow root and under a strict CSP). Every bar button shows a 2 s toast hint on tap.
- Engine: centre grip on the selected shape (move from the centre), marquee selection with the Select
  tool (group move/delete as one `batch` history command), freehand decimation (0.8 px).
- Renderer: the live layer paints only the new segments of the stroke being drawn, and a committed
  item is painted alone on the fixed canvas, so heavy scribbling no longer repaints everything.
- `src/background/keep-on.ts`: tab-to-site map in `storage.session`; on `tabs.onUpdated` (complete) the
  background re-injects `content.js` and sends `activate` when the site is the same.
- `src/core/diagnostics.ts`, `src/content/diagnostics.ts`: optional event log (ring buffer of 34 lines,
  panel updates coalesced per frame).
