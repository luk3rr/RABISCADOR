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
- **Declared data collection:** none (`data_collection_permissions: required: ["none"]`).
