# TASK-001: Close out Firebase wiring and Phase 1, connect GitHub, first deploy

Status: done
Deploy: rules, admin, tv
Spec: "Firebase project and deployment", "Architecture and data model", Build plan Phase 1

The working tree has uncommitted work from the Firebase wiring prompt and Phase 1 (firebase.json, .firebaserc, firestore/ rules and tests, functions/scripts seed, shared types, paths and dates).

1. Check it against the spec. Every collection in "Architecture and data model" has a type and a path builder; rules match the spec (parent scoped to family; TV device writes only days/{today}; events written only by functions); rules tests cover each rule, including denials.
2. Confirm `docs/Admin.txt` and `docs/TV.txt` (raw Firebase configs) are removed from git and their values live only in `apps/*/.env.local`, which is gitignored.
3. Fill any gaps, then run `npm run check && npm run build`.
4. Commit in two commits: `TASK-001: Firebase wiring` and `TASK-001: Phase 1 data model and rules`.
5. Before anything leaves this machine, confirm nothing secret is tracked: `git ls-files` shows no `.env.local`, `*.txt` configs, service account keys or debug logs.
6. Connect GitHub: `git remote add origin https://github.com/danielduartego/tada.git`, then `git push -u origin main`. If the remote already has commits (a README or license from GitHub), pull with rebase first; never force-push. If git asks for credentials, stop and tell Daniel to run `gh auth login`.
7. Deploy Firestore rules and a placeholder page to each Hosting site (`deploy:rules`, `deploy:admin`, `deploy:tv`). Put the GitHub URL, the pushed commit hash and both live URLs in the report.
