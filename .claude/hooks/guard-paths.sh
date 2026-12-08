#!/usr/bin/env bash
# PreToolUse (Edit|Write|MultiEdit): block edits to build output.
set -euo pipefail
f=$(jq -r '.tool_input.file_path // empty')
[ -z "$f" ] && exit 0
root="${CLAUDE_PROJECT_DIR:-$(pwd)}"
rel="${f#"$root"/}"
case "$rel" in
  dist/*)   echo "Blocked: dist/ is build output. Edit src/ and run bun run build." >&2; exit 2 ;;
esac
exit 0
