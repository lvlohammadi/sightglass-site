#!/bin/bash
# Copies the current product posters and screenshots from the app repository and optimises
# them into public/img (WebP, two widths each, plus the crops the landing page uses).
# Re-run whenever the app's docs/screenshots change.
#
#   scripts/sync-images.sh [path to an app checkout]
#
# By default it keeps a shallow clone of the app repository in .cache/app (git-ignored),
# creating it on first use and fetching origin/main each run. A checkout passed as the
# argument is only fetched and read with `git archive`, never changed. Set SG_REF to use
# another ref (with the default clone it must be a branch on origin).
set -euo pipefail
SITE="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(node -p "require('$SITE/sources.json').app.repository")"
REF="${SG_REF:-origin/main}"
if [ $# -ge 1 ]; then
  APP="$1"
  git -C "$APP" fetch --quiet origin
else
  APP="$SITE/.cache/app"
  if [ ! -d "$APP/.git" ]; then
    git clone --quiet --depth 1 "$REPO.git" "$APP"
  fi
  git -C "$APP" fetch --quiet --depth 1 origin "${REF#origin/}:refs/remotes/origin/${REF#origin/}"
fi
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
git -C "$APP" archive "$REF" docs/screenshots | tar -x -C "$TMP"
echo "screenshots from $(git -C "$APP" rev-parse --short "$REF") ($REF)"
rm -f "$SITE"/public/img/*.webp
cd "$SITE" && node scripts/optimise-images.mjs "$TMP/docs/screenshots"
git -C "$APP" rev-parse "$REF" > "$SITE/src/data/images-source.txt"
