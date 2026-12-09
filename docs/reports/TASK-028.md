# TASK-028: Clean public repo

Status: done. **https://github.com/danielduartego/tada** is public. It starts from one cleaned commit (52c048b): the code, the tests and the process docs, with personal data scrubbed. The old repo is now `danielduartego/tada-archive`, still private and archived. This folder pushes to the new repo, and the old one stays as remote `archive`.

## 1. Inventory (paths only, no values)

I searched every tracked file, the uncommitted `docs/STATUS.md` and the git config. I also ran OCR (tesseract) over every screenshot and read the risky ones myself.

| What | Where it was |
| --- | --- |
| **Kids' real names and nicknames** | `apps/admin/src/lib/talk.test.ts`, `apps/tv/src/lib/game.ts`, `game.test.ts`, `sound.ts`, `screens/TeamQuest.tsx`, `docs/SPEC.md`, `docs/STATUS.md`, reports 006, 007, 008, 011, 018, 019, tasks 018 and 021, `firestore/rules.test.ts`, `storage/storage.test.ts`, `functions/scripts/nameVoices.test.ts`, `functions/src/calendar.test.ts`, `sync.emulator.test.ts`, `gameVoice.emulator.test.ts`, `nameVoice.emulator.test.ts`, `voiceAnswer.emulator.test.ts`, `functions/src/fixtures/basic.ics`, `recurring.ics`, `packages/shared/src/events.test.ts`, `nameVoice.test.ts`, `game/voice.test.ts` |
| **Family name** | `docs/SPEC.md` (byline), `functions/src/handlers.emulator.test.ts` |
| **Home town and coordinates** | `CLAUDE.md`, `docs/STATUS.md`, `apps/admin/src/lib/places.ts`, `places.test.ts`, `pages/FamilyPage.tsx`, `apps/tv/src/lib/weather.test.ts`, the 5 weather fixtures (file names and coordinates), `packages/shared/src/weather.ts`, design artboards `AdminFamily` and `AdminSettings`, reports 005, 007, 012, 025, 026, tasks 005 and 025 |
| **Firestick IP** | `apps/tv/scripts/tv-install.sh` (the default), `CLAUDE.md`, reports 002, 004, 010, 011, 018, tasks 024 and 026 |
| **GCP project number** (in a service account address) | `docs/reports/TASK-002.md` |
| **The family's YouTube video** (id and title) | `docs/reports/TASK-026.md` |
| **Screenshots from the real TV or production, or showing the town** | 25 PNGs in reports 005, 006, 007, 009, 010, 011, 012 (2 artboards included), 018, 024, 025 and 026 |
| **Personal email** | the git author of every old commit and of this folder's git config |
| **Keys** | none found. The `.env.local` files, `docs/Admin.txt` and `docs/TV.txt` are gitignored and never were in the repo. |

Not personal, so kept:
- the Firebase project id and Hosting URLs (they're part of the public web config);
- the GitHub handle and the Android package id;
- "Daniel" as the founder's first name;
- the Fire TV model code;
- ElevenLabs' public sample voice id in tests.

## 2. The clean copy

It was built in `~/Development/tada-public` from `git archive HEAD`, plus the working `docs/STATUS.md` and the new tasks 028–033.

- **Names:**
  - The kids became **Mila** and **Noor**, with matching nicknames and long forms, so tests like "a long name isn't the short name" still mean the same thing.
  - The family became "The Parkers".
  - The SPEC byline is just "@Daniel".
- **Town:**
  - Code and tests use **Kingston, ON**, and the same-name test now uses Kingston, Jamaica.
  - The fixtures were renamed `open-meteo-kingston-*.json` and their coordinates swapped. The recorded weather numbers are unchanged, so the GEM-vs-default tests still test the real case.
  - Docs about production say "the family's town" or "a valley town in western Canada".
- **Fire TV:**
  - `tv-install.sh` has no default address any more: `FIRETV` is required and the script says so.
  - Docs show `$FIRETV` or `<firetv-ip>`.
- **Project number:** replaced with `<project-number>`.
- **Video:** the report says "one of the family's videos".
- **Screenshots:** I dropped the 25. The reports now read "(screenshot not published: real family data)" where they linked them. All design artboards, other than the two that show the town, and every seeded-emulator screenshot (Theo and Ava) stay.
- **New files:**
  - `README.md`: what tada is, the 5-line guardrails story, how to run it, and a note that old hashes point to the archive;
  - `LICENSE` (MIT);
  - `SECURITY.md`: private reporting through GitHub, which I turned on for the repo;
  - `docs/PRIVACY-RULES.md`.
- **Privacy rule:** a "Privacy" section in `CLAUDE.md` and in `docs/tasks/README.md`.
- **Commit author:** the public commit uses the GitHub noreply address. I set that address in this folder's local git config too, so future commits don't publish the personal one. The global config is unchanged.
- **One test changed:** `game/voice.test.ts` checked a character count against the old name's length. It now uses the new name's length; the assertion is unchanged.
- **gitleaks false positive:** `functions/src/handlers.emulator.test.ts` has a made-up test secret (`0123…cdef`) that gitleaks flags. It's marked `// gitleaks:allow`.

## 3. Checks before publishing

These ran on an export of exactly the committed files (710):

- `gitleaks detect --no-git` (8.30.1): `no leaks found`. The first run found only the test secret above.
- **Grep for the private term list** (17 patterns, kept outside the repo, case-insensitive): **0 hits** in text and in file names. Every match left is inside the GitHub handle or the package id.
  - **A miss, caught after the first push:**
    - My first grep dropped lines containing the GitHub handle, but the export folder's path also contained it, so that filter hid every hit.
    - One term got through: an upper-case constant named after the town in `apps/tv/src/lib/weather.test.ts` (my replacement was case-sensitive). It's now `VALLEY_TOWN`.
    - I reran the grep with relative paths (`git grep`): 0 hits.
    - The public history was minutes old, so I rebuilt it without that commit and force-pushed, with Daniel's OK. GitHub may keep the unreferenced old commit readable by its hash for a while.
- **Full git history scan (`gitleaks detect`, this folder):** the only findings are the test secret above and the two Firebase web-config files (`docs/Admin.txt`, `docs/TV.txt`). Those two were committed once in the old history, which is reachable only from `archive` and the local `archive-main` branch, never from the public repo. Web API keys aren't secret, but Daniel may want to restrict those keys to the app domains in the Google Cloud console.
- **OCR of every remaining screenshot:**
  - no term hits;
  - no email, IP or device id;
  - the only address is `127.0.0.1`, in an emulator shot.

## Tests and build (in the clean copy)

`npm run check && npm run build` pass. `format:check` is clean.

| Suite | Tests |
| --- | --- |
| Unit | 606 |
| Firestore rules | 63 |
| Storage rules | 11 |
| Functions (on the emulators) | 53 |

`no-secrets` is clean.

## 4. Published

- I renamed `danielduartego/tada` to `danielduartego/tada-archive`; it's private and now archived.
- I created **public** `danielduartego/tada` with one commit (now `52c048b TASK-028: Clean public repo`, after the rebuild below) and turned on private vulnerability reporting.
- **This folder:**
  - `origin` is the new repo and `archive` is the old one;
  - `main` was reset to `origin/main`, and the local branch `archive-main` keeps the old history;
  - ignored files (`.env.local`, builds) are untouched;
  - the uncommitted `docs/STATUS.md` and task files went into the commit, scrubbed. A backup of the originals is in the session scratchpad, outside the repo.

## Decisions

- **Placeholder names, not "Kid A/B":** the name-matching and voice tests need names that behave like real ones (a nickname, a long form, possessives). Mila and Noor do that.
- **Kingston, ON** is in the Canada box, so the GEM tests keep their meaning, and it has a well-known namesake (Jamaica) for the region-hint test.
- **Dropped the two artboard PNGs that show the town.** Their `.dc.html` sources stay, scrubbed.

## Questions for the CTO

1. TaskTracker links each task to its commits on GitHub. The hashes for TASK-001 to 027 now exist only in the private archive, so those links will 404 for anyone but Daniel. Is that fine, or should the tracker link old tasks to `tada-archive`?
2. The old repo is archived, so it's read only. If anything ever needs pushing there, Daniel has to unarchive it first.

## Shipped (2026-12-09)

- **Pushed:** 3356a2d (this report and status) on top of 52c048b (the clean copy) to https://github.com/danielduartego/tada `main`. The first push (c27c838, ac3ac42) was replaced by a force-push, with Daniel's OK (see section 3).
- **Deploy:** none (Firebase unchanged).
- **TaskTracker:** `npm run tracker:sync` ran after this report's last commit.
