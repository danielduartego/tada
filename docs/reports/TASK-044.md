# TASK-044: Label runs hide the required checks

Status: in-review. Any label now runs the full `tests-first` and `deps` gate under its real name, so the latest run of each workflow is always a real result. The dependency comment is written once per result, and two review-verdict nits from PR #30 are fixed.

## What changed

**`.github/workflows/tests-first.yml`, `deps.yml`** (item 1, the preferred design)
- The TASK-043 job-level `if:` and the `<check> (other label, ignored)` name are gone. The job is always named `tests-first` / `deps`.
- One concurrency group per PR, `<check>-<PR>-gate`, with `cancel-in-progress: false`. A label run waits for the run in progress and then runs the full gate on the same head, which gives the same result. It costs about a minute.
- Both rules hold. No label leaves the required check missing, since every run reports under the required name. No label turns it green on its own: the run does the full gate, and the `no-tests`/`deps-approved` checks still read who added the label.
- No `name:` in either file holds a `${{ }}` expression.

**`.github/workflows/deps-comment.yml`** (item 2)
- It runs only when the deps run's conclusion is `success` or `failure`. A cancelled or skipped run has no artifact.
- Its concurrency group is `deps-comment-<head branch>` with `cancel-in-progress: false`. Two deps runs that finish close together no longer race, which could have made two POSTs.
- Before it PATCHes, it reads the existing `<!-- deps-gate -->` comment. If the body is the same, it prints `Unchanged` and writes nothing.
- This file runs from `main`'s copy (`workflow_run`), so the change takes effect only after merge. On this PR the old copy runs, which already PATCHes one comment.

**`functions/scripts/reviewPosted.ts`** (item 3)
- New `parseMaxTurns()`: a missing, empty, blank, non-numeric or 0 value means no cap (`Infinity`). The CLI uses it, so `--max-turns ""` no longer reads as 0.
- `ReviewResult` gains `is_error` and `errors`. A `success` result past the cap is `turn-cap` only when neither is set. With either one set it is `review-failed`.
- What the execution file can show: the last `result` message's `is_error` flag and its `errors` list. It can't show failures that come from the action after the run, such as a failed post-processing step. Those still end as `review-failed` only if the result says so; otherwise a posted review past the cap reads as `turn-cap`.

**`docs/notes/deployment.md`** (item 4): the TASK-043 line now ends at the review verdict. A new TASK-044 line describes label runs and deps-comment.

## Tests

- `functions/scripts/reviewGates.test.ts`: the TASK-043 label block is replaced. For both workflows it checks:
  - the single gate group, with no `github.run_id`;
  - `cancel-in-progress: false`;
  - the plain job name and no job-level `if:`;
  - no `${{ }}` in any `name:`.
  It also checks deps-comment's conclusion filter and concurrency group, and that the unchanged check comes before the PATCH.
- `functions/scripts/reviewPosted.test.ts`:
  - a `success` result past the cap with `is_error` or `errors` is `review-failed`, and a clean one is still `turn-cap`;
  - `parseMaxTurns` cases;
  - a CLI run with `--max-turns ""` exits 1 as `review-failed` (it used to exit 0 as `turn-cap`).
- Tests first: commit `ab1423b`, 12 failing for the right reasons (workflow text, `parseMaxTurns is not a function`, `turn-cap` instead of `review-failed`). At the head they pass (43/43 in the two files).
- `npm run check && npm run build`: pass. Unit tests: 785, plus rules (63), functions (11) and the scripts suite (53).

## Deploys

None. These are workflows, a dev script and docs.

## Questions for the CTO

- The TASK-043 review [should] still applies: in the `gate` group, a third run that is pending can replace a second one that is pending. That is safe, because the run that replaces it reads the labels from its own event payload and becomes the latest run.
- Done when also says the merge box shows `tests-first` and `deps` as passed without a re-run. Only the PR itself can show that; the PR body records what it shows at open.
