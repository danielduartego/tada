# TASK-017: Random daily cartoon selection

Status: done
Deploy: auto
Spec: TASK-006 player; `days/{today}` data and rules

Today the player starts at the first video in `videos/` order. Daniel keeps adding videos and wants a fresh pick each day.

- **Daily playlist:** the first time Watch is pressed today, the TV builds today's playlist and saves it in `days/{today}.playlist` (array of video ids). Later Watch presses, reloads and other TVs in the family reuse it, so the day stays consistent.
- **Rule:** no video played on either of the previous 2 days may be picked today. Build it as: candidates = all videos minus those in the last 2 days' `played`; shuffle candidates (Fisher–Yates with `crypto.getRandomValues`). If no candidates are left (a short list), fall back to excluding only yesterday's, then to all videos, and note it in the console.
- **Track what was actually watched:** append a video id to `days/{today}.played` when it has played for at least 30 seconds. "Previous 2 days" means those two day docs' `played` (not their whole playlist).
- When the playlist ends and minutes remain, continue with the remaining non-excluded videos in random order, then loop today's playlist.
- Admin Cartoons page: video list order no longer matters for playback; replace any "plays in this order" wording with "tada picks a different mix each day".
- Rules: allow the TV to write `playlist` (set once, only when absent) and `played` (array-union of strings, ids only, max 50) on today's doc; tests for both, including a TV trying to overwrite `playlist`.

Done when: `npm run check && npm run build` pass; pure, tested functions for the selection (exclusion across 2 days, fallbacks, no duplicates, empty list, one video); shipped per the README.
