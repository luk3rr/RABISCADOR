# Notes for the AMO reviewer

Rabiscador 0.1.2. TypeScript bundled with esbuild (one `iife` file per entry point, not minified,
no source maps). The files in the package are exactly what `scripts/build.mjs` writes to `dist/`.

## Changes since 0.1.1

The camera button now opens a menu with "visible area" and "whole page". The whole-page capture scrolls the page, captures it with `tabs.captureVisibleTab` and its `rect` option (replacing `tabs.captureTab`), paints the drawings on top and saves PNG files. No new permission.

## Build from the source zip

Needs Node 22, pnpm 12.18 (`corepack enable` or `npm i -g pnpm@12.18.0`) and network access to the
npm registry for the dev dependencies (frozen lockfile).

```sh
unzip rabiscador-0.1.2-source.zip && cd rabiscador-0.1.2
pnpm install --frozen-lockfile
node scripts/build.mjs        # writes dist/ (the extension as submitted)
make package                  # optional: builds dist/, the .xpi in web-ext-artifacts/, and checks it
```

`make package` runs `web-ext build --source-dir dist` and `scripts/check-package.sh` (no test hook,
no required host permission, no remote URL or dynamic code). Without a git checkout the source-zip
step is skipped, which is expected. `dist/manifest.json` takes its `version` from `package.json`;
`src/manifest.json` is the template.

## What the extension does

It adds a drawing layer and a toolbar (inside a shadow root) to the page where the user presses the
toolbar button. No remote code, no network access (a unit test and the package check look for
`fetch`, `XMLHttpRequest`, `WebSocket`, beacons, `eval` and `new Function`), and no third-party code
in the bundle: the dependencies in `package.json` are build and test tools only. Data collection is
declared as none (`data_collection_permissions.required: ["none"]`).

## Permissions

- `activeTab` + `scripting`: inject `content.js` into the tab where the user presses the button, and
  take screenshots (`tabs.captureVisibleTab`; for the whole page with its `rect` option, so no host
  permission is needed). `runtime.getPlatformInfo` tells whether this is Android (one file per capture there).
- `storage`: settings and optional saved drawings (`storage.local`); `storage.session` keeps which
  tabs had the bar on, in memory only.
- Optional `<all_urls>` (`optional_host_permissions`): requested once on the first button press, and
  from the options page. With it, the bar comes back after a reload and `restore.js` (registered by
  `scripting.registerContentScripts`, `document_idle`) checks whether the page has saved drawings.
  It reads only `storage.local` and sends one message to the background; it never touches the page.
  Without the permission everything else works.
- No content script is declared in the manifest; scripts run only after the user's click or after
  the optional permission is granted.

## Testing hook

`dist-test/` (built with `node scripts/build.mjs --test`) adds a content script and a broad host
permission so WebDriver tests can turn the extension on. It is never part of the package and the
package check fails if the hook is found.

## Manifest

`browser_specific_settings.gecko.id` is `rabiscador@luk3rr.com`; `strict_min_version` is 140 for
Firefox and 142 for Firefox for Android, which is what `data_collection_permissions` requires.
`web-ext lint` reports no errors, warnings or notices.
