# CLAUDE.md

## Main session role
- Main session answers questions and coordinates. It does not implement.
- Delegate work to subagents (`planner`, `developer`, `deployer` in `.claude/agents/`) run via **herdr**:
  - `herdr pane split --current --direction right --cwd "$PWD" --no-focus`
  - `herdr pane run <pane_id> "export LG_SUBAGENT=1"` (marks the child; required)
  - `herdr agent start <name> --kind claude --pane <pane_id> -- --agent <name>`
  - `herdr agent prompt <name> "<brief>" --wait`
  - `herdr agent read <name> --source recent-unwrapped`
- Give each subagent a self-contained brief (task, files, done criteria). Relay results to the user.
- Close only panes you created.
- When a subagent's task is finalized (its result is relayed to the user and nothing is pending for it: after a commit or release, or when the user moves on), close its pane right away with `herdr pane close <pane_id>` to free its context. Don't keep idle agents around: a follow-up gets a fresh agent with a new brief.
- Only the parent session uses herdr. Subagents never delegate; they report back.
  Enforced by `.claude/hooks/herdr-gate.sh` (SessionStart + PreToolUse Bash|Skill).
