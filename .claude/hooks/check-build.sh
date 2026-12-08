#!/usr/bin/env bash
# PostToolUse (Edit|Write|MultiEdit): typecheck + rebuild after src/ edits; regenerate docs after docs generator edits.
# Exit 2 feeds the error output back to Claude so it fixes it.
set -uo pipefail
f=$(jq -r '.tool_input.file_path // empty')
[ -z "$f" ] && exit 0
root="${CLAUDE_PROJECT_DIR:-$(pwd)}"
cd "$root" || exit 0
rel="${f#"$root"/}"
case "$rel" in
  src/*)
    out=$(bunx --bun tsc -p . 2>&1) || { echo "Typecheck failed after editing $rel:" >&2; echo "$out" | head -40 >&2; exit 2; }
    out=$(bun run build 2>&1) || { echo "bun run build failed:" >&2; echo "$out" | tail -20 >&2; exit 2; }
    ;;
  docs/examples.mjs|docs/build.mjs|docs/data/*)
    out=$(node docs/build.mjs 2>&1) || { echo "node docs/build.mjs failed:" >&2; echo "$out" | tail -20 >&2; exit 2; }
    ;;
esac
exit 0
