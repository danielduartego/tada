# TASK-001: Close out Firebase wiring and Phase 1, connect GitHub, first deploy

Status: done
Date: 2026-11-10

## What changed

There was no uncommitted Firebase or Phase 1 work when the task started. Both were already committed:

- `9f47078` Connect Firebase project mytada (the "Firebase wiring" commit)
- `2cbb698` Phase 1: data model, Firestore rules, demo seed, rules tests
- `66d75b0` Hosting: no-cache for pages, immutable cache for hashed assets

So step 4's two commits already exist under those names. I didn't rewrite history to rename them.

New in this task:

- `e42e3d6` TASK-001: adds `docs/tasks/`, `docs/STATUS.md` and `.claude/commands/next.md` (the `/next` command).
- This report, and the task status set to `done`.

## Review against the spec

- **Types and path builders.** Every collection in "Architecture and data model" has a type in `packages/shared/src/types.ts` and a builder in `paths.ts`:
  - family, kids, tasks, days, events, videos, members
  - devices, pairingCodes, content/development
  - plus `private/calendar`

  The builders reject ids that contain `/`, and `dayDoc` checks the `yyyy-mm-dd` format.
- **Rules.**
  - Parents are scoped to their family through `members/{uid}`.
  - A TV must have `role: 'tv'` claims and a device doc that points at the family. It may write only `days/{today}`, only the `TV_DAY_FIELDS`, and can never delete.
  - Events and members have no client write rule. pairingCodes has no client rule at all.
- **Rules tests.** 25 tests cover every allow and its denials:
  - cross-family reads and writes
  - TV writes to other days, unknown fields, bad values and deletes
  - TV access after unlinking, fake TV tokens
  - parents writing members or events, device claims, pairing codes, development content, anonymous users
- **Raw configs.**
  - `docs/Admin.txt` and `docs/TV.txt` are untracked and listed in `.gitignore`.
  - Their values are in `apps/*/.env.local`, which is gitignored.
  - They were committed in `937de33` (Phase 0) and removed in `2cbb698`, so they are in the pushed history. They hold only the public Firebase web config, which is also served in every Hosting bundle. I didn't rewrite history.
- **Secret scan.** `git ls-files` shows only the two `.env.example` files. There are no `.env.local` files, `.txt` configs, service account keys, keystores or debug logs.

## Tests and build

- `npm run check`: passed (lint, typecheck, 17 unit tests, 25 rules tests).
- `npm run build`: passed (admin, tv, functions).

## Ship

- GitHub: https://github.com/danielduartego/tada. The remote was empty, so a plain `git push -u origin main` worked with no rebase and no force-push.
- Pushed commit: `e42e3d6`.
- `deploy:rules`: rules compiled and released, indexes deployed. The rules file was already live, so its upload was skipped as unchanged.
- `deploy:admin`: released. https://mytada-admin.web.app returns 200, title "TaDa Admin".
- `deploy:tv`: released. https://mytada-tv.web.app returns 200, title "TaDa".
- Functions: none deployed (not in this task's Deploy).

## Decisions

- I kept the existing commits instead of rewriting history to match step 4's commit names.
- I kept `937de33` in the pushed history even though it contains the web config, which isn't a secret.

## Questions for the CTO

1. **Storage rules.** The wiring prompt mentions Storage rules, but the repo has no `storage.rules` and `firebase.json` has no `storage` entry. Nothing uses Storage until task audio and avatars arrive.
   - Option A: add a family-scoped `storage.rules` (using `firestore.exists` on members) with tests, in a later task.
   - Option B: add a deny-all `storage.rules` now.

   Either way, the default bucket must exist in the console before Storage rules can be deployed.
2. **Admin placeholder text.** The admin placeholder still says "Firebase is not connected yet". It is harmless, but it can be replaced when Phase 2 or Phase 7 touches admin.

## Blocked

Nothing.
