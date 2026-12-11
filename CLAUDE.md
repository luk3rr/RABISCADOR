# CLAUDE.md

Guidance for Claude Code in this repository.

## What this is

Rabiscador: a Firefox (MV3) extension to draw over web pages with a pen, finger or mouse, for
desktop and Firefox Android (tablet with S Pen). TypeScript, esbuild, Vitest, ESLint, Prettier, pnpm,
web-ext. Plan and decisions: `.aidlc/261211-firefox-extension/`.

## Commands

```sh
make check          # headers, Prettier, ESLint, tsc, Vitest with coverage, web-ext lint
make test           # unit tests only
make test-firefox   # WebDriver tests in a real Firefox (throwaway profile, never the real one)
make package        # .xpi into web-ext-artifacts/
make install-hooks  # pre-commit: headers, format, lint, types, unit tests
```

The verification command of the intent is `make check && make package && make test-firefox`.

## Rules

- Code, comments, identifiers, logs, file names and commits in English; UI text only through
  `_locales` (`en`, `pt_BR`) and `browser.i18n`.
- Every source file starts with the `Filename` / `Created on` / `Author` header (checked by
  `scripts/check-headers.sh`). Not in JSON or Markdown.
- No remote code, minimal permissions (`activeTab`, `scripting`, `storage`, optional host), no
  network, no data leaves the device.
- `src/core` and `src/shared` are pure (no DOM, no `browser.*`); coverage 80% there.
- Commits: Conventional Commits, never without the owner's authorization, no session links.
- Ideas for later go in `.aidlc/backlog.md`.

## Testing notes

- WebDriver in Firefox has no pen pointer: e2e tests synthesize `PointerEvent`s with
  `pointerType: "pen"`; real pen behavior is checked on Android (`docs/android-validation.md`).
- On Ubuntu the Firefox snap is used from `/snap/firefox/current/...` with its own geckodriver;
  `FIREFOX_BIN` and `GECKODRIVER_PATH` override that.
- Android: AVD `tablet` started with `-read-only`; Firefox needs "Remote debugging via USB" on.
