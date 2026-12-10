# TaDa task inbox

How the team works:

- **Daniel** (founder) sets direction in chat with Claude (the CTO).
- **Claude, the CTO** (claude.ai, connected to this folder) turns that direction into tasks here, reviews reports and code, and writes the next task.
- **Claude Code, the developer** (VS Code) runs `/next`: picks up the next ready task, builds it, tests it, commits it, writes a report, and stops.

## Task files

`docs/tasks/TASK-NNN-short-name.md`, with this header:

```
Status: ready | in-progress | done | blocked | postponed
Deploy: auto | none | rules | functions | admin | tv | all
Spec: sections of docs/SPEC.md to read
```

`/next` skips `postponed` tasks; the CTO switches them to `ready` when it's their turn.

Only the CTO writes tasks. Only Claude Code changes `Status` and writes `docs/reports/TASK-NNN.md`.

## Ship after every task (approved by Daniel; deploys moved to GitHub Actions in TASK-030)

Every finished task ends with:

1. `npm run check && npm run build` passing. If they fail, nothing is pushed and the task is `blocked`.
2. Push to GitHub: `git push origin main` (repo: https://github.com/danielduartego/tada).
3. Publish to Firebase: **only through GitHub Actions.** The push starts the Deploy workflow (`.github/workflows/deploy.yml`): CI again, then the targets whose files changed (`firestore/` or `storage/` → rules, `functions/` → functions, `apps/admin/` → admin, `apps/tv/` → tv, `packages/shared/`, `package*.json` → functions, admin and tv, `firebase.json` → all; docs, tests, fixtures and dev scripts → nothing), then `tracker:sync`. Never run `npm run deploy:*` locally. Watch the run (`gh run watch`), and put its result and the live URLs in the report; a failed deploy makes the task `blocked`. The `Deploy` field says what the task expects to go out; `none` means the run should deploy nothing.
4. Update TaskTracker: the Deploy workflow runs `npm run tracker:sync` after every push to `main`. Until the deploy variables are set (TASK-030), run it by hand after the report's last commit.

## Privacy (the repo is public)

Reports, commits, PRs, screenshots and fixtures never contain real names, addresses, emails, phone numbers, IPs or device names. Screenshots only from seeded/emulator data, or blurred. See `docs/PRIVACY-RULES.md`.

## Report files

`docs/reports/TASK-NNN.md`: what changed (files), test and build results, deploys and live URLs, decisions made, questions for the CTO, anything blocked.
