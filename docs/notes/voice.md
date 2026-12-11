# Voice: game host and Talk

ElevenLabs host voice, answering by voice from the phone, daily caps. Moved from CLAUDE.md in TASK-040.

## Game host voice, ElevenLabs (TASK-020)

1. **Key:** Functions secret `ELEVENLABS_API_KEY` (Secret Manager), bound only to `generateGameVoice`, `previewGameVoice` and `kidNameVoice`. It is `unset` until Daniel sets it (`apiKeyOrNull`), and then the game keeps the built-in clips. Never send it to a client; `npm run build` ends with `scripts/no-secrets.mjs` (scans `apps/*/dist`), and `noSecrets.test.ts` checks the sources.
2. **Lines:** `GAME_VOICE_LINES` (`packages/shared/src/game/voice.ts`) = `GAME_CLIPS` + `EXTRA_VOICE_LINES` (`say-again`). Keys are file names: never reuse one for new words. Cost guard: `voicePlan` refuses a run over `MAX_VOICE_RUN_CHARS` (20,000).
3. **Data:** `settings.gameVoice` `{ voiceId, name? }` (rules: voice id `^[A-Za-z0-9]{10,40}$`); manifest `families/{fid}/gameVoices/{voiceId}` `{ voiceId, lines: {key: url}, total, status, chars, error? }`, members read, functions write; MP3s at `gameVoiceAudioPath` = `families/{fid}/audio/game/{voiceId}/{key}.mp3` (Storage: family reads, nobody writes).
4. **Generation:** `generateGameVoice` makes one batch (25 jobs) per call: missing lines, then kids' names whose `nameAudioVoice` isn't this voice. The admin calls it again until `remaining` is 0. It uses `eleven_multilingual_v2` (MP3 44.1 kHz/128k) and retries 429, 5xx and network errors with backoff. `storeInBucket` sets its own download token, because the Storage emulator refuses `getDownloadURL`.
5. **TV:** `withVoice` (`lib/game.ts`) swaps each `{game}` part for the manifest URL and falls back to the built-in clip. Home subscribes to the manifest; Team Quest preloads the common lines and the next question.
6. **Emulator:** put `ELEVENLABS_API_KEY=mock:<abs path to an mp3>` in `functions/dist/.secret.local` (after building the functions; delete it after). Every line is then that file.

## Answer by voice, the phone's Talk page (TASK-021)

1. The Fire TV remote's mic belongs to Alexa, so the phone is the mic. Admin `#/talk` (`pages/Talk.tsx`, no tab bar; the "tada talk" home screen shortcut via `public/talk.webmanifest`): one button, hold to talk, release to send, slide off to cancel; < 0.3 s ignored, 10 s cap sends. The state machine is pure (`lib/talk.ts` `talkStep`); a `Recorder` class owns MediaRecorder. Reached from Today and a floating Talk button while a game runs.
2. **Live turn:** the TV writes `families/{fid}/live/game` (`liveGameDoc`; `lib/liveGame.ts`): a whole new doc per turn (`turnIdOf` = round id + steps, so a wrong pick keeps it), `removed` after a wrong pick, `{ active: false }` at the round's end. The phone shows `kidName: title`; no game when inactive or > 10 min old (`liveTurn`).
3. **`answerByVoice`** (parent callable, `functions/src/voiceAnswer.ts`): ElevenLabs Speech to Text (`scribe_v1`, same `ELEVENLABS_API_KEY`; the key needs the speech_to_text permission, else "Turn on Speech to Text for the ElevenLabs key."), then `matchAnswer` (`@tada/shared` `game/voiceAnswer.ts`: per-card strong/weak words, plurals, one-edit near misses, shared words ignored, a card wins only alone). Writes `voiceAnswer` `{ id, turnId, option | 'notUnderstood', transcript, at }` in a transaction that checks the turn. Audio is never stored; logs carry only `matched`, bytes and ms.
4. **TV:** `voiceAction` (`lib/game.ts`) acts on each answer once, only for this turn while a card can be picked (first input wins): a match is a pick; not understood says `say-again`, from the 2nd miss `pick-remote` and focuses `middleLive`. Mic badge "Answer on the phone or with the remote".
5. **Rules:** `live/{docId}` only `game`; members read; the family's TVs write the turn but never set or change `voiceAnswer` (they keep it or drop it); parents write all of it (and delete).
6. Host lines `say-again` and `pick-remote` are `EXTRA_VOICE_LINES`; `make-audio.sh game` now speaks all of `GAME_VOICE_LINES` (the sound test checks one file per key). Emulator: with `mock:<file>` as the key, Speech to Text hears the words in `<file>.txt`.

## Talk follow-ups (TASK-023)

1. **Daily cap:** `answerByVoice` counts each answer in `families/{fid}/private/voiceUsage` `{ day, count, seconds }` (`voiceUsageDoc`, functions only; `addVoiceAnswer` rolls over at the family's midnight) before any audio is sent. At `MAX_VOICE_ANSWERS_PER_DAY` (300) it refuses with `VOICE_LIMIT_TEXT` and writes a `voiceAnswer` with option `dailyLimit`; the TV's badge then says so and asks for the remote. The phone sends `seconds` (hold time); logs carry it.
2. **Judged result:** after a voice pick the TV writes `voiceResult { answerId, right }` (rules: the TV may write it; shape checked) and carries it into the next turn's doc. The Talk page matches `answerId` (from the callable's response) and shows "✓ Right!" (Leaf) or "Try again" (Tomato) for 2 s (`JUDGED_MS`).
3. **TaskTracker "?":** `needsAnswer` shows it only on the latest done task whose report asks something, and on blocked tasks (the CTO answers questions before the next task).
