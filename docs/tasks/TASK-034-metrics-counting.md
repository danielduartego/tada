# TASK-034: Metrics counting rule (CTO answers to TASK-033)

Status: in-progress
Deploy: auto
Spec: docs/reports/TASK-033.md questions; docs/security/METRICS.md

1. **Catches:** keep automatic counting from failed checks, but count a failed check as a catch only if a later commit on the PR changed code before that check passed. A failure that passes on a plain re-run with no new commit is `flaky`, not a catch; count flaky runs separately and show them on the Trust tab. Labels `caught:*` still add catches by hand. Tests for real catch, flaky re-run, and the tests-first commit (already excluded).
2. **No weekly metrics PR.** The weekly Action keeps the snapshot in Firestore and the artifact; `docs/security/METRICS-REPORT.md` is refreshed only inside normal task PRs. Remove any code that would open a weekly PR.
3. Label PR #20 `caught:ai-review` if the metrics job doesn't already count it (the AI review found 2 `[should]` items that were fixed before merge); note it in the report.

Done when: `npm run check && npm run build` pass; Trust tab shows flaky runs; opened as a PR.
