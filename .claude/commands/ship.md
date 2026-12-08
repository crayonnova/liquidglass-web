---
description: Full loop - plan, develop, verify, then deploy (deploy only with approval)
argument-hint: "[goal] [approve <repo-name> <public|private>]"
---
Act as the orchestrator for one full cycle. Goal: $ARGUMENTS

1. **Plan:** use the **planner** subagent to assess status, update PLAN.md, and return a brief for the next smallest verifiable unit of work toward the goal.
2. **Develop:** give that brief to the **developer** subagent. If its report shows failing or skipped checks, send it back once with specifics. If it still fails, stop and report to me.
3. **Review:** have the **planner** update PLAN.md `## Status` with what was actually verified.
4. **Deploy:** only if the arguments contain `approve <repo-name> <public|private>`, use the **deployer** subagent with that approval. Otherwise skip deployment and tell me the command to run (`/deploy approve <name> <visibility>`).

Finish with a short summary: what changed, what was verified, what's pending.
