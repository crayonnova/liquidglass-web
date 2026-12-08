---
description: Developer implements and tests the next (or named) PLAN.md task
argument-hint: "[task, e.g. 'Phase 3 Tier 1: Tab Bar']"
---
Use the **developer** subagent to implement and test this task from PLAN.md: $ARGUMENTS

If no task is given, first use the **planner** subagent to pick the next smallest verifiable step and write its brief, then give that brief to the developer.

When the developer returns, show me: files changed, checks run with results, what was not verified, any `ponytail:` shortcuts, and its "Browser checks for the user" list (I do the browser testing; don't run a browser yourself). Then have the planner update the Status section of PLAN.md.
