# TASK-033: Trust metrics in TaskTracker

Status: in-progress
Deploy: auto (through the merge pipeline)
Spec: Daniel's plan step 8; TaskTracker (TASK-022)

Measure for 4 weeks, starting when this merges.

- `scripts/trust-metrics.ts`, run weekly by a scheduled Action (Mondays) and on demand: read PRs, labels, reviews, checks and Dependabot/osv results from the GitHub API and write `tracker/metrics` (and a weekly snapshot `tracker/metrics-YYYY-WW`).
- Numbers per week and total:
  1. AI-authored PRs merged (`ai-authored`).
  2. Issues caught per layer: scanner (CodeQL, secret scanning, osv failures and `caught:scanner`), tests (`tests-first` and CI test failures before merge, `caught:tests`), dependency gate (blocked runs, `caught:deps`), AI review (`caught:ai-review`), human (`caught:human`, changes requested by Daniel).
  3. % of AI PRs that needed human changes (commits by Daniel after the first review, or `human-changes`).
  4. Blocked or suspicious packages (dependency gate blocks, packages refused).
  5. Time from PR open to merge (median and 90th percentile).
- TaskTracker: a **Trust** tab with the five numbers, a weekly trend for each, and the start date. Same openbot-style look.
- Export: `docs/security/METRICS-REPORT.md` regenerated weekly (numbers only, no personal data), for Daniel's write-ups.

- CTO answer to TASK-028: TaskTracker links commits of TASK-001 to 027 to `danielduartego/tada-archive` (private, Daniel can open it); TASK-028 onward to `danielduartego/tada`.

- CTO answers to TASK-032 (do these too): (a) `tests-first` passes automatically for PRs by `dependabot[bot]` (CI, deps and AI review still apply); (b) run `ai-review` only on `opened`, `ready_for_review`, and when Daniel adds the `ai-review` label (remove the label after the run), so each PR normally gets one review.

Done when: the job runs, the tab shows the current numbers from the PRs so far, tests for the counting rules pass; shipped as a PR.
