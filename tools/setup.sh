#!/usr/bin/env bash
# Builds /tmp/glisse-ref: upstream glisse (real React render, for reference markup) + the jsdom smoke harness.
# Idempotent. REPO (default: the repo this script lives in) is baked into the copied smoke.mjs.
set -euo pipefail
REPO="${REPO:-$(cd "$(dirname "$0")/.." && pwd)}"
OUT=/tmp/glisse-ref
mkdir -p "$OUT" && cd "$OUT"
[ -f package.json ] || bun init -y >/dev/null
if [ ! -d node_modules/glisse ] || [ ! -d node_modules/jsdom ] || [ ! -d node_modules/react-dom ]; then
  bun add react react-dom glisse@1.0.2 jsdom
fi
rm -rf examples smoke
cp -r "$REPO/vendor/glisse/site/src/examples" examples
cp "$REPO/tools/ref-markup.tsx" "$REPO/tools/smoke.mjs" .
cp -r "$REPO/tools/smoke" smoke
echo "$REPO" > repo-path
echo "ready: $OUT (repo $REPO)"
