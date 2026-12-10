# TASK-031: Lock down the agent and switch to pull requests

Status: in-review. From now on Claude Code works as the bot account `danielduartego-tadabot`:
- every task is a branch and a PR whose first commit holds only the tests;
- it can't push to `main`, merge, deploy, or read credentials.

This task is the first PR. **Branch protection is Daniel's step.** The bot has write access, not admin, so it can't turn protection on; `scripts/protect-main.sh` does it with Daniel's login (steps below).

## What changed

**`.claude/settings.json`** (committed):
- **Allow:** check, build, tests, lint, typecheck, format, emulators, dev, the emulator seed, `npm ci`, and git status, diff, log, show, fetch, `pull --ff-only`, add, commit, branch and switch. Pushes are allowed only to `task/*`. Also `gh pr create/view/checks`; `adb` connect, install, screencap, logcat and `shell am/pm`; and `ls`, `cat`, `grep`.
- **Deny:**
  - a bare `git push` and pushes to `main` in every refspec form, and `--force` or `-f`;
  - `git config`, `gh pr merge`, `gh auth` and branch-protection API calls;
  - `firebase deploy`, `firebase functions:secrets*` (also through npx), `gcloud` and `npm run deploy*`;
  - the scripts that write production: `tracker:*`, `seed:content`, `backfill:*`, `migrate:*`;
  - reading `.env*`, the bot token file, gcloud and Firebase CLI credentials, and `~/.ssh`, also through `cat` and `grep`.

**`docs/security/AGENT-POLICY.md`:**
- one row per rule, with its reason;
- the three layers: branch protection, then the bot's write-only access, then the permission lists;
- a plain note that the permission rules match command text, so they are a guard, not a wall.

**`agentPolicy.test.ts`** fails if:
- a key deny rule disappears;
- an allow rule mentions deploy, gcloud, secrets, production scripts, `--force` or `main`;
- any rule has no row in the policy doc;
- `.claude/settings.local.json` isn't gitignored.

**Bot identity:**
- Daniel put the bot's token in the gitignored `.claude/settings.local.json`, and the `.gitignore` line he added is in this PR.
- I set this folder's local git config: author `danielduartego-tadabot` (GitHub noreply address), and git's credential helper for github.com is `gh`, so pushes use the bot's `GH_TOKEN` and not the Mac's keychain login.
- Commits keep the `Co-Authored-By: Claude` trailer.
- New labels: `ai-authored` and `no-tests`.

**New `/next`** (`.claude/commands/next.md`):
1. Branch `task/NNN-…` from an up-to-date `main`.
2. Tests first: commit them alone and show their failure.
3. Implement, then run check and build.
4. Write the report and set `in-review`.
5. Push the branch and open a PR labelled `ai-authored`. Its body has the summary, the tests-first evidence, the report link, the risky paths touched and what will deploy.
6. Stop.

**`docs/tasks/README.md`:** the new status `in-review`, and the "Every task is a pull request" section replaces "Ship after every task". CLAUDE.md says the same.

**`tests-first` check** (`.github/workflows/tests-first.yml`, logic in `functions/scripts/testsFirst.ts`, runner `testsFirstRun.ts`). On every PR event, including label changes, it:
1. finds the PR's first commit on its own line of history: from the merge base, first parent, no merges;
2. requires that commit to hold only tests (`*.test.ts(x)`) and test data (`fixtures/`, `__snapshots__/`), and at least one test;
3. checks that commit out in a separate worktree and runs those tests there, grouped by suite (unit; Firestore rules, Storage rules and functions on the emulators, `demo-tada`). **Every suite must fail;**
4. runs the same tests at the PR head. **Every suite must pass.**

A PR labelled `no-tests` skips it, but only if the label was last added by the repo owner. The check reads the PR's label history, so a `no-tests` label added by the bot fails the check.

**TaskTracker:**
- The new status `in-review` is a column between In progress and Blocked, with an amber dot.
- A task in review shows "?" while its report asks something.

**`scripts/protect-main.sh`** (Daniel; `--dry-run` prints the request). It sets:
- PRs only, 1 approval, stale approvals dismissed;
- required checks Lint, Typecheck, Unit tests, Rules tests (emulators), Functions tests (emulators), Build and tests-first. They must come from GitHub Actions and be up to date with `main`;
- no force pushes or deletion; admins included.

## Tests first (this PR)

**b732a18** `test: TASK-031 tests first`. Only tests, run before the code existed: 6 failed, and 5 passed (pure checks that need no new code). They failed for the right reasons:
- `Cannot find module './testsFirst'`;
- `ENOENT … .claude/settings.json` and `… AGENT-POLICY.md`;
- the board had 5 columns where 6 were expected, and the in-review task didn't show "?".

**dd0c4ac** (the implementation): all of them pass.

## Tests and build

`npm run check && npm run build` pass. `no-secrets` and `format:check` are clean.

| Suite | Tests | New |
| --- | --- | --- |
| Unit | 627 | 15:<br>- tests-first: test files, first-commit contents, suites, commands, verdicts, the owner-only label;<br>- the agent policy (4);<br>- TaskTracker: 6 columns, grouping, "?" in review |
| Firestore rules | 63 | none |
| Storage rules | 11 | none |
| Functions (on the emulators) | 53 | none |

## Daniel's steps

1. Review this PR.
2. With your own login, run `bash scripts/protect-main.sh` from the repo root (`--dry-run` shows the request first). It drops the bot's `GH_TOKEN` for that call.
3. The PR then needs the 7 checks green and your approval. Approve and merge.
4. The merge deploys the admin site only, because of the TaskTracker page. Until the TASK-030 variables are set, that Deploy run stops at "Deploy is not set up", and TaskTracker isn't synced.

## Decisions

- **Protection by script, not by the bot.** The task says "via gh api". The bot's token can't do it, and using Daniel's admin login from an agent session would defeat the lockdown, so the script is Daniel's to run.
- **Every suite must fail at the first commit, not every file.** That runs the emulator suites once each and still catches a test commit that tests nothing new.
- **The first commit must hold only tests.** Otherwise "fails first" proves little.
- **The `no-tests` label counts only from the owner,** because the bot has triage rights and could add labels itself.
- **The admin TaskTracker page changed** (`apps/admin/`), so the merge **will deploy the admin site**. That's the only target: the deploy plan maps `apps/admin/` → admin.

## Questions for the CTO

1. Who sets a task to `done` after the merge? The bot can't push to `main`. Options:
   - the next task's PR flips the previous one;
   - TaskTracker treats a merged `in-review` task as done.
2. tests-first is strict: a task that's only a refactor or a rename has no failing test to write. Should those be `no-tests` (Daniel's label), or should the check accept "tests changed and pass at both ends" for refactors?
