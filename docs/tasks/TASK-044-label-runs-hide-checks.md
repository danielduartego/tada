# TASK-044: Label runs hide the required checks

Status: in-progress
Deploy: none
Spec: docs/notes/deployment.md. On PR #30 (TASK-043), `tests-first` and `deps` both passed, but the merge box showed them as "Expected — Waiting for status" and merging was blocked. The `ai-authored` label at open started a second run of each workflow, which TASK-043 skips under another name (`tests-first (other label, ignored)`). The merge box counts only the latest run of each workflow for the head commit, so the skipped run hid the passing one. Re-running the passing runs was the workaround.

1. **A label the gate doesn't read must never leave the required check missing, and must never turn it green on its own.** Preferred: drop the other-label name and `if:` from TASK-043, and let any label run the full gate under its real name (`tests-first`, `deps`), in the shared `…-gate` concurrency group with `cancel-in-progress: false`. The extra run costs about a minute and gives the same result. Pick another design only if it's simpler and meets both rules; explain it in the report.
2. `deps-comment.yml`: keep it posting once per real result. A repeat run with the same result must not post a second comment.
3. AI review nits from #30: `--max-turns ""` must read as no cap (`Infinity`), not 0. Add a `reviewVerdict` case: the reviewer step failed, the result is `success` over the cap, and the execution file shows another error. It must be `review-failed`, not `turn-cap`. If the execution file can't show that, say so in the report.
4. Update `reviewGates.test.ts` for the new workflow text, and the TASK-043 line in `docs/notes/deployment.md`.

Done when: check+build pass; opened as a PR labelled `ai-authored` at open; the merge box shows `tests-first` and `deps` as passed (not "Expected") without anyone re-running them, and no check is named with a raw `${{ }}` expression.
