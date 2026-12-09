#!/usr/bin/env bash
# Deploys origin/main to evra.world (Cloudflare Worker "madeline") from a clean temporary copy.
# Why: opennextjs-cloudflare bakes every .env* file in the folder into the worker, so building
# in this folder would ship your local dev secrets. The live site gets only .env.live.
# Usage: bash scripts/deploy-live.sh [--dry]   (--dry builds and lists the baked env vars, no deploy)
set -euo pipefail
REPO=$(git rev-parse --show-toplevel)
[ -f "$REPO/.env.live" ] || { echo "Missing $REPO/.env.live (the live site's env vars; ask a teammate)"; exit 1; }
git -C "$REPO" fetch -q origin main
# Not in system Temp: a stray node_modules there breaks the TypeScript check. Not inside REPO: its .env files would be read.
TMP="$(dirname "$REPO")/.evra-deploy-$$"; mkdir "$TMP"
trap 'rm -rf "$TMP"' EXIT
git -C "$REPO" archive origin/main | tar -x -C "$TMP"
cp "$REPO/.env.live" "$TMP/.env.local"
cd "$TMP"
npm ci --no-audit --no-fund
npx opennextjs-cloudflare build
node -e "import(require('url').pathToFileURL('.open-next/cloudflare/next-env.mjs').href).then(m=>console.log('Env baked into the worker:', Object.keys(m.production).join(', ')))"
if [ "${1:-}" = "--dry" ]; then echo "Dry run: not deployed."; exit 0; fi
npx opennextjs-cloudflare deploy
