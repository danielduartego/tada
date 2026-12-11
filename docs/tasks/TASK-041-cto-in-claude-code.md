# TASK-041: Run the CTO role inside Claude Code

Status: in-progress
Deploy: none
Spec: Daniel 2026-12-11: talk to the CTO from the desktop Code tab or the phone (Remote Control), agree on a feature, and have the CTO start the build after his OK, without opening VS Code. Keep the planner and builder separate.

1. **CTO session:** add `docs/notes/cto.md` with the CTO's role (from this chat's practice): talk with Daniel, write and edit task files and `docs/STATUS.md`, review reports and PRs against the task, answer the developer's questions in the next task, never approve or merge.
   - Add a `/cto` command that loads it plus `docs/STATUS.md` (latest 15 entries only) and `docs/tasks/README.md`.
2. **Developer as a subagent:** `.claude/agents/developer.md` runs the current `/next` flow in its own fresh context, with the same allowlist and deny list, and returns only the 5-line summary and the PR link.
   - The CTO starts it with `/ship` (which runs the next ready task in that subagent) **only after Daniel writes "go" or "ship it" in the chat**. Write that rule into `cto.md` and the command.
   - The CTO then reads the report and the PR and gives Daniel a short review.
3. Branch protection, the gates and Daniel's approval on GitHub are unchanged. The CTO and the developer both use the bot identity and can't merge.
4. Document the phone flow in `docs/notes/cto.md`:
   - start `claude remote-control` (or the Desktop Code tab) in the TaDa folder on the Mac;
   - on the phone, Claude app › Code › the TaDa session;
   - `/cto`.
5. Update `README.md` "How it's built" and the pipeline image text: "CTO session (Claude Code) → developer subagent".

6. **tada-progress (TASK-042):** the mod starts a run only for the repo's own `/next` and refuses calls from subagents. Make `/ship` show the bar too: the CTO session reports the steps from the subagent's progress, or the mod also accepts the repo's `/ship`. Keep its other limits, and update its policy test and `AGENT-POLICY.md`.

Done when: a dry run in the report: `/cto`, a short planning exchange, "go", `/ship` opens a PR via the subagent; `npm run check` passes; opened as a PR.
