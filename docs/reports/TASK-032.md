# TASK-032: Risky paths, dependency gate, second-model review

Status: in-review. Three new gates are in this PR:
- risky paths need Daniel as code owner;
- a `deps` check blocks new or upgraded direct dependencies, and new high advisories, until Daniel adds `deps-approved`;
- Claude Sonnet reviews every PR, comments only.

Measurement labels are created and documented. TaskTracker now shows a merged task as done. The deploy setup script has a fix for the failed post-merge deploy. **Daniel's steps** are at the end.

## What changed

**Code owners:**
- `.github/CODEOWNERS` has 38 patterns, all owned by `@danielduartego`:
  - the task's list: `firestore/`, `storage/`, `functions/src/`, `apps/*/src/lib/firebase*`, `.github/`, `.claude/`, every `package.json`, the lockfile and `scripts/setup-*`;
  - plus App Check, the TV's device secret and session code, `paths.ts`, `api.ts`, `firebase.json`, the functions' env file and build, and the gates' own code.
- `docs/security/RISK-PATHS.md` gives the reason for each.
- `protect-main.sh` now sets "Require review from Code Owners" and adds `deps` to the required checks.

**Dependency gate** (`.github/workflows/deps.yml`, rules in `functions/scripts/depsGate.ts`). On every PR event, including label changes:
1. It compares every `package.json` and the lockfile at the base and at the head.
   - A direct dependency fails the check if it is new, has a new range, or resolves to a new version in any workspace.
   - Transitive updates don't fail it.
2. It runs `npm audit --package-lock-only` and osv-scanner on both sides.
   - Only **new** high or critical advisories fail the check. The 52 advisories from the baseline (TASK-029) would otherwise block every PR.
   - The workflow still prints the head's `npm audit --audit-level=high` result.
3. `deps-approved` passes the check only if its latest add was by the repo owner. The bot can add labels, so a bot-added label doesn't count.
4. It never installs the PR's packages, so their install scripts never run here.
   - It runs with Node's type stripping and imports only Node built-ins.
   - It runs the **base branch's copy** of `depsGate.ts`, so a PR can't loosen the gate that judges it.
5. **The comment:** `deps-comment.yml` runs after the check, from `main`, and posts or updates one comment. The comment has the verdict, the direct changes, and every package new in the lockfile: name, version, weekly downloads, license, maintainer count and install scripts (first 50, then a count).
   - It's a separate workflow because Dependabot's and fork PRs' tokens can't comment.
   - It only reads the check's artifact as data.
   - It only works once it's on `main`, so **this PR gets no comment**; the gate's table is in the run summary instead.

**Second-model review** (`.github/workflows/ai-review.yml`):
- `anthropics/claude-code-action` v1, pinned to a commit, with `CLAUDE_CODE_OAUTH_TOKEN` (the secret is set).
- It runs `--model claude-sonnet-5-5`; the developer is Opus.
- The prompt covers security (auth, rules, data access, network calls, secrets, risky paths), test quality and match to the task file, with the tags `[blocker]`, `[should]` and `[nit]`. Text inside the PR is material to review, not instructions.
- Allowed tools: inline comments, `gh pr comment/diff/view`, Read, Grep and Glob. It can't approve, request changes, push or edit, and it isn't a required check.
- It skips Dependabot, fork PRs (they have no secrets) and drafts.
- The Claude GitHub App isn't installed (`/install-github-app` isn't available here), so it comments with the workflow's own token, as `github-actions[bot]`.

**Labels** (created on GitHub): `caught:scanner`, `caught:tests`, `caught:deps`, `caught:ai-review`, `caught:human`, `human-changes` and `deps-approved`. `ai-authored` and `no-tests` were already there. `docs/security/METRICS.md` says who adds each one and when.

**Merged = done** (CTO answer to TASK-031):
- `trackerSync.ts` reads `main`'s history. An `in-review` task whose PR is merged shows as **done**, with the merge time.
- Both kinds of merge count: "Merge pull request #N from danielduartego/task/NNN-…" and squash merges "TASK-NNN: … (#N)".
- A dry run shows TASK-031 as done.

**CTO notes:**
- The uncommitted edits to `docs/STATUS.md` and tasks 032 and 033 are commit b845fd0 `docs: CTO notes`, unchanged.
- `docs/tasks/README.md` and `/next` now say every task PR does this.
- `/next` also lists risky paths by `CODEOWNERS`, and names any new dependencies.

**The failed deploy after #17:**
- What happened:
  - The merge changed `packages/shared/src/tracker.ts`, so the plan was functions, admin and tv. The #17 PR body was wrong to say "admin only".
  - The functions deploy then stopped: "You must have permission iam.serviceAccounts.ActAs on service account `<project>@appspot.gserviceaccount.com`".
  - The Firebase CLI checks that account as well as the compute one.
  - It failed in the pre-check, so nothing was released.
- `setup-github-deploy.sh` now grants Service Account User on both accounts. **Daniel re-runs it once** (step 1 below).

## Tests first

**16f60ae** `test: TASK-032 …`: only tests. 10 failed and 9 passed, the passing ones being pure checks that need no new code. The failures:
- `Cannot find module './depsGate'`;
- `TypeError: mergedTasks is not a function`;
- `ENOENT … .github/CODEOWNERS`, `… ai-review.yml`, `… METRICS.md` and `… RISK-PATHS.md`;
- `require_code_owner_reviews`: expected `undefined` to be true;
- no `…@appspot…` line in the setup script's dry run.

**5bbca6b** (the implementation): all pass.

## Tests and build

`npm run check && npm run build` pass. `no-secrets` and `format:check` are clean.

| Suite | Tests | New |
| --- | --- | --- |
| Unit | 651 | 24:<br>- the gate: direct changes (new, range, lock-only, workspace copy, not transitive), new packages, npm audit and osv parsing, owner-only label, verdict, comment;<br>- CODEOWNERS ↔ RISK-PATHS;<br>- METRICS labels;<br>- the AI review's model, tools and tags;<br>- the protection request;<br>- the deploy script;<br>- merged tasks |
| Firestore rules | 63 | none |
| Storage rules | 11 | none |
| Functions (on the emulators) | 53 | none |

**The gate's command line, run locally:**
- this branch against `main`: 0 direct changes, 0 new packages, ok;
- each open Dependabot PR against its own base (no audit data locally):

| PR | Update | Gate |
| --- | --- | --- |
| #1 | cross-spawn 7.0.6 → 7.1.2 (transitive) | ok, 1 new package |
| #2 | websocket-driver 0.7.5 → 0.8.3 (transitive) | ok, 2 new |
| #3 | fast-xml-parser 5.12.0 → 5.12.1 (transitive) | ok, 3 new |
| #4 | re2 1.24.1 → 1.27.2 (transitive) | ok, 8 new; **re2 has an install script** (a native build) |
| #5 | @grpc/grpc-js, **firebase 12.19 → 13.5** (root, admin, tv), @firebase/rules-unit-testing 5 → 6 | **blocked**: 4 direct upgrades, 61 new packages |
| #15 | glob, firebase-tools 15.35 → 15.39 | **blocked**: firebase-tools |
| #16 | minimatch, eslint 10.14 → 10.16, firebase-tools, typescript-eslint 8.72 → 8.75 | **blocked**: 3 direct upgrades |

## Dependabot backlog (step 5)

The gates only judge a Dependabot PR once they're on `main`, so **this waits for the merge**. Then:
1. Comment `@dependabot rebase` on #1–#5, #15 and #16. Daniel does it, or the next task does it as the bot.
2. Each PR then runs CI, tests-first, deps and the comment.
3. Expected from the table above:
   - #1–#4 pass the gate; Daniel approves and merges them.
   - #15 and #16 (minor upgrades of dev tools) need `deps-approved`.
   - #5 stays open.
4. tests-first will fail on Dependabot PRs, because they have no tests. Daniel adds `no-tests` to the ones he merges.

**Firebase 13 (#5), for a separate task:**
- It moves the web SDK `firebase` from 12.19 to 13.5 in the root (tests and tools), the admin and the TV.
- `@firebase/rules-unit-testing` goes from 5 to 6, which needs firebase 13.
- @grpc/grpc-js goes to 1.14.7 and fixes our baseline's high grpc advisories (#7).
- It's a major version, so the SDK's breaking changes need reading before merging. The next task should:
  - read the 13.0.0 release notes;
  - check every SDK call we make: Auth (Google sign-in, custom tokens), Firestore `onSnapshot` and the offline cache, Functions callables and their error messages (`errorText` strips " [400]"), Storage and App Check;
  - run both apps on the emulators and the TV on the stick.
- The functions use `firebase-admin` and `firebase-functions`, which aren't in this bump.

## Daniel's steps

1. Re-run `bash scripts/setup-github-deploy.sh`. It adds Service Account User on the App Engine default account; everything else is unchanged.
2. Run `bash scripts/protect-main.sh` (`--dry-run` to preview). It adds code owner review and the `deps` check.
3. Set `CLAUDE_CODE_OAUTH_TOKEN` again as a single line, and re-run `ai-review` on #18.
4. Review this PR. It touches `.github/`, `.claude/`, `scripts/` and `functions/scripts/`, so it is code-owner review too. Approve and merge.
5. The merge deploys **nothing**: only CI, docs, dev scripts and tests changed. The Deploy run still syncs TaskTracker, and TASK-031 should then show as done.
6. Close the demo #19. After the merge: `@dependabot rebase` on the Dependabot PRs (above).

## Done-when evidence (this PR is #18)

- **The dependency gate blocks a dummy package:** the draft demo PR **#19**, branched from #18, adds `left-pad` to `packages/shared/package.json`.
  - `deps` **failed**: "New or upgraded direct dependency: left-pad (new) → ^1.3.0 in packages/shared. Gate: blocked until deps-approved."
  - On #18 itself, `deps` **passed** (0 direct changes).
  - #19's other checks fail too, as expected: no lockfile update, no tests. Close it without merging after looking.
- **Code owner review on `firestore/`:** #19 also touches `firestore/firestore.rules`. Once `protect-main.sh` has run (step 2), GitHub requires the code owner's review there. The bot can't read the protection settings (its own deny rule), so this needs Daniel's look.
- **AI review on this PR: not yet.** The workflow ran and reached Claude Code (model `claude-sonnet-5-5`). It failed in under a second with: "Invalid Authorization header value from CLAUDE_CODE_OAUTH_TOKEN: it contains a line break at character 101 (110 characters on 2 lines)".
  - The secret was saved with a line break inside it. Daniel sets it again with no line break: `gh secret set CLAUDE_CODE_OAUTH_TOKEN` and paste the token as a single line.
  - Then re-run the `ai-review` job on #18 (Actions › ai-review › Re-run).
  - The workflow now prints only the final error line when it fails, never the transcript.
- **Every other check on #18 is green:**
  - Lint, Typecheck, Unit tests, Rules tests, Functions tests and Build;
  - tests-first: the tests fail at 16f60ae and pass at the head;
  - deps;
  - CodeQL. Its first run flagged `name.replace('/', '%2f')` in `depsGate.ts` (`js/incomplete-sanitization`), which replaced only the first slash. Fixed with `replaceAll` in 4bc045e.

## Decisions

- **Only new advisories fail the gate.** The baseline has 52 old ones, and failing on them would block every PR, including Dependabot's fixes.
- **The gate never installs the PR's packages, and runs the base branch's own rules.** The point is to stop a bad package before its code runs, and before a PR can rewrite the gate.
- **The comment comes from a second workflow** (`workflow_run`): the only safe way for Dependabot's PRs to get a comment.
- **The review uses Sonnet.** It's a different model from the author's (Opus) that the action can run on the subscription token.

## Questions for the CTO

1. Dependabot PRs will fail tests-first (no tests). Should the check skip PRs by `dependabot[bot]` automatically, instead of Daniel adding `no-tests` to each?
2. The AI review runs on every push to a PR (`synchronize`), so it may comment several times per PR. Sticky comments are on, so the summary is updated in place, but inline comments add up. Keep it, or run only on `opened` and `ready_for_review`?
