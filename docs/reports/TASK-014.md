# TASK-014: Team Quest on the TV

Status: done

Everything here is behind `FLAGS.teamQuest`, which is still `false`, so the hosted TV shows nothing new until TASK-015 turns it on. In vite dev, `?teamQuest`, or any `?game=` link, turns it on for testing.

## What changed

**Getting in**
- **`lib/game.ts` `gameEntry`:** Play shows when the flag is on, `gameSettings(family).enabled` is true and cartoons are unlocked (by the rule or a parent's override). Once `days.gameRounds` reaches `roundsPerDay`, it reads **More tomorrow!** and does nothing.
- **Ta-da screen (`CartoonUnlocked`):** a **Play** pill with the rocket icon beside Watch, as on `TaDaReveal.dc.html`. Play has the default focus when a round can start, otherwise Watch does (`unlockedFocus`).
- **Home cartoon tile:** when unlocked with the game on, it becomes **Watch** (Sun) and **Play** (Card): two D-pad targets. The locked tile is unchanged.
- **Parent mode:** adds **Play Team Quest now**, which ignores the lock and the cap. **Reset today** also sets `gameRounds` to 0.
- **The Ta-da screen's once-a-day auto-open:** it no longer replaces a running game.

**The game (`screens/TeamQuest.tsx`, built from `TeamQuest.dc.html`)**
- **Screens:**
  - **Who's playing?:** buddy toggles, all on, and Play focused. It is skipped for a one-kid family.
  - **Turn:** a kid-coloured border and header (buddy, name, "Your turn"), the "Hear it again" hint, the question title, the stem, then 2 to 4 cards of 380 to 420 px.
  - **Right:** the card pops, the cheer and alternating praise ("You got it!" / "Yes! That's it!") play, and a fuel cell fills in the kid's colour.
  - **Wrong:** the card wobbles and fades out, "Try again!" plays, and the same kid picks again. No red and no buzzer.
  - **Pass the remote:** 2.5 s, with the next kid's buddy and colour.
  - **Goal strip:** always on screen, with the rocket pad, one cell per step and the star.
  - **Finale:** on Ink, a CSS rocket launch (3.4 s after a 0.4 s pause), "Blast off! Great teamwork!" and every player's buddy. Then **Done** (focused, with a Sun ring on Ink), **Play again** (only with rounds left, or after Play Team Quest now) and **Watch** (only with cartoon minutes and videos).
- **One layout per question kind:**
  - `pick-item`: shapes, colours, sizes and bars.
  - `pick-group`: dice-style spots up to 5.
  - `how-many`: the objects above in rows of five, numeral cards below.
  - `pick-symbol`: the glyph in Bricolage Grotesque at 200 px.
  - `compare`: two groups side by side.
  - `pattern`: the row ends in a dashed "?" slot.
  - The title says "How many apples?" for counting and uses the spoken prompt's words otherwise.
- **Remote:**
  - Left and Right move between cards in one row; OK picks on release.
  - Up and Down replay the prompt (a capture listener, so the spatial nav doesn't move).
  - Hold OK still opens Parent mode.
  - Back opens **Stop playing?** with **Keep playing** focused and **Stop** beside it. It goes through App's new `registerScreenBack`.
  - Picks are taken only during a turn (`acceptsPick`); Back is ignored during feedback and Pass the remote.
  - A wrong card is disabled, and focus moves to the nearest live card (`nextLiveIndex`).
- **Prompts:** "Your turn!" (the name is never spoken), then the question's prompt. It repeats once after 10 s without a key press.
- **Interruptions:**
  - Time to go replaces the game.
  - 3 minutes without a key press returns home.
  - No burn-in shift or dimming while the game is open.

**Engine additions (`@tada/shared` game/)**
- Count and more-or-fewer questions now use six things to count, each in its own colour (`COUNT_OBJECTS`: apple red, ball blue, fish orange, leaf green, star yellow, heart pink), with `OBJECT_NOUNS` for titles.
- `startRound(…, { only: { skill, level } })` runs a practice round for the dev `?game=` links. It is never saved and never counts.

**Drawings (`ui/gameArt.tsx`)**
- The 8 shapes, the 6 counting objects and the size bar, as flat SVGs with a thin Ink edge so yellow still reads on the cream cards.
- Eight game colours `--g-*` added to `tokens.css`, with the same block copied to the admin's: red `#e0312a`, orange `#f47b20`, yellow `#ffcc1f`, green `#2e9e4f`, blue `#2a6fdb`, purple `#7650c4`, pink `#f472b6`, brown `#8b5a2b`.

**Audio**
- `scripts/game-clips.ts` prints every `GAME_CLIPS` entry, and `make-audio.sh` speaks them into `assets/audio/game/` (`bash apps/tv/scripts/make-audio.sh game` for just these): 85 clips, 1.3 MB, the same Samantha voice at 64 kbps AAC.
- `sound.ts` keeps their URLs in a separate glob, so `unlockAudio` still preloads only the routine clips. The game preloads its own lines when it opens and the next prompt during feedback (`preloadClips`).
- Prompts use the voice channel, so leave warnings still cut in.

**Saving (`lib/gameSave.ts`)**
- After each turn, `saveTurn` merges that skill into `gameProgress/{kidId}`; it queues while offline.
- A finished round adds 1 with `increment(1)` to `days/{today}.gameRounds` and to each player's `rounds`. A stopped round doesn't count, but its turns are already saved.
- `loadGames` waits 4 s for the server, then uses the cached copy, or a fresh start. The browser run caught a read that never returned after a page reload, which left "Getting ready…" on screen forever.

**Other**
- `CLAUDE.md` has a "Team Quest on the TV (TASK-014)" section and a folder-map line.
- `rules.test.ts` covers the exact writes the TV sends: the merged turn, the round and day increments, and Reset today with `gameRounds: 0`.

## Results

- `npm run check`: lint, typecheck and format all clean.
  - 470 unit tests, up 19:
    - `apps/tv/src/lib/game.test.ts`, 16 tests:
      - Picks ignored during feedback and Pass the remote, so a double press can't answer the next kid's question.
      - A wrong card leaves play, the same kid continues, and focus never lands on a removed card over a whole round.
      - The cap and "More tomorrow!".
      - A stopped round doesn't count; practice rounds never count.
      - Default focus on the Ta-da screen in each case (rounds left, cap reached, flag off, game off).
      - Titles, praise and dev links.
    - `sound.test.ts`: every `GAME_CLIPS` key has a file, with no extras.
    - `round.test.ts`: practice rounds and counting objects.
  - 48 Firestore rules tests (+1), 7 Storage and 31 functions tests.
- `npm run build` passes. The functions bundle grew from 30 KB to 45 KB because the shared game code now comes in through `@tada/shared`. Nothing in functions uses it yet.
- **Browser run** on the emulators: headless Chrome at 1920×1080, keyboard only.
  - **Ta-da screen:** it opened by itself with focus on **Play**.
  - **Two-kid round (Theo, Ava):** Who's playing, then a full round with 3 wrong answers.
    - Turns alternated Theo, Ava, … over 10 turns.
    - Each wrong card was disabled and focus moved to a live card.
    - An immediate second OK during the wobble and during the pop was ignored.
    - Pass the remote showed between kids.
    - The finale's focus was on Done.
    - Saved: `gameRounds` 1, and each kid has `rounds` 1 with per-skill progress. For example, Theo is at colours level 1 with streak −2, the floor.
  - **One-kid round:** Theo toggled off on Who's playing, 5 turns for Ava, no Pass the remote. `gameRounds` became 2.
  - **Cap:** the home tile read "More tomorrow!", and OK on it opened nothing.
  - **Parent mode → Play Team Quest now:** it opened despite the cap.
    - Back opened **Stop playing?** with Keep playing focused; Keep playing returned to the turn.
    - Back again, then Stop, went home with `gameRounds` still 2. That turn's progress was saved (Ava's `asked` total was 10).
  - **Reset today:** `gameRounds` went back to 0.
  - **`?game=` links:** each of the six layouts, plus shapes level 4 and bars, and `?game=finale`.
  - **`?now=8:14:20` with a round open:** Time to go replaced the game.
  - No console errors.
  - Once, a reloaded page stalled with no family data. It loaded on a retry. It looks like the emulator and persistence after many quick reloads, and it never happened in the app's own flows.

## Screenshots (`docs/reports/TASK-014/`)

- `artboard-TeamQuest.png`: the design.
- `tv-tada-play.png`: the Ta-da screen with Play focused.
- `tv-game-who.png`: Who's playing.
- `tv-game-turn-first.png`: a turn.
- `tv-game-wrong.png`: a wrong card fading, with focus moved.
- `tv-game-pass.png`: Pass the remote.
- `tv-game-finale.png`: after the launch, Done focused. `tv-game-finale-live.png` is just after a real round.
- `tv-game-stop.png`: Stop playing?
- `tv-home-watch-play.png`: home with Watch and Play.
- `tv-home-more-tomorrow.png`: the cap reached.
- The six layouts:
  - `tv-game-pick-item.png` (colours)
  - `tv-game-pick-group.png`
  - `tv-game-how-many.png` (11 to 20, rows of five)
  - `tv-game-pick-symbol.png` (letters)
  - `tv-game-compare.png`
  - `tv-game-pattern.png`
- Also `tv-game-pick-item-shapes.png`, `tv-game-pick-item-bars.png` and `tv-game-time-to-go.png`.

## Clips for Daniel to check by ear (`apps/tv/src/assets/audio/game/`)

- **Letters**, especially `letter-a` ("Find the letter A!" may come out as "uh"), `letter-i`, `letter-o`, `letter-u`, `letter-w` and `letter-x`.
- **Numbers:** `number-1` ("Find the number one!"), plus the teens `number-13` and `number-14`, which run together at speed.
- **`group-1`:** "Find the group with one!" is grammatical but stiff.
- **`yes`:** "Yes! That's it!" (`say` can flatten the exclamations).
- **`shape-oval`, `shape-diamond`, `size-longest`.**

## Decisions

- **Paper, not dark:** the task text predates the rebrand and asks for colours on a dark background and the Fredoka font. I followed the CTO's rebrand note: Paper background, Bricolage Grotesque glyphs, and `--g-*` colours chosen to stand apart on Paper and Card.
- **Repeat prompt:** "at most twice" means the first play plus one repeat after 10 s. Up and Down replay it any number of times.
- **Back** is ignored during the short feedback (0.9 s or 1.4 s) and Pass the remote (2.5 s), like picks.
- **Watch on the home tile** goes straight to the player (or to the Ta-da screen's "Add cartoons" note when there are no videos).
- **Firestick:** not tried. The flag is off in production and the dev switch only works in vite dev, so the hosted TV can't show the game yet. Check the remote feel after TASK-015.

## Questions for the CTO

- Are the game colours OK? Orange `#f47b20` against red `#e0312a` is the closest pair.
- Should the finale's Play again show after a parent's Play Team Quest now even when the cap is reached? It does now.

## Ship

- **Commits:** ec13b5c (the implementation) and b2ae4fa (report, screenshots and status). Both are pushed to `origin/main`.
- **Deploy (auto):** `apps/tv`, `apps/admin` (`tokens.css`), `packages/shared` and `firestore/` (tests only) changed.
  - Rules: the rules tests passed again before the deploy (48 Firestore, 7 Storage). Firestore and Storage rules were released to `mytada`, unchanged.
  - Admin: https://mytada-admin.web.app (deploy complete).
  - TV: https://mytada-tv.web.app (deploy complete). Team Quest stays hidden there until `FLAGS.teamQuest` is turned on.
  - Functions in northamerica-northeast1: all 7 updated (claimPairingCode, createFamily, createPairingCode, syncCalendarNow, syncKidsCalendar, tvSession, unlinkDevice), since the bundle changed with the shared code.
