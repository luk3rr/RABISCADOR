# Notes for the AMO reviewer

The extension is TypeScript bundled with esbuild; the output is not minified.

Build from the source zip (Node 22, pnpm 12):

```sh
pnpm install --frozen-lockfile
node scripts/build.mjs        # writes dist/ (the extension as submitted)
```

`make package` also runs `web-ext build` and a check of the package. No remote code, no network
access, no third-party code in the bundle: the only dependencies are build and test tools.
Permissions: `activeTab` and `scripting` (run on the tab where the user activates it), `storage`
(settings and optional saved drawings), optional `<all_urls>` (only to restore saved drawings
automatically when a page opens). The test hook (`dist-test`) is never part of the package.
