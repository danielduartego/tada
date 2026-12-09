# TASK-015: Team Quest in the admin, and docs

Status: done
Deploy: auto
Spec: docs/design/rebrand/ (use the rebrand: TeamQuest.dc.html for the game screen, AdminKidEdit and AdminCartoons for the admin parts; TASK-011 and TASK-012 must be done first); docs/SPEC.md "Screens" (Admin), "Risks and backlog"; the TASK-013 and TASK-014 tasks and reports; CLAUDE.md "Admin (TASK-005)"

**Needs TASK-014 done.** If it isn't, say so and stop.

Goal: a parent can switch the game on or off, set how much of it there is, and see and adjust where each kid is.

## 1. Settings (Schedule page, under the cartoon settings)

- "Team Quest" on or off (`settings.game.enabled`).
- "Rounds a day", a stepper from 1 to 5 (`settings.game.roundsPerDay`).
- Saved through `useSave()` like everything else; a family with no `settings.game` shows the defaults (on, 2).

## 2. Each kid's progress (Kids page, inside the kid)

- A "Team Quest" card: rounds played, then one row per open skill with its level in plain words from `SKILLS` ("Counts up to 5", level 3 of 5) and right-first-try out of asked.
- Minus and plus on each row move the level by one (and reset the streak), for a parent who knows the game is too easy or too hard.
- Skills not open yet are listed greyed, with "Opens at age 5".
- "Reset Team Quest progress" with a confirm.
- No comparison between the kids anywhere: no totals side by side, no ranking.

## 3. Clean-up

Deleting a kid also deletes `gameProgress/{kidId}`, in the same place their day progress is removed.

## 4. Docs

- `docs/SPEC.md`: add Team Quest to the overview, the TV screens, the admin list and the collections table; note that kids hold the remote inside the game. Add to the backlog: Grade 1 to 3 skills (adding and subtracting, first words, telling time, money), game clips in Portuguese with bilingual mode, a parent's recording of each kid's name for "your turn", and tying rounds to the stars and rewards idea.
- `docs/design/DESIGN.md`: add the game screens as built (tokens added, card sizes, the goal strip, the finale), with the TASK-014 screenshots as the reference.
- CLAUDE.md: finish the "Team Quest" section (admin side, folder map).

## Done when

- `npm run check && npm run build` pass, with new tests for: the settings defaults and bounds; level minus and plus at the floor and the top; the progress rows for a kid with no saved progress, with junk progress, and with a skill not open yet; deleting a kid removes the progress doc.
- Browser run on the emulators at 390 px: change both settings and see the TV follow (Play hidden when off, the cap changing); move a level and see the next question on the TV use it; reset.
- Screenshots in `docs/reports/TASK-015/`: the settings, a kid's Team Quest card.
- Shipped per the README.

## Rebrand note (CTO, 2026-11-27)

Build the admin parts from `docs/design/rebrand/AdminKidEdit.dc.html` (Team Quest section) and `AdminCartoons.dc.html` (rounds a day). Last step of this task: turn the `teamQuest` flag on for all families, so Play shows on the TV and the admin sections appear.

## CTO answers to TASK-014 (do these too)

- Colours: never put orange and red in the same colour question (too close for 3-year-olds learning names). Add a test.
- Play again after a parent's "Play Team Quest now" may show even past the daily cap: a parent chose it. Keep as is.
