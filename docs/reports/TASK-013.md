# TASK-013: Team Quest: game engine, data model and rules (no screens yet)

Status: done

## What changed

All the game code is in `packages/shared/src/game/`. It is pure TypeScript (no Firebase, no DOM) and is exported from `@tada/shared`.

- **`rng.ts`:**
  - `Rng` type and `mulberry32(seed)`.
  - Helpers: `randInt`, `randBetween`, `pick`, `shuffled` (Fisher–Yates), `sample`, `weightedIndex`. Every random choice in the engine takes an `Rng`.
- **`skills.ts`:**
  - The `SKILLS` table as data: id, parents' title, `fromAge`, `generator`, and levels in order. Each level has a plain-words name ("Counts up to 5") and its generator's params.
  - The table holds all 8 skills and 33 levels from the task.
  - A new skill means new rows here plus at most one generator.
  - Also: `COLOURS`, `SHAPES`, `topLevel`, `levelName`, `isSkillId`.
  - No wording mentions a curriculum, grade or school, and a test checks for those words.
- **`questions.ts`:**
  - `makeQuestion(skill, level, rng)` returns `{ skill, level, kind, promptClip, stem?, options, answer }`.
  - Options are plain drawable data: `item` (shape or bar, colour, scale), `count` or `glyph`.
  - One generator per skill; each also lists the prompt clips it can return.
  - The options are shuffled, so the right one is equally likely in every position.
  - Distractors:
    - Numbers and counts use the closest values first.
    - Numbers level 4 adds 9 / 21 / 31 when the target is 6 / 12 / 13, and half its questions use one of those.
    - Letters levels 3 and 5 use the task's look-alike groups the same way.
    - Patterns use the other pieces of the pattern first.
  - Objects and colours vary from question to question.
  - `questionKey` treats a question as the same when the prompt, stem and set of options match.
- **`clips.ts`:** `GAME_CLIPS` has 85 keys, built from the generators' `clips()` plus the 7 game lines (`your-turn`, `got-it`, `yes`, `try-again`, `pass-remote`, `teamwork`, `blast-off`).
  - Keys look like `colour-red`, `shape-circle`, `size-biggest`, `group-3`, `number-7`, `letter-b`, `how-many`, `what-next`, `more-group`, `fewer-group`, `bigger-number`.
  - Lowercase letters reuse the uppercase clip.
  - No kid names.
- **`progress.ts`:**
  - `startLevel` (under 3 counts as 3).
  - `levelOf`.
  - `openSkills` (by age, by saved progress, and early: the next skill by `fromAge` opens once every open skill is at level 3 or above).
  - `applyFirstTry` (3 right in a row → up, 2 wrong → down, floor at 1, top capped).
  - `isMastered` (top level with a full streak).
  - `pickSkill`:
    - Weights are (rank from least recent)², so the least recently asked skill is the most likely.
    - Mastered skills get × 0.25.
    - Never the kid's previous skill when another one is open.
  - `readProgress(raw, kid, now, timeZone?)` accepts anything and returns `{ age, rounds, skills }`, with ints clamped, `right ≤ asked`, unknown skills dropped and future `lastAt` clamped to now.
  - `gameAge`.
- **`round.ts`:** `startRound(players, games, rng)` and `answer(state, optionIndex, now?)`.
  - 1 to 4 players and `TURNS_PER_KID = 5`; turns alternate in kid order.
  - A wrong pick removes that card and the same kid tries again. Each turn ends with one step on the shared goal.
  - Only the first try updates the level.
  - No question repeats within a round. It tries up to 40 times, and after 20 it lets other skills in.
  - The state exposes:
    - `turn` (kid, question, `removed`, `firstTry`);
    - `steps` (who earned each step), `totalSteps`, `lastPick`;
    - `toSave` (the change to save when a turn ends), `finished`.
  - `answer` returns a new state and never changes the old one. It ignores bad indexes, removed cards and picks after the round ends.
- **`settings.ts`:** `gameSettings(family)` returns on with 2 rounds a day when the setting is missing, and clamps bad values. `gameRoundsLeft`.
- **Data model:**
  - `FAMILY_COLLECTIONS.gameProgress`, `gameProgressCol`, `gameProgressDoc`.
  - `GameProgressDoc`, added to `FamilyDocAt`.
  - `Day.gameRounds`, added to `TV_DAY_FIELDS`.
  - `FamilySettings.game` / `GameSettings`.
  - `MAX_GAME_ROUNDS_PER_DAY = 5`, plus the rule caps as constants.
- **Rules (`firestore.rules`):**
  - `gameProgress/{kidId}`:
    - Read: members (parents and the family's TVs).
    - Create and update: `validGameProgress()` (keys only `skills`, `rounds`, `updatedAt`; `skills` a map of at most 30; `rounds` an int from 0 to 100000; `updatedAt` a timestamp), by a parent, or by a TV of the family when `kids/{kidId}` exists.
    - Delete: parents only.
  - `validTvDay` allows `gameRounds`, an int from 0 to 50.
  - `validFamily` checks an optional `settings.game`: only `enabled` (bool) and `roundsPerDay` (int from 1 to 5).
- **`CLAUDE.md`:** a folder-map line and a "Team Quest (TASK-013, engine only)" section.
- No screen changes.

## Results

- `npm run check`: lint, typecheck and format all clean.
  - 451 unit tests, up 149 from 302. `questions.test.ts`:
    - Every skill and level: 500 seeded questions, each valid (one right answer, unique options, the right number of cards, the answer spread across positions within ±25%).
    - What each skill asks.
    - Level names.
    - No curriculum wording.
    - `GAME_CLIPS` covers every prompt over 2000 questions per level, lists no unused prompts, and has exactly 85 keys.
  - `progress.test.ts`:
    - Start level at ages 2, 3, 4, 5, 6 and 9.
    - Open skills, including early opening.
    - Moving up and down, the floor and the top.
    - Skill picking: no immediate repeat, least recent first, quarter weight.
    - `readProgress` with junk input, and `gameSettings`.
  - `round.test.ts`:
    - 1, 2 and 4 players: turn order, step owners, no repeated question (also over 50 seeds), no back-to-back skill.
    - Wrong picks, first tries only, the `toSave` contents, finishing.
    - Ignored inputs, nothing changed in place, 1 to 4 players, the same seed giving the same round.
  - 47 Firestore rules tests, up 11:
    - `gameProgress` reads and writes by parents and TVs.
    - A TV writing for a kid outside its family, keys and ranges, a TV deleting.
    - Outsiders: the other family's parent and TV, an unlinked TV, a signed-in stranger, signed out.
    - `days.gameRounds` range, other days and outsiders.
    - `settings.game` shape, and TVs or outsiders changing it.
  - 7 Storage and 31 functions tests.
  - The path test covers `gameProgressDoc`.
- `npm run build`: TV, admin and functions build.

## Decisions

- **Same checks for parents:** parents' `gameProgress` writes go through the same shape checks as TVs. The admin (TASK-015) only needs to reset a kid (delete the doc) or set levels, which fit that shape.
- **Signed streak:** `streak` counts up for right answers in a row and down for wrong ones (−1, −2), capped to −2…3. At the top level it stays at 3, which marks the skill as mastered. At level 1 it stays at −2.
- **`lastAt`:** saved as epoch ms (a number), not a Firestore timestamp, so the engine stays pure. `readProgress` also accepts timestamps.
- **Card counts the table doesn't give:** "how many" uses 3 numeral cards at every level, "more" uses 2 cards, and "Which number is bigger?" uses 2 numerals.
- **Look-alike levels:** half the questions target a number or letter that has a look-alike, so those levels actually practise the confusions. The answer position stays uniform.
- **`answer(state, i, now?)`:** the extra `now` stamps `lastAt` and defaults to `Date.now()`.
- **New names in `@tada/shared`:** the generic helpers `pick`, `sample`, `shuffled` and `answer` are exported. Nothing collided. TASK-014 could import them as `game.*` if that reads better.

## Questions for the CTO

- Are 3 numeral cards right for "How many?" at levels 3 to 5? 4 cards would make 11 to 20 harder.

## Ship

- **Commits:** c6deb0f (the implementation) and 05da91a (report and status). Both are pushed to `origin/main`.
- **Deploy (rules):** `npm run deploy:rules` ran the rules tests first (47 Firestore and 7 Storage, all passing), then released `firestore/firestore.rules` and `storage/storage.rules` to `mytada`. The Storage rules didn't change.
- **Not deployed:** hosting and functions. There are no screen changes; the new shared code is used by TASK-014 and TASK-015.
