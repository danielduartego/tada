# TASK-006 report: Cartoon player, plus two admin follow-ups

Status: done

## 1. YouTube on the Firestick: works

- `/yt-test` (`apps/tv/src/screens/YtTest.tsx`) has one IFrame Player with the kids' player settings and a status line showing the player state, volume, muted flag and errors.
- I deployed it to `https://mytada-tv.web.app/yt-test`, built an APK pointing at that URL, installed it with `tv:install` and launched it over adb.
- **Result:** the player went `ready` and then `playing` within 5 s, with no tap (autoplay), at volume 100 and not muted. The origin was `https://mytada-tv.web.app` (screenshot not published: real family data).
- **Sound:** `dumpsys audio` showed a media audio player in `state:started` owned by the TaDa process (uid 10227), and the audio output was not in standby. That means audio was reaching the output, but I can't hear the TV. **Daniel, please confirm by ear** the next time the cartoons play.
- At the end of the task, the stick got the normal APK again (root URL).

## 2. Player (`apps/tv/src/screens/Player.tsx`)

- **Watch** on Cartoon time opens a full-screen player with `videos/` in order.
  - Player settings: `controls=0`, `rel=0`, `modestbranding=1`, `playsinline=1`, plus `disablekb`, `fs=0`, `iv_load_policy=3`, and `origin`.
  - It unmutes on ready.
  - When a video ends the next one plays, and the list loops.
- **Badge:** top right, "N min left", rounded up. It uses DESIGN.md tokens.
- **Accounting** (`lib/watch.ts`, pure):
  - A meter runs only while YouTube reports `playing`. Pause, buffering, ended, an error, a hidden page, Back and Time to go all stop it.
  - `minutesWatched` is saved every 30 s, at zero and on exit (unmount). It is written only when the whole-minute value changes.
- **2 minutes left:**
  - A synthesized two-note chime plays (`chime()` in `sound.ts`, which respects Sound off). The badge turns `warn` and reads "2 minutes left" for 6 s.
  - It fires once, when crossing 2:00.
- **At zero:** the video stops, and a "See you tomorrow!" full screen shows (Screen 2 style, `sun` title, confetti). OK or Back goes home.
  - If the time is already used up, Watch opens that screen straight away.
- **Remote:**
  - OK pauses or plays, and a "Paused" pill shows.
  - Left/Right go to the previous or next video.
  - Back goes home with the time kept.
- **Broken videos:** a video that errors (removed, or not embeddable) is skipped after 1.5 s, in the direction you were moving. If every video fails, the player says "These cartoons can't play on the TV. Try other links in the admin."
- **No videos:** Watch shows "Add cartoons in the admin".
- **Time to go** replaces the player at leave time, which saves the minutes.
- **Minutes left on screen:** the home tile and Cartoon time's minutes box now show minutes left today, not the daily allowance.

## 3. Admin follow-ups

- **oEmbed titles** (`apps/admin/src/lib/youtube.ts`, `pages/Cartoons.tsx`):
  - Once the pasted link holds a video id, the form shows an editable **Title** field and fills it from `youtube.com/oembed` (5 s timeout).
  - A title the parent already typed is never overwritten. If the fetch fails, the field stays empty, and an empty title saves as "Video N".
  - I checked that oEmbed returns CORS headers for `https://mytada-admin.web.app`.
- **Deleting a kid:**
  - It now reads every day doc, finds the ones that hold the kid's progress, and removes `kids.{id}` in batches of 400.
  - The kid doc is deleted in the last batch, so a failure part-way leaves the kid listed and Delete can simply be tried again.
  - The confirm now reads: "Delete X? All of X's progress, on every day, is removed too."

## Also fixed

**ESLint was skipping every `src/lib` folder.** The ignore pattern `**/lib` (from Phase 0, meant for build output) matched `apps/tv/src/lib` and `apps/admin/src/lib`. I narrowed it to `functions/lib`. That surfaced 2 small errors, both now fixed:
- a useless initial assignment in `format.ts`;
- an unused destructured variable in `morning.test.ts`.

## Tests and build

- `npm run check && npm run build` pass: 139 unit (+21), 31 Firestore rules, 1 Storage, 18 functions emulator.
- New unit tests:
  - **Minutes accounting:** pause and resume, repeated play or pause, a clock jump, exit and return (the saved minutes vs this TV's exact count), whole-minute saving within 0–1440, and badge rounding.
  - **2-minute warning:** fires exactly once while counting down, fires when a tick skips past the exact moment, never fires again, never fires in a session that starts under 2:00, and never fires at zero.
  - **Video stepping:** loops both ways.
  - **oEmbed:** the URL, a real-shaped response, whitespace and the length cap, unusable bodies, error status, bad JSON, a network failure and the timeout.
  - **Kid delete:** finding the day docs and splitting into batches.
- **Browser run** (emulators, headless Chrome at 1920×1080, keyboard only, `?now=` Vancouver morning, `cartoonMinutes` 5, videos Big Buck Bunny, a broken placeholder and Sintel):
  - Cartoon time opened by itself, and Watch started the video (`5 min left`).
  - OK paused it (the pill showed), and 6 s paused didn't count. OK resumed.
  - Right skipped the broken placeholder to Sintel, and Left came back to Big Buck Bunny.
  - Back went home with 38 s kept locally. The day doc still said 0 (under a minute). Coming back showed "5 min left" again, and it continued from 38 s.
  - Starting at 2:12 left: "2 minutes left" and one `play chime` came at crossing. Then "See you tomorrow!" showed at zero, with `minutesWatched: 5` saved. OK went home, and Watch again went straight to "See you tomorrow!".
  - Starting at 08:14:35: Time to go replaced the player at 08:15.
- The admin changes weren't driven in a browser this time (Google sign-in on the Auth emulator). They are covered by the unit tests, typecheck and lint.

## Screenshots

- Firestick: /yt-test playing (screenshot not published: real family data)
- [Cartoon time](TASK-006/1-cartoon-time.png)
- [Playing, with the badge](TASK-006/2-playing.png)
- [Paused](TASK-006/3-paused.png)
- [2 minutes left](TASK-006/4-two-minutes.png)
- [See you tomorrow!](TASK-006/5-see-you-tomorrow.png)
- [Time to go interrupts the player](TASK-006/6-time-to-go.png)

## Decisions

- **`minutesWatched` stays an int, and each TV keeps exact milliseconds locally.** I didn't change the rules or `TV_DAY_FIELDS`.
  - The TV starts from max(saved minutes × 60 s, local ms). Leaving and coming back on the same TV loses nothing.
  - A second TV could give back under a minute.
- **The warning fires on crossing 2:00**, not when a session starts already below it (that kid already heard it).
- **The chime is synthesized** (Web Audio), so no new audio asset was needed.
- **Hold OK still opens Parent mode over the player.** A short OK release toggles play.

## Questions for the CTO

1. Should `/yt-test` stay in the app as a diagnostic page, or go in Phase 8?
2. The demo seed still uses placeholder ids (`REPLACEME0N`). Should I switch it to real kid-safe, embeddable videos?

## Blocked

Nothing.

## Shipped

- Pushed to `main`: `4efcc69` (TASK-006) and `7612c51` (report).
  - The plain `git push` failed mid-upload again (HTTP 400, "unexpected disconnect while reading sideband packet").
  - It went through with `git -c http.postBuffer=524288000 push`, as in TASK-005. That only changes the HTTP upload buffer and skips no checks.
- Deployed on 2026-11-11 (Deploy: auto; only `apps/tv` and `apps/admin` changed, so no rules or functions), each script passing its tests and build first:
  - `deploy:tv`: https://mytada-tv.web.app (the player; diagnostic page at https://mytada-tv.web.app/yt-test). An earlier `deploy:tv` during step 1 put `/yt-test` live for the Firestick check.
  - `deploy:admin`: https://mytada-admin.web.app (oEmbed titles, kid delete across all days)
- **Fire TV:** `TADA_TV_URL=https://mytada-tv.web.app npm run tv:install` ("Success"). The stick opens on your family's home screen (Mila and Noor).
- **To try it on the TV:** add one or two cartoon links in the admin, then hold OK → Force unlock (or finish the tasks) → Watch.
