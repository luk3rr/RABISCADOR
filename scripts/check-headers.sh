#!/bin/sh
# Filename: check-headers.sh
# Created on: December 11, 2026
# Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
#
# Fails when a tracked (or staged new) source file has no Filename/Created on/Author header.
# Usage: scripts/check-headers.sh [file...]   (no arguments: every tracked source file)
set -eu

cd "$(git rev-parse --show-toplevel)"

if [ "$#" -gt 0 ]; then
  files="$*"
else
  files=$(git ls-files --cached --others --exclude-standard -- '*.ts' '*.mjs' '*.js' '*.sh' '*.css' '*.html' 'Makefile' '.editorconfig' ':!base.js' ':!.aidlc' | sort -u)
fi

status=0
for file in $files; do
  [ -f "$file" ] || continue
  head=$(head -n 12 "$file")
  for token in 'Filename:' 'Created on:' 'Author:'; do
    case "$head" in
      *"$token"*) ;;
      *)
        echo "Missing '$token' in the header of $file" >&2
        status=1
        ;;
    esac
  done
done
exit $status
