# TASK-020: Game host voice with ElevenLabs

Status: done. Shipped 2026-12-07 once Daniel created the `ELEVENLABS_API_KEY` secret (see "Shipped" at the end); the live voice run worked.

## What changed

**Line catalogue** (`packages/shared/src/game/voice.ts`).

- `GAME_VOICE_LINES` holds every line Team Quest says: all of `GAME_CLIPS` (questions per skill and level, numbers, colours, shapes, letters, praise, "Your turn!", the finale) plus "Can you say it again?" (`say-again`). That's 85 lines with stable keys.
- The same file has:
  - `voicePlan`, the cost guard: it refuses a run over 20,000 characters. A full run is about 1,640 characters.
  - `voiceUrl`, the manifest lookup.
  - `gameVoiceSettings`, which reads `settings.gameVoice`.
  - `voiceProgressText`, the admin's progress words.

**Functions** (`functions/src/gameVoice.ts`, `index.ts`).

- The key is the Functions secret `ELEVENLABS_API_KEY`. Only `generateGameVoice`, `previewGameVoice` and `kidNameVoice` bind it, and it is never sent to the TV, the admin or Firestore.
- If the key is empty or `unset`, the callables return "Voice not set up yet" and the game keeps the built-in clips.
- `generateGameVoice` (parent only) works in batches of 25 per call; the admin calls it again until nothing is left. Each call:
  - makes the missing lines, saving `families/{fid}/audio/game/{voiceId}/{key}.mp3`;
  - updates the manifest `families/{fid}/gameVoices/{voiceId}`;
  - remakes kids' name clips in that voice. A parent's recording still wins, and a new `nameAudioVoice` field records which voice made the clip.
- Lines already made for that voice are skipped. Rate limits, server errors and network failures are retried with backoff (0.5 s, 1 s, 2 s).
- Each call logs the characters it used, and the manifest keeps a running total.
- **Model:** `eleven_multilingual_v2`, MP3 44.1 kHz / 128 kbps, stability 0.5, style 0.3. It's ElevenLabs' most natural, expressive model for short spoken lines; the Flash and Turbo models trade warmth for speed, which doesn't matter for pre-made clips.
- `previewGameVoice` returns a sample line ("Hi! Let's play Team Quest. Find the red one!") as base64 and saves nothing.
- `kidNameVoice` uses the family's ElevenLabs voice for a new or renamed kid when there is one and the key is set; otherwise Google, as in TASK-018.
- `storeInBucket` now sets its own download token, because the Storage emulator refuses `getDownloadURL`. The URL format doesn't change.

**TV.**

- `withVoice` (`lib/game.ts`) plays each line from the manifest and falls back to the built-in clip for any line that's missing.
- Home subscribes to the manifest for `settings.gameVoice`.
- Team Quest preloads the common lines and the next question.

**Admin** (Cartoons and games › Team Quest). A "Game voice" row with:

- the ElevenLabs voice ID field;
- **Preview**, which plays the sample;
- **Save**, which saves `settings.gameVoice` and makes every line with progress ("Making 85 lines…" … "Ready");
- "Use the built-in voice".

**Rules.**

- Firestore:
  - `settings.gameVoice`: a voice id matching `^[A-Za-z0-9]{10,40}$`, plus an optional name of up to 40 characters, and no other keys.
  - `gameVoices`: members read; no client writes.
  - Kids: `nameAudioVoice` is a string of up to 40 characters.
- Storage: `audio/game/{voiceId}/{file}` is read by the family; no client writes.

**No secret in the clients.** `npm run build` now ends with `scripts/no-secrets.mjs`, which scans `apps/*/dist` for the key's name, `xi-api-key`, the ElevenLabs host and `sk_…` keys. `apps/tv/src/lib/noSecrets.test.ts` checks the TV, admin and shared sources.

## Tests and build

`npm run check && npm run build` pass. The build's secret scan reports "TV and admin bundles are clean".

| Suite | Tests |
| --- | --- |
| Unit | 519 |
| Firestore rules | 52 |
| Storage rules | 11 |
| Functions (emulator) | 43 |

New tests:

- **Line catalogue:** every prompt any generator can ask, plus the TV's own lines, is in the catalogue.
- **Cost guard:** a full run, skipping made lines, adding names, and refusing over 20,000.
- **Manifest fallback:** shared `voiceUrl` and TV `withVoice`.
- **Settings:** `gameVoiceSettings`, and name clips remade in the game voice.
- **Functions emulator, with ElevenLabs mocked:**
  - batches of 40 → 46, 6, 0 left;
  - a second run makes nothing;
  - lines already made are skipped;
  - a parent's recording is kept;
  - a missing secret gives "Voice not set up yet";
  - only the family's parents can call it;
  - 401 and 404 become words for the parent, and the manifest says `error`;
  - retries happen on 429 and 503, not on 400;
  - preview saves nothing.
- **Rules:** `settings.gameVoice`, `gameVoices` and `nameAudioVoice`.
- **Storage:** `audio/game`.
- **Download URL:** `downloadUrl`.

## Emulator run (ElevenLabs mocked: the key was `mock:<file>`, so every line was one MP3)

**Admin at 390 px.**

- Preview played with no error.
- Save showed "Making 85 lines…", "Making 66 lines…", "Making 62 lines…", then "Ready".
- The manifest is `ready`, with 85 lines and 1,636 characters.
- Theo and Ava have new name clips: `nameAudioBy: 'auto'`, `nameAudioVoice` = the voice.

**TV, in a round.**

- Turn 1: `say url theo-name, say url your-turn.mp3, say url shape-triangle.mp3`. That's the name, "Your turn!" and the question, all in the generated voice.
- After a right answer: `say game/got-it`. I deleted that line from the manifest on purpose, and it fell back to the built-in clip as it should. Then `say url ava-name, say url your-turn.mp3`.
- No console errors.

Screenshots: `docs/reports/TASK-020/admin-game-voice-making.png`, `admin-game-voice-ready.png`, `tv-turn-game-voice.png`.

## Decisions

- **A run is the whole remaining work for a voice,** checked at the start of every batch call. Today it's about 1,640 characters plus names, so the 20,000 guard only trips if the catalogue grows a lot.
- **Lines are keyed by the existing clip keys.** The same words keep the same file, so changing voices never mixes up lines.
- **No browser speech:** anything missing uses the recorded built-in clips.

## Blocked: the secret

Creating `ELEVENLABS_API_KEY` in Secret Manager was denied by my permission settings, and I didn't work around that. A Cloud Function that binds a secret can't deploy until the secret exists. So:

- **Deployed:** Firestore and Storage rules (`npm run deploy:rules`: 52 + 11 rules tests, then "released"). They are backward compatible.
- **Not deployed yet:** functions (`generateGameVoice`, `previewGameVoice`, the new `kidNameVoice`), admin and TV. The admin's Game voice row would otherwise call functions that don't exist yet.

**For Daniel:**

1. `firebase functions:secrets:set ELEVENLABS_API_KEY --project mytada` (paste the key when asked).
2. `npm run deploy:all` (check, build, then rules, functions and both sites).
3. In the admin: Settings › Cartoons and games › Team Quest › Game voice. Paste the voice ID, press Preview, then Save.

**Live run:** still pending. It needs the key.

## Shipped (2026-12-07, during TASK-021)

- Daniel created the secret (version 1, 20:49 UTC; a real 51-character key, checked without printing it) and deployed the functions at 20:52 UTC.
- I then ran `npm run deploy:all`: check and build passed; rules and indexes were up to date; all 10 functions were unchanged ("Skipped"), so they are the 772756d code bound to the secret; both Hosting sites were released.
- **Live run (production logs):** `previewGameVoice` made the sample (44 characters). Save then ran `generateGameVoice` four times: 25, 25, 25 and 12 jobs, `remaining` 62 → 37 → 12 → 0, `made` 85 of 85. The 87 jobs are the 85 lines plus the 2 kids' names, 1,638 characters in all.
- Live URLs: https://mytada-admin.web.app, https://mytada-tv.web.app
- Functions: `generateGameVoice`, `previewGameVoice`, `kidNameVoice` (plus the unchanged `claimPairingCode`, `createFamily`, `createPairingCode`, `syncCalendarNow`, `syncKidsCalendar`, `tvSession`, `unlinkDevice`).
- **Still for Daniel:** listen to a round on the Firestick in the new voice.
