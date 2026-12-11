# Team Quest

The game engine, the TV game, the admin's settings, one-remote play and name clips. Moved from CLAUDE.md in TASK-040.

## Team Quest (TASK-013, engine only)

1. `packages/shared/src/game/` is pure (no Firebase, no DOM); every random choice takes an `Rng` (`mulberry32(seed)` in tests). Skills and levels are data in `SKILLS` (id, `fromAge`, `generator`, levels with a parents' name and params); a new skill is new rows plus at most one generator. Never describe the ladders as a school curriculum.
2. `makeQuestion(skill, level, rng)` returns drawable data (`kind`, `promptClip`, `stem`, `options`, `answer`); options are unique and shuffled. `GAME_CLIPS` (84) is built from each generator's `clips()` plus the game lines, so prompts and clips can't drift. No kid names in clips (names are per-kid clips, TASK-018).
3. Per kid and skill: `{ level, streak, asked, right, lastAt }` (`lastAt` epoch ms). Start level `min(top, age − fromAge + 1)` (under 3 = 3). First tries only: 3 right in a row → up, 2 wrong → down (floor 1, top kept with a full streak = mastered, quarter weight). Always read docs through `readProgress`.
4. Rounds: `startRound(players, games, rng)` / `answer(state, i, now)` return new state; `TURNS_PER_KID = 5`; a wrong pick removes the card and the same kid retries; `toSave` is set when a turn ends.
5. Data: `families/{fid}/gameProgress/{kidId}` = `{ skills, rounds, updatedAt }` (`gameProgressDoc`); `days.gameRounds` (TV, int 0–50); `settings.game` `{ enabled, roundsPerDay 1–5 }`, read with `gameSettings()` (missing = on, 2).
6. Rules: members read gameProgress; parents and the family's TVs create/update with only `skills` (map ≤ 30), `rounds` (int 0–100000), `updatedAt`; a TV only for an existing `kids/{kidId}`; only parents delete.

## Team Quest on the TV (TASK-014)

1. `FLAGS.teamQuest` is on since TASK-015; `teamQuestOn()` also accepts `?teamQuest` or `?game=` in vite dev. `gameEntry` decides Play: flag + `gameSettings().enabled` + cartoons unlocked; once `days.gameRounds` reaches `roundsPerDay` it reads "More tomorrow!" and does nothing. The Ta-da screen always opens on Watch (`choiceFocus`; TASK-018); the home cartoon tile becomes Watch + Play. Parent mode "Play Team Quest now" ignores lock and cap; Reset today sets `gameRounds` to 0.
2. `screens/TeamQuest.tsx` runs the pure `flowReducer` (`lib/game.ts`): who → turn → right/wrong → turn → … → finale (no passing: one remote, TASK-018). Picks are taken only in `turn` (`acceptsPick`); Back asks "Stop playing?" (ignored during feedback) via App's `registerScreenBack`. A wrong card is disabled and focus moves to `nextLiveIndex`. Up/Down replay the prompt; 3 min idle goes home; no burn-in shift or dim during a round; Time to go replaces it.
3. Saving (`lib/gameSave.ts`): `saveTurn` merges one skill into `gameProgress/{kidId}` after each turn; a finished round `increment(1)`s `days.gameRounds` and each player's `rounds`; a stopped round doesn't count; practice rounds (`?game=<skill>:<level>`, dev) save nothing. `loadGames` waits 4 s for the server, then uses the cache.
4. Audio: `bash apps/tv/scripts/make-audio.sh game` speaks every `GAME_CLIPS` entry (listed by `scripts/game-clips.ts`) into `assets/audio/game/`; they load when the game opens (`preloadClips`), prompts on the voice channel. `sound.test.ts` checks one file per key.
5. Drawings: `ui/gameArt.tsx` (8 shapes, 6 counting objects, bars; dice groups up to 5, rows of five); colours `--g-*` in `tokens.css` (copied to the admin's).

## Team Quest in the admin (TASK-015)

1. `FLAGS.teamQuest` is **on** for every family. Settings live on Cartoons and games (`AdminCartoons.dc.html`): the on/off switch and Rounds a day (1–5), saved as the whole `settings.game` map (`gameSettingsPatch`; the rules want both keys).
2. Edit a kid shows `pages/TeamQuestCard.tsx` (`AdminKidEdit.dc.html`): rounds played and one row per skill from `kidQuest()` (`lib/game.ts`: open skills first, later ones greyed with "Opens at age N"). − and + call `shiftLevel` (clamped, streak reset) and merge that skill into `gameProgress/{kidId}`; Reset deletes the doc. One kid at a time: never compare kids.
3. Deleting a kid deletes `gameProgress/{kidId}` in the last batch with the kid (`kidDeletePlan` in `lib/kids.ts`).
4. Colour questions never mix red and orange (`CLOSE_COLOURS` in the engine).

## TV fixes, one remote, name voice (TASK-018)

1. **Watch or Play:** the Ta-da screen opens on Watch (`choiceFocus`), so the OK that checked the last task can't start a game. The game and the player end on the choice while unlocked (`afterChoice`; the player registers Back for it); Watch reads "See you tomorrow" once the minutes are used (`watchEntry`).
2. **One remote:** no Pass the remote phase or clip; after the reward the next kid's turn starts and says their name.
3. **Screen key listeners** (Team Quest's Up/Down, the player's Left/Right) act only while their scope is the innermost (`screenOwnsKeys`), so Parent mode over a game or the player can move. Parent mode restores focus on close (`restoreFocus`).
4. **Game voice** goes through `sayGame` (`lib/sound.ts`): one line at a time, parts in order (`turnLine`: name clip, "Your turn!", the question), always on (`voiceAllowed`); Sound off mutes cheers, chimes and routine prompts.
5. **Name clips:** `kidNameVoice` (Firestore trigger on `kids/{kidId}`) speaks the name with Cloud Text-to-Speech (`NAME_VOICE`, MP3) to Storage `kidNameAudioPath` = `families/{fid}/audio/kids/{kidId}-name` and sets `nameAudioUrl`, `nameAudioBy: 'auto'`, `nameAudioFor`. A parent's recording (`nameAudioBy: 'parent'`, Edit a kid → Name voice) always wins; "Use the automatic voice" clears it and the function remakes it. Decisions are pure in `@tada/shared` `nameVoice.ts`. The emulator has no Text-to-Speech (the trigger only logs). `npm run backfill:names` asks for clips for existing kids.
6. `TADA_WEBVIEW_DEBUG=1` with `tv:apk`/`tv:install` turns on WebView debugging (chrome://inspect over adb) for reproducing remote bugs on the stick; `sendevent /dev/input/event4 1 96 1` (DPAD_CENTER) simulates a real OK hold.
