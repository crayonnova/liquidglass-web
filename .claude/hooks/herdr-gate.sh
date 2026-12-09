#!/usr/bin/env bash
# Herdr is for the parent Claude session only.
# Child = LG_SUBAGENT=1 (exported in a herdr pane before `herdr agent start`)
#      or agent_id in hook input (in-process Agent-tool subagent).
#   SessionStart: tell only the parent to load the herdr skill.
#   PreToolUse Bash|Skill: block herdr in children.
set -euo pipefail
in=$(cat)
event=$(jq -r '.hook_event_name // empty' <<<"$in")
child=0
[ "${LG_SUBAGENT:-}" = 1 ] && child=1
[ -n "$(jq -r '.agent_id // empty' <<<"$in")" ] && child=1

case "$event" in
  SessionStart)
    [ "${HERDR_ENV:-}" = 1 ] && [ "$child" = 0 ] && echo 'HERDR ACTIVE: this session runs inside a Herdr pane and Herdr use is pre-authorized in this project. Before your first reply, invoke the Skill tool with skill "herdr" to load its full instructions.'
    [ "$child" = 1 ] && echo 'SUBAGENT: you are a delegated subagent. Do not use herdr or the herdr skill; do your task and report back.'
    ;;
  PreToolUse)
    [ "$child" = 0 ] && exit 0
    hit=$(jq -r '(.tool_input.command // "") + " " + (.tool_input.skill // "")' <<<"$in")
    if grep -Eq '(^|[^[:alnum:]_-])herdr([^[:alnum:]_-]|$)' <<<"$hit"; then
      echo "Blocked: only the parent session may use herdr. Report back instead of delegating." >&2
      exit 2
    fi
    ;;
esac
exit 0
