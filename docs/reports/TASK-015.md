# TASK-015: Team Quest in the admin, and docs

Status: done

## What changed

- **The flag is on:** `FLAGS.teamQuest = true` for every family. Play now shows on the TV, and the admin's Team Quest parts appear. The TV test that expected the flag off now checks it is on.
- **Settings (Cartoons and games, from `AdminCartoons.dc.html`):** a Team Quest card with a rocket, "A learning game the kids play together", an on/off switch and **Rounds a day** (a stepper from 1 to 5, hidden while the game is off).
  - Saved through `useSave()` as the whole `settings.game` map (`gameSettingsPatch`), because the rules want both keys.
  - A family without `settings.game` shows the defaults (on, 2).
  - This follows the rebrand note: the task text said the Schedule page, the artboard puts it on Cartoons.
- **Each kid (Edit a kid, from `AdminKidEdit.dc.html`):** `pages/TeamQuestCard.tsx`, read live from `gameProgress/{kidId}`.
  - Rounds played ("12 rounds played", "No rounds yet"), then one row per skill: the title, the level in plain words ("Counts up to 5, level 3 of 5"), and "8 of 10 right first try" or "Not played yet".
  - **−** and **+** move the level by one with `shiftLevel`: clamped between 1 and the top, streak reset, asked and right kept. The buttons are disabled at the floor and the top.
  - Skills not open yet come last, greyed, with "Opens at age N" and a lock.
  - **Reset Team Quest progress** asks for confirmation and deletes the doc. It shows only when there is progress.
  - Only this kid is shown; there are no totals or rankings anywhere.
  - The rows come from the pure `kidQuest()` in `lib/game.ts`, which goes through `readProgress`, so missing or junk docs show clean values.
- **Clean-up:** deleting a kid now deletes `gameProgress/{kidId}` in the last batch, together with the kid. The plan is the pure `kidDeletePlan` in `lib/kids.ts`, which `KidForm` now uses.
- **CTO answer, colours:** a colour question never includes both red and orange. The engine's colours generator skips distractors that are too close to the target or to each other (`CLOSE_COLOURS`).
- **CTO answer, Play again:** after a parent's Play Team Quest now, it may show past the daily cap. Kept as is.
- **TV (dev only):** the turn also exposes `data-skill` and `data-level`, so the browser run can check levels.
- **Docs:**
  - `docs/SPEC.md`: a v2 section with Team Quest in the overview, a Team Quest design-decision row (kids hold the remote, nothing to fail, no names spoken, no comparisons), "TV: Team Quest" in the screens, the Kids and Cartoons-and-games admin items, `gameProgress`, `days.gameRounds` and `settings.game` in the collections table, and the backlog items (Grade 1 to 3 skills, Portuguese clips with bilingual mode, a recorded name per kid, stars and rewards, plus the evening view on Today).
  - `docs/design/DESIGN.md`: "Team Quest screens (as built)" with the tokens, card sizes, feedback, goal strip, Who's playing and Pass the remote, the finale and the drawings, pointing to the TASK-014 and TASK-015 screenshots.
  - `CLAUDE.md`: a "Team Quest in the admin (TASK-015)" section, the folder map, and the flag notes updated.

## Results

- `npm run check`: lint, typecheck and format all clean.
  - 484 unit tests, up 14 from 470:
    - `apps/admin/src/lib/game.test.ts`: the settings defaults and the 1-to-5 bounds; the rows for a kid with no saved progress, with junk progress, and with a skill not open yet; − and + including the floor and the top; starting from the age level.
    - `kids.test.ts`: the delete plan removes the progress doc, including when the kid has no days and across batches.
    - `questions.test.ts`: no red and orange together at any colours level, and both colours are still asked.
  - 48 Firestore rules tests, 7 Storage and 31 functions tests.
- `npm run build`: TV, admin and functions build.
- **Browser run** on the emulators: the admin at 390×844 and the TV at 1920×1080, side by side, with no `?teamQuest` (the flag is on).
  - **Switch off:** `settings.game` saved as `{enabled:false, roundsPerDay:2}`, and Play left the TV tile within seconds. Switching it back on brought Play back.
  - **Cap:** with one round played, Rounds a day 2 → 1 made the TV show "More tomorrow!". Raising it to 3 showed Play again. Pressing + many times stopped at 5, with + disabled.
  - **Levels:** + on all of Ava's skills saved levels such as `count: 4`, `numbers: 3`, `letters: 2`. An Ava-only round on the TV then asked `count` at level 4 and `numbers` at level 3, matching the admin. Big and small stayed at 3 because it was already at the top, so + was disabled.
  - The card then showed "1 of 1 right first try" rows live.
  - **Theo (3):** Counting − was disabled at level 1; Numbers and More or fewer showed "Opens at age 4", Letters and Patterns "Opens at age 5".
  - **Reset** deleted Ava's doc, and the card went back to "No rounds yet".
  - **Deleting Theo** removed both his kid doc and his `gameProgress` doc.
  - No console errors.

## Screenshots (`docs/reports/TASK-015/`)

- `admin-cartoons-settings.png`: Team Quest on, Rounds a day at 5.
- `admin-cartoons-off.png`: the game off.
- `admin-kid-team-quest.png`: Ava after the round, with levels moved.
- `admin-kid-team-quest-new.png`: before any play.
- `admin-kid-theo.png`: the greyed skills.
- `tv-more-tomorrow-after-admin.png`: the TV following the cap.
- `artboard-AdminCartoons.png` and `artboard-AdminKidEdit.png`: the designs.

## Decisions

- **Settings on Cartoons and games,** not Schedule, as the rebrand note and artboard say.
- **Rounds a day is hidden while the game is off;** the artboard only shows the on state.
- **Level labels are the `SKILLS` level names,** for example "Finds all eight colours, from 4". The artboard's example wording ("Knows 6 colours") was a mock-up.
- **The admin's level change merges one skill** into `gameProgress` with the same shape as the TV's writes, so no new rules were needed. The existing parent tests cover it.

## Questions for the CTO

- The Kids list (Settings › Kids) doesn't summarise Team Quest. Should it, or does that risk comparison between kids?

## Ship

- **Commits:** 94f4488 (the implementation) and 967c769 (report, screenshots and status). Both are pushed to `origin/main`.
- **Deploy (auto):** `apps/admin`, `apps/tv` and `packages/shared` changed; `firestore/` didn't, so the rules weren't deployed.
  - Admin: https://mytada-admin.web.app (deploy complete).
  - TV: https://mytada-tv.web.app (deploy complete). **Team Quest is now live for every family.**
  - Functions in northamerica-northeast1: all 7 updated (claimPairingCode, createFamily, createPairingCode, syncCalendarNow, syncKidsCalendar, tvSession, unlinkDevice).
- **Firestick:** not checked in this run. The hosted TV app now shows Play, so the remote feel can be tried there.
