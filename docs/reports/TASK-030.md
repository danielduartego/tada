# TASK-030: CI and deploy on merge (GitHub Actions)

Status: done. Every PR and every push to `main` now runs the full checks on GitHub. A push to `main` also runs a Deploy workflow that deploys only what changed and then syncs TaskTracker. **Deploys stay off until Daniel runs the setup script once and sets the repo variables** (steps below). Until then the deploy job stops with "Deploy is not set up", and nothing is deployed.

## What changed

**`.github/workflows/ci.yml`** runs on every PR, every push to `main`, and when another workflow calls it. It has one job per check, so each can become a required check:

| Job | Runs |
| --- | --- |
| Lint | `npm run lint` |
| Typecheck | `npm run typecheck` |
| Unit tests | `npm test` |
| Rules tests (emulators) | `npm run test:rules` (Java 21) |
| Functions tests (emulators) | `npm run test:functions` (Java 21) |
| Build | `npm run build`, including `no-secrets` |

- A shared step (`.github/actions/setup`) installs Node from `.nvmrc` with the npm cache and runs `npm ci`. For the emulator jobs it also sets up Java 21 and caches the emulator downloads.
- The workflow only gets `contents: read`, and the checkout keeps no git credentials.
- Every action is pinned to a commit hash, with its version in a comment.
- A new push to a PR cancels that PR's older run.

**`.github/workflows/deploy.yml`** runs on push to `main` and from a manual "Run workflow" button.

1. **Checks:** it calls `ci.yml`, so the same six jobs run first.
2. **Plan:**
   - On a push, it takes `git diff --name-only <before> <after>` and turns it into targets (`functions/scripts/deployTargets.ts`).
   - The rules are the README's: `firestore/` or `storage/` → rules; `functions/` → functions; `apps/admin/` → admin; `apps/tv/` → tv; `packages/shared/` and `package*.json` → functions, admin and tv; `firebase.json` → all four.
   - Tests, fixtures, `functions/scripts/` and the APK shell (`android/`, `scripts/`, `brand/`, `capacitor.config.ts`) deploy nothing. Neither do docs or CI files.
   - If there's no earlier commit to compare with, it deploys everything.
3. **Variables:** it checks that `GCP_PROJECT`, `WIF_PROVIDER` and `DEPLOY_SA` are set. It also needs `ADMIN_ENV` when deploying the admin and `TV_ENV` when deploying the TV. If any is missing, the job fails with a clear message and deploys nothing.
4. **Sign-in:** `google-github-actions/auth` uses Workload Identity Federation (the job's `id-token: write`). No key is stored anywhere.
5. **Build:** it writes `ADMIN_ENV` and `TV_ENV` to each app's `.env.production.local`, then runs `npm run build`.
6. **Deploy:** `firebase deploy --only <targets> --project $GCP_PROJECT --non-interactive`.
   - It doesn't pass `--force`, so a deploy that would delete a function stops instead.
7. **TaskTracker:** `npm run tracker:sync`. It needs the full git history, so the checkout fetches all of it.
8. **Summary:** what was deployed, plus the live URLs.

Other details:
- **Manual runs:** the target is one of `all`, `rules`, `functions`, `admin`, `tv`, `content` (runs `seed:content`) or `tracker`, and there is a dry-run box. A dry run prints the plan and checks the variables, then stops before signing in.
- **One at a time:** deploys queue and never cancel each other.
- **Only from `main`:** the job runs only on `refs/heads/main`. On Google's side, the provider refuses tokens from any other branch or repo.

**`scripts/setup-github-deploy.sh`** is for Daniel to run once; I didn't run it.
- It is idempotent: it creates only what's missing and re-adds roles harmlessly.
- `--dry-run` prints every `gcloud` command and changes nothing. I checked that output.

It sets up:

1. **APIs:** IAM, IAM Credentials and STS, for Workload Identity Federation.
2. **Service account** `github-deploy@<project>.iam.gserviceaccount.com`. It has no keys and gets these roles:

   | Role | Why |
   | --- | --- |
   | `firebaserules.admin` | publish the Firestore and Storage rules |
   | `datastore.indexAdmin` | deploy `firestore.indexes.json` (indexes and the TTL field) |
   | `firebasehosting.admin` | release both Hosting sites |
   | `cloudfunctions.developer` | create and update functions |
   | `run.admin` | 2nd-gen functions are Cloud Run services; callables need their public invoker |
   | `artifactregistry.repoAdmin` | the CLI reads and sets the cleanup policy on the functions' image repository |
   | `cloudbuild.builds.viewer` | read a failed function build's status and logs |
   | `cloudscheduler.admin` | the `syncKidsCalendar` schedule |
   | `eventarc.developer` | the `kidNameVoice` Firestore trigger |
   | `serviceusage.serviceUsageConsumer` | the CLI checks that the APIs it needs are on |
   | `datastore.user` | `tracker:sync` writes `tracker/board`; `seed:content` writes `content/` |
   | `iam.serviceAccountUser`, **only on** the functions' runtime account (default compute) | deploy functions that run as it |
   | `secretmanager.secretAccessor` and `secretmanager.viewer`, **only on** the `ELEVENLABS_API_KEY` secret | the deploy checks the secret the functions bind |

3. **Workload Identity:** pool `github` and OIDC provider `tada-main`.
   - The provider's condition is `assertion.repository == 'danielduartego/tada' && assertion.ref == 'refs/heads/main'`.
   - The repo gets `iam.workloadIdentityUser` on the deploy account and nothing more.
4. **Output:** it prints the `gh variable set` commands for the repo variables.

**Docs:**
- CLAUDE.md:
  - "Deployment rules" now says deploys happen only through Actions after a push or merge to `main`. The `deploy:*` scripts stay for emergencies that Daniel runs himself.
  - The folder map has the new files.
- `docs/tasks/README.md`: the "Ship" section says the same, and that the Deploy run's result goes in the report.

## Daniel's steps (once)

1. Sign in as a project owner: `gcloud auth login`, then `gcloud config set project mytada`.
2. (Optional) look first: `bash scripts/setup-github-deploy.sh --dry-run`.
3. Run `bash scripts/setup-github-deploy.sh`. It ends by printing five commands. Run them from the repo root:
   - `gh variable set GCP_PROJECT …`
   - `gh variable set WIF_PROVIDER …`
   - `gh variable set DEPLOY_SA …`
   - `ADMIN_ENV` and `TV_ENV`: each is filled from your local `apps/*/.env.local` without the emulator line. That is the Firebase web config, which isn't secret.

   These are repo **Variables**, not Secrets.
4. Test it: GitHub › Actions › Deploy › Run workflow, target `tracker`. It should sign in and sync the board.
5. If a later deploy fails on a missing permission, add that role (with its reason) to `ROLES` in the script and run it again. Don't give the account Owner or Editor.

## Tests and build

`npm run check && npm run build` pass. `no-secrets` and `format:check` are clean.

| Suite | Tests | New |
| --- | --- | --- |
| Unit | 612 | 6: each folder → target, in deploy order; shared code and dependencies → functions, admin and tv; `firebase.json` → all; docs, CI, tests, fixtures, dev scripts and the APK shell → nothing; manual choices; the `--only` value |
| Firestore rules | 63 | none |
| Storage rules | 11 | none |
| Functions (on the emulators) | 53 | none |

**On GitHub** (commit 3f84fe3):
- **CI run 48460297483: green.** All six jobs passed in about 2 minutes, emulators included.
- **Deploy run 48460297498 (the push):** the six checks passed. The plan listed the 10 changed files and found no targets, which is right, since they were docs, CI files and dev scripts. Then it stopped at "Missing repo variables: GCP_PROJECT WIF_PROVIDER DEPLOY_SA". Nothing was deployed.
- **Deploy run 48460698307 (manual, target `tv`, dry run):** the checks passed and the plan said `targets=tv`, `only=hosting:tv`. It stopped at the missing variables, including `TV_ENV`.

## Decisions

- **The checks run twice on a push to `main`:** once as CI and once inside Deploy, which calls `ci.yml`. The task asked for both, and the repo is public, so Actions minutes are free. The upside is that Deploy never depends on a different workflow's run.
- **The deploy job fails while the variables are missing.** It doesn't skip quietly, so a push that was meant to ship never looks like it did. The CI workflow stays green.
- **The web config comes from two repo variables** (`ADMIN_ENV`, `TV_ENV`) and goes into `.env.production.local`. That keeps it out of the public repo, as before. It isn't secret, so it doesn't need to be a Secret.
- **No `--force` on deploy.** If a function were removed from the code, the deploy stops instead of deleting it in production.
- **Least privilege, honestly:** the role list follows what the Firebase CLI calls for these targets. It hasn't run against the real project yet. If the first real deploy is refused, the log names the missing permission, and the fix is one line in the script.
- **I couldn't run `actionlint` or `shellcheck` here,** because Homebrew can't install them on this Mac. The real GitHub runs above check the workflows instead, and the script's dry run checks the shell.

## Questions for the CTO

1. Until Daniel runs the setup, nothing can deploy, neither from Actions (no variables) nor from the Mac (the new rule). Should tasks with a `Deploy` value wait (`blocked`) until then, or is the Mac allowed one more time?
2. Dependabot's PRs (#1–#5) now get CI. Once the checks are required (TASK-032), should merging one, which deploys automatically, need Daniel's approval?

## Shipped (2026-12-09)

- **Pushed:** 1d6161b (this report and status) on top of 3f84fe3 (the workflows, script and docs) to https://github.com/danielduartego/tada `main`.
- **CI:** green on `main` (run 48460297483, all six jobs).
- **Deploy:** none, as the task says. Each push to `main` now starts the Deploy workflow, which stops at the missing repo variables until Daniel's steps above are done. Live sites unchanged: https://mytada-admin.web.app, https://mytada-tv.web.app.
- **TaskTracker:** `npm run tracker:sync` ran from the Mac after this report's last commit. Actions can't run it yet because the variables aren't set.
