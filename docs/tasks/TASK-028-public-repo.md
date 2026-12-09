# TASK-028: Clean public repo

Status: in-progress
Deploy: none
Spec: Daniel's "trustworthy AI code" plan (docs/STATUS.md 2026-12-09). TaDa becomes the public demo repo; the current repo stays private as the archive.

Goal: a fresh public GitHub repo with the code and process docs, no personal data and no old history.

1. **Inventory personal data** in the current repo (code, docs, reports, screenshots, seeds, scripts, git config): kids' real names, family name, home town or street, emails, phone, IPs or device names, Firebase project-specific IDs beyond the public web config, YouTube IDs from the family list, any keys. List what you find in the report (paths only, no values).
2. **Prepare a clean copy** in a new folder:
   - Code and tests as they are (they must still pass).
   - Replace real names everywhere with neutral ones ("Kid A", "Kid B" or seed names "Theo", "Ava"); location in seeds and fixtures → a generic city; remove the Firestick IP default (use `FIRETV` env only).
   - Docs: keep `docs/SPEC.md`, `docs/design/`, `docs/tasks/`, `docs/reports/` and `docs/STATUS.md`, scrubbed. Drop screenshots that show real family data; keep design artboards and seeded-data screenshots.
   - Add `README.md` (what tada is, the AI-built-with-guardrails story in 5 lines, how to run), `LICENSE` (MIT), `SECURITY.md` (how to report), `docs/PRIVACY-RULES.md`.
3. **Privacy rule for all future work** (add to CLAUDE.md and `docs/tasks/README.md`): reports, commits, PRs, screenshots and fixtures never contain real names, addresses, emails, phone numbers, IPs or device names. Screenshots only from seeded/emulator data, or blurred.
4. **Check before publishing:** run `gitleaks detect --no-git` and a grep for the inventory's terms on the clean folder; both must find nothing. Show the result in the report.
5. **Publish:** rename the current GitHub repo to `danielduartego/tada-archive` (keep it private, then archive it), create the new **public** `danielduartego/tada` with one initial commit of the clean copy, and point this working folder's `origin` at it (keep the old one as remote `archive`). Use `gh`; if `gh` isn't authenticated, stop and ask Daniel to run `gh auth login`.
6. Firebase is unchanged; nothing to deploy.

Done when: the public repo is live with a clean scan, the folder pushes to it, the report lists the scrub (paths, no values).
