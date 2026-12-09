# TASK-013: Team Quest: game engine, data model and rules (no screens yet)

Status: done
Deploy: rules
Spec: docs/design/rebrand/ (use the rebrand: TeamQuest.dc.html for the game screen, AdminKidEdit and AdminCartoons for the admin parts; TASK-011 and TASK-012 must be done first); docs/SPEC.md "Overview" (Users), "Architecture and data model", "Security rules"; docs/STATUS.md entry of 2026-11-13; CLAUDE.md "Firestore rule: everything is under the family"

Goal: everything Team Quest needs except the screens. Team Quest is a co-op learning game for the TV: the kids take turns with the remote, each gets questions at their own level, and every right answer moves one shared goal forward. This task builds the pure game logic, the saved progress and the rules. TASK-014 builds the screens; TASK-015 the admin.

## 1. Where the code goes

`packages/shared/src/game/` (pure TypeScript, no Firebase, no DOM), exported from `@tada/shared`. The TV plays it and the admin shows its level names, so both read the same data. Every random choice takes an injected RNG (add a small seeded one, e.g. mulberry32) so tests are repeatable.

## 2. Skills and levels (data, not code branches)

One `SKILLS` table. A skill has an id, `fromAge`, and an ordered list of levels; a level has a plain-words name for parents (e.g. "Counts up to 5") and the settings its generator needs. Adding a Grade 1 skill later must mean adding rows here and, at most, one new generator.

| Skill | From age | Prompt | Levels |
| --- | --- | --- | --- |
| `colours` | 3 | "Find the red one!" | 1: 2 cards from red, blue, yellow, green · 2: 3 cards, same four · 3: 3 cards, adds orange, purple, pink, brown · 4: 4 cards, all eight |
| `shapes` | 3 | "Find the circle!" | 1: 2 cards from circle, square, triangle · 2: 3 cards, adds star, heart · 3: 3 cards, adds rectangle, oval, diamond · 4: 4 cards, all eight, each card a different colour |
| `sizes` | 3 | "Find the big one!" | 1: big or small, 2 cards · 2: biggest or smallest of 3 · 3: longest or shortest of 3 bars |
| `count` | 3 | "Find the group with three!" then "How many?" | 1: pick the group, 1 to 3, 2 cards · 2: pick the group, 1 to 5, 3 cards · 3: how many, 1 to 5, numeral cards · 4: how many, 1 to 10 · 5: how many, 11 to 20 (drawn in rows of five) |
| `numbers` | 4 | "Find the number seven!" | 1: 1 to 5, 2 cards · 2: 1 to 10, 3 cards · 3: 11 to 20, 3 cards · 4: 1 to 20, 4 cards with look-alikes (6 and 9, 12 and 21, 13 and 31) |
| `more` | 4 | "Which group has more?" | 1: more, groups differ by 3 or more, up to 6 · 2: more, differ by 2 or more, up to 10 · 3: more or fewer, differ by 1 or 2, up to 10 · 4: "Which number is bigger?", numerals 1 to 20 |
| `letters` | 5 | "Find the letter B!" | 1: uppercase, 2 cards from A B C M O S T X · 2: uppercase, all 26, 3 cards · 3: uppercase, 4 cards with look-alikes (E F, M N W, O Q, P R B) · 4: lowercase, all 26, 3 cards · 5: lowercase, 4 cards with look-alikes (b d p q, n m h, i l j) |
| `patterns` | 5 | "What comes next?" | 1: AB AB A?, 2 cards · 2: AB, 3 cards · 3: AAB and ABB · 4: ABC |

These are our own ladders, roughly preschool to the end of Kindergarten. Don't describe them anywhere as matching a school curriculum.

## 3. Questions

`makeQuestion(skill, level, rng)` returns plain data the TV can draw without knowing the skill:

- `kind`: `pick-item` (colours, shapes, sizes), `pick-group` (count 1 to 2), `how-many` (count 3 to 5), `pick-symbol` (numbers, letters, more 4), `compare` (more 1 to 3), `pattern`.
- `promptClip`: a key of `GAME_CLIPS` (below).
- `stem` (what sits above the cards, if anything: the group to count, the pattern row), `options` (2 to 4, each drawable from data: item, colour, size, count or glyph) and `answer` (index).
- Rules for every generator: options are all different, exactly one is right, the right one is equally likely in each position, and distractors are plausible (close numbers, look-alike letters at the levels that say so). Counting objects and colours vary between questions.

## 4. Each kid's level

- Saved per kid and per skill: `level`, `streak`, `asked`, `right`.
- **Start:** a skill's first level for a kid is `min(top level, age − fromAge + 1)`, using `ageInYears` from the birthday; ages under 3 count as 3.
- **Open skills:** a skill opens when the kid reaches its `fromAge`, or earlier when every skill they already have is at level 3 or above (then the next skill by `fromAge` opens). Once a skill has saved progress it stays open.
- **Adapting**, judged on the first try only: 3 right in a row moves up one level; 2 wrong in a row moves down one (never below 1). Either move resets the streak.
- **Picking the next skill:** among open skills, favour the least recently asked, never the same skill twice in a row for one kid in a round, and give a skill that is at its top level with a full streak a quarter of the normal weight (review, not drill).
- `readProgress(raw, kid, now)` must accept anything (missing doc, unknown skill ids, levels out of range) and return clean values. The rules can't check inside the map, so the client must.

## 5. A round

A pure state machine, `startRound(players, progressByKid, rng)` and `answer(state, optionIndex)`:

- 1 to 4 players in kid order; `TURNS_PER_KID = 5`; turns alternate; the shared goal has players × 5 steps.
- A wrong pick removes that option and the same kid tries again. There is no failing: the turn ends when they pick the right card, and the goal moves one step either way. Only the first try feeds the level.
- No question repeats inside a round.
- The state exposes what the screen needs: whose turn, the question, removed options, steps done and which kid earned each step, the progress changes to save after the turn, and `finished`.

## 6. Audio clip list

`GAME_CLIPS`: every clip the game can ask for, as `key → spoken text`, built from the `SKILLS` table so the two can't drift (about 85 clips): one per colour, shape, size word, group size 1 to 5, number 1 to 20 and letter A to Z, plus "How many?", "What comes next?", "Which group has more?", "Which group has fewer?", "Which number is bigger?", and the game's own lines: "Your turn!", "You got it!", "Yes! That's it!", "Try again!", "Pass the remote!", "Great teamwork!", "Blast off!". Lowercase letters reuse the uppercase clip. No kid names (other families will have other names). TASK-014 records the clips from this list.

## 7. Data model, types, paths

- New family subcollection `gameProgress`: `families/{fid}/gameProgress/{kidId}` = `{ skills: { [skillId]: { level, streak, asked, right, lastAt } }, rounds, updatedAt }`. Add it to `FAMILY_COLLECTIONS`, `FamilyDocAt`, and path helpers `gameProgressCol` and `gameProgressDoc`.
- `Day.gameRounds?: number`: rounds finished today. Add it to `TV_DAY_FIELDS`.
- `FamilySettings.game?: { enabled: boolean; roundsPerDay: number }`, with a helper `gameSettings(family)` that defaults to on and 2 rounds a day when it is missing. `MAX_GAME_ROUNDS_PER_DAY = 5`.

## 8. Rules, with tests for each line

- `gameProgress/{kidId}`: parents and the family's TVs read. Parents create, update and delete. A TV may create and update only when `kids/{kidId}` exists in that family, the keys are only `skills`, `rounds`, `updatedAt`, `skills` is a map of at most 30 entries, `rounds` is an int from 0 to 100000 and `updatedAt` is a timestamp. A TV never deletes.
- `days/{today}`: allow `gameRounds`, an int from 0 to 50, in `validTvDay`.
- `validFamily`: when `settings.game` is present, `enabled` is a bool and `roundsPerDay` an int from 1 to 5.
- Test the usual outsiders too: another family's parent and TV, an unlinked TV, signed out.

## Done when

- `npm run check && npm run build` pass, with new tests for:
  - every skill and level: 500 seeded questions each are valid (one right answer, unique options, right option count, answer position spread);
  - start level by age (2, 3, 4, 5, 6, 9) and open skills, including early opening;
  - moving up, moving down, the floor and the top;
  - skill picking (no immediate repeat, least recent first);
  - rounds with 1, 2 and 4 players: turn order, wrong picks, step owners, no repeated question, finish;
  - `readProgress` with junk input;
  - `GAME_CLIPS` covers every `promptClip` any generator can return;
  - the rules above.
- CLAUDE.md has a short "Team Quest" section (folder map line, data model, the rules) for what this task built.
- No screen changes. Shipped per the README (rules only).
