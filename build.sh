#!/usr/bin/env bash
# Needs bun (or swap for: npx esbuild src/index.ts --bundle --format=esm --minify --outfile=dist/glisse.js)
set -euo pipefail
cd "$(dirname "$0")"
bun build src/index.ts --minify --target=browser --outfile=dist/glisse.js
bun build src/index.ts --target=browser --outfile=dist/glisse.dev.js
# IIFE build for classic <script src> and window.Glisse
bun build src/index.ts --minify --target=browser --format=iife --global-name=Glisse --outfile=dist/glisse.iife.js 2>/dev/null || true
cp vendor/glisse/src/styles.css dist/glisse.css
