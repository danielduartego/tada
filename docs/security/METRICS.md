# Measurement labels (TASK-032) and trust metrics (TASK-033)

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
| `not-counted` | the CTO or Daniel | a demo or test PR (like TASK-032's dummy-package PR): left out of every number |
| `ai-review` | **Daniel only** | run the second-model review again on this PR; the run removes the label (one review per PR otherwise) |
| `no-tests` | **Daniel only** | a docs-, config- or refactor-only PR with no failing test to write (skips `tests-first`; counts only when the owner added it) |

Rules:

- The labels are only as trustworthy as who can set them: anyone with triage access (the bot too) can add `caught:*`, `human-changes` and `ai-authored`. Only `deps-approved` and `no-tests` are checked for the owner.
- Add a `caught:*` label for each gate that caught something real, even if several did. A false alarm gets no label; note it in the PR instead.
- Add the labels before merging, or soon after; TaskTracker reads them from the merged PRs.
- `ai-authored` PRs without any `caught:*` or `human-changes` label count as "merged clean".

## How the numbers are counted (TASK-033)

`scripts/trust-metrics.ts` reads every PR from the GitHub API (labels, commits, reviews, check runs on every commit) and counts them with `computeTrust` (`packages/shared/src/trust.ts`, unit-tested). The `metrics` Action runs it every Monday and on demand, and writes `tracker/metrics` and a weekly snapshot `tracker/metrics-YYYY-WW`. TaskTracker's **Trust** tab shows them.

- Only settled PRs count (merged, or closed without merging), each in the ISO week (UTC) it was merged or closed. `not-counted` PRs are left out.
- **AI PRs merged:** merged PRs labelled `ai-authored`.
- **Issues caught** (AI PRs only, each layer at most once per PR). A failed check is a catch only when **a later commit made the same check pass**: code changed before it passed (TASK-034). Every check run counts, re-runs included.
  - scanner: `caught:scanner`, or a CodeQL failure fixed by a later commit;
  - tests: `caught:tests`, or a Unit tests, Rules tests, Functions tests or tests-first failure fixed by a later commit; failures on the PR's first commit don't count (tests first: it fails by design);
  - dependency gate: `caught:deps`, or a `deps` failure fixed by a later commit;
  - AI review: `caught:ai-review` (labels only: the review's comments can't be judged automatically);
  - human: `caught:human`, or Daniel requesting changes in a review.
- **Approved, not caught (TASK-038):** a `deps` (or `tests-first`) failure whose next pass comes after the owner added `deps-approved` (or `no-tests`) is approved, even if a commit came in between. A real catch is a later commit making it pass before any label.
- **AI review posted nothing (TASK-038):** the `ai-review` job ends red with the `review-missing` annotation when the reviewer posted no comment; those runs are counted apart, never as catches or flaky.
- **Flaky runs** (shown on the Trust tab, never catches): failed checks on AI PRs that passed on a plain re-run of the same commit. `deps` or `tests-first` passing on the same commit is Daniel's `deps-approved` or `no-tests` label, so it is neither a catch nor flaky. A failure that never passed isn't counted.
- **Needed human changes:** merged AI PRs with `human-changes`, or a commit by Daniel after the first review, as a share of merged AI PRs.
- **Blocked packages:** PRs of any author (Dependabot's too) with a failed `deps` check; "refused" are those closed without merging.
- **Open to merge:** hours from opening to merging, merged AI PRs: the median and the 90th percentile (nearest rank).
- **The 4-week measurement** starts when the TASK-033 PR merges.
- `docs/security/METRICS-REPORT.md` is the numbers only (no titles or names). The weekly run puts it in its summary and artifacts; task PRs refresh the file with `npx tsx scripts/trust-metrics.ts --report-only` (read-only GitHub token, no Firestore). There is no weekly metrics PR (CTO, TASK-034).
