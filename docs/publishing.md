# Publishing (for the owner to decide and run)

Nothing here has been done: there is no GitHub repository, no AMO account and no signed build.

## 1. GitHub

1. Create the repository (public, AGPL-3.0-or-later) and push `main`.
2. CI (`.github/workflows/ci.yml`) runs `make check`, `make package` and `make test-firefox`.
3. Tag a release `vX.Y.Z` matching `package.json`: `.github/workflows/release.yml` builds the
   `.xpi` and the source zip and attaches them to a GitHub release.

## 2. addons.mozilla.org (AMO)

1. Create the developer account; add `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` as repository secrets if
   signing from CI is wanted.
2. Upload `web-ext-artifacts/rabiscador-<version>.xpi` (listed) or sign it only for self
   distribution: `pnpm exec web-ext sign --source-dir dist --channel unlisted ...`.
3. AMO asks for the source: upload `web-ext-artifacts/rabiscador-<version>-source.zip` and paste
   `docs/amo-reviewer-notes.md` (build steps).
4. Listing text: `docs/store-listing.md`. Icons are in `src/icons/`. Screenshots in `store/`.
5. Data declaration: "does not collect or transmit data" (already in the manifest); privacy text
   in `docs/privacy.md`.

## 3. Before the first release

- Run `docs/owner-checklist.md` on the real tablet with the S Pen.
- Decide about the minimum Firefox version (140 desktop / 142 Android, required by the manifest
  data declaration) and the optional all-sites permission (assumption A13).
