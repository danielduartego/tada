# TASK-036: Move to Node 24 LTS

Status: in-review. Development, CI and the Cloud Functions now all use **Node 24 LTS**:
- `.nvmrc` says 24, and every `package.json` asks for `>=24.12`;
- **the functions run on `nodejs24`**, which is GA;
- the full suite and the build pass on Node 24.24.0, with nothing else changed.

## The functions runtime: `nodejs24`, because it is GA

- **The Firebase CLI's own runtime table** (firebase-tools 15.39, the version in our lockfile, `deploy/functions/runtimes/supported/types.js`):
  - `nodejs24`: status **"GA"**, deprecation 2028-04-30, decommission 2028-10-31;
  - `nodejs22`: GA, decommissioned 2027-10-31;
  - `nodejs26`: still "beta".
- **Google's runtime list** (`cloud.google.com/functions/docs/runtime-support`) lists Node.js 24 (`nodejs24`, stack `google-24`) for Cloud Run functions with the same dates. It shows no stage per runtime.
- **The Firebase docs page "Set Node.js version"** still lists only Node 22, 20 and 18. It looks older than the CLI, which is what actually deploys.
- **Our runtime packages accept Node 24:**
  - `firebase-functions` 7.4 (`>=18`);
  - `firebase-admin` 14.5 (`>=22`);
  - `ical.js` (no engines field).
  - None needs a native build.

So `firebase.json` now says `"runtime": "nodejs24"`, and the functions bundle targets `node24` (`functions/build.mjs`).

## What changed

| File | From | To |
| --- | --- | --- |
| `.nvmrc` | 22 | **24** (CI and every workflow read it) |
| `package.json` engines | `>=22` | `>=24.12` |
| `functions/package.json` engines | `22` | `>=24.12` (copied into the deployed bundle's `package.json`; `firebase.json`'s runtime takes precedence) |
| `apps/admin`, `apps/tv`, `packages/shared` | no engines | `>=24.12` |
| `firebase.json` functions runtime | `nodejs22` | **`nodejs24`** |
| `functions/build.mjs` esbuild target | `node22` | `node24` |
| `package-lock.json` | | the engines fields, plus npm 11.21 dropping `"peer": true` markers. **No package version changed.** |
| CLAUDE.md, README | Node 22 | Node 24 LTS, the runtime and why |

**Workflows:** no edit was needed. Every workflow that sets up Node reads `.nvmrc`: CI, deploy, tests-first and metrics through `.github/actions/setup`, and `deps` directly. `ai-review` doesn't set up Node; the Claude action brings its own. A new test keeps it that way: no hard-coded `node-version` in any workflow.

**The Android build** (`tv:apk`) only uses Node to read the version; Gradle and JDK 21 are unchanged.

**`docs/STATUS.md`:** the CTO asked for a reminder line only if we stayed on `nodejs22`. We didn't, so there's no line.

## Tests first

**5877a6c** `test: TASK-036 Node 24 LTS everywhere`: only the test. 3 failed and 1 passed:
```
AssertionError: expected '22' to be '24'
AssertionError: package.json: expected '>=22' to be '>=24.12'
AssertionError: expected 'nodejs22' to be 'nodejs24'
```
The workflow test passed from the start, because they all read `.nvmrc` already.

**5c7a818** (the move): all pass.

## Tests and build (Node 24.24.0)

`npm run check && npm run build` pass. `no-secrets` and `format:check` are clean. Nothing behaved differently from Node 22.

| Suite | Tests | New |
| --- | --- | --- |
| Unit | 683 | 4: `.nvmrc`, engines, the functions runtime and target, workflows read `.nvmrc` |
| Firestore rules | 63 | none |
| Storage rules | 11 | none |
| Functions (on the emulators) | 53 | none |

## Deploys after merge

`functions/`, `package*.json` and `firebase.json` changed, so **rules, functions, admin and tv** all deploy.
- **The functions are redeployed on the `nodejs24` runtime.** This is the one real production change.
- The rules, admin and tv contents are unchanged; they deploy only because `firebase.json` and the lockfile changed.
- If the functions deploy fails on the new runtime, revert `firebase.json` to `nodejs22` in a follow-up PR. The code doesn't depend on Node 24.

## Daniel's steps

1. This Mac's default Node is 24.9, below 24.12. I installed 24.24.0 with nvm, but the default is unchanged. Run `nvm alias default 24` and restart your terminals and the dev server.
2. Review and merge.
3. Watch the Deploy run: the functions should come up on `nodejs24`. Then use one callable, for example open the admin's Today and pair or refresh a TV.

## Questions for the CTO

None.
