# TASK-021: Answer by voice: the phone talk button

Status: done
Deploy: auto
Spec: Daniel's decisions 2026-12-06/07 (docs/STATUS.md); Brand.dc.html; TASK-020

The Fire TV remote's mic goes to Alexa and apps can't use it, so the phone is the microphone. Mila or an adult holds the phone; the kid whose turn it is speaks.

## Phone: its own page with one button

- New admin page **Talk** (route `/talk`), reachable from Today and from a "Talk" button that appears while a game is running. Add it to the home screen as a shortcut (PWA manifest name "tada talk").
- The page is just one big circular button in the centre (about 240px, Sun on Ink, mic icon), on Paper. Above it, small: whose turn and the question ("Mila: which one is the number 5?"), live from Firestore. Nothing else on the page.
- **Press and hold to talk, release to send.** While held: the button grows a little, shows a pulsing ring and "Listening…", and recording runs (MediaRecorder). On release: "Sending…", then the result ("Heard: five ✓" or "Didn't catch that"). Slide off the button to cancel. Recordings under 0.3 s are ignored; a 10 s cap stops and sends.
- Works with touch on iPhone Safari and Android Chrome; ask for mic permission once with a friendly explanation. Vibrate lightly on press if supported.
- When no game is running, the button is disabled with "Start Team Quest on the TV".

## Server

- Callable `answerByVoice` (parent only): receives the audio, sends it to ElevenLabs Speech to Text (same `ELEVENLABS_API_KEY` secret), and matches the transcript to the current question's options. Matching: normalise ("five" = "5", "purple" = "the purple one", plurals, filler words), small vocabulary per question, fuzzy match, pick the option only if one clearly wins.
- Writes the result to the running game (a `voiceAnswer` field the TV listens to: option id or `notUnderstood`, transcript, time). The TV treats a matched answer exactly like the remote pressing that option.
- Audio is never stored: process in memory and discard. Don't log transcripts beyond the current game doc; clear them when the round ends. Add a line in Family settings: "Voice answers are turned into text and deleted right away."

## TV

- During a turn, a small mic badge shows "Answer on the phone or with the remote". Both inputs work; the first one wins.
- Not understood: the host says "Can you say it again?" (TASK-020 line). After 2 misses: "Pick it with the remote" and focus the middle option.

## Before starting (CTO, 2026-12-07)

- TASK-020 was blocked only because the `ELEVENLABS_API_KEY` secret didn't exist. Daniel creates it (the real key, or the word `placeholder` until he has one). Check it exists with `firebase functions:secrets:access ELEVENLABS_API_KEY --project mytada >/dev/null`; if it doesn't, stop and mark this task blocked.
- Treat a missing, empty or `placeholder` key as "not set up": callables return the friendly error, nothing calls ElevenLabs.
- First ship TASK-020's pending deploys (functions, admin, TV), add the result to `docs/reports/TASK-020.md`, and set TASK-020 to `done` (live voice test still pending the real key and voice ID).

## Done when

- `npm run check && npm run build` pass; tests for answer matching (numbers as words and digits, colours, shapes, letters, near misses, two options mentioned), the hold/release/cancel state machine, and rules (only parents of the family write `voiceAnswer`; TVs read it).
- Browser run: phone page at 390×844 next to the TV, answer with a recorded sample (mocked STT if the key isn't set yet).
- Screenshots of the Talk page (idle, listening, sending, heard, not understood, no game) in `docs/reports/TASK-021/`.
- Shipped per the README. List what Daniel must test once the key is in.
