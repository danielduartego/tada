# TASK-014: Team Quest on the TV

Status: done
Deploy: auto
Spec: docs/design/rebrand/ (use the rebrand: TeamQuest.dc.html for the game screen, AdminKidEdit and AdminCartoons for the admin parts; TASK-011 and TASK-012 must be done first); docs/SPEC.md "Screens" (TV), "Risks" (remote focus bugs); docs/design/DESIGN.md; docs/tasks/TASK-013-team-quest-engine.md and its report; CLAUDE.md "TV app conventions"

**Needs TASK-013 done.** If it isn't, say so and stop.

Goal: after the morning routine, the kids can pick Play, pass the remote back and forth, each answer questions at their own level, and launch a rocket together. This is the first screen in TaDa where the kids, not a parent, hold the remote, so targets are few and big, nothing can be failed, and every prompt is spoken.

## 1. Getting in

- **Cartoon time unlocked screen:** add a second pill button, **Play** (new rocket icon), beside Watch. When the game is on and rounds are left today, Play has the default focus; otherwise Watch does, as now.
- **Home:** when cartoons are unlocked, the cartoon tile offers both Watch and Play (two D-pad targets). The locked tile is unchanged.
- **Same lock as cartoons:** Play is available whenever cartoons are (the unlock rule or a parent's override), and only while `settings.game` is on (`gameSettings`).
- **Daily cap:** when `days/{today}.gameRounds` reaches `roundsPerDay`, Play shows "More tomorrow!" and does nothing.
- **Parent mode:** add "Play Team Quest now", which ignores the lock and the cap. "Reset today" also sets `gameRounds` to 0.

## 2. Remote rules inside the game

- Answer cards sit in one row. Left and Right move, OK picks (on release, as everywhere). Up or Down replays the question's voice prompt.
- Hold OK for 2 s still opens Parent mode.
- Back opens "Stop playing?" with **Keep playing** focused and **Stop** beside it.
- Input is ignored during feedback and during "Pass the remote", so a double press can't answer the next kid's question.
- Focus can never be lost: it always sits on a card that is still in play.

## 3. Screens (1920×1080, DESIGN.md tokens and type, inline SVG, no emoji)

1. **Who's playing?** Kid avatars as toggles, all on, and a big Play button with the focus. Skip this screen for a one-kid family.
2. **Turn.** The screen's border and header take the kid's colour: big avatar, name and "Your turn!" (clip `your-turn`, the name is shown but not spoken). The question's stem (the group to count, the pattern row) sits above the cards when there is one. 2 to 4 answer cards, each at least 360 px wide. The prompt plays at the start and again after 10 s without a key press, at most twice.
3. **Right answer:** the card pops, the cheer and a praise clip play, and one fuel cell on the goal strip fills in that kid's colour.
4. **Wrong answer:** the card wobbles and fades out of play, "Try again!" plays, and the same kid picks again. No red, no buzzer, no score.
5. **Pass the remote** (between turns, about 2.5 s): the next kid's avatar and colour, "Pass the remote!".
6. **Goal strip** (always visible in a round): a rocket on its pad and one fuel cell per step (players × 5), each filled in the colour of the kid who earned it.
7. **Finale:** the rocket launches (CSS only, under 4 s), "Blast off! Great teamwork!", every player's avatar. Then **Done** (focused), **Play again** (only if rounds are left) and **Watch** (only if cartoon minutes are left).

One layout per question `kind` from TASK-013: `pick-item`, `pick-group` (dice-style dots up to 5), `how-many` (objects above in rows of five, numeral cards below), `pick-symbol` (the glyph in Fredoka at about 200 px), `compare` (two groups, pick a side), `pattern` (the row ends in a "?" slot). Draw the eight shapes and six counting objects (for example star, heart, apple, ball, fish, leaf) as simple SVGs in the icon style, and add the eight game colours to `tokens.css`; they must be easy to tell apart on the dark background.

## 4. Audio

- Extend `apps/tv/scripts/make-audio.sh` to speak every entry of `GAME_CLIPS` (print the list with a small script so the text comes from one place) into `apps/tv/src/assets/audio/game/`, same voice and format as the routine clips.
- Game clips load when the game opens, not at `unlockAudio`, and the next question's prompt is preloaded during feedback. The routine's eager preloading stays as it is.
- Prompts use the voice channel; leave warnings (10, 5, 1 minutes) still cut in.
- Unit test: every `GAME_CLIPS` key has a file.
- List in the report the clips Daniel should check by ear (the letters, and anything `say` pronounces oddly).

## 5. Saving

- After each turn, write that kid's `gameProgress/{kidId}` (merge, queued when offline).
- When a round finishes, add 1 to `days/{today}.gameRounds` and to each player's `rounds`. A round stopped early doesn't count, but its turns are already saved.

## 6. Interruptions

- Time to go replaces the game from any game screen, as it does the player.
- 3 minutes without a key press returns to home.
- No burn-in shift or dimming during a round.

## 7. For testing

In vite dev only: `?game=<skill>:<level>` opens straight into a round that asks only that question type, and `?game=finale` shows the finale.

## Done when

- `npm run check && npm run build` pass, with new tests for: input ignored during feedback and Pass the remote; a wrong card leaves play and focus moves to a live card; the cap and "More tomorrow!"; a stopped round doesn't count; default focus on the unlocked screen in each case; the clip files.
- Browser run on the emulators with the keyboard: a full two-kid round with some wrong answers; a one-kid round; Back then Keep playing; Back then Stop; `?now=` so Time to go interrupts a round; the cap reached; Parent mode's "Play Team Quest now".
- Screenshots in `docs/reports/TASK-014/`: the unlocked screen with Play, Who's playing, one turn for each of the six layouts, a wrong-answer state, Pass the remote, the finale, and home with Watch and Play.
- CLAUDE.md "Team Quest" section updated for the TV side.
- Shipped per the README. If `adb connect` works, open it on the Firestick and note how the remote feels (key repeat, any lag when a clip starts).

## Rebrand note (CTO, 2026-11-27)

The TV is rebranded (TASK-011). Build the game screen from `docs/design/rebrand/TeamQuest.dc.html` and the Play button on the Ta-da screen from `TaDaReveal.dc.html`. Both stay behind the existing `teamQuest` flag until TASK-015 turns it on. Any screen without an artboard (round start, rocket launch, round end) follows `Brand.dc.html`: Paper background, buddies, Bricolage Grotesque numbers, Ink focus outline.
