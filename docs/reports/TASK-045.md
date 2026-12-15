# TASK-045: Cartoon rotation and time to go on the badge

Status: in-review. Cartoons now rotate, the player's time respects the leave time, and the parent app shows what played each day.

## Why cartoons repeated

- Every Watch press on the same day restarted today's playlist from its first video.
- Only the last 2 days' videos were left out; anything older could come back before others had a turn.

## What changed

- `apps/tv/src/lib/mix.ts`: `buildPlaylist` ranks never played first, then longest ago, from the last 90 days' `played`; same-day videos are shuffled. `playOrder` goes on after today's played videos.
- `apps/tv/src/lib/todayMix.ts`: reads the history with one query when today has no playlist yet.
- `apps/tv/src/lib/playerSession.ts`: a video shorter than 30 s counts as played when it ends. The time shown, and the 2-minute warning, use the allowance or the time to go, whichever comes first. Only the allowance ends the session.
- `apps/tv/src/lib/watch.ts`: `leftBeforeLeaving`. `Home.tsx` uses it for the tile and Cartoon time too, so every screen agrees.
- `Player.tsx`: uses `appNow`, like Home, so the simulated dev clock matches.
- Admin Cartoons: "Watched lately", the last 7 days (`lib/watched.ts`, `useDaysSince`).
- `docs/notes/cartoons.md`.

## Tests and build

- Tests-first commit: 17 tests and the `watched` suite failed on missing functions and wrong values. At the head all pass, including a 60-day rotation simulation.
- `npm run check && npm run build` pass.
- The new date-range query on `days` was checked once on the emulator as a TV and as a parent; that test isn't in the PR.
- Not tried on a Fire TV or in a browser.

## Deploys

tv and admin, after merge. No rules, functions or dependency changes.

## Decisions

- No new data: `days/{date}.played` already records each day. The rotation starts from that history.
- The playlist for a day already started when this deploys stays as saved; the rotation starts the next morning.
- A video that fails without being flagged stays first in line and is skipped each day until it plays; Check videos in the admin flags broken ones.
- Daniel asked for this directly, so this task file was written by Claude Code, not the CTO.
