# Commands

Every npm script, run from the repo root. CLAUDE.md lists the daily ones. Moved from CLAUDE.md in TASK-040.

Run from the repo root.

| Command                                                    | What it does                                                                                                           |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                              | Emulators + TV + admin together                                                                                        |
| `npm run dev:tv`                                           | TV app on http://localhost:5173 (also on the LAN, for the Firestick)                                                   |
| `npm run dev:admin`                                        | Admin on http://localhost:5174                                                                                         |
| `npm test`                                                 | Vitest unit tests, all workspaces (`npm run test:watch` to watch)                                                      |
| `npm run test:rules`                                       | Firestore + Storage rules tests (`firestore/rules.test.ts`, `storage/storage.test.ts`) on emulators                    |
| `npm run test:functions`                                   | Callable integration tests (`functions/src/*.emulator.test.ts`) on Firestore + Auth emulators                          |
| `npm run emulators`                                        | Auth, Firestore, Functions and Storage emulators and UI (project `demo-tada`)                                          |
| `npm run seed`                                             | Write the demo family into the running emulator (`SEED_PARENT_UID=<uid>` to link a sign-in)                            |
| `npm run seed:content`                                     | Write Growing Up content to production `mytada` (ADC; idempotent); emulator if `FIRESTORE_EMULATOR_HOST`               |
| `npm run backfill:names`                                   | One-off: ask kidNameVoice for name clips for kids that have none (`-- --check` read only; ADC; idempotent)             |
| `npm run migrate:buddies`                                  | One-off: give every kid a buddy and a new-palette colour (`-- --check` read only; ADC; idempotent)                     |
| `npm run tracker:sync`                                     | TaskTracker: every task's state → `tracker/board` on `mytada` (ADC; `-- --dry` prints only). Run by Deploy after merge |
| `npm run tracker:grant`                                    | One-off: `-- <email> [--revoke]` sets the `tracker: true` claim that may read the board (ADC)                          |
| `npm run check`                                            | lint + typecheck + unit tests + rules tests + functions emulator tests                                                 |
| `npm run typecheck`                                        | `tsc` in every workspace                                                                                               |
| `npm run lint` / `npm run format` / `npm run format:check` | ESLint / Prettier                                                                                                      |
| `npm run build`                                            | Build all workspaces (apps → `dist/`, functions → `functions/dist/`)                                                   |
| `npm run deploy:rules`                                     | Rules tests, then deploy Firestore rules + indexes and Storage rules                                                   |
| `npm run deploy:functions`                                 | lint/typecheck/test, then deploy functions (add `-- --only functions:<name>` style targets by hand)                    |
| `npm run deploy:admin` / `deploy:tv`                       | Unit tests + build, then deploy that Hosting site                                                                      |
| `npm run deploy:all`                                       | `check` + build, then deploy Firestore, functions and both sites                                                       |
| `npm run tv:apk`                                           | Web build → `cap sync` → Gradle release (JDK 21) → `apps/tv/dist-apk/TaDa-<version>-firetv.apk`                        |
| `npm run tv:install`                                       | `tv:apk` + `adb connect`/`install -r` to `$FIRETV` (required)                                                          |

Before saying something is done, run `npm run check && npm run build`. Any change to `firestore/firestore.rules` needs a matching test in `firestore/rules.test.ts` (and `storage/storage.rules` in `storage/storage.test.ts`).
