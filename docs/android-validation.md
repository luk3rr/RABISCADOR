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
