# TASK-043: AI review turn cap, cancelled required checks

Status: in-review. The reviewer gets 10 turns on Haiku and 14 on Sonnet, posts one summary and at most 5 inline comments, and a review that posted but ran past its cap ends green with a warning. Labels other than `no-tests`/`deps-approved` no longer start, cancel or fake a `tests-first` or `deps` run.

## What changed

**`functions/scripts/reviewPlan.ts`**
- `HAIKU_MAX_TURNS = 10` and `SONNET_MAX_TURNS = 14` replace `MAX_TURNS = 6`.
- The plan carries `maxTurns` for its model, and the CLI prints it as `max_turns`. It prints an empty value when there is no review.

**`functions/scripts/reviewPosted.ts`**
- `reviewVerdict({ posted, outcome, result, maxTurns })` returns one of:
  - `review-missing` when nothing was posted, whatever the reviewer step did (TASK-038, unchanged);
  - `ok` when the review posted and the reviewer step passed;
  - `turn-cap` when it posted and failed only on the cap. That means the result is `error_max_turns`, or `success` with more turns than the cap, as on PR #29 (9 turns against 6);
  - `review-failed` when it posted and failed for any other reason, or with no result.
- `lastResult()` reads the last `result` entry from the action's execution file.
- The CLI takes `--outcome`, `--max-turns` and `--execution-file`. `turn-cap` prints `::warning title=turn-cap::` and exits 0; the two failures print `::error` and exit 1.

**`.github/workflows/ai-review.yml`**
- The reviewer step has `continue-on-error: true`. The "Did the review post anything?" step passes it the step outcome, the cap and the execution file, so that step alone sets the job's colour.
- The prompt asks for one summary comment and at most 5 inline comments, says each comment costs a turn, and puts the remaining findings in the summary.
- "Why the review failed" also runs when the reviewer step failed but the job stayed green.

**`.github/workflows/tests-first.yml`, `deps.yml`** (item 4). The label filter lives in the workflow expressions, not in a script. `reviewGates.test.ts` checks the exact text. Why it is built this way:
- GitHub can't filter `pull_request` triggers by label name, so every label still starts a workflow run.
- A job-level `if:` alone would not be safe. A skipped job reports success, so adding `ai-authored` would turn a red `tests-first` green.
- So a label the gate doesn't read gets:
  - `if:` false, so the job skips;
  - a different job name, `tests-first (other label, ignored)` / `deps (other label, ignored)`. The skipped check never lands on the required name;
  - its own concurrency group (`…-${{ github.run_id }}`), so it can't cancel or displace a real run.
- Real runs (opened, synchronize, reopened, and the `no-tests`/`deps-approved` labels) share the group `…-gate` with `cancel-in-progress: false`.
- `deps-comment.yml` skips a `deps` run that concluded `skipped`, since that run has no artifact to post.

**Tests:** `reviewPlan.test.ts` (caps per model, CLI output), `reviewPosted.test.ts` (verdicts, `lastResult`, CLI exit codes and annotations) and `reviewGates.test.ts` (prompt limits, `continue-on-error` and the check step's flags, label filter, group and name for both gates, `deps-comment` skip).

**Docs:** a TASK-043 line in `docs/notes/deployment.md`.

## Tests and build

- Tests-first commit: 19 of the new or changed tests failed on missing exports (`HAIKU_MAX_TURNS`, `reviewVerdict`, `lastResult`), on `maxTurns` missing from the plan, and on the workflow text.
- At the head: all pass. `npm run check && npm run build` pass, including `no-secrets`.
- One lint fix along the way: `no-fallthrough` after `process.exit(1)` in a `switch`. It now sets `process.exitCode = 1` and returns.

## Deploys

None. Only workflows, dev scripts, tests and docs changed.

## Review usage (item 5)

The turns and cost of this PR's own review come from its "Review usage" step once the run finishes. I opened the PR, so I can't read them before writing this report. The CTO can read them from the run log. This PR has about 390 changed lines of code, so it gets Sonnet with 14 turns.

## Questions for the CTO

- The job `name:` expression runs on a skipped job. If GitHub shows a skipped job's name as the raw expression instead of its value, the name still isn't `tests-first`/`deps`, so the required check stays safe. Worth a look in this PR's checks: adding `ai-authored` at open should show `tests-first (other label, ignored)` as skipped.
- Branch protection still requires `tests-first` and `deps` by name. That is unchanged and correct.
