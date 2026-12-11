#!/bin/sh
# Filename: source-zip.sh
# Created on: December 11, 2026
# Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
#
# Writes the source archive that addons.mozilla.org asks for (reviewers rebuild the extension from
# it). It is `git archive` of HEAD, so it is deterministic: same commit, same bytes.
# Usage: scripts/source-zip.sh [output.zip]
set -eu

cd "$(git rev-parse --show-toplevel)"
version=$(node -p "require('./package.json').version")
out="${1:-web-ext-artifacts/rabiscador-$version-source.zip}"
mkdir -p "$(dirname "$out")"
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "warning: uncommitted changes are NOT in the source archive (it is built from HEAD)" >&2
fi
git archive --format=zip --prefix="rabiscador-$version/" -o "$out" HEAD
echo "$out"
