# TaDa task inbox

How the team works:

- **Daniel** (founder) sets direction in chat with Claude (the CTO).
- **Claude, the CTO** (claude.ai, connected to this folder) turns that direction into tasks here, reviews reports and code, and writes the next task.
- **Claude Code, the developer** (VS Code) runs `/next`: picks up the next ready task, builds it, tests it, commits it, writes a report, and stops.

## Task files

`docs/tasks/TASK-NNN-short-name.md`, with this header:

```
Status: ready | in-progress | in-review | done | blocked | postponed
Deploy: auto | none | rules | functions | admin | tv | all
Spec: sections of docs/SPEC.md to read
```

`/next` skips `postponed` tasks; the CTO switches them to `ready` when it's their turn. `in-review` means the PR is open and waiting for Daniel; Daniel's merge makes it `done` (TASK-031).

Only the CTO writes tasks. Only Claude Code changes `Status` and writes `docs/reports/TASK-NNN.md`.

## Every task is a pull request (TASK-031)

Claude Code never pushes to `main`, never merges and never deploys. The full steps are in `.claude/commands/next.md`; the rules are in `docs/security/AGENT-POLICY.md`.

1. **Branch** `task/NNN-short-name` from an up-to-date `main`.
2. **Tests first:** the first commit holds only the new or changed tests (`test: TASK-NNN …`). They must fail there for the right reason. The `tests-first` check verifies this on the PR: they fail at the first commit and pass at the head. Docs- or config-only PRs skip it only when Daniel adds the `no-tests` label.
3. **Implement**, commit `TASK-NNN: <title>`, and get `npm run check && npm run build` passing. If they can't pass, the task is `blocked` and the PR is a draft.
4. **Report** (`docs/reports/TASK-NNN.md`) and status `in-review`, then push the branch and open the PR (labelled `ai-authored`): summary, test-first evidence, report link, risky paths touched, what will deploy.
5. **Daniel** reviews, approves and merges. `main` is protected: PRs only, 1 approval, the CI jobs and `tests-first` required. The merge starts the Deploy workflow (TASK-030): CI, then only the targets whose files changed (`firestore/` or `storage/` → rules, `functions/` → functions, `apps/admin/` → admin, `apps/tv/` → tv, `packages/shared/`, `package*.json` → functions, admin and tv, `firebase.json` → all; docs, tests, fixtures and dev scripts → nothing), then `tracker:sync`. After the merge, the CTO or Daniel sets the task to `done` in the next task's PR.

## Privacy (the repo is public)

Reports, commits, PRs, screenshots and fixtures never contain real names, addresses, emails, phone numbers, IPs or device names. Screenshots only from seeded/emulator data, or blurred. See `docs/PRIVACY-RULES.md`.

## Report files

`docs/reports/TASK-NNN.md`: what changed (files), test and build results, deploys and live URLs, decisions made, questions for the CTO, anything blocked.
