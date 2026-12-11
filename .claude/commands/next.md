Run the next TaDa task as a pull request (TASK-031). Never push to `main`, never merge, never deploy.

**Progress bar (TASK-042):** when the `mcp__tada-progress__step` tool is there (the repo's tada-progress mod), report each step with it as you reach it. If it isn't there, skip these calls. A refused call never stops the task.

1. Read `docs/tasks/README.md`. Find the lowest-numbered task in `docs/tasks/` with `Status: ready`. If there is none, say "No ready tasks" and stop.
2. Read the task, the `docs/SPEC.md` sections and `docs/notes/` notes its `Spec:` line lists, and the files the task touches. Nothing else: no full-repo scans, no notes it doesn't name (TASK-040). From an up-to-date `main` (`git switch main && git pull --ff-only`), create the branch `task/NNN-short-name` (the task file's name). Set its status to `in-progress`; that change goes in the implementation commit.
3. **Tests first.** Report `{ step: 'tests', task: 'TASK-NNN', title: '<the task title>' }`. Write the new or changed tests for the task, and nothing else. Run them and confirm they fail for the right reason (a missing function or column, a wrong value), not a typo or a broken import of existing code. Commit them alone: `test: TASK-NNN <what they test>`. Keep the failing output for the PR. Test data (`fixtures/`) may go in the same commit. Never weaken or skip a test later to make it pass.
4. Implement. Report `{ step: 'implementing' }`. Follow CLAUDE.md. Commit `TASK-NNN: <title>` (more commits are fine). Report `{ step: 'checks' }`, run `npm run check && npm run build` and fix failures (report `implementing` again while fixing, then `checks`).
5. If `docs/STATUS.md` or `docs/tasks/*` has uncommitted changes you didn't make (the CTO's), commit them unchanged as `docs: CTO notes`, after the tests commit.
6. Report `{ step: 'report' }`. Write `docs/reports/TASK-NNN.md` (format in the README; keep it under 120 lines, details go in the PR), set the task to `in-review`, and commit both. If check or build still fails, set `blocked` instead and say why.
7. Push the branch: `git push -u origin task/NNN-short-name`. Open a PR with `gh pr create --base main --label ai-authored` (add `--draft` when blocked):
   - title: `TASK-NNN: <title>`;
   - body: a short summary; **Tests first**: the test commit's hash and its failing output (a few lines), then the passing run; the report's link; **Risky paths touched**: every path the PR changes that matches `.github/CODEOWNERS` (explained in `docs/security/RISK-PATHS.md`), or "none"; **New dependencies**: any, or "none" (they need Daniel's `deps-approved`); what will deploy after merge (the README's path rules).
   - Docs- or config-only PRs with no tests: say so in the body; Daniel decides on the `no-tests` label.
   - Once the PR is open, report `{ step: 'pr' }`.
8. Stop. Don't start the next task. Merging, deploying and TaskTracker are Daniel's and GitHub Actions' (a merged PR shows its task as done). Print a 5-line summary for Daniel with the PR link.
