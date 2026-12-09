# TASK-004: Routine Quest: check tasks with the remote, audio, unlock (Phase 3)

Status: done
Deploy: auto
Spec: docs/SPEC.md "Screens" (TV: Interactions), Build plan Phase 3; docs/design/DESIGN.md; docs/STATUS.md (CTO answers of 2026-11-11)

Goal: on a real morning, a parent presses OK on each tile as a kid finishes it, the TV cheers, and when the unlock rule is met Cartoon time opens by itself.

## 1. Timezone fix for British Columbia (do first)

BC moved to permanent daylight time on 2026-03-08, so `America/Vancouver` is UTC-7 all year. Older tz databases (Node 22 here, and possibly the Fire TV WebView and the Cloud Functions runtime) still say UTC-8 in winter, so the clock and "today" can be an hour off.

- In `packages/shared/src/dates.ts`, add `effectiveTimeZone(tz)`. For `America/Vancouver`, check the runtime's offset for a winter date after the change (for example 2026-12-01T12:00Z). If it is −8, the runtime data is stale, so return `America/Whitehorse` (Yukon has been permanent UTC-7 since 2020, so old data has it right). Otherwise return `tz` unchanged. Memoize the result.
- Use it everywhere a family timezone is applied: `ymd`, `localTime`, the clock, countdowns, the seed, and functions.
- Unit tests: inject the offset probe so both the stale and the current case are tested on any machine.
- Parent mode: add a small line showing the TV's time zone, the effective zone and the UTC offset, so Daniel can confirm on the Firestick.

## 2. Destination per weekday

CTO decision: per weekday, matching `leaveTimes`. Replace `settings.destination?: string` with `destinations: Partial<Record<Weekday, string>>`.

- Read old data safely: a string `destination` applies to every weekday that has a leave time.
- No leave time on a day means no countdown and no Time to go.
- Seed: "School" Mon to Fri.
- Update `leaveToday`, both full screens and their tests.

## 3. Checking tasks with the remote

- A tile is marked done on OK **release**, not press. The release that ends a 2-second hold (Parent mode) never marks anything.
- OK on a done tile does nothing for kids. Parent mode gets "Undo a task" (pick kid, then tile) and "Reset today".
- Write to `days/{today}` (family's effective timezone) using only the fields the rules allow; use `arrayUnion` or a transaction so two quick presses can't lose a write.
- After marking done: play the cheer, show a short sparkle on the tile (under 600 ms, CSS only), then move focus to that kid's next undone tile, or to the other kid's first undone tile, or to the cartoon tile when all are done.
- Offline: the write queues (Firestore offline persistence) and the tile shows done at once.

## 4. Audio prompts and sounds

Android WebView doesn't support speech synthesis reliably, so ship recorded clips.

- Generate one clip per default task on this Mac with `say` (a friendly voice such as Samantha), converted with `afconvert` to AAC `.m4a`, saved under `apps/tv/src/assets/audio/`:
  - "Time to go potty!", "Let's get dressed!", "Breakfast time!", "Time to brush your teeth!"
  - "Great job!", "All done! Cartoon time!", "Ten minutes until we leave", "Five minutes until we leave", "One minute until we leave", "Time to go!"
- Commit the script that generates them (`apps/tv/scripts/make-audio.sh`) so they can be redone.
- Play a task's clip when its tile gets focus, at most once every 3 s per tile, so arrowing around isn't noisy. Tasks with an icon key we have no clip for stay silent; custom audio uploads come with the admin (Phase 7).
- Add a short cheer chime (a small synthesized sound file, no copyrighted audio).
- Parent mode: "Sound on/off", saved on the device.
- The WebView may block audio until the first key press; start the audio context on the first key.

## 5. Triggers go live

- Cartoon time opens automatically once, when `cartoonUnlocked` first turns true today (store `cartoonUnlockedAt` in today's doc so it doesn't reopen on reload).
- Countdown warnings play at 10, 5 and 1 minutes, once each.
- Time to go opens at leave time from any screen, using `shouldShowTimeToGo`.
- Remove the two Parent-mode preview items, or keep them under a "Preview" submenu.

## 6. Check the focus ring

In the TASK-003 home screenshot no tile shows the focus ring, though focus was on Theo's Breakfast. Make sure the focused tile always shows the white ring and glow from DESIGN.md, including right after load and after a check.

## Done when

- `npm run check && npm run build` pass, with new tests for: `effectiveTimeZone`, per-weekday destination (including the old string), mark-on-release vs hold, focus-next order, unlock-once, warnings fire once.
- Browser run on emulators: complete all 8 tasks with the keyboard, hear or log each sound, see Cartoon time open by itself, reload and confirm it doesn't reopen; use `?now=` to see the 10/5/1 warnings and Time to go.
- Screenshots in `docs/reports/TASK-004/`: home with a focused tile, a done-sparkle frame, Parent mode with the time zone line.
- Shipped per the README. If `adb connect` works, install and note it.
