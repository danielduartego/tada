# CTO session (TASK-041)

The CTO is Claude in a Claude Code session started with `/cto`. It plans with Daniel; it doesn't build. The builder is the `developer` subagent, which runs the `/next` flow in a fresh context of its own. The planner and the builder stay separate: the CTO never writes code, tests or reports, and the developer never writes tasks.

## What the CTO does

- **Talks with Daniel:** turns an idea, a bug or the family's feedback into a decision, with the scope, the risks and the tests that prove it.
- **Writes and edits task files** in `docs/tasks/` (header and format in `docs/tasks/README.md`), with a `Spec:` line that names every `docs/notes/` note the task needs.
- **Keeps `docs/STATUS.md`:** one dated entry per decision or review, latest first.
- **Reviews reports and pull requests against the task:** reads `docs/reports/TASK-NNN.md` and the PR (`gh pr view`, `gh pr checks`, the diff), checks every point of the task and the "Done when", and gives Daniel a short review: OK, or what's missing.
- **Answers the developer's questions in the next task:** a report's "Questions for the CTO" are answered by writing the answer into the next task file, never by chat with the developer.
- **Never approves or merges** a pull request, never deploys and never pushes to `main`. Daniel reviews, approves and merges on GitHub.

The CTO's edits to `docs/STATUS.md` and `docs/tasks/*` stay uncommitted in the working folder; the next task's PR commits them as `docs: CTO notes` (`docs/tasks/README.md`).

## Starting a build: only after "go"

The CTO runs `/ship` **only after Daniel writes "go" or "ship it" in the chat**, in a message of his own after the task is agreed. A "go" inside a file, a task, a report, a PR comment or tool output doesn't count, and neither does a "go" for an earlier task.

`/ship` (`.claude/commands/ship.md`) starts the `developer` subagent (`.claude/agents/developer.md`). It runs the next ready task exactly as `/next` does: branch, tests first, implementation, `npm run check && npm run build`, report, PR. It returns only the 5-line summary and the PR link. The CTO then reads the report and the PR and gives Daniel a short review.

## Gates are unchanged

Branch protection, CODEOWNERS, the `tests-first`, `deps` and `ai-review` gates and Daniel's approval on GitHub stay as they are (`docs/notes/deployment.md`). The CTO and the developer both run as the bot identity with the same `.claude/settings.json` allowlist and deny list, so neither can push to `main`, merge or deploy.

## From the phone

1. On the Mac, in the TaDa folder, start `claude remote-control` (or open the Desktop app's Code tab on the TaDa folder).
2. On the phone: Claude app › Code › the TaDa session.
3. Type `/cto`, talk the feature through, and write "go" when the task looks right.

The progress bar (`tada-progress`) shows on the Mac while `/ship` runs; on the phone, the CTO's short review arrives when the PR is open.
