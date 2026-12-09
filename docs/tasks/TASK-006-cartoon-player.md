# TASK-006: Cartoon player, plus two admin follow-ups

Status: done
Deploy: auto
Spec: docs/SPEC.md Build plan Phase 4, "Risks" (YouTube in a Fire TV WebView); docs/design/DESIGN.md Screen 2

## 1. Prove YouTube plays on the Firestick first

Build a tiny test route (`/yt-test`, dev and hosted) with one IFrame Player. Serve it from the https Hosting origin and set the player's `origin` parameter. Install on the stick (`npm run tv:install`) and confirm it plays with sound. If it fails, stop, report what the WebView shows, and mark the task `blocked`.

## 2. Player

- Watch (on Cartoon time) opens a full-screen YouTube IFrame Player with the family's `videos/` in order, using `controls=0`, `rel=0`, `modestbranding=1`, `playsinline=1`. When one video ends, play the next; loop the list.
- A small minutes-left badge in a corner (DESIGN.md tokens). Count only actual playing time.
- Two minutes before the end, play a short warning chime and show "2 minutes left".
- At zero: stop and show a "See you tomorrow!" full screen (Screen 2 style, `sun` title). OK or Back goes home.
- Save `minutesWatched` to today's doc every 30 s and on exit. When minutes are used up, Watch shows "See you tomorrow!" instead of playing.
- Remote: OK pauses or plays, Back exits to home (with time kept), left and right go to previous or next video.
- Time to go at leave time interrupts the player.
- No videos: Watch shows "Add cartoons in the admin".

## 3. Admin follow-ups (CTO answers to TASK-005)

- Fetch video titles automatically with YouTube oEmbed (`https://www.youtube.com/oembed?url=…&format=json`) when a link is pasted. The title stays editable; if the fetch fails, keep the field empty.
- Deleting a kid removes their progress from every day doc, not just today (batched, for families with many days). Update the confirm text.

## Done when

- `npm run check && npm run build` pass; new tests for minutes accounting (pause and resume, exit and return), the 2-minute warning firing once, and oEmbed parsing.
- YouTube confirmed on the Firestick (step 1) and noted in the report.
- Shipped per the README.
