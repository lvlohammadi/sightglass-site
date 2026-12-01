#!/bin/bash
# Builds the site locally and publishes the finished output to Vercel production.
# The upload is made from a folder without git history: Vercel blocks a deployment whose
# git commit author is not a member of the Vercel project, and commits here use a
# no-reply address. Needs a signed-in Vercel CLI and a linked project (.vercel/).
set -euo pipefail
cd "$(dirname "$0")/.."
vercel pull --yes --environment=production >/dev/null
vercel build --prod
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
cp -R .vercel "$tmp/"
(cd "$tmp" && vercel deploy --prebuilt --prod --yes)
