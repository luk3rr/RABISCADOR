# Publishing (for the owner to run)

The GitHub repository exists and is public (`https://github.com/luk3rr/RABISCADOR`, AGPL-3.0-or-later,
CI green). The AMO account and the first submission are the owner's; nothing here is done by the
build tooling, and no API key is ever stored in the repository.

## 1. Files for each release

```sh
make check && make package && make test-firefox
```

- `web-ext-artifacts/rabiscador-<version>.xpi`: the extension (upload as the add-on file).
- `web-ext-artifacts/rabiscador-<version>-source.zip`: `git archive` of `HEAD` (upload as the source
  code; it only holds committed files, so commit first). Rebuilds the same package with the steps in
  `docs/amo-reviewer-notes.md`.
- `store/*.png`: five 1280x800 screenshots (`make store-shots` regenerates them from the real build).

The version comes from one place: `package.json`. `scripts/build.mjs` writes it into
`dist/manifest.json` (the `0.0.0` in `src/manifest.json` is only a template). To release a new
version, change `package.json`, run the three commands above and upload again; AMO refuses a version
number it has already seen, in any channel.

## 2. Public listing on addons.mozilla.org (first submission)

1. Sign in at `https://addons.mozilla.org/developers/` (Firefox Account). Developer Hub >
   "Submit a New Add-on".
2. "How to distribute": **On this site** (listed). Compatible with Firefox and Firefox for Android.
3. Upload `rabiscador-0.1.1.xpi`. The validator should report nothing blocking (`web-ext lint`
   locally reports 0 errors, 0 warnings, 0 notices).
4. "Do you need to submit source code?": **Yes**. Upload `rabiscador-0.1.1-source.zip`. In the notes
   to the reviewer paste `docs/amo-reviewer-notes.md`.
5. "Describe Add-on" (text in `docs/store-listing.md`, both languages):
   - Name `Rabiscador`; slug `rabiscador`; summary and description as in the listing file.
   - Categories: **Other** (one or two; the same list is offered for Android).
   - License: **GNU Affero General Public License v3.0 or later**. If the form only offers a
     custom license, choose "Custom" and link `https://www.gnu.org/licenses/agpl-3.0.html`.
   - Privacy policy: required to be offered since the extension stores data locally; paste the text
     of `docs/privacy.md` (or link it on GitHub once it is merged to `main`).
   - Support site: the GitHub repository; support email: the owner picks (public).
   - Notes to reviewer: the text of `docs/amo-reviewer-notes.md`.
   - Screenshots: the five files in `store/`, in the order given in the listing file.
   - "Data collection": already declared in the manifest as none; AMO reads it from the file.
6. Submit for review. Listed versions are reviewed by people, so the first one can take days. A
   reviewer may ask about the optional all-sites permission (answered in the notes and in
   `docs/privacy.md`).
7. Add the `.xpi` link of the approved version to the README when it is live.

What AMO usually asks: categories, license, privacy policy, why each permission is needed, whether
the code is minified or generated (answer: bundled by esbuild, not minified, source zip provided),
and the build steps.

### New version of the listed add-on

1. Sign in at `https://addons.mozilla.org/developers/` > "My Add-ons" > Rabiscador > "Manage Status & Versions" (or "Upload New Version" in the side menu) > "Upload a New Version".
2. Upload `web-ext-artifacts/rabiscador-<version>.xpi` and keep Firefox and Firefox for Android checked.
3. Source code: **Yes**, upload `web-ext-artifacts/rabiscador-<version>-source.zip`.
4. Fill in the release notes (per language, text in `docs/store-listing.md`) and the notes to reviewer (`docs/amo-reviewer-notes.md`), then submit the version.
5. When the description or the privacy policy changed, paste them again in "Edit Product Page" (they are not part of the version).

## 3. Signed file without listing (self distribution)

Use this to install on your own devices without publishing. It is signed by AMO and the file is
not public.

1. Get the API keys at `https://addons.mozilla.org/developers/addon/api/key/` (sign in, "Generate
   new credentials"): you get a JWT issuer (`user:...`) and a JWT secret. Keep them in your password
   manager. Never write them into a file in the repository or into the chat.
2. Put them in the shell for one command (not in a file):

   ```sh
   export WEB_EXT_API_KEY='<jwt issuer>'
   export WEB_EXT_API_SECRET='<jwt secret>'
   make build
   pnpm exec web-ext sign --source-dir dist --channel unlisted --artifacts-dir web-ext-artifacts
   ```

   The signed `.xpi` is downloaded into `web-ext-artifacts/`. Unset the variables afterwards.

3. The version must be new for the add-on: if `0.1.0` was already uploaded as a listed version, bump
   the version (for example `0.1.1`) before signing it as unlisted.
4. Install the signed file from `about:addons` > gear > "Install Add-on From File". How to install an
   unlisted signed file on Firefox for Android was not checked here.

CI signing is optional: adding `WEB_EXT_API_KEY` and `WEB_EXT_API_SECRET` as repository secrets is
the owner's decision and is not set up.

## 4. GitHub release

`.github/workflows/release.yml` runs on a `vX.Y.Z` tag: it checks the tag against `package.json`,
runs `make check` and `make package`, and attaches the `.xpi` and the source zip to a GitHub
release. Suggested order: submit to AMO first, then tag `v<version>` so the GitHub files are the ones that
went to AMO (the build is not bit-for-bit reproducible because the `.xpi` archive keeps file times,
but the contents are identical for the same commit).

```sh
git tag -s v<version> -m "v<version>" && git push origin v<version>
```

## 5. Before and after the first release

- Run `docs/owner-checklist.md` on the real tablet with the S Pen (not proven by the automatic
  tests; see `docs/android-validation.md`).
- Minimum Firefox versions in the manifest are 140 (desktop) and 142 (Android); only Firefox 159
  desktop and 162 Android have been run (backlog BL-10).
