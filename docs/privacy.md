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
- **Permissions.** `activeTab` and `scripting` run the extension only on the tab where you turn it
  on. `storage` keeps the data above. The optional all-sites permission is asked only if you choose
  automatic restore, and can be revoked at any time in the browser.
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
