# Cartoons

The player, the daily mix, playback and stalls, the slow-Firestick tip. Moved from CLAUDE.md in TASK-040.

## Cartoon player (Phase 4)

1. YouTube IFrame Player with `origin` = our origin; it plays on the Firestick from the hosted https app (TASK-006). The `/yt-test` diagnostic page was removed in TASK-010.
2. Only playing time counts. `minutesWatched` stays a whole number (rules: int 0–1440); each TV also keeps exact ms in prefs (`watchedKey`) and starts from the larger.
3. Remote in the player: OK pauses or plays, Left/Right change video (a window capture listener, ahead of the spatial nav), Back goes home and saves. Time to go replaces the player.

## Daily cartoon mix (TASK-017)

1. The first Watch press of the day saves `days/{today}.playlist` (video doc ids) in a transaction (`lib/todayMix.ts`); later presses, reloads and other TVs reuse it. Offline it uses the cached snapshot's playlist or builds one and queues the write.
2. **Rotation (TASK-045),** pure in `apps/tv/src/lib/mix.ts`. `buildPlaylist` takes each earlier day's `played` (last 90 days, oldest first): never played first, then the ones played longest ago, so a video comes back only after the others had their turn. Same-day videos are shuffled, so each time round has a new order. `playOrder` starts every session with what's left of today's playlist, then videos added since, then today's played ones: pressing Watch again goes on, never starts over.
3. A video playing ≥ 30 s, or to its end if shorter, is appended to `days/{today}.played` (`markPlayed`, arrayUnion). Rules: TVs set `playlist` once (list ≤ 200, never changed or removed); `played` grows by one id (`[A-Za-z0-9_-]{1,64}`) per write, ≤ 50, never shrinks.

4. Admin Cartoons shows "Watched lately": the last 7 days' `played` with titles (`apps/admin/src/lib/watched.ts`).

## Time left (TASK-045)

`leftBeforeLeaving` (`lib/watch.ts`): the player badge, the home tile and Cartoon time show the allowance or the time to go, whichever comes first; with no leave time today, or after it, the allowance. The 2-minute warning follows the same number. Only the allowance ends a session ("See you tomorrow!"); at leave time Home opens Time to go.

## Cartoon playback (TASK-026)

1. **One player per session:** `Player.tsx` only creates a `PlayerSession` (`lib/playerSession.ts`) on open and passes it new props with `update()`; the session owns the single YouTube player until Back. Its dependencies (YouTube, Firestore, prefs, clock) are injected, so `playerSession.test.ts` runs it with a fake player and fake timers.
2. **Stalls** (`lib/stall.ts`, pure): when the player should play (no OK pause, page visible) but isn't playing, after 10 s it calls `playVideo()`, at 15 s reloads at the same second, at 20 s skips (`STALL_MS`, `STEP_MS`). YouTube pausing by itself counts as a stall; the kid's pause doesn't.
3. **Errors:** every onError skips (after 1.5 s). The video's own errors (2, 100, 101, 150) set `videos/{id}.tvError` `{ code, at, by }` (`markVideoBroken`; rules: a TV may write only `tvError`, `by: 'tv'`, `at == request.time`), and sessions leave flagged videos out. Error 5 first reloads the video once where it was; 152/153 are about our page and never flag.
4. **Admin Check videos** (Cartoons): oEmbed plus a hidden muted IFrame player per video (`lib/videoCheck.ts` pure, `lib/ytFrame.ts`); flags broken ones (`by: 'check'`) and clears flags that pass; flagged rows show "Can't play on the TV…".
5. **Cause found on the stick (1 GB, Fire OS 7):** with YouTube/Netflix still in memory the swap is full and the WebView's YouTube player stutters (playing/buffering every 2–5 s) for the first minutes. YouTube ignores quality requests from embeds (a smaller iframe still got 1080p), so the TV lightens its own load instead: home isn't painted under the player (`.home-stage.covered`), no burn-in shift under the player, and the badge state changes once a minute.
6. **Weather words:** `precip` (`rain`/`snow`/`mixed`, from the daily `rain_sum`, `showers_sum`, `snowfall_sum`) makes the footer say "rain 70%", "snow 70%" or "rain or snow 70%".

## Slow Firestick tip (TASK-027)

1. Settings › TVs shows `SLOW_TV_TIP` (`@tada/shared` `slowTv.ts`) under each TV; never on the TV's screens.
2. The player session counts stall recoveries: more than 3 in 5 minutes (`isSlowBurst`) → `reportSlow` once per session → `devices/{id}.lastSlowAt`. A session that played ≥ 5 min without that → `lastSmoothAt` (once a day, pref `tada.smooth.<day>`; `apps/tv/src/lib/slowTv.ts`).
3. `slowNotice` highlights the tip ("Your TV was slow this morning / yesterday / on Monday") until a smooth day _after_ the slow day, in the family zone.
4. Rules: a linked TV may update only `lastSlowAt`/`lastSmoothAt` on its own device doc, each `== request.time`; parents still may only unlink.
