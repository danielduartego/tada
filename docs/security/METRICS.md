# Measurement labels (TASK-032)

These labels on PRs measure how much the AI writes, and which gate catches its mistakes. TASK-033 shows the counts in TaskTracker. The measurement starts once the gates are live (this task merged) and runs for 4 weeks after TASK-033 merges.

| Label | Who adds it | When |
| --- | --- | --- |
| `ai-authored` | the bot, on every PR it opens | the PR was written by Claude Code |
| `caught:scanner` | the CTO or Daniel | CodeQL, secret scanning, Dependabot alerts, osv-scanner or `npm audit` found a real problem in the PR |
| `caught:tests` | the CTO or Daniel | a CI job or `tests-first` failed for a real problem (not a flaky run) |
| `caught:deps` | the CTO or Daniel | the dependency gate stopped a package that shouldn't go in, or an upgrade needed changes first |
| `caught:ai-review` | the CTO or Daniel | the second-model review found a real problem (tagged `[blocker]` or `[should]`) that the author fixed |
| `caught:human` | the CTO or Daniel | Daniel or the CTO found a real problem none of the gates caught |
| `human-changes` | the CTO or Daniel | a human changed the PR's code before merging (more than the CTO's doc notes) |
| `deps-approved` | **Daniel only** | he approves the PR's new or upgraded direct dependencies (the gate counts it only when the owner added it) |
| `no-tests` | **Daniel only** | a docs-, config- or refactor-only PR with no failing test to write (skips `tests-first`; counts only when the owner added it) |

Rules:

- Add a `caught:*` label for each gate that caught something real, even if several did. A false alarm gets no label; note it in the PR instead.
- Add the labels before merging, or soon after; TaskTracker reads them from the merged PRs.
- `ai-authored` PRs without any `caught:*` or `human-changes` label count as "merged clean".
