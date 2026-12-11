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
Spec: the docs/SPEC.md sections and docs/notes/<topic>.md notes to read
```

`Spec:` names every note the task needs (`docs/notes/weather.md`, …; the index is in CLAUDE.md): `/next` reads only those, so a missing note means missing context (TASK-040).

`/next` skips `postponed` tasks; the CTO switches them to `ready` when it's their turn. `in-review` means the PR is open and waiting for Daniel. Merging the PR makes it `done`: the post-merge `tracker:sync` reads the merge from `main`'s history, so nobody edits the file again (TASK-032).

Only the CTO writes tasks. Only Claude Code changes `Status` and writes `docs/reports/TASK-NNN.md`.

## Every task is a pull request (TASK-031)

Claude Code never pushes to `main`, never merges and never deploys. The full steps are in `.claude/commands/next.md`; the rules are in `docs/security/AGENT-POLICY.md`.

1. **Branch** `task/NNN-short-name` from an up-to-date `main`.
2. **Tests first:** the first commit holds only the new or changed tests (`test: TASK-NNN …`). They must fail there for the right reason. The `tests-first` check verifies this on the PR: they fail at the first commit and pass at the head. Docs- or config-only PRs skip it only when Daniel adds the `no-tests` label.
3. **Implement**, commit `TASK-NNN: <title>`, and get `npm run check && npm run build` passing. If they can't pass, the task is `blocked` and the PR is a draft.
4. **Report** (`docs/reports/TASK-NNN.md`) and status `in-review`, then push the branch and open the PR (labelled `ai-authored`): summary, test-first evidence, report link, risky paths touched, what will deploy.
5. **Daniel** reviews, approves and merges. `main` is protected: PRs only, 1 approval, the CI jobs and `tests-first` required. The merge starts the Deploy workflow (TASK-030): CI, then only the targets whose files changed (`firestore/` or `storage/` → rules, `functions/` → functions, `apps/admin/` → admin, `apps/tv/` → tv, `packages/shared/`, `package*.json` → functions, admin and tv, `firebase.json` → all; docs, tests, fixtures and dev scripts → nothing), then `tracker:sync`. The merged task shows as `done` in TaskTracker.

## CTO notes in task PRs (TASK-032)

The CTO edits `docs/STATUS.md` and `docs/tasks/*` directly in the working folder and can't push. Every task PR commits whatever of those is uncommitted, unchanged, as its own commit `docs: CTO notes` (after the tests-first commit, which must hold only tests).

## Review gates (TASK-032)

- **Code owners:** PRs touching a risky path (`docs/security/RISK-PATHS.md`) need Daniel's review as code owner.
- **Dependency gate** (`deps`): a new or upgraded direct dependency, or a new high or critical advisory, blocks the PR until Daniel adds `deps-approved`. A comment lists every new package with its downloads, license, maintainers and install scripts.
- **Second-model review** (`ai-review`): Claude (Sonnet) comments once per PR (when it opens or leaves draft) with `[blocker]`, `[should]` and `[nit]` findings, and again when Daniel adds the `ai-review` label. It never approves or blocks.
- **Dependabot PRs** pass `tests-first` by themselves; CI, `deps` and Daniel's approval still apply.
- **Labels for measurement:** `docs/security/METRICS.md`. The Trust tab in TaskTracker shows the numbers (TASK-033).

## Privacy (the repo is public)

Reports, commits, PRs, screenshots and fixtures never contain real names, addresses, emails, phone numbers, IPs or device names. Screenshots only from seeded/emulator data, or blurred. See `docs/PRIVACY-RULES.md`.

## Report files

`docs/reports/TASK-NNN.md`: what changed (files), test and build results, deploys and live URLs, decisions made, questions for the CTO, anything blocked.
