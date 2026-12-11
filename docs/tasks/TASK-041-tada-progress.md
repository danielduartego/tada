# TASK-041: tada-progress, a progress bar for /next

Status: in-progress
Deploy: none
Spec: none (developer tooling). Daniel's request in chat, 2026-12-11. Written by Claude Code from that request; the CTO didn't write this task.

Daniel's request:

> Make a mod for this repo, "tada-progress", stored in the repo (not a marketplace):
>
> - A progress bar above the prompt for /next: task number and title, current step (tests first, implementing, checks, report, PR opened), and elapsed time.
> - /next reports each step to it; nothing else can.
> - No network calls, no shell commands, no reading files outside the repo.
> - Document it in docs/security/AGENT-POLICY.md and ship it as a task PR with tests.

Done when: the mod is in `.claude/skills/tada-progress/`; `claude plugin validate` and `claude plugin test` pass on it; CI tests cover its logic and its policy; `.claude/commands/next.md` reports each step; `docs/security/AGENT-POLICY.md` explains it; `npm run check && npm run build` pass; opened as a PR.
