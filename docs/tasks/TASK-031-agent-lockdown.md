# TASK-031: Lock down the agent and switch to pull requests

Status: in-progress
Deploy: none
Spec: Daniel's plan steps 2–4. After this task Claude Code never pushes to `main` and never deploys.

1. **`.claude/settings.json`** (committed): permission allow and deny lists.
   - Allow: npm/npx scripts for check, build, test, emulators, `git` (status, diff, add, commit, branch, switch, push to non-main branches), `gh pr create/view/checks`, `adb` (connect, install, screencap, logcat, shell am/pm), read-only `ls/cat/grep`.
   - Deny: `git push` to `main`, `git push --force`, `firebase deploy`, `firebase functions:secrets*`, `gcloud`, `npm run deploy*`, reading `.env*`, `~/.config/gcloud`, `~/.config/configstore/firebase-tools.json`, `~/.ssh`.
   - Document each rule's reason in `docs/security/AGENT-POLICY.md`.
2. **Bot identity:** Claude Code uses the bot GitHub account's token for `git` and `gh` (read from `GH_TOKEN` in `.claude/settings.local.json`, gitignored). Commits authored as the bot, with `Co-Authored-By: Claude`. Label every PR `ai-authored`.
3. **New `/next` flow** (`.claude/commands/next.md` and `docs/tasks/README.md`):
   1. Read the task; create branch `task/NNN-short-name`.
   2. **Tests first:** commit the new or changed tests alone (`test: TASK-NNN …`), run them, confirm they fail for the right reason.
   3. Implement; commit; run `npm run check && npm run build`.
   4. Write the report; set status `in-review`; push the branch; open a PR with the task title, a summary, the test-first evidence, the report link, and the risky paths touched.
   5. Stop. Merge and deploy are Daniel's.
   - Add status `in-review` to the README and TaskTracker columns.
4. **CI check `tests-first`:** on PRs, check out the PR's first commit and run the changed test files; they must fail there and pass at the PR head. PRs labelled `no-tests` (docs or config only, approved by Daniel) skip it.
5. **Branch protection on `main`** via `gh api`: PRs required, 1 approval, required checks (CI jobs and `tests-first`), no force pushes, admins included, dismiss stale approvals.
6. Ship this task itself as the first PR (branch protection is turned on as the last step, via the PR).

Done when: settings and policy committed, `/next` updated, branch protection on, this PR opened by the bot and waiting for Daniel.
