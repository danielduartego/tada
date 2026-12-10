# TASK-034: Metrics counting rule (CTO answers to TASK-033)

Status: in-review. A failed check now counts as a catch only when a later commit made the same check pass. A pass on a plain re-run of the same commit is a **flaky run**, counted apart and shown as a sixth card on the Trust tab. There's no weekly metrics PR, and PR #20 is labelled `caught:ai-review`.

## What changed

**The rule** (`judgeFailure` in `packages/shared/src/trust.ts`). Each failed check run is judged by the first pass of the same check after it, ordered by commit and then by finish time:

| The first pass after the failure | Verdict | Counts as |
| --- | --- | --- |
| is on a later commit (code changed) | `catch` | a catch for its layer (scanner, tests, deps) |
| is on the same commit, after a re-run | `flaky` | a flaky run, never a catch |
| `deps` or `tests-first` passing on the same commit | `approved` | neither: that's Daniel's `deps-approved` or `no-tests` label |
| never comes | `open` | nothing |

- Test failures on the PR's first commit still don't count; that commit fails by design under tests first.
- `caught:*` labels still add catches by hand.
- The AI review layer stays label-only.
- Blocked packages still count any failed `deps` check.

**The job** (`scripts/trust-metrics.ts`):
- It reads check runs with `filter=all`, so re-runs are included.
- It records each run's `completed_at`.

**Trust tab and report:**
- A sixth card, **Flaky runs**: total and weekly trend, with the detail "failed checks that passed on a re-run with no new commit (not catches)".
- A "Flaky runs" row in `METRICS-REPORT.md`.
- Older Firestore docs without the field show 0.

**No weekly PR:**
- Nothing to remove; no code ever opened one.
- A test now checks that `metrics.yml` never creates a PR.
- METRICS.md says the report is refreshed only in task PRs.

**PR #20:** labelled `caught:ai-review`, because the job counts AI review catches only from the label. The review found 2 `[should]` items that were fixed before merge.

**Docs:** the counting rules in `docs/security/METRICS.md` and the CLAUDE.md line.

## The numbers now (`docs/security/METRICS-REPORT.md`)

- 10 settled PRs.
- **AI PRs merged:** 3 (#17, #18, #20).
- **Caught:** 1 by a scanner (CodeQL on #18, fixed by the next commit) and 1 by the AI review (#20, the label). Nothing caught by tests, the dependency gate or a human.
- **Flaky runs: 1.** It's `ai-review` on #18's last commit: it failed on the secret with a line break, then passed when re-run after Daniel fixed the secret. It's a setup failure, not a code catch, and the rule files it correctly.
- The 4-week measurement has started: #20 merged.

## Tests first

**3bc19f4** `test: TASK-034 …`: only tests. 6 failed and 22 passed. The failures:
- the catches test: the old rule counted a deps failure on the first commit;
- `flakyRuns`: expected `undefined` to be 0;
- a re-run pass counted as a catch: expected 1 to be 0;
- a never-passing failure and the label passes counted as catches;
- the Trust cards: 5 where 6 were expected;
- the report had no "Flaky runs" row;
- `trust-metrics.ts` didn't read check runs with `filter=all`.

The no-weekly-PR test passed from the start, which shows there was nothing to remove.

The tests commit also changed the existing catches test and the first-commit test. Under the new rule a failure needs a later passing run, so those tests' data now includes the passing run; their expected counts are unchanged.

**0870067** (the implementation): all pass.

## Tests and build

`npm run check && npm run build` pass. `no-secrets` and `format:check` are clean.

| Suite | Tests | New |
| --- | --- | --- |
| Unit | 677 | 5:<br>- flaky re-run;<br>- never passed and label passes;<br>- check runs with `filter=all`;<br>- no weekly PR;<br>- several passes and a missing finish time (after the review).<br>3 changed: catches, first commit, cards and report |
| Firestore rules | 63 | none |
| Storage rules | 11 | none |
| Functions (on the emulators) | 53 | none |

**Not checked in a browser:** the tab needs the `tracker` claim, which the agent can't grant itself. After the merge, run Actions › metrics, then open TaskTracker › Trust.

## Deploys after merge

`packages/shared/` changed, so **functions, admin and tv**. Only the admin's Trust tab changes visibly.

## AI review on this PR (#21)

The review found 0 `[blocker]`, 1 `[should]` and 2 `[nit]`.

1. **[should] Check runs weren't paginated.** With re-runs included, a commit with more than 100 runs would lose the later ones and turn a catch or a flaky run into `open`.
   - Fixed: `checkRuns()` in `scripts/trust-metrics.ts` reads every page until `total_count`.
2. **[nit] The two workflow tests only match text.** Left as is: the review itself calls this acceptable, because `judgeFailure`'s tests carry the real coverage.
3. **[nit] No test for a run without a finish time, or for several passes after one failure.**
   - Added one test with both.
   - It passed right away: the code already handled both cases. It adds coverage, not a fix.
4. **The review couldn't confirm #20's label.** It's there: `ai-authored,caught:ai-review`.

## Also this session

The Mac's disk filled up (ENOSPC) in the middle of this task. I deleted my own scratch files from earlier tasks (TASK-026 recordings and the TASK-029 semgrep venv, about 1.8 GB), which brought it to 4 GB free. Nothing of Daniel's was touched.

## Questions for the CTO

None.
