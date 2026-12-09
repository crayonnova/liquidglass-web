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
- Only the parent session uses herdr. Subagents never delegate; they report back.
  Enforced by `.claude/hooks/herdr-gate.sh` (SessionStart + PreToolUse Bash|Skill).
