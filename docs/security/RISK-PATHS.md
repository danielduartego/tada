# Risky paths (TASK-032)

A PR that touches any of these paths needs Daniel's review as **code owner** (`.github/CODEOWNERS`, enforced by branch protection's "Require review from Code Owners"). These are the places where a small change can expose family data, credentials or production, or can weaken the checks themselves. Every PR body lists the risky paths it touches (`/next`).

`reviewGates.test.ts` fails if a CODEOWNERS line has no row here, or if a path the task names is missing.

| Pattern | Why it's risky |
| --- | --- |
| `/firestore/` | Firestore security rules and indexes: who can read and write every family's data |
| `/storage/` | Storage rules: who can read voice clips and name audio |
| `/firebase.json` | what deploys where: rules files, Hosting rewrites and headers, the functions source |
| `/.firebaserc` | which project and Hosting sites a deploy targets |
| `/functions/src/` | server code: family creation, invites, pairing, custom tokens for TVs, App Check, the ElevenLabs key and calls, calendar fetching |
| `/functions/build.mjs` | builds the deployed bundle and copies its env file |
| `/functions/.env.mytada` | production function parameters (App Check enforcement) |
| `/functions/package.json` | the functions' runtime dependencies |
| `/apps/*/src/lib/firebase*` | client Firebase setup: project, emulator switch, auth |
| `/apps/*/src/lib/appCheck.ts` | App Check (reCAPTCHA Enterprise) start-up |
| `/apps/tv/src/lib/device.ts` | the TV's device id and secret |
| `/apps/tv/src/lib/session.ts` | the TV's sign-in with a custom token |
| `/apps/tv/capacitor.config.ts` | the URL the Fire TV app loads |
| `/packages/shared/src/paths.ts` | the only way family paths are built (rejects `/` in ids) |
| `/packages/shared/src/api.ts` | callable names and their request and response shapes |
| `package.json` | dependencies in any workspace (the dependency gate checks these too) |
| `/package-lock.json` | every installed package and version |
| `/.github/` | CI, deploys, the gates, the AI review and this CODEOWNERS file |
| `/.claude/` | the agent's allow and deny lists, and `/next` |
| `/scripts/setup-*` | Google Cloud IAM and Workload Identity setup |
| `/scripts/protect-main.sh` | branch protection |
| `/scripts/no-secrets.mjs` | the build's check that no key reaches a bundle |
| `/scripts/trust-metrics.ts` | writes production Firestore (`tracker/metrics`) from the weekly Action; the trust numbers themselves |
| `/functions/scripts/deployTargets.ts` | decides what a merge deploys |
| `/functions/scripts/deployPlan.ts` | the deploy plan the workflow runs |
| `/functions/scripts/testsFirst.ts` | the `tests-first` check's rules |
| `/functions/scripts/testsFirstRun.ts` | the `tests-first` check's runner |
| `/functions/scripts/depsGate.ts` | the dependency gate's rules |
| `/functions/scripts/reviewPosted.ts` | decides whether the AI review posted anything (else the check is red) |
| `/functions/scripts/agentPolicy.test.ts` | keeps the agent's deny list in place |
| `/functions/scripts/reviewGates.test.ts` | keeps these gates in place |
| `/docs/security/` | the policies themselves (this file, the agent policy, metrics) |

## Notes

- **CI runs PR code with a read-only token and no secrets.** Install scripts of a new package do run in the PR's CI jobs (`npm ci`), but they can't reach production or the repo. The dependency gate itself never installs the PR's packages, and it runs the base branch's copy of its own rules.
- The Deploy workflow runs only after a merge to `main`, and only from `main` (Workload Identity refuses other branches).
