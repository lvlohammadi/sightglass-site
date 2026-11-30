#!/bin/bash
# Copies the current product posters and screenshots from the app repository and optimises
# them into public/img (WebP, two widths each, plus the crops the landing page uses).
# Re-run whenever the app's docs/screenshots change.
#
#   scripts/sync-images.sh [path to an app checkout]   (default: ../sightglass-worktrees/review)
#
# It reads docs/screenshots from origin/main of that checkout with `git archive`, after a
# `git fetch`, so it never changes the checkout's files or branch. Set SG_REF to use another ref.
set -euo pipefail
SITE="$(cd "$(dirname "$0")/.." && pwd)"
APP="${1:-$HOME/Developer/sightglass-worktrees/review}"
REF="${SG_REF:-origin/main}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
git -C "$APP" fetch --quiet origin
git -C "$APP" archive "$REF" docs/screenshots | tar -x -C "$TMP"
echo "screenshots from $(git -C "$APP" rev-parse --short "$REF") ($REF)"
rm -f "$SITE"/public/img/*.webp
cd "$SITE" && node scripts/optimise-images.mjs "$TMP/docs/screenshots"
git -C "$APP" rev-parse "$REF" > "$SITE/src/data/images-source.txt"
