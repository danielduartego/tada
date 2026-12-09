# TASK-010: v1 polish

Status: done
Deploy: auto
Spec: docs/SPEC.md Build plan Phase 8, "Risks"; docs/STATUS.md open items

1. **Confirm TASK-009 content:** if `content/development/ages/3y` exists in production, mark TASK-009 `done` in its file and note it; if not, leave it blocked and mention it in the report.
2. **Clothing card (CTO answer):** keep the words. When both kids have the same items, show one shared row ("Both: …") instead of two.
3. **Growing Up audio:** stays parent-read for v1.
4. **App Check:** reCAPTCHA Enterprise for admin and the hosted TV, Play Integrity is not available on Fire TV, so for the TV use reCAPTCHA in the WebView or a debug-token flow, whichever works on the stick; enforce on the callables `createPairingCode`, `tvSession`, `claimPairingCode`. If enforcement can't work on the Firestick, keep monitoring mode only and explain why in the report. List any console steps Daniel must do.
5. **Remove `/yt-test`** and its route.
6. **Custom task audio:** admin Routine page can record a clip with the phone mic (MediaRecorder) or upload one (≤ 10 s, ≤ 1 MB, audio types only); save to Storage at `families/{fid}/audio/{taskId}`; set `audioUrl`. Family-scoped Storage rules with tests (parents write, TVs read). TV plays `audioUrl` first, then the built-in clip.
7. **Resilience:** offline banner on the TV when Firestore is disconnected for over 30 s; burn-in guard (shift the layout by a few pixels every 5 minutes, dim to 60% outside the morning window when idle for 10 minutes).
8. **Cleanup:** update CLAUDE.md and `docs/SPEC.md` "v1" lists to match what shipped; mark v1 in `docs/STATUS.md`.

Done when: `npm run check && npm run build` pass with new tests (Storage rules, shared clothing row, burn-in timer); shipped per the README; Fire TV reinstalled if `adb connect` works.
