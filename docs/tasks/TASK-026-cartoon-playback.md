# TASK-026: Cartoons stall and stop while loading

Status: done
Deploy: auto
Spec: Daniel's report 2026-12-08: cartoons sometimes have trouble loading and keep stopping; TASK-006 player, TASK-017 random playlist

## 1. Reproduce and find the cause (on the Firestick)

- `adb connect $FIRETV`; play cartoons for at least 15 minutes across several videos and video changes. Capture the WebView console (`chrome://inspect` or `adb logcat` for chromium/console lines) and the player's state changes (`onStateChange`: buffering, paused, ended, unstarted) with timestamps, plus `onError` codes.
- Check each likely cause and note the evidence in the report:
  - our own code pausing it: the minutes timer, the Firestore listener re-rendering and remounting the player, focus or key handling sending pause, the 30 s `minutesWatched` write, Time to go or burn-in/dimming timers;
  - a video in the list that can't be embedded or is region-blocked (errors 101/150/100), so the player stops instead of skipping;
  - buffering on the stick's Wi-Fi (quality too high for the connection);
  - the WebView or memory: the stick suspending the page, or the iframe being recreated.
- Test with the real family playlist.

## 2. Fix

- Fix the root cause first. Then harden the player:
  - never remount the iframe for unrelated state changes; keep one player instance for the whole session;
  - on an embed error, skip to the next video automatically and mark that video "can't play on TV" in Firestore (admin shows a small warning on it);
  - on buffering longer than 10 s, try `playVideo()` again, then reload the current video at the same time, then skip;
  - set a sensible quality for the stick (e.g. `setPlaybackQuality('large')` or the closest the API allows) if buffering is the cause;
  - count watched minutes only while actually playing (already the rule; verify it).
- Admin Cartoons: a "Check videos" button that tests each video's embeddability (oEmbed and IFrame error) and flags broken ones.

## Also (CTO answer to TASK-025)

- Weather wording: when the condition is snow, show "snow 70%" instead of "rain 70%" (TV footer, Time to go, admin Today). Mixed rain and snow: "rain or snow 70%". Test.

## Done when

- `npm run check && npm run build` pass; tests for the stall recovery state machine, error skipping and no-remount.
- A 20-minute run on the Firestick with no stops (or every stop recovered within 15 s), with the log summary in the report.
- Shipped per the README.
