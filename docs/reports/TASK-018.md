# TASK-018: TV fixes: Watch or Play choice, one remote, task focus, Parent mode, game voice

Status: done

## What was wrong, and the fix

Each fix has a test that fails without it.

### 1. Watch or Play

**Cause.** There were two:

- The Ta-da screen gave Play the focus whenever a round could start (`unlockedFocus`). It opens a moment after the last task is checked, so the next OK press went straight into Team Quest.
- When the game or the player ended (Done, Back, idle, minutes used up), the TV went home instead of back to the choice.

**Fix** (`apps/tv/src/lib/game.ts`):

- `choiceFocus` always focuses Watch. Play gets the focus only when the minutes are used up and a round is left.
- `afterChoice`: the game and the player end on the Ta-da choice while cartoons are unlocked. The player now registers its own Back handler; App's Back used to close it straight to home.
- `watchEntry`: Watch reads "See you tomorrow" once the minutes are used. Play still reads "More tomorrow!" once the rounds are used. This applies both on the Ta-da screen and on the home tile.

**Tests:** `lib/game.test.ts` ("always opens on Watch", "See you tomorrow", "end on the choice").

### 2. One remote

- Removed the `pass` phase, `PASS_MS`, the Pass the remote screen and its CSS, the `pass-remote` clip and its audio file. `GAME_CLIPS` now has 84 clips.
- After the reward animation, the next kid's turn starts and says their name.

**Tests:**

- `lib/game.test.ts`: the next turn comes straight after the reward, turns alternate Theo, Ava, Theo…, and a one-kid round goes on with the same kid.
- `questions.test.ts`: no clip mentions the remote.

### 3. Task tiles: two states

- `TileState` is now `'todo' | 'done'`, and the `.task.next` style is gone.
- The focused to-do tile (`.task.todo:focus`, `.is-focused`) is the old "next" look:
  - full kid colour, lifted, with a 36px bold label, a 112px icon and the Ink ring;
  - text in `--kid-on`, which is white on Tomato, Lagoon and Grape, and Ink on Honey (the brand contrast rule).
- Focus opens on the first undone task, so on load it looks the same as before.

**Tests:** `ui/parts.test.tsx` checks the markup, that no `next` style is left, and the focused rule.

### 4. Parent mode

**Cause.** I reproduced it on the Firestick, sending real remote events to `/dev/input/event4`.

- On the home screen, holding OK opens the menu, and the D-pad and Sound toggle work.
- Over Team Quest, the game's window-capture listener swallowed Up and Down before the D-pad nav saw them, so the menu couldn't move.
- Over the player, its listener did the same to Left and Right.

**Fix** (`nav/useSpatialNav.ts`):

- `screenOwnsKeys`: a screen's own key listener acts only while its focus scope is the innermost one.
- `restoreFocus`: closing the menu puts focus back where it was (the tile, Watch, the game card).
- Sound now has a second line: "Game voice always on".

**Tests:** `nav/scopes.test.ts` covers key ownership with the menu or a dialog above a screen, and checks that the D-pad reaches every menu item from the first one, with Down walking a column to Close.

### 5. Game voice

**Always on, one line at a time.**

- `sayGame` in `lib/sound.ts` plays its parts in order and ignores Sound off (`voiceAllowed('game', …)`).
- Sound off still mutes cheers, chimes and the routine prompts.

**What a turn says.**

- `turnLine` = the kid's name clip, "Your turn!", then the question. Without a name clip, it's "Your turn!" and the question.
- "Hear it again" (Up/Down, or 10 s without a key) repeats only the question (`questionLine`).
- Every question is already a single recorded clip (the TASK-013 test guarantees it), so nothing had to be composed from parts.

**Name clips.**

- `kidNameVoice` (in `functions/src/nameVoice.ts`) is a Firestore trigger on `families/{fid}/kids/{kidId}`. It:
  - calls Cloud Text-to-Speech (REST, through the functions' service account, voice `en-US-Neural2-F`, MP3);
  - saves the clip to Storage at `families/{fid}/audio/kids/{kidId}-name` (`kidNameAudioPath`);
  - sets `nameAudioUrl`, `nameAudioBy: 'auto'` and `nameAudioFor` on the kid.
- It makes a clip for a new kid or after a rename, and removes the clip when the kid is deleted.
- It never touches a parent's recording, and it doesn't react to its own write.
- Its final write runs in a transaction that rechecks the name and whether a recording exists.
- The decisions are pure in `@tada/shared` `nameVoice.ts`.

**Admin.** Edit a kid now has a **Name voice** card:

- "Name voice: built automatically" with a play button.
- Record or Upload, using the task recorder, which is now shared in `pages/clipInput.tsx`. A recording wins.
- "Use the automatic voice" goes back to the automatic clip.

**Rules.**

- Firestore: kids may hold `nameAudioUrl` (a Storage URL), `nameAudioBy` (`auto` or `parent`) and `nameAudioFor` (a string of up to 30 characters).
- Storage: `audio/kids/{kidId}-name` can be written by parents (audio, ≤ 1 MB) and read by parents and the family's TVs.

**Backfill.** `npm run backfill:names` (with `-- --check` to only list) writes a small change to each kid without a clip. The deployed trigger then makes the clip.

**Tests:**

- `nameVoice.test.ts`: the decisions and the admin wording.
- `nameVoice.emulator.test.ts` on Firestore, with Text-to-Speech and Storage faked: new kid, rename, its own write, a parent's recording, a recording made while the clip was being made, and delete.
- `nameVoices.test.ts`: the backfill.
- `sound.test.ts`: Sound off.
- `game.test.ts`: the turn line.
- Rules: new tests in `rules.test.ts` and `storage.test.ts`.

### Also

`apps/tv/capacitor.config.ts`: `TADA_WEBVIEW_DEBUG=1` turns on WebView debugging in an APK build. It is off by default. CLAUDE.md shows how to inspect the stick and simulate a real OK hold.

## Files

**TV**

- `apps/tv/src/lib/game.ts`, `game.test.ts`
- `lib/sound.ts`, `sound.test.ts`
- `nav/useSpatialNav.ts`, `nav/scopes.test.ts`
- `screens/CartoonUnlocked.tsx`, `Home.tsx`, `ParentMenu.tsx`, `Player.tsx`, `TeamQuest.tsx`
- `ui/parts.tsx`, `ui/parts.test.tsx`
- `styles.css`, `capacitor.config.ts`
- `assets/audio/game/pass-remote.m4a` (deleted)

**Admin:** `apps/admin/src/pages/NameVoice.tsx` (new), `clipInput.tsx` (new, the shared recorder and player), `TaskVoice.tsx`, `KidForm.tsx`.

**Shared:** `packages/shared/src/nameVoice.ts` (+ test), `paths.ts` (`kidNameAudioPath`), `types.ts` (the Kid name-clip fields), `game/clips.ts`, `game/questions.test.ts`.

**Functions:** `functions/src/nameVoice.ts` (+ emulator test), `index.ts` (`kidNameVoice`), `scripts/nameVoices.ts` (+ test), `scripts/backfillNameVoices.ts`, root `package.json` (`backfill:names`).

**Rules:** `firestore/firestore.rules`, `rules.test.ts`, `storage/storage.rules`, `storage.test.ts`.

**Docs:** `CLAUDE.md` (new TASK-018 section, Team Quest notes), `docs/SPEC.md`, `docs/design/DESIGN.md`.

## Tests and build

`npm run check && npm run build` pass:

| Suite | Tests |
| --- | --- |
| Unit | 505 (was 484) |
| Firestore rules | 49 |
| Storage rules | 10 |
| Functions (emulator) | 36 |

## Browser run (emulators, TV at 1920×1080, admin at 390 px), no console errors

**Tiles.** Theo's Breakfast was focused: Tomato fill, white text, Ink ring, while the other undone tiles stayed the plain card (`rgb(255, 250, 240)`). Right moved focus, and the fill moved with it.

**Parent mode.**

- A 2.3 s hold opened it. Down and Right reached Sound, and OK turned it Off, showing "Sound: Off · Game voice always on" with the focus kept.
- Back closed it, and focus returned to the tile.

**Ta-da.**

- Finishing the last three tasks with the remote opened Ta-da with **Watch focused** and Play beside it. Right went to Play, Left back to Watch.
- After a full round, Done went back to Ta-da, with Watch focused and Watch + Play shown. `gameRounds` was 1.

**A full round, with Sound off:**

- Turns went Theo, Ava, Theo… for 10 turns. The phases seen were only `right`, `turn` and `finale`, with no "Pass the remote" anywhere.
- Ava's turn said: `say name, say game/your-turn, say game/size-shortest`. Her name clip was a recording uploaded through the new admin card; the emulator has no Text-to-Speech. Theo, who has no clip, got "Your turn!" and the question.
- Praise and the finale lines played. `skip cheer` shows the cheer was muted.
- **Parent mode over the game:** Down, Down, Up moved Cartoons → Preview → Cartoons, which was broken before. Back put focus back on card 0.

**Watch.** Watch opened the player, and Back returned to the choice. With the minutes used up, Watch read "See you tomorrow" on Ta-da and on the home tile, next to Play.

**Screenshots** in `docs/reports/TASK-018/`:

- `tiles-undone-focused-done.png`, `tiles-focus-moved.png`
- `parent-mode-sound-focused.png`, `parent-mode-over-game.png`
- `tada-watch-and-play.png`, `tada-after-game.png`, `tada-minutes-used.png`
- `game-turn-sound-off.png`
- `admin-name-voice-recorded.png`

## Decisions

- **Focused tile text uses `--kid-on`, not always white.** On Honey, white text fails contrast, so Honey tiles keep Ink, as the rebrand rule says. Tomato, Lagoon and Grape are white.
- **The name clip says just the name**, followed by the recorded "Your turn!". A parent's recording of the name then fits the same sequence.
- **Praise ("You got it!") is game voice, so it also plays with Sound off.** The cheer chime is an effect and is muted.
- **One clip file per kid.** A parent's recording overwrites the automatic one at the same path. "Use the automatic voice" clears the fields, and the function makes the clip again.
- **The emulator doesn't call Google.** In the emulator the trigger only logs. Record a clip in the admin to hear names locally.
- **Parent mode keeps its two-column grid.** Up and Down walk a column and Left and Right switch columns; the test checks every item is reachable.

## Console steps for Daniel

None. I enabled the Text-to-Speech API with gcloud (`gcloud services enable texttospeech.googleapis.com --project mytada`).

## Questions for the CTO

- With Sound off, Team Quest still speaks its praise and the finale lines ("You got it!", "Blast off!"). I counted them as game voice. Should Sound off mute those too, keeping only names and questions?

## Ship

**Commits.** `5407de9` (implementation) and `9f1216b` (report, status done) are pushed to `main`.

**Text-to-Speech:** I enabled `texttospeech.googleapis.com` on `mytada` with gcloud.

**Deploy.**

1. `npm run deploy:all` ran check and build again (all green), then:
   - released the Firestore rules and indexes and the Storage rules;
   - updated the 7 existing functions;
   - uploaded both Hosting sites.
2. The new Firestore trigger `kidNameVoice` failed its first create with "Permission denied while using the Eventarc Service Agent". Google documents this as a one-time delay while a new Eventarc agent's permissions propagate. Because the functions step failed, Hosting wasn't released.
3. After 2.5 minutes, `firebase deploy --only functions:kidNameVoice,hosting` created `kidNameVoice` and released both sites. Nothing was skipped: check and build had passed in step 1.

**Live.**

- https://mytada-tv.web.app
- https://mytada-admin.web.app
- Functions (northamerica-northeast1): claimPairingCode, createFamily, createPairingCode, kidNameVoice (new), syncCalendarNow, syncKidsCalendar, tvSession, unlinkDevice.

**Backfill** (`npm run backfill:names`).

- The first run's writes landed before the new trigger was live, so nothing happened. A second run (`nameAudioFor: ''`) fired it.
- Mila and Noor now have `nameAudioBy: 'auto'` and the clip names their own name. Their clips are MP3s (`audio/mpeg`, 6.9 KB and 8.1 KB).
- `-- --check` now says "every kid has a name clip".

**Firestick** (<firetv-ip>), with the hosted app on the new bundle. I sent real remote events (`sendevent` to the remote's `/dev/input/event4`) through a temporary debuggable build (`TADA_WEBVIEW_DEBUG=1`).

| Check | Result |
| --- | --- |
| Before the fix: Parent mode on home | A 2.6 s hold opened it and the D-pad worked, so the bug was only over the game and the player (see item 4) |
| Parent mode, Sound | "Sound: On · Game voice always on"; OK set it back to **Off**, as Daniel had it |
| Back from Parent mode | Focus returned to Watch |
| Home tile | Watch + Play. Watch focused; Down went to Play, and OK opened Who's playing |
| Round with Sound off | Mila's turn, "Find the number six!". The WebView fetched her name clip with an `<audio>` element at the start of the turn |
| Parent mode over the game | Down, Down, Up went Cartoons → Preview → Cartoons; Back put focus back on card 0 |
| Back during the game | "Stop playing?" → Stop went to **Ta-da with Watch focused and Watch + Play**. The stopped round doesn't count |

- I didn't press Watch on the stick, so I wouldn't use up the kids' last minutes; the browser run covers it.
- Afterwards I reinstalled the normal APK: `TADA_TV_URL=https://mytada-tv.web.app npm run tv:install`, without debugging, which returned "Success". It has no DevTools socket, and the stick is on the home screen.
- Screenshots from the stick are not published (real family data).
- I couldn't hear the stick from here. Daniel should listen once to check that Mila's name and "Your turn!" sound right together.
