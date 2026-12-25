# Privacy

Rabiscador collects nothing and sends nothing.

- **No network.** The extension has no code that talks to a network (no `fetch`, `XMLHttpRequest`,
  `WebSocket` or beacons, no remote scripts). A unit test scans the shipped sources for this, and
  `make package` checks the built `.xpi` again.
- **Local storage only.** Settings, and drawings when "Save this page" is on, live in
  `storage.local` on the device. A page is stored under its address without the `#` fragment.
  Drawings are never read by any other site or sent anywhere.
- **Forgetting.** "Forget this page" removes one page, and the options page can forget all pages.
  Uninstalling removes everything.
- **Permissions** (each one, and why):
  - `activeTab`: lets the extension act on the tab where you press the toolbar button (inject the
    bar, and take screenshots of that tab: the visible area or the whole page, only when you ask; the image is saved
    to your device and goes nowhere else). Nothing is read from other tabs.
  - `scripting`: `scripting.executeScript` puts the drawing layer in that tab; and, only if you
    allow the optional permission below, `registerContentScripts` registers one small script (see
    below).
  - `storage`: keeps the settings and, when "Save this page" is on, the drawings, in
    `storage.local`; `storage.session` holds the tab-to-site map described below.
  - Optional `<all_urls>` (asked once, at the first press of the toolbar button, or from the options
    page): used for two things only, to bring the bar back after a reload and, if you turn it on,
    to show saved drawings as soon as a page opens. It can be refused or revoked at any time in the
    browser, and everything else keeps working without it.
  - There is no `tabs`, `downloads`, `history`, `cookies`, `webRequest` or `<all_urls>` in the
    required permissions. The screenshot is saved through a temporary download link on the page.
- **The script registered for all sites.** Only if you allow the optional permission and turn on
  automatic restore, `restore.js` runs when a page finishes loading. It reads the settings and the
  index of saved pages from `storage.local`, and if the current page has saved drawings it asks the
  background to show them. It reads nothing from the page, sends nothing out and draws nothing.
- **Keeping the bar on after a reload.** The first time you press the toolbar button, the browser
  asks once for the same all-sites permission. If you allow it, the bar comes back by itself after
  you reload, or open another page of the same site, in that tab. To know which tabs had the bar
  on, the background script keeps a tab-to-site map in `storage.session` (memory only, cleared when
  the browser closes or the tab closes; other sites make it forget). The only new thing on disk is
  a `keepOnAsked` flag in `storage.local`, so the question is not asked again. If you refuse, the
  extension works as before, with the bar off after each reload.
- **Diagnostics (optional).** The setting "Show pen diagnostics" shows the last pointer events in
  the bar. They stay in memory on the page, are never stored or sent, and are off by default.
- **Declared data collection:** none (`data_collection_permissions: required: ["none"]`).
