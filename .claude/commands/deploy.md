---
description: Deployer sets up GitHub Actions + Pages and (with approval) publishes
argument-hint: "[approve <repo-name> <public|private>]"
---
Use the **deployer** subagent to prepare deployment of this repo to GitHub Pages via GitHub Actions.

Approval given in this command: "$ARGUMENTS"
- If it says `approve <repo-name> <public|private>`, the deployer may run outward-facing steps (git init, gh repo create with that name and visibility, push, enable Pages, watch the run) for exactly that repo.
- Otherwise the deployer only prepares files and a local `_site/` build, then returns the exact commands that still need my approval. Show them to me and stop.

Report the Pages URL if it was deployed.
