# TASK-035: Upgrade to Firebase 13 (Dependabot #5)

Status: in-review.
- The web SDK is now `firebase` 13.5.0 in the root, admin and TV, with `@firebase/rules-unit-testing` 6.0.0.
- `@grpc/grpc-js` is down to a single 1.14.7. That clears the baseline's grpc advisories (issue #7).
- One behaviour change touched our code: sign-out can now be refused, and the admin says so instead of failing silently.
- One thing for the CTO: every Firebase 13.5 package declares `node >= 24.12`. Our tests pass on Node 22 anyway.
- **Needs `deps-approved`:** this is a major upgrade of direct dependencies. **Closes #5** when merged.

## Breaking changes, read against our code

Sources: the GitHub releases `firebase@13.0.0` to `13.5.0` and `@firebase/rules-unit-testing@6.0.0`. We use `firebase/app`, `auth`, `firestore`, `functions`, `storage` and `app-check`, and never `firebase/ai`.

| Change | Version | Touches us? |
| --- | --- | --- |
| All the **major** changes: `TemplateGenerativeModel`, removed `VertexAIBackend`, `Part` union, `ChatSession` | 13.0.0 (`@firebase/ai` 3) | **No**: we don't use AI Logic |
| rules-unit-testing 6 | 6.0.0 | No: only a dependency bump to firebase 13. The 63 Firestore and 11 Storage rules tests pass unchanged |
| **`signOut()` rejects with `auth/internal-error` while IndexedDB is busy** (it used to seem to work, then sign back in) | 13.5 (`@firebase/auth` 1.13.12) | **Yes**: both admin sign-out buttons did `void signOut(auth)`. Fixed (below) |
| Emulator hosts from the `__FIREBASE_DEFAULTS__` cookie only work on loopback | 13.5 (`@firebase/util` 1.15.4) | No: both apps call `connect*Emulator()` directly with the page's host |
| `FunctionsError` keeps a `cause`; callables accept `signal` | 13.5 (`@firebase/functions` 0.15) | No: the message is unchanged, so `errorText` still strips " [400]" |
| App Check: a token exchange gives up after 60 s; refresh pauses offline | 13.5 (`@firebase/app-check` 0.14) | No code change. We never call `getToken()`, and the retry helps the TV |
| Firestore no longer restarts its streams when App Check can't get a token (that could stop `onSnapshot` for good) | 13.5 (`@firebase/firestore` 4.21) | A fix that helps the TV once App Check is enforced |
| Trusted Types policy `firebase-js-sdk-policy` | 13.4 | No: we have no CSP with `trusted-types` |
| `UpdateData<T>` typing | 13.0 (`@firebase/firestore` 4.18) | No: the typecheck passes unchanged |

## What changed

- `package.json`, `apps/admin/package.json`, `apps/tv/package.json`: `firebase` ^12.19.0 → ^13.5.0. Root: `@firebase/rules-unit-testing` ^5.0.2 → ^6.0.0.
- The lockfile: one `@grpc/grpc-js` 1.14.7 is left. The old 1.9.16 is gone.
- **`apps/admin/src/lib/signOut.ts`:** `signOutOrSay(doSignOut, say)` awaits the sign-out. If Firebase refuses, it says "Couldn't sign out. Close other tada tabs and try again."
  - Settings shows that under the account row (`role="alert"`).
  - TaskTracker shows it under its bar.
  - Nothing throws unhandled.
- **The TV's `signOutTv`** (used when unpairing) is unchanged. `App.tsx` already continues in `.finally`, and the TV is a single window.
- CLAUDE.md: a Stack line about Firebase 13, the Node note and `signOutOrSay`.

## The Node 24.12 question

- Every Firebase 13.5 package declares `"engines": { "node": ">=24.12.0" }`: `@firebase/util`, `component`, `app`, `auth`, `firestore`, `functions`, `storage`, `app-check` and `rules-unit-testing`. In 12.19 it was `>=20`.
- **In the browser** (both apps, the Firestick WebView) it doesn't matter.
- **In Node** the web SDK only runs in our tests: vitest and the rules tests.
  - CI and `.nvmrc` use Node 22, and this Mac has 24.9 (also below 24.12). npm only warns.
  - **I ran the unit, rules and functions suites on Node 22.23.3: all pass.**
- **The functions are not affected:**
  - they use `firebase-admin`, which still resolves `@firebase/util` 1.15.3 (`>=20`);
  - Cloud Build installs the functions' own packages;
  - no web SDK goes into the bundle.

## Tests first

**4cc451c** `test: TASK-035 a refused sign-out (Firebase 13) is reported`: only the test, failing with `Cannot find module './signOut'`.

**be51049** (the upgrade and the fix): it passes.

Nothing else needed a new test. No other change in 13.x alters behaviour our code relies on. The existing suites are the regression check: 679 unit, 63 Firestore rules, 11 Storage rules and 53 functions tests.

## Tests and build

`npm run check && npm run build` pass on Node 24.9. The unit, rules and functions suites pass again on Node 22.23.3. `no-secrets` and `format:check` are clean.

| Suite | Tests | New |
| --- | --- | --- |
| Unit | 679 | 2: sign-out works quietly; a refused sign-out is reported and never throws |
| Firestore rules | 63 | none (rules-unit-testing 6) |
| Storage rules | 11 | none |
| Functions (on the emulators) | 53 | none |

## The Firestick session, and what I did instead

- The stick was reachable over adb but **asleep**. Waking it would also switch on the family TV, so I didn't.
- **What I ran instead:** the TV app with Firebase 13 against the emulators (seeded), in headless Chrome at 1920×1080.
  1. It reached the pairing screen with a code. That used Auth, the `createPairingCode` callable and Firestore.
  2. I paired it as a parent through the emulators: a test user, `createFamily`, then `claimPairingCode` for "Living room".
  3. After a reload, the TV signed in with its custom token (`tvSession`) and drew the home screen from live Firestore listeners: "Good evening! Add your kids in the tada app on your phone · Cartoons · Week · Growing up".
- **Cleanup:**
  - I opened Silk on the stick, still asleep, then force-stopped it and removed the `adb reverse` port forwards.
  - Daniel's own dev server on 5173 was left running.
  - It reads this folder's `node_modules`, which now has firebase 13, so restart it after switching branches.

**Daniel's step:** after the merge (which deploys the TV), open tada on the Firestick. Check that it starts, that home and its tiles update, and that Watch plays.

## Deploys after merge

`apps/admin/`, `apps/tv/` and `package*.json` changed, so the path rules deploy **functions, admin and tv**. The functions redeploy only because the lockfile changed; their code and runtime packages are the same.

## Dependabot #5

This PR replaces it. Same packages, current `main` and checked. **Close #5** when this merges, if Dependabot doesn't close it by itself.

## Checks and AI review on this PR (#22)

- **Green:** CI (all six jobs, Node 22), tests-first and CodeQL.
- **`deps` is blocked**, as it should be: 4 direct upgrades (firebase in the root, admin and tv; rules-unit-testing) and 61 new lockfile packages. **Daniel adds `deps-approved`.**
- **The AI review** found 0 `[blocker]`, 1 `[should]` and 2 `[nit]`:
  1. **[should] Node 22 vs the declared `>=24.12`.** Already the question for the CTO, below. CI itself runs the suites on Node 22, so a breakage there would show as a red check.
  2. **[nit] TaskTracker used `alert()` and Settings showed inline text.** Fixed: TaskTracker now shows the same message inline under its bar.
  3. **[nit] Only the helper is tested, not its wiring in the two buttons.** Left as is; the review calls it acceptable for a small wrapper.

## Decisions

- **The CI Node version stays 22.** Moving tests to Node 24.12+ is a separate decision. `.nvmrc` also sets the developer setup, and the functions runtime is `nodejs22`.
- **No browser-tab test for sign-out.** The rejection only happens when IndexedDB is blocked, which can't be set up reliably in a test. The helper's tests cover the behaviour.

## Questions for the CTO

1. Firebase 13.5 declares `node >= 24.12` for the web SDK. Our tests pass on Node 22 today, but that's outside what Firebase supports. Should a task move CI and `.nvmrc` to Node 24 LTS, keeping the functions runtime on `nodejs22` until Cloud Functions offers 24? Or should we wait until something actually breaks?
