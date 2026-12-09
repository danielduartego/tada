# TASK-010 report: v1 polish

Status: done

## What changed

1. **TASK-009 content confirmed.**
   - `npm run seed:content -- --check` is a new read-only mode. Against `mytada` it reports `3y`, `4y` and `5y` present and current, 30 items each.
   - TASK-009 is now `done`, with a note in its report.
2. **Clothing card: words kept, shared row.**
   - `wearRows` (`apps/tv/src/lib/clothing.ts`) shows one "Both" row when two kids need the same items ("Everyone" for 3 or more), and otherwise one row per kid.
   - TASK-009's icon-only chips are gone.
   - On a snowy day the kids' lists differ (the 3-year-old also gets a neck warmer), so the words still overflow the rail. Home measures the weather card. When stacking Today and Growing Up won't fit (`railCrowded`), they sit side by side as two compact cards: Today with its first event, "+N more" and "Next 7 days ›"; Growing Up with its pictures. Both stay D-pad targets.
3. **Growing Up audio:** stays parent-read, as you answered. No change.
4. **App Check: monitoring mode, not enforced yet.**
   - **Clients** (`apps/tv|admin/src/lib/appCheck.ts`):
     - reCAPTCHA Enterprise starts only when `VITE_RECAPTCHA_ENTERPRISE_KEY` is set in that app's `.env.local`, and never on the emulators.
     - An optional `VITE_APPCHECK_DEBUG_TOKEN` exists as a last resort. It ends up in the public bundle, so the comments warn against relying on it.
   - **Functions:**
     - `createPairingCode`, `tvSession` and `claimPairingCode` use `enforceAppCheck: APPCHECK_ENFORCE`. This is a functions param in the committed `functions/.env.mytada`, which `build.mjs` copies into `dist/`. It is set to `false`.
     - Each call logs `appcheck {fn, appCheck: valid|missing}`, so we can watch the Firestick in Cloud Logging before enforcing.
   - **Why not enforced:**
     - The site keys have to be created in the console, which I can't do from here (gcloud is on the expired work account).
     - Nobody has confirmed yet that reCAPTCHA Enterprise issues tokens inside the Fire TV WebView.
     - Enforcing before both of those would stop the TV from pairing and signing in.
5. **`/yt-test` removed:** the screen, its route in `main.tsx` and its CSS.
6. **Custom task audio.**
   - **Admin** (Routine → open a task → Voice):
     - **Record** uses the phone mic (MediaRecorder: AAC where supported, else Opus). It shows a "Stop · Ns" countdown and stops by itself at 10 s.
     - **Upload** accepts audio files of at most 1 MB and 10 s; `clipProblem` gives friendly errors.
     - **Remove** deletes the clip.
     - A player previews the saved clip, and the list shows "Your voice".
     - Deleting a task also deletes its clip.
     - Clips go to Storage at `taskAudioPath(fid, taskId)` = `families/{fid}/audio/{taskId}`, and `audioUrl` is set to the download URL.
   - **Storage rules:**
     - They replace deny-all.
     - Parents (`members/{uid}` exists) create, update and delete clips. The file must be audio, 1 B–1 MB, with an id-safe `taskId`.
     - Parents and the family's linked TVs (`devices/{id}.familyId == fid`) can read clips.
     - Every other path is denied.
   - **Firestore rules:** a task's `audioUrl`, if present, must be a Firebase Storage download URL (or the emulator's) and at most 2048 characters.
   - **TV:** `playPrompt` plays the parent's clip with an `<audio>` element, so no Storage CORS setup is needed. It waits for any praise or warning still playing and replaces an earlier prompt. On any error it falls back to the built-in clip for the icon.
7. **Resilience** (`apps/tv/src/lib/resilience.ts`):
   - **Offline banner:** once the TV has been offline for over 30 s (only cached Firestore data, or `navigator.onLine` false), a banner reads "Offline. Checks are saved and sync when the internet is back." It hides as soon as the TV is back online.
   - **Burn-in:** the home stage moves through 8 offsets, at most 4 px from centre, one step every 5 minutes, with a 2 s ease.
   - **Dim:** after 10 minutes with no key press outside the family's morning window, the screen fades to 60%. Any key wakes it. It never dims while cartoons play.
8. **Docs.**
   - CLAUDE.md has a Polish section, the folder map and the Storage line.
   - `docs/SPEC.md` "In v1" lists what shipped. History, avatar images and inviting a second parent moved to the backlog, with App Check enforcement added there too. The audio-prompts row and admin list match what was built.
   - `docs/STATUS.md` has a "v1 complete" entry. This also commits the CTO's pending edits in that file.

## Tests and build

- `npm run check && npm run build` pass: 234 unit, 33 Firestore rules, 7 Storage rules, 31 functions emulator.
- **New unit tests:**
  - `wearRows`: Both, Everyone, an empty shared list, any difference, one kid, and the real rules.
  - `railCrowded`: the rain, cold and snow heights and the exact edge.
  - Burn-in: stable within a slot, a new offset every 5 minutes, a full loop, at most 4.5 px and small steps.
  - Offline-banner timing.
  - `inMorningWindow`: the edges, a window across midnight, and a missing window.
  - `shouldDim`.
  - Clip checks: types, empty, 1 MB, 10 s, unknown length, recorder format.
  - `taskAudioPath`.
- **New Storage rules tests** (Firestore and Storage emulators together):
  - A parent can upload, replace, read and delete their family's clip.
  - Exactly 1 MB passes; larger, empty and non-audio files are refused.
  - Another family's parent can do nothing.
  - The family's TV can read but not write or delete.
  - An unlinked TV, an unknown TV, the TV for the other family, and signed-out users are denied.
  - A token without the TV role is denied.
  - Other paths stay closed.
- **New Firestore rules test:** `audioUrl` accepts download URLs (production and emulator) and deletion. It refuses other hosts, `javascript:`, non-strings and overlong values, and TVs still can't write it.
- **Browser run on the emulators.** Headless Chrome, with the TV at `?now=` 07:40, a fake microphone, and the admin at 390 px:
  - **Snow:** every chip has its word. The rail ends at 1036 px, with the weather card, then compact Today and Growing Up side by side. Right from Today reaches Growing Up, and OK opens it.
  - **Rain:** one "Both: Raincoat, Boots" row, with the cards stacked again.
  - **Recording:** "Stop · 8s" counted down; after Stop, the clip uploaded to the Storage emulator and the task got `audioUrl`. Uploading a `.txt` got "That isn't an audio file…".
  - **TV prompt:** focusing Breakfast logged `play custom` (no fallback).
  - **Offline:** cutting the TV's network showed the banner after 30 s; it was gone about 1 s after reconnecting.
  - Dimming takes 10 real minutes, so it is covered by unit tests only.

## Screenshots

- [Snowy day: words kept, Today and Growing Up side by side](TASK-010/tv-snow-pair-focus.png)
- [Rainy day: one "Both" row](TASK-010/tv-rain-both.png)
- [Admin recording](TASK-010/admin-recording.png) and [a saved voice clip](TASK-010/admin-task-voice.png)
- [Offline banner](TASK-010/tv-offline.png)

## Decisions

- **Compact pair on crowded days**, instead of hiding something. Keeping the words (your answer) made the snowy rail overflow, and this keeps all three cards and both targets on screen.
- **`<audio>` for parent clips.** Web Audio would need a CORS setup on the bucket (gsutil), which can't be done from here.
- **App Check is switched by a param, not code.** Turning on enforcement is a one-line edit to `functions/.env.mytada` and a functions deploy.
- **Dim only outside the morning window**, as the spec says, and never during cartoons.

## Daniel: console steps for App Check

1. Firebase console → App Check → Apps:
   - Register the **admin** web app with **reCAPTCHA Enterprise**, letting it create a site key for `mytada-admin.web.app` (and `localhost` if wanted).
   - Do the same for the **tv** web app, with domain `mytada-tv.web.app`.
2. Put the keys in `apps/admin/.env.local` and `apps/tv/.env.local` as `VITE_RECAPTCHA_ENTERPRISE_KEY=…`, then ask me to redeploy both sites.
3. Leave Firestore and Storage App Check enforcement **off** in the console for now.
4. After a day, look at Cloud Logging for `jsonPayload.message="appcheck"`. If the Firestick's `tvSession` calls show `valid`, set `APPCHECK_ENFORCE=true` in `functions/.env.mytada` and redeploy the functions.

## Questions for the CTO

1. Should Firestore and Storage App Check enforcement follow the callables once the TV shows valid tokens? That is the bigger protection.
2. Should parents' clips also replace the "Great job!" praise? Right now only the task prompts can be recorded.

## Blocked

Nothing. App Check enforcement waits on the console steps above (by design: monitoring only).

## Shipped

- Pushed to `main`: `9c5eff4` (TASK-010) and `3fe2e6c` (report).
- Deployed on 2026-11-12, each script passing its own tests and build first:
  - `deploy:rules`:
    - Firestore rules (the task `audioUrl` check) and indexes.
    - **Storage rules** (task clips, family-scoped), after all 33 + 7 rules tests passed.
  - `deploy:functions` (northamerica-northeast1): `createPairingCode`, `claimPairingCode`, `tvSession`, `createFamily`, `unlinkDevice`, `syncCalendarNow`, `syncKidsCalendar`.
    - The CLI loaded `APPCHECK_ENFORCE=false` from `.env.mytada`, so App Check is in monitoring mode.
  - `deploy:admin`: https://mytada-admin.web.app
  - `deploy:tv`: https://mytada-tv.web.app
- **Fire TV:** `adb connect <firetv-ip>` worked.
  - Rebuilt and installed the APK (`TADA_TV_URL=https://mytada-tv.web.app npm run tv:install`), woke the stick and launched TaDa.
  - Your family's home loads on production, so `tvSession` still signs in after the App Check change.
  - The Growing Up card shows real content, and the clothing card shows the shared row (screenshot not published: real family data).
- **Please check once:** record a voice clip from the admin on your phone.
  - The new Storage rules look up Firestore (cross-service rules), which needs the Storage service agent to have a Firestore role in the project. The deploy didn't ask to grant it. It may already exist, but the CLI also skips that prompt when it isn't interactive.
  - If saving a clip shows a permission error, open Firebase console → Storage → Rules once. It offers to grant the role. Then try again.
