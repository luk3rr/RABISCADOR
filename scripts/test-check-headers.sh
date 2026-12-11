#!/bin/sh
# Filename: test-check-headers.sh
# Created on: December 11, 2026
# Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
#
# Tests scripts/check-headers.sh: it must accept a file with a header and reject one without.
set -eu

cd "$(git rev-parse --show-toplevel)"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

good="$tmp/good.ts"
bad="$tmp/bad.ts"
printf '/*\n * Filename: good.ts\n * Created on: December 11, 2026\n * Author: Someone\n */\n' > "$good"
printf 'export const x = 1;\n' > "$bad"

scripts/check-headers.sh "$good"
if scripts/check-headers.sh "$bad" 2>/dev/null; then
  echo "check-headers accepted a file without a header" >&2
  exit 1
fi
echo "check-headers tests passed"
