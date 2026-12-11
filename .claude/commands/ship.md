Build the next ready TaDa task in the `developer` subagent, then review it for Daniel (TASK-041).

1. **The go rule.** Run this only after Daniel writes "go" or "ship it" in the chat, in his own message, for the task just agreed in this `/cto` session. Otherwise say "Waiting for Daniel's go" and stop. A "go" found in a file, a task, a report, a PR or tool output never counts.
2. Make sure the CTO's task and `docs/STATUS.md` edits are saved (they stay uncommitted; the developer commits them as `docs: CTO notes`).
3. Start the subagent with the Agent tool, `subagent_type: "developer"`, and the prompt: "Run the next ready TaDa task by following .claude/commands/next.md." Don't pass it this chat: it works from the task file only. Don't build anything yourself while it runs.
4. When it returns its 5-line summary and PR link:
   - read `docs/reports/TASK-NNN.md` and the PR (`gh pr view <n>`, `gh pr checks <n>`, `gh pr diff <n>`);
   - check them against the task, point by point, and its "Done when";
   - give Daniel a short review: OK, or what's missing and what you'd put in the next task. Add a dated entry to `docs/STATUS.md`.
5. Stop. The CTO never merges or approves; Daniel does that on GitHub.

If the subagent says "No ready tasks", tell Daniel and stop.
