# TASK-043: AI review turn cap, cancelled required checks

Status: in-progress
Deploy: none
Spec: PR #29's ai-review posted its review (0 blocker, 1 should, 1 nit) and then failed: "Claude reported a successful result after 9 turns, exceeding the configured maximum of 6". The action counts turns more than we assumed; posting inline comments costs turns too. TASK-040 set `MAX_TURNS = 6`.

1. In `functions/scripts/reviewPlan.ts`, set the cap to 10 for Haiku and 14 for Sonnet (export both, write the one for the model in `max_turns`). Update `reviewPlan.test.ts` first.
2. In the prompt in `.github/workflows/ai-review.yml`, ask for one summary comment and at most 5 inline comments, so a review fits in its turns.
3. A review that ran out of turns but posted its comments must not fail red: when the only error is the turn cap and `reviewPosted.ts` finds the comments, end green with a warning. A review that posted nothing still fails as `review-missing` (TASK-038). Test it.
4. **Cancelled required checks.** On #29, adding the `ai-authored` label at open started a second `tests-first` and `deps` run; the concurrency group cancelled one, and the cancelled run became the latest result for a required check, so merging was blocked. In `tests-first.yml` and `deps.yml`, run on `labeled`/`unlabeled` only for the labels they read (`no-tests`, `deps-approved`), and don't cancel a run that is in progress (`cancel-in-progress: false`, or a group that includes the event action). Test the label filter if it's in a script; otherwise explain it in the report.
5. Report the turns and cost of this PR's own review from the "Review usage" step.

Done when: check+build pass; this PR's ai-review is green; opened as a PR.
