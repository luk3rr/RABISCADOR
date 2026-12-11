#!/bin/sh
# Filename: test-android.sh
# Created on: December 11, 2026
# Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
#
# Semi-automatic check on Firefox for Android (emulator or device over adb). It loads the built
# extension as a temporary add-on, opens the test page, sends a stylus swipe and a finger swipe,
# and saves a screenshot after each into android-results/ for review. Turning the extension on
# is one manual tap (Menu > Extensions > Toggle Rabiscador on this page), because Android has no
# API for the toolbar action. Needs: adb, a running device with Firefox and "Remote debugging
# via USB" on, a device sized like the tablet (the swipes use screen fractions).
set -eu

cd "$(git rev-parse --show-toplevel)"
PORT="${PORT:-8099}"
PACKAGE="${FIREFOX_PACKAGE:-org.mozilla.firefox}"
OUT=android-results
mkdir -p "$OUT"

command -v adb >/dev/null || { echo "adb not found" >&2; exit 1; }
DEVICE=$(adb devices | awk 'NR>1 && $2=="device" {print $1; exit}')
[ -n "$DEVICE" ] || { echo "no device or emulator connected (adb devices)" >&2; exit 1; }
echo "device: $DEVICE"

python3 -m http.server "$PORT" --directory tests/e2e/pages >/dev/null 2>&1 &
SERVER=$!
pnpm exec web-ext run --source-dir dist --target=firefox-android --android-device "$DEVICE" \
  --firefox-apk "$PACKAGE" --no-config-discovery >"$OUT/web-ext.log" 2>&1 &
WEBEXT=$!
trap 'kill "$SERVER" "$WEBEXT" 2>/dev/null || true' EXIT INT TERM
sleep 25

adb -s "$DEVICE" shell am start -a android.intent.action.VIEW -d "http://10.0.2.2:$PORT/index.html" "$PACKAGE" >/dev/null
sleep 5
printf 'On the device: Menu > Extensions > "Toggle Rabiscador on this page". Press Enter when the bar shows. '
read -r _

SIZE=$(adb -s "$DEVICE" shell wm size | awk '{print $NF}' | tail -n 1)
W=${SIZE%x*}
H=${SIZE#*x}
X1=$((W / 4)); X2=$((W / 2)); Y1=$((H / 2)); Y2=$((H * 5 / 8))

adb -s "$DEVICE" shell input stylus swipe "$X1" "$Y1" "$X2" "$Y2" 400
sleep 1
adb -s "$DEVICE" exec-out screencap -p >"$OUT/1-stylus.png"
adb -s "$DEVICE" shell input touchscreen swipe "$X1" "$Y2" "$X2" "$Y1" 400
sleep 1
adb -s "$DEVICE" exec-out screencap -p >"$OUT/2-finger.png"

echo "saved $OUT/1-stylus.png and $OUT/2-finger.png"
echo "expected: the stylus stroke is drawn and the status reads 'Pen detected'; in auto mode the"
echo "finger swipe then scrolls the page and draws nothing."
