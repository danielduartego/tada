# TASK-022: TaskTracker board at /task-tracker (one ship)

Status: done. Daniel's private board of every task is at https://mytada-admin.web.app/task-tracker. It is synced by `npm run tracker:sync`, and only his account (the `tracker` claim) can read it.

## What changed

**Data**
- `functions/scripts/trackerParse.ts` (pure):
  - `parseTask` reads the number, title, status (any of the 5, including postponed and blocked), the Deploy line and the Spec line.
  - `parseReport` gives:
    - a summary: the text after "Status: done." or else the first section's opening lines, at most 400 characters;
    - `openQuestions`: a "Questions" section that isn't "None";
    - `blocked`: a "Blocked" section that isn't "Nothing";
    - hex words that may be commit hashes.
- `functions/scripts/trackerSync.ts` (`npm run tracker:sync`):
  - adds git dates: the task file's first commit, and the latest commit that set `Status: done`;
  - keeps only the hashes git knows as commits;
  - writes `tracker/board` `{ tasks, syncedAt }` with ADC (`-- --dry` prints it instead; the emulator via `FIRESTORE_EMULATOR_HOST`).
- `functions/scripts/trackerGrant.ts` (`npm run tracker:grant -- <email> [--revoke]`) sets the `tracker: true` claim and keeps any other claims. It uses `mytada` as the quota project, which Identity Toolkit needs with user ADC.
- `packages/shared/src/tracker.ts` holds the types (`TrackerTask`, `TrackerBoard`, `TaskStatus`), `TRACKER_COLUMNS`, `filterTasks` and `boardColumns`. There's also `trackerBoardDoc()` and the `TRACKER` constant.

**Rules:** `tracker/{docId}` can be read only with `request.auth.token.tracker == true`. No client writes; only the Admin SDK writes.

**Page** (`apps/admin/task-tracker/index.html` → `src/tracker/`, a second Vite entry; Hosting rewrites `/task-tracker{,/**}` to it)
- **Access:** Google sign-in reuses the admin's Firebase auth. The token is refreshed on load, so a claim granted since the last sign-in counts after a reload. Without the claim the page shows only "Not available".
- **Board:** columns Postponed, Ready, In progress, Blocked and Done, each with a count; Done is listed newest first.
  - Cards show the id, title, a status dot, the deploy chip and the done date, plus "?" when the report has questions.
  - The filter box matches id, number, title, spec, deploy and summary. Hide done is remembered on that browser.
  - The board updates live from `tracker/board`.
- **Side panel:** summary, status, Deploy, Spec, opened and done dates, links to the task file and report on GitHub, and one link per commit. Escape or the scrim closes it.
- **Look:**
  - Colours: dark only; canvas `#1a1a1a`, frame `#0d0d0d`, columns and cards `#212121`/`#242424`, borders `#333335`, secondary text `#96969b`.
  - Shapes: 16px radius, pill buttons and chips.
  - Top bar: a glassy sticky bar (`#262628` at 96%, `#ffffff14` hairline).
  - Accent: lilac `#d0afed` for focus, the active filter and the In progress column.
  - Status dots: Ready `#38a8ff`, In progress `#a46cf5`, Blocked `#ec4899`, Done `#34c77b`, Postponed `#6e6e73`.
  - Font: Inter variable, bundled locally (`src/tracker/fonts/`, OFL licence copied), headings at 500 weight with -0.06em on the title.
  - Shadow: only on the open side panel.
  - Phone width: the columns scroll sideways with snap.
- **Icon:** an original bot (`BotIcon.tsx`, `public/task-tracker-bot.svg`): a rounded-square lilac head, two pill eyes and an antenna. It's the favicon and sits next to the name.
- **Not linked** from the parent app, `noindex`. The tracker bundle is 7 kB of UI and holds no task data; I grepped the build for task ids and titles.

**Process:** the README's "Ship after every task" gets step 4, `npm run tracker:sync`, and `.claude/commands/next.md` step 7 now ends with it. CLAUDE.md has a "TaskTracker (TASK-022)" section, the two commands, and `tracker/board` among the top-level collections.

Committing the README and CLAUDE.md also committed the CTO's pending lines in them: the "postponed" status in the README, and "Daniel's Firestick runs the hosted build" in CLAUDE.md. `docs/STATUS.md` stays uncommitted.

## Tests and build

`npm run check && npm run build` pass:

| Suite                       | Tests | New                                                                                                                                                      |
| --------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit                        | 565   | 12: the parser (every real task and report parses, all 5 statuses, title and header lines, summaries, questions and Blocked, commit candidates), columns and filters |
| Firestore rules             | 57    | 2: read only with `tracker: true` (not false, not "yes", not parents, TVs or anonymous users); no client writes, even with the claim                    |
| Storage rules               | 11    | none                                                                                                                                                     |
| Functions (on the emulators) | 50    | none                                                                                                                                                     |

`no-secrets` is clean.

## Browser run (emulators)

- `tracker:sync` wrote 24 tasks to the emulator: 21 done, 1 in progress, 2 ready.
- Signed out, the page shows the sign-in screen. After signing in without the claim, it shows "Not available".
- `tracker:grant` on the Auth emulator, then a reload, showed the board:
  - columns "Postponed 0 | Ready 2 | In progress 1 | Blocked 0 | Done 21";
  - 24 cards, tab title "TaskTracker", the bot favicon and Inter loaded.
- TASK-021's card opened the panel, with links to the task file, the report and commits `3dfc4a4`, `e33ae48`, `6f99dac`.
- Filtering "talk" with Hide done on left only TASK-023.
- At 390 px the page doesn't scroll sideways; only the columns do.
- No console errors.

Screenshots in `docs/reports/TASK-022/`: `tracker-0-sign-in`, `tracker-1-not-available`, `tracker-2-board` (full page), `tracker-3-open-card`, `tracker-4-filtered`, `tracker-5-phone`.

## Production access

`npm run tracker:grant -- <Daniel's Google account>` on `mytada` gave the claim. If the board says "Not available" the first time, reload once; if it still does, sign out and in again.

## Decisions

- **Commits:** a card lists every commit its report names, so TASK-021 also lists `3dfc4a4` (TASK-020's ship, mentioned there).
- **"?" (open questions):** we can't tell from the files whether the CTO has answered a question, so "?" means the report asked something, not that it is still open. Most older reports show it.
- **Blocked section:** it means a section with something in it ("Nothing." doesn't count). A Blocked section that is still in a now-done report (TASK-020) shows on the card's panel, not as a blocked card.
- **The board is one doc**: 24 tasks are about 30 kB, far under the 1 MiB limit, and one snapshot keeps the page simple.

## Questions for the CTO

- Should "?" turn off once STATUS.md has the CTO's answer for that task, for example a "CTO answer" line naming it? That would need the sync to read STATUS.md too.

## Shipped (2026-12-07)

- **Pushed:** c24ef48 to `main` (code in 9fb298c).
- **`npm run deploy:all`:** check passed (565 unit, 57 rules, 11 Storage, 50 functions) and the build passed.
  - Firestore rules (with `tracker/*`) and Storage rules were released.
  - All 11 functions were updated (shared code changed): `answerByVoice`, `generateGameVoice`, `previewGameVoice`, `kidNameVoice`, `claimPairingCode`, `createPairingCode`, `createFamily`, `tvSession`, `unlinkDevice`, `syncCalendarNow`, `syncKidsCalendar`.
  - Both Hosting sites were released.
- **Live:** https://mytada-admin.web.app/task-tracker. `/task-tracker` redirects (301) to `/task-tracker/`, which serves the page (title "TaskTracker"), and the parent app at https://mytada-admin.web.app is unchanged.
- **Production board:** `npm run tracker:sync` ran after this report's last commit, writing `tracker/board` on `mytada` with all 24 tasks.
