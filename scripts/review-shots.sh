#!/bin/bash
# Full-page screenshots for review, taken with headless Chrome (no window), its own
# throwaway profile, against a running `npm run preview` (http://localhost:4322 by default).
#   scripts/review-shots.sh <path> <width> <height> <dark|light> <out.png>
set -euo pipefail
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
P="$1"; W="$2"; H="$3"; SCHEME="$4"; OUT="$5"
BASE="${REVIEW_BASE:-http://localhost:4322/sightglass-site/}"
PROFILE="$(mktemp -d)"; trap 'rm -rf "$PROFILE"' EXIT
S=1; [ "$SCHEME" = light ] && S=1 || S=0
"$CHROME" --headless=new --no-first-run --no-default-browser-check --disable-extensions --user-data-dir="$PROFILE" \
  --hide-scrollbars --force-device-scale-factor=1 --window-size="$W,$H" --blink-settings=preferredColorScheme=$S \
  --virtual-time-budget=4000 --screenshot="$OUT" "$BASE$P" >/dev/null 2>&1
