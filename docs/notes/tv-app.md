# TV app and Fire TV

D-pad conventions, packaging, icons, installing on the Firestick. Moved from CLAUDE.md in TASK-040.

## TV app conventions (D-pad)

- The approach is ported from the Black Pearl IPTV app (`~/Development/REA/IPTV/black-pearl/src/tv.js`). Arrow keys are captured. The next target is the focusable with the lowest `main-axis gap + 2 × cross-axis offset`, with 2px overlap tolerance.
- Everything reachable with the remote is a `<Focusable>` (a `<button data-focus>`). Mark the element a screen should open on with `isDefault` (`data-focus-default`). If focus is ever lost, it returns there. Later phases point this at the first undone task.
- OK/Enter is the native button click. Back is `Escape` in the browser and the remote Back button (`@capacitor/app` `backButton`) on Fire TV. Unhandled Back at the root exits the app.
- Design for 10-foot viewing: tiles at least 200px, large type, high-contrast focus ring (`.focusable:focus-visible`, `.firetv .focusable:focus`).
- Test with arrow keys in a desktop browser at 1920×1080 first, then on the Firestick.

## Fire TV packaging

- `index.html` has `<meta name="viewport" content="width=1920">`. `MainActivity` turns on wide viewport and overview mode with initial scale 0, so the WebView scales the 1920 layout to the TV. It also sets `FLAG_KEEP_SCREEN_ON` (the spec's screensaver risk) and allows media autoplay (YouTube).
- `AndroidManifest.xml` adds the `LEANBACK_LAUNCHER` category and `android:banner`, and marks touchscreen and leanback `required=false`. The banner is a placeholder until Phase 8.
- By default the APK bundles `apps/tv/dist`. Set `TADA_TV_URL=<hosted tv url>` when running `tv:apk` to load the hosted app instead, so most updates ship with a Hosting deploy and no new APK. For live dev on the stick, use `TADA_TV_URL=http://<mac-ip>:5173`.
- **Icons (TASK-024):** sources in `apps/tv/brand/` (SVGs written by `apps/tv/scripts/make-icons.ts` from the shared mark and `wordmark.svg`, the wordmark outlined by `brand/outline-wordmark.py`); `npx tsx apps/tv/scripts/make-icons.ts` renders every PNG (launcher, adaptive foreground, banners xhdpi–xxxhdpi, splash, admin PWA icons, `brand/preview.png`). Fire OS shows a sideloaded app's **icon** (on a grey card), not its banner, and the Amazon Appstore caches that icon (keyed by package; it survives updates and even uninstalls). `adb shell pm trim-caches 999G` (caches only) refreshes it; `build.gradle` also sets `versionCode` to the git commit count so each APK is newer.
- **Daniel's Firestick runs the hosted build** (every install since TASK-002 used `TADA_TV_URL=https://mytada-tv.web.app`). A `deploy:tv` reaches it on the next app launch; reinstall the APK only when native Android code, plugins, icons or the Capacitor config change. Always install with `TADA_TV_URL=https://mytada-tv.web.app npm run tv:install`.
- Release signing reads `~/.tada/signing.properties` (storeFile, storePassword, keyAlias, keyPassword) and falls back to the debug key. Never commit keystores.
- Requires JDK 21 and the Android SDK at `~/Library/Android/sdk`. The Fire TV needs ADB debugging enabled (Settings → My Fire TV → Developer Options).
