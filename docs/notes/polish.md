# Polish (TASK-010, v1)

Task voice clips, Storage rules, App Check, clothing, resilience. Moved from CLAUDE.md in TASK-040.

1. **Task voice:** admin Routine records (MediaRecorder, ≤ 10 s) or uploads (audio/*, ≤ 1 MB, ≤ 10 s) a clip to Storage `taskAudioPath(fid, taskId)` = `families/{fid}/audio/{taskId}` and sets `audioUrl` (rules: a Storage download URL). The TV plays it with an `<audio>` element (no CORS needed), falling back to the built-in clip.
2. **Storage rules** use cross-service lookups: parent = `members/{uid}` exists; TV = `devices/{deviceId}.familyId == fid`. The Storage tests load the Firestore rules too.
3. **App Check:** `apps/*/src/lib/appCheck.ts` starts reCAPTCHA Enterprise only when `VITE_RECAPTCHA_ENTERPRISE_KEY` is set (never on emulators). `createPairingCode`, `tvSession`, `claimPairingCode` use `enforceAppCheck: APPCHECK_ENFORCE` (param in `functions/.env.mytada`, copied to dist by build.mjs; false = monitoring, each call logs `appcheck` valid/missing).
4. **Clothing:** `wearRows` merges identical lists ("Both"). Time to go lists everyone's items and the admin Today line says them; the home footer has no clothing chips since TASK-025.
5. **Resilience:** offline banner after 30 s of cache-only snapshots or `navigator.onLine` false; the home stage shifts ≤ 4 px every 5 min; it dims to 60% after 10 idle minutes outside the morning window (never while cartoons play).
