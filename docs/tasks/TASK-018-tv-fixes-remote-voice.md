# TASK-018: TV fixes: Watch or Play choice, one remote, task focus, Parent mode, game voice

Status: done
Deploy: auto
Spec: Daniel's feedback after a week of real mornings (2026-12-03); docs/design/rebrand/TaDaReveal.dc.html, Main.dc.html, TeamQuest.dc.html

Daniel tested on the Firestick with the kids. Fix all of these; reproduce each one first (browser at 1920×1080 with arrow keys and Enter, and on the stick if `adb connect` works) and add a test that fails before the fix.

## 1. Bug: the kids can't choose Watch or Play

When all tasks are done and the kids open cartoons or the game, the choice is gone: it goes straight into Team Quest. Expected, as in TaDaReveal.dc.html:
- The Ta-da screen (and the home cartoon panel once unlocked) always shows **Watch** and **Play** side by side, both focusable with left and right, Watch focused by default.
- Choosing one doesn't remove the other. After the game ends (or Back), the kids return to the choice; Watch still has its unused minutes. After cartoons end or Back, Play is still there if rounds are left today.
- An option is hidden only when it's used up for the day ("See you tomorrow" for minutes, "More tomorrow" for rounds).
- Find the cause (state that marks the reveal as consumed, a route that skips it, or Play auto-focusing and firing on the key release from the last task) and fix it at the root.

## 2. One remote: no passing to the kids

Remove the "pass the remote" step and anything asking a kid to take the remote. The remote stays with Mila (the oldest) or an adult; turns still alternate between kids on screen and by voice, but the game goes straight to the next turn after the reward animation. Update the engine and TV tests and CLAUDE.md where they describe passing.

## 3. Task tiles: two states, not three

Today an undone tile has a plain look, a "focused" look (border only) and a "next" look (full kid colour). Change to:
- **Undone:** the plain card.
- **Focused:** full kid colour, white label and icon, Ink focus outline (today's "next" look plus the outline). Focus starts on the next undone task, so it looks the same as before on load.
- **Done:** the light tint with the check.
Remove the separate "next" style. Check every tile still reads well from the couch.

## 4. Parent mode menu can't be navigated

Holding OK opens Parent mode, but the D-pad can't move inside it or change anything (e.g. Sound on/off). Fix focus: the menu traps focus, up and down move between items, OK activates, a toggle changes in place and shows its new value, Back closes and returns focus to where it was. Test every item on the stick. (The hold opens after 2 s; keep it.)

## 5. Game voice: always on, and it calls the kid by name

- Team Quest's spoken instructions always play, even when Sound is off: the kids can't read yet. Sound off mutes only cheers, chimes and routine prompts. Say so next to the toggle ("Game voice always on").
- Each turn starts with the kid's name and the question, e.g. "Mila, your turn. Which one is the number 5?" Then "Hear it again" repeats the question only.
- Name clips: a Cloud Function generates the kid's name clip with Google Cloud Text-to-Speech (an en-US or en-CA voice close to the existing prompts) when a kid is created or renamed, saved to Storage at `families/{fid}/audio/kids/{kidId}-name`, URL on the kid doc. Admin's Edit a kid shows "Name voice: built automatically" with a play button, and lets a parent record their own instead (same recorder as task voices); a recording wins.
- Question clips: if a question's phrasing isn't a single prerecorded clip, compose it from short clips (e.g. "Which one is the number" + "5") recorded with the existing script; no browser speech synthesis.
- If a name clip is missing, say "Your turn" without the name.
- Enable the Text-to-Speech API with gcloud on `mytada` if needed; backfill clips for existing kids; list any console step Daniel must do.

## Done when

- `npm run check && npm run build` pass, with tests for each of the 5 items.
- Browser run and, if possible, a Firestick run: finish all tasks → Ta-da shows Watch and Play → Play a round → back to the choice → Watch still works; Parent mode navigable; game voice heard with Sound off; a turn says the kid's name.
- Screenshots in `docs/reports/TASK-018/`: task tiles (undone, focused, done), Ta-da after a game, Parent mode with focus on Sound.
- Shipped per the README; APK reinstalled.
