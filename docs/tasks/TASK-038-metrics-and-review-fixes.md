# TASK-038: Metrics and AI review fixes (CTO answers to TASK-037)

Status: in-progress
Deploy: none
Spec: docs/reports/TASK-037.md questions

1. **Approved, not caught:** when a `deps` failure turns green after Daniel adds `deps-approved` (label event before the passing run, no new code commit in between), count it as `approved` under "blocked packages", not as a catch. Real catches stay: a later commit that removes or changes the package. Tests for both.
2. **Silent AI review fails:** `ai-review` must end red if the run posted no review comment (sticky summary missing), with a clear message. Count those runs as `review-missing`, not as catches or flaky. Tests.
3. Re-run `trust-metrics` and refresh `METRICS-REPORT.md` and the README numbers.

Done when: `npm run check && npm run build` pass; opened as a PR.
