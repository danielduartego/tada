# TASK-021: Answer by voice: the phone talk button

Status: done. Built, tested on the emulators with Speech to Text mocked, and shipped (see "Shipped"). It is not live for answers yet: **Daniel's ElevenLabs key is missing the Speech to Text permission** (details below).

## First: TASK-020 shipped

- **Secret:** `ELEVENLABS_API_KEY` exists. I checked this with `firebase functions:secrets:access … >/dev/null`; the value is a real key, not `placeholder`, and was never printed.
- **Deploy:** `npm run deploy:all` passed. The functions were already live (Daniel deployed them at 20:52 UTC), and both sites were released.
- **Live voice:** the production logs show Preview, then Save making all 85 lines plus 2 names (1,638 characters).
- **Records:** `docs/reports/TASK-020.md` has the details, and TASK-020 is `done` (3dfc4a4).

## What changed

**Shared (`packages/shared`)**
- `game/voiceAnswer.ts`: `matchAnswer(question, transcript, removed)` turns what was heard into a card, or null.
  - Each card has its own words. Strong words are its number, letter, colour, shape, a size word, or "more"/"fewer".
  - Weak words count only when no strong word was heard: sound-alikes ("for", "too", "bee"), near misses one edit away ("purpel", "triangel") and positions ("left", "middle").
  - Plurals ("stars") are folded, and a word every card shares ("star" when all cards are stars) is ignored.
  - A card wins only if it alone has the most hits, so "five or six" is not understood.
  - "I" and "a" count as letters only when said alone or after "letter".
  - "twenty one" becomes 21.
- `types.ts` adds `LiveGame` and `VoiceAnswer`.
- Collections and paths: collection `live`, `LIVE_GAME_ID`, and `liveGameDoc(fid)`.
- `api.ts`: callable `answerByVoice`, its request and response types, and `MAX_VOICE_ANSWER_BYTES` (1.5 MB).
- `game/voice.ts`: a new host line, `pick-remote` ("Pick it with the remote!"), next to `say-again`.

**Functions**
- `voiceAnswer.ts` adds `answerByVoice`, a parent-only callable:
  1. It checks the request (turn id, audio type, size) and that the live game is running with that turn.
  2. It sends the audio to ElevenLabs Speech to Text (`scribe_v1`, English, retried on 429 and 5xx).
  3. It matches the words to a card.
  4. It writes `voiceAnswer { id, turnId, option | 'notUnderstood', transcript, at }` in a transaction that checks the turn again.
  - The audio stays in memory only. Logs carry only `matched`, bytes and ms.
- Errors the parent sees:
  - no key: "Voice not set up yet";
  - a key without Speech to Text: "Turn on Speech to Text for the ElevenLabs key.";
  - no game: "Start Team Quest on the TV";
  - the turn moved on: "That turn is over.".
- `index.ts`: `answerByVoice` is bound to the same secret. In the emulator, a `mock:<file>` key "hears" the words in `<file>.txt`.
- `gameVoice.ts`: an empty, `unset` or `placeholder` key counts as not set up, and `parentFamily` is shared.

**Rules:** `firestore.rules` has a `live/{docId}` match, for the doc `game` only.
- Members read it.
- The family's TVs write the turn (only its fields and sizes), but they can never set or change `voiceAnswer`; they keep it or drop it.
- Parents write everything, `voiceAnswer` included, and may delete.

**TV**
- `lib/liveGame.ts`:
  - `publishTurn` writes a whole new doc each turn, which also drops the last answer and its words.
  - `publishRemoved` updates the doc after a wrong pick.
  - `endLiveGame` leaves only `{ active: false, updatedAt }` when a round ends.
- `lib/game.ts`:
  - `turnIdOf` is the round id plus the step count.
  - `voiceAction` acts once per answer, for this turn only, and only while a card can be picked, so the first input wins.
  - `middleLive` finds the middle card still in play.
  - `VOICE_MISSES_FOR_REMOTE = 2`.
- `screens/TeamQuest.tsx`:
  - publishes the turn and listens to the live doc;
  - a matched answer focuses that card and picks it, exactly like OK;
  - "not understood" says "Can you say it again?". From the 2nd miss in a turn it says "Pick it with the remote!" and focuses the middle card;
  - a voice answer counts as activity for the 3-minute idle.
- Mic badge in the turn header: "Answer on the phone or with the remote" (CSS `.voice-badge`).
- Built-in clips `say-again.m4a` and `pick-remote.m4a` (Samantha, like the others).
- `make-audio.sh` / `game-clips.ts` now cover all `GAME_VOICE_LINES`, and `sound.test.ts` checks one file per key.

**Admin**
- `pages/Talk.tsx`, route `#/talk`, with no tab bar:
  - One 240px Ink button with a Sun mic, on Paper. "Kid: question" sits above it, live from the TV.
  - Hold to talk, release to send, slide off to cancel. Taps under 0.3 s are ignored, and recording stops and sends at 10 s.
  - A light vibration on press. Space or Enter also works.
  - A `Recorder` class keeps the mic stream while the page is open and releases it when the page is hidden or closed.
  - The first visit explains the microphone before asking for it.
- `lib/talk.ts` (pure):
  - `talkStep` is the state machine;
  - `talkLabel` gives the words under the button;
  - `liveTurn` says there's no game when the doc is inactive or more than 10 minutes old;
  - `pickMimeType` chooses webm/opus, or mp4 on iPhone.
- Home screen shortcut: `public/talk.webmanifest` ("tada talk", start `/#/talk`) and a 192px `talk-icon.png`. The Talk page swaps in this manifest, the Apple title and the icon while it is open.
- Today has a Talk row. While a game runs, a floating **Talk** button appears above the tab bar on every page.
- Family and location has a Privacy card: "Voice answers are turned into text and deleted right away."

**Docs:** a CLAUDE.md section "Answer by voice, the phone's Talk page (TASK-021)", plus the folder map; a SPEC.md row for `live/game`.

## Tests and build

`npm run check && npm run build` pass:

| Suite                             | Tests | New                                                                                                                                       |
| --------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Unit                              | 553   | 34: matching (numbers as words and digits, sound-alikes, colours, shapes, letters, sizes, groups, plurals, near misses, two cards named, removed cards, every generated question answerable); hold, release and cancel; live turn; TV voice actions |
| Firestore rules                   | 55    | 3: TVs write the turn but not `voiceAnswer`; only the family's parents write it; shape and size limits                                    |
| Storage rules                     | 11    | none                                                                                                                                      |
| Functions (on the emulators)      | 50    | 7: matched, not understood, removed cards, no logging of words, turn over or no game, auth and request checks, missing key or permission |

Bundles are clean (`no-secrets`).

## Browser run (emulators; Speech to Text mocked; phone at 390×844 next to the TV at 1920×1080)

Setup:
- Headless Chrome used a fake microphone fed with a spoken "five" WAV, so MediaRecorder really recorded.
- Touch events drove the button.
- 1.5 s of network latency made Sending visible.
- A practice round (`?game=numbers:2`) kept the questions predictable.

Results:
- **No game:** "Start Team Quest on the TV", with the button disabled. The manifest swapped to `/talk.webmanifest`, and the title was "tada talk".
- **Turn:** the phone showed "Theo: Find the number ten!".
- **Heard:** hold → "Listening…" → release → "Sending…" → "Heard: ten ✓". The TV took it as a right pick: `play cheer, say game/got-it, say game/your-turn, say game/number-7`. The next turn's doc had no `voiceAnswer`.
- **Not understood:** "hmm, I don't know" gave "Didn't catch that", and the TV said `say game/say-again`. "banana" then made the TV say `say game/pick-remote` and focus the middle card (1 of 3).
- **Cancel:** sliding off returned to "Hold to talk", and a 0.12 s tap sent nothing; the answer id was unchanged.
- **Remote:** OK still answered.
- **Talk button:** shown on Today while the game ran; it opened Talk, and was gone after the round.
- **Stop:** after Stop playing, the live doc held only `active: false, updatedAt`, and the phone went back to "Start Team Quest on the TV".
- No console errors.
- In a later rerun, headless Chrome didn't wake the TV's audio, so the lines were logged as skipped. The decisions were the same.

Screenshots in `docs/reports/TASK-021/`:
- Talk states: `talk-0-first-visit-mic`, `talk-1-no-game`, `talk-2-idle`, `talk-3-listening`, `talk-4-sending`, `talk-5-heard`, `talk-6-not-understood`.
- Other screens: `admin-today-talk-button` (the Talk row and the floating button), and `tv-turn-mic-badge` (focus on the middle card after "Pick it with the remote!").

## Real Speech to Text: the key needs a permission

I sent two spoken samples ("five", "the purple one") straight to ElevenLabs with the production key, from my machine. The key was passed in an environment variable and not printed. ElevenLabs accepted the request format and answered **401 `missing_permissions`: "The API key you used is missing the permission speech_to_text"**. The key was created with Text to Speech only. Until Daniel turns that permission on, the Talk page shows "Turn on Speech to Text for the ElevenLabs key." and the TV is untouched.

## Decisions

- **"Option id" is the card's index** in the question's options. The whole question is on the live doc, so the function matches against exactly what is on screen, minus cards already picked wrong.
- **First input wins:** the TV acts on an answer only in the `turn` phase. An answer that arrives during feedback or "Stop playing?" is marked handled and dropped, so it can't land on a later turn.
- **A matched card that's already out of play** asks again instead of counting as a miss.
- **✓ means understood, not right.** Right or wrong is the TV's job; the phone shows what it heard.
- **No storage of audio anywhere:** base64 goes in, and Speech to Text runs in the function's memory. The transcript lives on the live doc only until the next turn or the round's end. Logs never contain words.
- **The Talk page is outside the tab layout** ("nothing else on the page"). In the browser, Back returns to the admin; the home-screen shortcut opens straight on Talk.
- **New host line keys never reuse old ones:** `pick-remote` is new. Daniel's ElevenLabs voice doesn't have it yet, so the TV plays the built-in clip until he presses Save again (about 25 characters).

## For Daniel to test once Speech to Text is on

1. Go to ElevenLabs › Developers › API keys and give the key **Speech to Text** access, or make a new key with it and run `firebase functions:secrets:set ELEVENLABS_API_KEY --project mytada`, then `npm run deploy:functions`.
2. Admin › Settings › Cartoons and games › Game voice › **Save**. This makes the new "Pick it with the remote!" line in your voice.
3. On the iPhone, open the admin, then Today › Talk. Allow the microphone, then Share › Add to Home Screen; it should be named "tada talk".
4. Start Team Quest on the TV. The phone should show "Name: question", and the TV should show the mic badge.
5. Have each kid say an answer while you hold the button:
   - numbers ("seven"), colours ("the purple one"), a shape and a letter;
   - one wrong answer;
   - mumbling twice, so the TV asks again and then says "Pick it with the remote!".
6. Also try sliding off the button and a quick tap; neither should send.
7. Check the timing from release to the TV reacting. I expect about 1 to 2 s.
8. Try Android Chrome if one is handy.

## Questions for the CTO

- Speech to Text cost: each answer is a few seconds of audio. Should Talk get a daily cap like the voice run's 20,000 characters, or is the game's own rounds-per-day cap enough?
- Should "Heard: … ✓" become "✓ right" or "✗ try again" once the TV has judged it? That needs the TV to write the result back to the live doc.

## Shipped (2026-12-07)

- **Pushed:** e33ae48 to `main` (code in 6f99dac).
- **`npm run deploy:all`:** check passed (553 unit, 55 rules, 11 Storage, 50 functions) and the build passed.
  - Firestore and Storage rules were released and the indexes were up to date.
  - Functions: `answerByVoice` was created. Updated: `generateGameVoice`, `previewGameVoice`, `kidNameVoice`, `createFamily`, `syncCalendarNow`, `syncKidsCalendar`, `tvSession`, `claimPairingCode`, `createPairingCode`, `unlinkDevice`.
  - Hosting: both sites were released.
- **Live URLs:**
  - Admin: https://mytada-admin.web.app
  - Talk page: https://mytada-admin.web.app/#/talk
  - TV: https://mytada-tv.web.app
- **Smoke check:**
  - `/talk.webmanifest` is served ("tada talk") and `/talk-icon.png` returns 200 (image/png).
  - A signed-out call to `answerByVoice` returns `UNAUTHENTICATED: Sign in first.`
- **Firestick:** not reinstalled. If its APK was built with `TADA_TV_URL` (the hosted app), it picks up the mic badge and voice answers on the next launch; if it bundles the web build, it needs `npm run tv:install`. I didn't check which one is on the stick.
