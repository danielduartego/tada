# TASK-017: Random daily cartoon selection

Status: done

## What changed

- **`apps/tv/src/lib/mix.ts`** (new, pure) holds the selection:
  - `buildPlaylist(videoIds, yesterdayPlayed, dayBeforePlayed)` leaves out every video in either of the previous 2 days' `played`, then shuffles the rest with Fisher–Yates using `crypto.getRandomValues` (`cryptoRandomInt`, no modulo bias). If nothing is left, it leaves out only yesterday's; if still nothing, it uses every video. It returns the fallback it used, and that gets logged to the console. Duplicate ids are removed, and the list is capped at 200.
  - `playOrder(videoIds, playlist, excluded)` gives this session's order: today's playlist (minus videos removed since), then videos added since the playlist was built that weren't played in the last 2 days, shuffled. The player loops this list.
- **`apps/tv/src/lib/todayMix.ts`** (new) builds or reuses the playlist:
  - On Watch, it reads the `played` of `days/{yesterday}` and `days/{day before}`.
  - In a transaction, it reuses `days/{today}.playlist` if it's there, or saves a new one. Two TVs pressing Watch at the same moment therefore agree.
  - If the transaction fails (offline), it uses the playlist from the cached day snapshot, or builds one and queues the write.
- **`apps/tv/src/lib/day.ts` `markPlayed`** appends a video id to `days/{today}.played` with arrayUnion.
- **`Player.tsx`** plays from that order and skips videos removed during the session. It keeps a separate playing-time meter per video (the same meter as the minutes); after 30 s of real playback, the video goes on `played`. Pausing, buffering and errors don't count.
- **`Home.tsx`** passes `day.playlist` to the player.
- **`@tada/shared` `Day`** gains `playlist?` and `played?`, and both are added to `TV_DAY_FIELDS`.
- **Rules (`firestore.rules` `validTvDay`):**
  - `playlist`: a TV may set it once (a list of at most 200). After that it can't change or remove it, so it can't clear the field and set a new one either.
  - `played`: each TV write may only append one new id matching `[A-Za-z0-9_-]{1,64}`, with at most 50 in total. It can't shrink, be reordered or be removed.
  - Parents can still write anything on their days, as before.
- **Admin Cartoons:** there was no "plays in this order" wording to replace. The Videos card now says "tada picks a different mix each day." Drag-to-reorder stays, for tidiness only.
- **`CLAUDE.md`:** a "Daily cartoon mix (TASK-017)" section and folder-map lines.

## Results

- `npm run check`: lint, typecheck and format all clean.
  - 302 unit tests, up 17. The new ones are in `mix.test.ts`: exclusion across 2 days, both fallbacks, no duplicates, the empty list, one video (including one watched yesterday), stale ids, the 200 cap, the random source, the permutations, and `playOrder` with removed and added videos.
  - 36 Firestore rules tests, up 2:
    - `playlist` is set once. The same TV or another TV trying to overwrite it, arrayUnion onto it, deleting it, or replacing the whole doc all fail; it can't be a non-list or longer than 200.
    - `played` takes the exact arrayUnion write the TV sends. It rejects non-ids, arrayRemove, replacing or reordering the list, deleting it, adding two at once, and a 51st id. A parent can still clear it.
  - 7 Storage and 31 functions tests.
- `npm run build`: TV, admin and functions build.
- **Browser run on the emulators**: headless Chrome at 1920×1080 with the real YouTube IFrame player.
  - Setup: 5 videos, v1 played yesterday and v2 the day before.
  - Pressing Watch saved the playlist `["v3","v4","v5"]`.
  - After 30 s of playback, `played` became `["v3"]`.
  - After Back, a reload and Watch again, the playlist was the same.
  - No console errors.

## Decisions

- **Reset today:** Parent mode's Reset today leaves `playlist` and `played` alone, so the mix stays the same after a reset.
- **Looping:** when the list ends, the player loops the whole session order, which is today's playlist plus any newly added videos.
- **Ids:** the playlist holds video doc ids, not YouTube ids, so the same YouTube video added twice still counts separately.

## Questions for the CTO

- Should Reset today also clear today's mix and watched list?

## Ship

- **Commits:** 7c190bc (the implementation) and 4c21e49 (report and status). Both are pushed to `origin/main`.
- **Deploy (auto):** `firestore/`, `apps/tv`, `apps/admin` and `packages/shared` changed.
  - Rules: the rules tests passed again before the deploy (36 Firestore, 7 Storage). Firestore and Storage rules were released to `mytada`.
  - Admin: https://mytada-admin.web.app (deploy complete).
  - TV: https://mytada-tv.web.app (deploy complete).
  - Functions in northamerica-northeast1: all 7 were skipped as unchanged (the shared change is types only), so the deploy completed with nothing to update: claimPairingCode, createFamily, createPairingCode, syncCalendarNow, syncKidsCalendar, tvSession, unlinkDevice.
