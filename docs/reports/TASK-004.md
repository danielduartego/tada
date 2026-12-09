# TASK-004 report: Routine Quest: check tasks with the remote, audio, unlock (Phase 3)

Status: done

## What changed

### 1. Time zone fix for BC

- `packages/shared/src/dates.ts` adds three helpers:
  - `effectiveTimeZone(tz, probe?)` probes `America/Vancouver` at 2026-12-01T12:00Z. If the runtime says anything but UTC-7 (or throws), it returns `America/Whitehorse`; otherwise `tz` is unchanged. Other zones aren't probed, and results are memoized per zone.
  - `utcOffsetMinutes()` and `formatOffset()`.
- `ymd()` applies `effectiveTimeZone` itself, so every caller is covered: the TV's "today", the seed, and any function that computes a day key. The TV's `localTime` (clock, countdown, leave time, Time to go) does too, and `Home` passes the effective zone everywhere.
- Functions don't compute with the family timezone today. `createFamily` only stores it. Future functions get the fix through `ymd`.
- Parent mode shows a time zone line, e.g. `TV America/Vancouver · Family America/Vancouver · UTC-7`. When the swap applies, it reads `Family America/Vancouver → America/Whitehorse`.

### 2. Destination per weekday

- `FamilySettings.destinations?: Partial<Record<Weekday, string>>` replaces `destination`. `DEFAULT_FAMILY_SETTINGS` has `destinations: {}`, and the seed has "School" Monday to Friday.
- `destinationFor(settings, weekday)` returns the weekday destination first. Otherwise it uses an old single `destination` string, which applies to every day with a leave time. With no leave time, it returns no destination, there is no countdown, and Time to go doesn't open.

### 3. Checking tasks with the remote

- **OK on release.** `nav/okPress.ts` is a pure state machine and `nav/useOkKey.ts` wires it in (replacing `useHoldOk`):
  - Every D-pad target now activates on OK **release**; the native keydown click is suppressed.
  - Holding OK for 2 s opens Parent mode, and that release activates nothing. Repeats are swallowed.
  - This also fixes TASK-002's open question: the first press used to click the tile before a hold could be recognised.
- **Writes** (`lib/day.ts`) touch single nested fields:
  - `markDone` uses `setDoc` with merge on `kids.{kid}.completed.{task}` plus `updatedAt`.
  - `undoTask` uses `updateDoc` with a `FieldPath` and `deleteField`.
  - `resetToday` clears `kids`, the override and `cartoonUnlockedAt`.
  - `setCartoonOverride` and `markCartoonOpened` are the other two.
  - Because each write touches only its own fields, two quick presses or two TVs can't overwrite each other.
  - The rules didn't change. A new rules test sends these exact shapes as a TV, and checks that a merge can't add another field.
- **Offline:** the production build turns on Firestore persistent cache (IndexedDB), so a check shows at once and its write survives an app restart while offline. Emulator runs keep the memory cache.
- **After a check:**
  - The cheer plays, then "Great job!".
  - A CSS sparkle runs: a 500 ms pop and six stars that burst out over 550 ms.
  - Focus moves (`nextFocus`) to the same kid's next undone task (wrapping), then the next kid's first undone task, then the cartoon tile.
- **Done tiles:** OK on a done tile does nothing.
- **Parent mode** has submenus:
  - Undo a task: pick a kid (with a done count), then a task.
  - Reset today, with a confirmation.
  - Cartoons: Automatic → Unlocked → Locked. This is the spec's force unlock and lock.
  - Sound on/off.
  - Preview ›, with the two previews.
  - Unpair, and Close.
  - Back goes up one level, and closes the menu from the top level.

### 4. Audio

- `apps/tv/scripts/make-audio.sh` generates 10 voice clips with `say -v Samantha` and a synthesized C-E-G-C cheer chime (Python sine synthesis, no samples). It converts them to AAC `.m4a` with `afconvert`. The 11 files total about 150 KB, in `apps/tv/src/assets/audio/`.
- `lib/sound.ts` plays them with Web Audio:
  - The audio context starts or resumes on every key press, for the WebView's gesture rule.
  - **Voice channel:** praise and warnings queue one after another. A task prompt waits for them, and a new prompt replaces an older one.
  - **Effects channel:** the cheer, which can overlap voice.
  - Sound on/off is stored on the device (Capacitor Preferences, or localStorage in a browser).
- Prompts play when a tile gets focus, at most once every 3 s per tile. Icon keys with no clip stay silent.

### 5. Triggers are live

- **Cartoon time** opens by itself once a day. When the unlock rule first holds (including a Parent-mode "Unlocked"), Home writes `cartoonUnlockedAt` and plays "All done! Cartoon time!". The decision uses only server snapshots, so a stale cache can't reopen it after a reload.
- **Leave warnings** at 10, 5 and 1 minutes play once each, during the minute after each threshold. A TV switched on with 7 minutes left doesn't play a late "ten minutes".
- **Time to go** opens at leave time from any screen. It replaces Cartoon time, closes Parent mode and plays "Time to go!". It doesn't reopen after OK for the same leave time.
- The previews are under Parent mode → Preview ›.

### 6. Focus ring

The root cause was that `:focus` doesn't match while the page itself has no focus. That's the case in a headless browser, and in a WebView before its first key press. The ring is now driven by both `:focus` and an `.is-focused` class kept in sync on every focus change (`focusElement`, `syncFocusClass`). The browser run measured a white border and glow on load and after each check.

## Tests and build

- `npm run check && npm run build` pass: 90 unit, 27 Firestore rules (+1), 1 Storage rules, 18 functions emulator.
- New unit tests:
  - `effectiveTimeZone`: stale probe → Whitehorse, current probe → Vancouver, probe date, other zones not probed, a throwing probe, and this runtime. Also offsets and `ymd` at UTC-7.
  - Per-weekday destination, including the old string, blanks and days off.
  - `OkPress`: tap on release, hold with no mark, repeats, a tap after a hold, cancel.
  - `nextFocus` order, `shouldOpenCartoon` (unlock once), `dueWarning` (each fires once, none late), `promptAllowed`, and `timeZoneLine`.
- Browser run on the emulators (headless Chrome, keyboard only, `?now=` 07:40 Vancouver):
  - Focus at load is on Breakfast, with the ring showing.
  - Holding OK opened Parent mode and left the done count at 5. Reset today brought it to 0.
  - Pressing OK did nothing; releasing it marked the task.
  - The remaining 7 were completed with OK alone, with focus walking theo/teeth → potty → dress → ava/potty → dress → breakfast → teeth.
  - Cartoon time opened by itself with Watch focused. After a reload, it didn't reopen.
  - OK on a done tile changed nothing.
  - Undo from Parent mode took the count to 7. Back walks up the levels and then closes.
  - Sound log for the whole run: one prompt per focused tile, cheer and great-job after each check, and all-done at the end.
  - The `?now=` loads at 08:04:57, 08:09:57 and 08:13:57 each played their warning (warn-10, warn-5, warn-1) once. The load at 08:14:56 played time-to-go once.
  - Time to go opened by itself. OK closed it, and it stayed closed.
  - No console errors.
  - Sounds are verified through the app's sound log. Headless Chrome has no speakers, so nothing was heard.

## Screenshots

- [Home with a focused tile](TASK-004/1-home-focused.png)
- [Done sparkle frame](TASK-004/2-done-sparkle.png) (Breakfast just checked, focus moved to Brush teeth)
- [Parent mode with the time zone line](TASK-004/3-parent-mode.png)
- [Cartoon time opened by itself](TASK-004/4-cartoon-opened.png)
- [Time to go opened by itself](TASK-004/5-time-to-go-auto.png)

## Decisions

- **Release for every target.** OK-on-release applies to every target, not just tiles (menus, Watch, the cartoon tile), so OK behaves the same way everywhere.
- **Force unlock or lock is a cycling item.** It's one "Cartoons:" item in Parent mode, because the spec's Parent mode lists it alongside undo and reset.
- **Reset also clears `cartoonUnlockedAt`**, so a reset morning can unlock (and open) Cartoon time again.
- **A warning inside its minute plays at boot.** A TV started within a warning's minute plays it, e.g. "one minute" at 08:14:30. Earlier ones are skipped.
- **Offline auto-open.** Cartoon time doesn't open by itself while the TV is fully offline (it waits for a server snapshot). Checks still work offline.

## Questions for the CTO

1. **Override "Unlocked" opens Cartoon time at once.** It counts as the unlock, and it opens once per day. Is that what you want, or should a forced unlock only change the tile?
2. **Firestick checks.** The OK-on-release design still depends on the remote's centre button arriving as Enter or Space. If it arrives as `DPAD_CENTER` with another key value, `isOk` needs one more key. Please also check the Parent mode time zone line there.

## Blocked

Nothing in this task. From TASK-002, the live TV still needs the Token Creator role before `tvSession` can sign it in.

## Shipped

- Pushed to `main`: `474b1f4` (TASK-004) and `9e244ea` (report).
- Deployed on 2026-11-11 (`deploy:tv`, `deploy:admin` and `deploy:functions`, all passing their pre-deploy tests and build):
  - TV: https://mytada-tv.web.app
  - Admin: https://mytada-admin.web.app (rebuilt for the `@tada/shared` changes)
  - Functions (northamerica-northeast1): `createPairingCode`, `claimPairingCode`, `tvSession`, `createFamily`, `unlinkDevice`
- Firestore rules are unchanged (only `rules.test.ts` changed), so they weren't redeployed.
- **Fire TV:** `adb connect <firetv-ip>` worked. I rebuilt the APK (`TADA_TV_URL=https://mytada-tv.web.app npm run tv:install`), installed it and launched it.
  - The stick opens straight on the live home screen of the real family. That family has no kids yet, so it shows "Add kids in the admin". The ring is visible on the default target.
  - This means `tvSession` now signs in on production, so the Token Creator step from TASK-002 is done.
  - The clock reads 6:21 PM, which matches UTC-7 (01:21 UTC). The stick's zone is `America/Vancouver`.
  - Not yet checked on the stick: the centre-button key value and Parent mode's time zone line. A person needs to hold the button.
