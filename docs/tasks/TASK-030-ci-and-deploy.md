# TASK-030: CI and deploy on merge (GitHub Actions)

Status: in-progress
Deploy: none (this task builds the pipeline that deploys from now on)
Spec: Daniel's plan steps 3 and 8 foundation; current deploy scripts in package.json

Deploys move from Daniel's Mac to GitHub Actions, with no stored keys.

1. **`.github/workflows/ci.yml`** on every PR and push to `main`: install, lint, typecheck, unit tests, rules tests (emulators), functions emulator tests, build. Cache npm. Name each job clearly; they become required checks.
2. **`.github/workflows/deploy.yml`** on push to `main` (i.e. after merge): run the same checks, then deploy only what changed (rules, functions, admin, tv), reusing the path rules from `docs/tasks/README.md`. Then run `tracker:sync`. Auth with **Workload Identity Federation** (`google-github-actions/auth`), no JSON keys. Add a manual `workflow_dispatch` with a target choice (all, rules, functions, admin, tv) and the content/seed scripts.
3. **`scripts/setup-github-deploy.sh`** that Daniel runs once on his Mac: creates a deploy service account with the least roles needed (Firebase Rules, Hosting, Cloud Functions, Service Account User on the runtime SA, Artifact Registry, Cloud Build, Secret Manager accessor for `ELEVENLABS_API_KEY`, Datastore user for tracker:sync; document why for each), a Workload Identity pool and provider limited to `repo:danielduartego/tada` on `refs/heads/main`, and prints the values to add as repo variables. Idempotent; `--dry-run` prints the commands. Don't run it yourself.
4. Repo variables to read: `GCP_PROJECT`, `WIF_PROVIDER`, `DEPLOY_SA`. If they're missing, the deploy job stops with a clear message (CI still runs).
5. Update `docs/tasks/README.md` "Ship" section and CLAUDE.md: deploys happen only through Actions after merge.

Done when: CI green on `main`; the deploy workflow is in place and dry-run tested (`act` or a run that stops at the missing variables); the report has Daniel's steps to run the script and set the variables. Push directly to `main`.
