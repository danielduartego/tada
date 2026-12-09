# TASK-032: Risky paths, dependency gate, second-model review

Status: ready
Deploy: none
Spec: Daniel's plan steps 5–7

1. **CODEOWNERS** (`@danielduartego` required) for: `firestore/`, `storage/`, `functions/src/` (auth, pairing, tokens, ElevenLabs and YouTube calls), `apps/*/src/lib/firebase*`, anything touching auth or secrets, `.github/`, `.claude/`, `package.json` and lockfiles, `scripts/setup-*`. Write the list and the reason in `docs/security/RISK-PATHS.md`. Branch protection: require code owner review.
2. **Dependency gate** (`.github/workflows/deps.yml`): on PRs, diff all `package.json` files and the lockfile; any new or upgraded **direct** dependency fails the check unless the PR has the `deps-approved` label (only Daniel adds it). Also run `osv-scanner` and `npm audit --audit-level=high` on the PR head; post a comment listing each new package (name, version, weekly downloads, license, maintainers count, install scripts yes/no). Dependabot PRs follow the same gate.
3. **Second-model review** (`.github/workflows/ai-review.yml`): Anthropic's Claude Code GitHub Action on every PR, using the `CLAUDE_CODE_OAUTH_TOKEN` secret (Daniel's subscription). Prompt: review for security (auth, rules, data access, network calls, secrets), test quality, and match to the task file; comment only, never approve or block; tag findings `[blocker]`, `[should]`, `[nit]`. Use a different model than the one that wrote the code, if the action allows choosing it.
4. **Labels** for measurement: `ai-authored`, `caught:scanner`, `caught:tests`, `caught:deps`, `caught:ai-review`, `caught:human`, `human-changes`. Document in `docs/security/METRICS.md` when to add each (the CTO and Daniel add `caught:*` and `human-changes`).
5. Ship as a PR through the new flow.

Done when: a test PR that adds a dummy package is blocked until labelled, a PR touching `firestore/` requires code owner review, and the AI review comments on this PR.
