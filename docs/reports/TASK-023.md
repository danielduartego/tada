# TASK-023: Talk page follow-ups

Status: done. Voice answers stop at 300 a day per family, and the phone shows "✓ Right!" or "Try again" once the TV judges an answer. TaskTracker's "?" now shows only where an answer is still awaited.

## What changed

**Daily cap**
- `@tada/shared` `game/voiceAnswer.ts`:
  - `MAX_VOICE_ANSWERS_PER_DAY = 300` and `VOICE_LIMIT_TEXT` ("Voice answers are done for today, use the remote");
  - `voiceUsageToday` (a doc from an earlier day counts as zero);
  - `addVoiceAnswer` (+1 answer and its seconds, clamped to 0–15, or null at the cap).
- New doc `families/{fid}/private/voiceUsage` `{ day, count, seconds }` (`voiceUsageDoc`).
  - Functions write it. Parents may read it, as with the rest of `private`, but can't write it, and TVs can't read it.
- `answerByVoice`:
  1. A transaction counts the answer for the family's day (`ymd` in its time zone) **before** any audio is sent to ElevenLabs, so two phones can't slip past the cap together.
  2. At the cap it sends nothing. It writes a `voiceAnswer` with option `dailyLimit` for the TV and returns `resource-exhausted` with that text for the phone.
  3. The request gains `seconds` (how long the button was held). It is added to the day's total and logged (`seconds`, `today`); words are still never logged.
- TV: `voiceAction` returns `limit` for `dailyLimit`. The mic badge then reads "Voice answers are done for today, use the remote" (greyed), and the TV says "Pick it with the remote!" and focuses the middle card.

**Judged result on the phone**
- `answerByVoice` returns the `answerId` it wrote.
- After a voice pick, the TV writes `voiceResult { answerId, right }` to the live game (`publishResult`) and carries it into the next turn's doc, so the phone can't miss it when a right answer moves the game on at once. A remote pick clears the pending voice pick, so the remote's answers are never reported as the phone's.
- Talk page: a new `judged` state in `talkStep`. It is accepted only after "Heard", and only for this phone's `answerId`, so an older judgement carried into the doc is ignored. It shows "✓ Right!" in Leaf or "Try again" in Tomato for 2 s (`JUDGED_MS`), then "Hold to talk".
- Rules:
  - `voiceResult` is allowed on `live/game`, shape-checked (`answerId` ≤ 64, `right` bool, nothing else).
  - The TV may write it; it still may never set or change `voiceAnswer`.
  - `voiceAnswer.option` may be `dailyLimit`.

**TaskTracker "?"**
- `needsAnswer(task, tasks)` in `@tada/shared` `tracker.ts`:
  - shown only on the latest done task (by done date, then number) when its report asks something;
  - shown on every blocked task;
  - never shown on older done tasks.
- No STATUS.md parsing.
- In the panel, the chip now reads "Questions waiting", under the same rule.

**Docs:** a CLAUDE.md section "Talk follow-ups (TASK-023)".

## Tests and build

`npm run check && npm run build` pass:

| Suite                         | Tests | New                                                                                                                     |
| ----------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------- |
| Unit                          | 572   | 7: counting and seconds, the cap at 300, the day rollover; judged right, wrong and stale states; the TV's `limit`; `needsAnswer` |
| Firestore rules               | 60    | 3: the TV writes `voiceResult` (shape, carried over) but never `voiceAnswer`; `dailyLimit`; parents can't write the count, TVs can't read it |
| Storage rules                 | 11    | none                                                                                                                    |
| Functions (on the emulators)  | 53    | 3: answers and seconds counted for the family's day; at 300 nothing is sent and phone and TV are told; a new day starts from zero |

`no-secrets` is clean.

## Browser run (emulators; Speech to Text mocked; phone 390×844 next to the TV)

- **Right:** "three" for "Find the number three!" showed "✓ Right!" for about 2 s, then "Hold to talk". The next turn's doc carried `voiceResult {right: true}`.
- **Wrong:** a wrong card by voice showed "Try again" on the phone, and the TV was in its `wrong` phase (same kid again).
- **Usage:** `{ day: "2026-12-07", count: 2, seconds: 2.5 }` after those two answers.
- **Cap:** with the count set to 300, the phone showed "Voice answers are done for today, use the remote" and the TV badge said the same. The count stayed at 300 and nothing was sent.
- **TaskTracker:** after a sync, only TASK-022 shows "?". It's the latest done task, and its report asks a question.
- No console errors.

Screenshots in `docs/reports/TASK-023/`: `talk-judged-right`, `talk-judged-wrong`, `talk-daily-limit`, `tv-daily-limit`, `tracker-question-marker`.

## Decisions

- **The count goes up before transcription**, so a failed Speech to Text call still uses one of the 300. This keeps the cap a hard ceiling on what can be sent, even with retries.
- **"Right!" only for matched answers.** "Didn't catch that" stays as it was, since the TV judged nothing.
- **Seconds come from the phone** (hold time). The server doesn't decode audio, so this is the measure that's available; it is clamped to 0–15 s per answer.
- The cap uses the family's time zone through `ymd`, like the rest of the day logic.

## Questions for the CTO

None.

## Shipped (2026-12-07)

- **Pushed:** a64ec59 to `main` (code in d6118d6).
- **`npm run deploy:all`:** check passed (572 unit, 60 rules, 11 Storage, 53 functions) and the build passed.
  - Firestore rules (`voiceResult`, `dailyLimit`) and Storage rules were released.
  - All 11 functions were updated, `answerByVoice` among them, plus `claimPairingCode`, `createFamily`, `createPairingCode`, `generateGameVoice`, `kidNameVoice`, `previewGameVoice`, `syncCalendarNow`, `syncKidsCalendar`, `tvSession`, `unlinkDevice`.
  - Both Hosting sites were released.
- **Live:**
  - Admin: https://mytada-admin.web.app
  - Talk page: https://mytada-admin.web.app/#/talk
  - TV: https://mytada-tv.web.app (the Firestick runs the hosted build and picks this up on its next launch)
  - TaskTracker: https://mytada-admin.web.app/task-tracker/
- **TaskTracker:** `npm run tracker:sync` ran after this report's last commit.
