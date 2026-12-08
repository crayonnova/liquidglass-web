#!/usr/bin/env bash
# PreToolUse (Edit|Write|MultiEdit): block edits to the upstream reference and to build output.
set -euo pipefail
f=$(jq -r '.tool_input.file_path // empty')
[ -z "$f" ] && exit 0
root="${CLAUDE_PROJECT_DIR:-$(pwd)}"
rel="${f#"$root"/}"
case "$rel" in
  vendor/*) echo "Blocked: vendor/ is the untouched upstream Glisse source (v1.0.2). Port into src/ instead." >&2; exit 2 ;;
  dist/*)   echo "Blocked: dist/ is build output. Edit src/ and run ./build.sh." >&2; exit 2 ;;
esac
exit 0
