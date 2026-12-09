# TASK-029: Baseline security scan

Status: ready
Deploy: none
Spec: Daniel's plan step 1: record what the scanners find before changing anything.

On the public `danielduartego/tada`:
- Enable with `gh api`: Dependabot alerts and security updates, secret scanning and push protection, and **CodeQL default setup** (JavaScript/TypeScript).
- Wait for the first runs to finish. Also run locally, as a second opinion: `npm audit --omit=dev`, `osv-scanner -r .`, `semgrep --config auto` (install via npx/pipx if missing), `gitleaks detect`.
- Write `docs/security/BASELINE-2026-12.md`: date, tool versions, every finding (tool, rule, severity, file, short note), counts per tool and severity. **Fix nothing in this task**; this is the "before" picture.
- Open one GitHub issue per real finding (label `security-baseline`), so later fixes can close them and count as "caught by scanner".

Done when: scanners enabled, baseline report committed, issues opened. Push directly to `main` (last task before branch protection).
