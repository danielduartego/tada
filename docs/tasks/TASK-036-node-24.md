# TASK-036: Move to Node 24 LTS

Status: in-progress
Deploy: auto
Spec: CTO answer to TASK-035: Firebase 13.5 declares `node >= 24.12`; we run Node 22.

- `.nvmrc`, `engines` in every `package.json`, and all GitHub workflows (CI, deploy, deps, tests-first, metrics, ai-review) move to Node 24 LTS (>= 24.12).
- Functions runtime: check Google's Cloud Functions runtime list. If `nodejs24` is generally available (not preview), move `functions` to it; otherwise keep `nodejs22`, note why in CLAUDE.md, and add a reminder line to `docs/STATUS.md`.
- Run the full suite and build on 24; note anything that changed. The Capacitor Android build keeps whatever Node it needs.

Done when: CI green on Node 24, opened as a PR; report says which functions runtime was chosen and why.
