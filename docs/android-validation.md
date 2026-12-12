# Android and pointer validation

Results of the early spike (UNIT-1, risk R1 and assumption A12). Date: 2026-12-11.

## Setup

- Firefox for Android 162.0 (x86_64 release APK from Mozilla's archive) in the `tablet` AVD
  (Android 35, 2560x1600), started with `-read-only` so the AVD itself is never modified.
- Extension loaded with `web-ext run --target=firefox-android` (needs "Remote debugging via USB"
  switched on in Firefox: Settings > Advanced).
- Test page served from the host at `http://10.0.2.2:8099/index.html`.

## Results

| Check                                                               | Result                                               |
| ------------------------------------------------------------------- | ---------------------------------------------------- |
| The extension installs as a temporary add-on on Firefox for Android | Works                                                |
| The toolbar action is reachable on Android                          | Menu > Extensions > "Toggle Rabiscador on this page" |
| `activeTab` + `scripting.executeScript` injects after that tap      | Works; the bar and canvas appear                     |
| `adb shell input stylus swipe` reports `pointerType`                | `pen` (line drawn, status "Last input: pen")         |
| `adb shell input touchscreen swipe` reports `pointerType`           | `touch`                                              |

Conclusion for R1: the Firefox build tested does tell pen and touch apart, so the "pen only" mode is
viable. The emulator injects a generic stylus; a real S Pen (and its button, reported in
`buttons`) still has to be confirmed on the owner's tablet (task T-8.6).

## Desktop

- Firefox 159 desktop with WebDriver: mouse and touch pointers are real; WebDriver has no pen
  pointers ("Unimplemented pointerMove for pointerType pen") and `windowUtils.sendNativePenInput`
  crashes Firefox on Linux. The end-to-end tests therefore synthesize `PointerEvent`s with
  `pointerType: "pen"` for pen cases, and rely on the Android check above for the real pen pipeline.

## Screenshots (UNIT-6, spike T-6.3)

Date: 2026-12-11. Firefox 159 desktop (WebDriver) and Firefox for Android 162 (emulator).

| Check                                             | Desktop 159                                    | Android 162 (emulator)                                   |
| ------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------------- |
| `tabs.captureVisibleTab` after the toolbar action | Works                                          | Works (PNG saved to Downloads, 35 kB)                    |
| `tabs.captureTab` with `rect` beyond the viewport | Works (a 1366x3040 PNG of a 3040 px tall page) | Not available: the full-page button saved the same 35 kB |
| Download through a temporary `<a download>` link  | Works (file lands in the configured folder)    | Works (Firefox asks "Download file?" first)              |

Decision: full-page capture asks the browser for the whole document area with `captureTab`
(`rect`) and paints the drawings on top in page coordinates, because the on-screen canvas only
covers the viewport. When the browser refuses, the extension falls back to the visible area and
tells the user (toast `shot_fallback`). On Android that is the path taken, so the full-page button
there saves the visible area. No stitching code was needed.

Desktop tests use a test build with `<all_urls>` because WebDriver cannot click the toolbar
button; the published build relies on `activeTab`, which was exercised for real on Android.

## Stroke offset with the Firefox toolbar visible

Date: 2026-12-11. Firefox for Android 162 (emulator, dpr 2, 1280x744 CSS viewport).

| Toolbar         | `innerHeight` | `100vh` box | Pen at y=1000 px drawn at (before the fix) | After the fix |
| --------------- | ------------- | ----------- | ------------------------------------------ | ------------- |
| visible         | 624           | 744         | 1136.5 px                                  | 999.5 px      |
| hidden (scroll) | 744           | 744         | 999.5 px                                   | 999.5 px      |

Cause: the overlay canvases were sized with CSS `100vw`/`100vh` while their buffer came from
`innerWidth/innerHeight`. On Firefox for Android `100vh` is the viewport with the toolbar hidden,
so with the toolbar visible the canvas was stretched vertically (744/624) and the ink landed lower
than the pen. The canvases are now sized in CSS pixels from `innerWidth/innerHeight` (buffer =
size x pixel ratio, `src/core/viewport.ts`) and resized on `resize`, `visualViewport.resize` and
`scroll`. Desktop Firefox has no dynamic toolbar, so only the unit test and the emulator guard
this.

The same check on the owner's tablet (SM-X620, Firefox 162, density 280, dpr 1.75; the stylus
strokes were injected with `adb shell input stylus swipe`, not drawn with the real S Pen), pen at
y=1000 px: before the fix 1105.5 px with the toolbar visible and 999.5 px hidden; after the fix
999.5 px in both states. The real S Pen hover dot was not compared by eye.
