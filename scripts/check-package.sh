#!/bin/sh
# Filename: check-package.sh
# Created on: December 11, 2026
# Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
#
# Checks the built .xpi: no test hook, no host permission in the manifest, no remote URL or
# dynamic code in the shipped scripts. Usage: scripts/check-package.sh [file.xpi]
set -eu

cd "$(git rev-parse --show-toplevel)"
xpi="${1:-$(ls web-ext-artifacts/*.xpi | head -n 1)}"
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
unzip -q "$xpi" -d "$dir"
status=0
fail() { echo "package check failed: $1" >&2; status=1; }

[ -f "$dir/manifest.json" ] || fail "manifest.json is missing"
if grep -rlE 'rabiscador-test-|rabiscadorHook' "$dir" >/dev/null; then fail "test hook found in the package"; fi
if ls "$dir" | grep -q 'test-hook'; then fail "test-hook file in the package"; fi
if grep -q '"host_permissions"' "$dir/manifest.json"; then fail "host_permissions must not be required"; fi
if grep -rnE "https?://[a-z0-9.-]+" "$dir"/*.js | grep -vE "w3\.org|mozilla\.org|developer\.mozilla" >/dev/null; then
  fail "remote URL in a script"
fi
if grep -rnE '\beval\(|new Function\(|\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon' "$dir"/*.js >/dev/null; then
  fail "network or dynamic code in a script"
fi
[ "$status" -eq 0 ] && echo "package check OK: $xpi"
exit "$status"
