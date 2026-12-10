# TASK-033: Trust metrics in TaskTracker

Status: in-review.
- A weekly job counts every PR into five trust numbers, and TaskTracker has a **Trust** tab that shows them with a weekly trend each.
- Commit links for TASK-001 to 027 now open the private archive.
- The two CTO answers to TASK-032 are in: `tests-first` passes Dependabot PRs by itself, and the AI review runs once per PR plus on Daniel's `ai-review` label.

## What changed

**Counting rules** (`packages/shared/src/trust.ts`, pure, tested; written up in `docs/security/METRICS.md`):
- Only settled PRs count (merged, or closed without merging), each in the ISO week (UTC) it closed. `not-counted` PRs, such as the TASK-032 demo #19, count nowhere.

| # | Number | Rule |
| --- | --- | --- |
| 1 | AI PRs merged | merged PRs labelled `ai-authored` |
| 2 | Issues caught, per layer | AI PRs only, each layer once per PR:<br>- scanner: `caught:scanner` or a failed CodeQL check;<br>- tests: `caught:tests` or a failed Unit, Rules, Functions or tests-first check;<br>- deps: `caught:deps` or a failed `deps` check;<br>- AI review: `caught:ai-review`;<br>- human: `caught:human` or Daniel requesting changes |
| 3 | Needed human changes | `human-changes`, or a commit by Daniel after the first review, as a share of merged AI PRs |
| 4 | Blocked packages | PRs of any author with a failed `deps` check; "refused" are those closed unmerged |
| 5 | Open to merge | merged AI PRs: median (the mean of the middle two for an even count) and 90th percentile (nearest rank), in hours |

- **Start date:** the 4-week measurement starts at the TASK-033 PR's merge and ends 28 days later. Until then the tab says it hasn't started.

**The job** (`scripts/trust-metrics.ts`):
- It reads every PR from the GitHub API with a read-only token: labels, commits, reviews, and check runs on every commit.
- It writes `tracker/metrics` and this week's snapshot `tracker/metrics-YYYY-WW` (`trackerMetricsDoc`, `trackerMetricsWeekDoc`). The existing `tracker/*` rule already lets only the `tracker` claim read them, so no rules change.
- `--report-only` writes just `docs/security/METRICS-REPORT.md`. `--dry` prints.

**`.github/workflows/metrics.yml`:**
- Runs Mondays at 14:00 UTC, and on demand.
- GitHub permissions are read-only: `pull-requests: read`, `checks: read`.
- It signs in to Firestore as the deploy account (Workload Identity, `main` only; that account already has `datastore.user`).
- The Markdown report goes into the run summary and a 90-day artifact.

**Trust tab** (`#trust` on `/task-tracker`):
- Board and Trust buttons in the bar.
- Five cards: value, a detail line (for example "scanner 1 · tests 0 · …") and weekly bars.
- Above them: the measurement dates, "counted since" and "updated … ago".
- Same dark look.

**Archive links:** `commitUrl` sends TASK-001 to 027 to `danielduartego/tada-archive` and TASK-028 onward to `danielduartego/tada`.

**`tests-first`:** `skipReason` passes `dependabot[bot]`'s PRs. A `no-tests` label still counts only from the owner, and anyone else's makes the check fail.

**`ai-review`:**
- It now runs on `opened`, `ready_for_review` and `labeled`, but a `labeled` run only goes ahead when the label is `ai-review` and Daniel added it. A final step removes the label.
- I dropped the concurrency group: a skipped `labeled` run (for example `ai-authored` added when the PR is opened) would otherwise cancel the real review.

**Also:**
- New labels `not-counted` and `ai-review`, both on GitHub; #19 is labelled `not-counted`.
- `scripts/trust-metrics.ts` is a code-owner path, because it writes production.
- METRICS.md, CLAUDE.md and the README describe all of this.
- `docs/security/METRICS-REPORT.md` holds the numbers so far.

## The numbers so far (from the live PRs)

`--report-only`, run by the bot: 10 PRs read, one week (2026-50).
- **AI PRs merged:** 2 (#17, #18).
- **Caught:** 1 by a scanner. That's CodeQL's `js/incomplete-sanitization` on #18, a real catch. Nothing caught by tests, deps, AI review or human.
- **Needed human changes:** 0%.
- **Blocked packages:** 0. The Dependabot PRs aren't settled yet, and #19 is `not-counted`.
- **Open to merge:** median 0.3 h, 90th percentile 0.4 h.

## Tests first

**255e517** `test: TASK-033 …`: only tests. 9 failed and 32 passed (the existing tests in the same files). The failures:
- `Cannot find module './trust'`;
- `trackerMetricsDoc is not a function`;
- `commitUrl is not a function`;
- `skipReason is not a function` (3);
- the AI review's triggers were still `opened, synchronize, …`;
- no `--remove-label ai-review`;
- `ENOENT … metrics.yml`;
- `not-counted` missing from METRICS.md.

**6aed31b** (the implementation): all pass.

One fix along the way: my first median used nearest rank, which gave 4 h where the test expected 7 h, the mean of 4 and 10. The test was right, so I fixed the code. The test is unchanged.

## Tests and build

`npm run check && npm run build` pass. `no-secrets` and `format:check` are clean.

| Suite | Tests | New |
| --- | --- | --- |
| Unit | 672 | 21:<br>- ISO weeks (incl. 53-week years), percentiles;<br>- each of the 5 rules, first-commit test failures, `not-counted`, weekly buckets, the start date;<br>- the 5 cards;<br>- the report (numbers only);<br>- the metrics doc paths;<br>- archive links;<br>- the tests-first skip (4);<br>- the AI review triggers and label removal;<br>- the metrics workflow |
| Firestore rules | 63 | none |
| Storage rules | 11 | none |
| Functions (on the emulators) | 53 | none |

**Not checked in a browser.** Seeing the Trust tab needs the `tracker` claim. Granting it, even on the emulator, goes through `tracker:grant`, which my policy denies. After the merge, the tab shows the numbers once the job has run once (step 2).

## Deploys after merge

`apps/admin/` and `packages/shared/` changed, so the path rules deploy **functions, admin and tv**. The functions and the TV don't use the new code; they deploy because shared changed.

## Daniel's steps

1. Review and merge. This PR touches code-owner paths: `.github/`, `scripts/trust-metrics.ts`, `packages/shared/src/paths.ts`, `functions/scripts/testsFirst*.ts`, `docs/security/`.
2. After the Deploy run, start the job once: Actions › metrics › Run workflow. Then open TaskTracker › Trust.
3. From then on it runs every Monday. The 4-week measurement starts at this merge.

## AI review on this PR (#20)

The second-model review (Sonnet) found 0 `[blocker]`, 2 `[should]` and 2 `[nit]`. I fixed all four:

1. **[should] Test failures on the tests-only first commit counted as catches.**
   - That commit fails by design, so the rule over-counted. It's a real bug, so I wrote the test first: 331f0e1, which failed with "expected 2 to be 1".
   - Fix: check runs now carry their commit's index, and test failures on the first commit don't count.
2. **[should] Too many API calls.** The job now fetches commits, reviews and check runs only for settled PRs (open ones never count).
3. **[nit] Labels are only as trustworthy as who can add them.** METRICS.md now says so.
4. **[nit] The start date relied silently on a branch prefix.** It's now the constant `MEASURE_START_BRANCH`, and the job logs when the measurement hasn't started.

This counts toward the measurement itself: Daniel or the CTO may add `caught:ai-review` to #20.

## Decisions

- **The report file is refreshed in task PRs, not by the weekly job.**
  - The job can't commit to `main`, because of branch protection.
  - A weekly bot PR would need CI that a `GITHUB_TOKEN` PR never triggers.
  - So the weekly report lives in the run summary and artifact, and each task PR runs `--report-only`.
- **Failed checks count as catches without a label.** That makes the numbers automatic, but a flaky run would over-count. METRICS.md says so, and labels remain the precise signal.
- **Weeks are in UTC,** so they match GitHub's times and don't depend on the family's zone.
- **The archive cut-off is TASK-027.** TASK-028 was the first commit of the public repo.

## Questions for the CTO

1. Should check failures count as catches automatically, as now, or only `caught:*` labels? Automatic is less work but counts flaky runs. Labels are exact but depend on someone adding them.
2. Should a weekly PR that only updates `METRICS-REPORT.md` exist, opened by the bot from the Action? Daniel would have to merge it each week, and it needs `no-tests`. Or is the artifact plus the task-PR refresh enough?
