# TASK-038: Metrics and AI review fixes (CTO answers to TASK-037)

Status: in-review.
- A `deps` failure that turns green after Daniel's `deps-approved` now counts as **approved**, not caught.
- An AI review that posts nothing now **ends red** with the `review-missing` annotation, and the metrics count those runs apart.
- The report and the README numbers are refreshed.

## What changed

**The counting rule** (`judgeFailure` in `packages/shared/src/trust.ts`). Each failed run is judged by the first pass of the same check after it:

| Verdict | When | Counts as |
| --- | --- | --- |
| `review-missing` | the run has the `review-missing` annotation | its own count (`reviewMissing`), never flaky or caught |
| `approved` | **new:** `deps` or `tests-first` passed after the owner added `deps-approved` / `no-tests` between the failure and the pass, even with a commit in between (#22).<br>As before: passed on the same commit. | held, not caught (still counted under blocked packages) |
| `catch` | it passed on a later commit before any such label | a catch for its layer |
| `flaky` | it passed on a plain re-run of the same commit | flaky |
| `open` | it never passed | nothing |

Only the owner's label counts, as in the gate itself.

**The job** (`scripts/trust-metrics.ts`):
- it reads each PR's label events (`issues/{n}/events`): which label, when, by whom;
- for failed `ai-review` runs it reads the run's annotation titles.

**The silent review** (`functions/scripts/reviewPosted.ts` and `.github/workflows/ai-review.yml`):
- The job records its start time.
- After the reviewer, it checks for a summary or inline comment by `github-actions[bot]` written or updated since then. The dependency gate's comment doesn't count.
- If there is none, the job fails with `::error title=review-missing::` "The AI review finished without posting anything on this PR. Daniel can add the ai-review label to run it again."
- The check imports only Node built-ins and runs with Node 24's type stripping, so the job needs no `npm ci`.

**Report and docs:**
- `METRICS-REPORT.md` has a new row, "AI review posted nothing".
- METRICS.md explains approved vs caught and `review-missing`.
- CLAUDE.md is updated.
- CODEOWNERS and RISK-PATHS list `reviewPosted.ts`, since it's gate logic.

## The numbers now

`METRICS-REPORT.md` covers 15 settled PRs:
- **AI PRs merged:** 7.
- **Caught:** 1 by a scanner (CodeQL on #18), 1 by the AI review (#20). **Dependency gate: 0.** #22 is now approved, not caught.
- **Blocked packages:** 3, 1 of them refused.
- **Flaky runs:** 1.
- **AI review posted nothing:** 0.
- **Median time to merge:** 0.2 h.

**#24's silent review still counts as 0.** That run ended green, before this check existed, so it has no `review-missing` annotation to count. The rule applies from this PR on. The README's numbers table therefore has no row for it, because a 0 there would mislead. It shows 7 AI PRs merged, and the rest matches the report.

## Tests first

**07785e9** `test: TASK-038 …`: only tests. 3 failed and 30 passed:
```
AssertionError: expected 1 to be +0                  (#22-style deps pass after the label counted as a catch)
AssertionError: expected undefined to be 1           (reviewMissing)
Error: Cannot find module './reviewPosted'
AssertionError: … ai-review.yml … to contain 'functions/scripts/reviewPosted.ts'
```
"Still a catch when a later commit fixed it before any label" passed from the start. That case must not change.

**23b681c** (the implementation): all pass.

## Tests and build

`npm run check && npm run build` pass on Node 24.24.0. `no-secrets` and `format:check` are clean.

| Suite | Tests | New |
| --- | --- | --- |
| Unit | 698 | 9:<br>- approved after the label;<br>- still a catch (and a bot label approves nothing);<br>- `review-missing` vs another ai-review failure;<br>- the posted check: summary, inline, sticky update, deps comment, old and other people's comments;<br>- the workflow step |
| Firestore rules | 63 | none |
| Storage rules | 11 | none |
| Functions (on the emulators) | 53 | none |

## Deploys after merge

**functions, admin and tv**, because `packages/shared/src/trust.ts` changed. The task's `Deploy` field says none, but the Deploy workflow follows the path rules.
- Only the admin's TaskTracker uses the changed code (the Trust tab).
- The functions and the TV redeploy unchanged.
- The `ai-review` workflow change takes effect for PRs opened after the merge.

## AI review on this PR (#25)

The review found 0 `[blocker]`, 1 `[should]` and 2 `[nit]`. I fixed all three, tests first: the test commit failed 2 of 35.

1. **[should] The approval rule ignored "no new code commit in between".**
   - The problem: a label added while a fixing commit was on its way would turn a real catch into `approved`.
   - Fix: approval now also requires the passing commit to have existed when the label was added (its commit date is at or before the label). A commit pushed after the label that makes `deps` pass is a catch again.
   - #22 stays approved: its passing commit came before the label.
2. **[nit] An unset owner matched a label event with no actor.** Fix: events with an empty actor never approve.
3. **[nit] The workflow assertion was vacuous**, because the string was in a comment. Replaced by an order check: the `reviewPosted.ts` step runs after the reviewer (`id: claude`) and before the label removal.

Unit tests: 698.

## Questions for the CTO

None.
