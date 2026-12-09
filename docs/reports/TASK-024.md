# TASK-024: Fire TV launcher icon and banner

Status: done. The Fire TV apps grid now shows the tada sun. The old icon came from the Amazon Appstore's cache, not from our APK. **Daniel: the TV needs pairing again**, and tada needs moving back to the home row (steps at the end).

## 1. Why the menu showed the wrong icon

Before (`before-home.png` (not published), `before-apps.png` (not published)): tada appeared as a blue "X" on a white grid, which is **Capacitor's default app icon**. The stick runs Fire OS 7.7.1.8 (AFTSS).

What I checked:
- **The installed APK was right.** I pulled `base.apk` from the stick and ran `aapt dump badging`: `icon='res/BW.xml'`, an adaptive icon with the tada mark PNG on Sun `#FFB627`, and `banner='res/OA.png'`, the 320×180 tada banner. A contact sheet of every image in the APK showed no Capacitor "X" anywhere.
- **The project resources were right.** `mipmap-*` held tada icons at every density, and the anydpi-v26 adaptive XML pointed at them. Two Android Studio placeholder drawables were still around but referenced by nothing (`drawable-v24/ic_launcher_foreground.xml`, the teal grid `drawable/ic_launcher_background.xml`); I removed them.
- **Every APK had `versionCode 1`.** The first install was on Nov 10 (TASK-002, when tada still had Capacitor's default icon); later installs only updated it with `install -r`.
- **Fire OS's app grid is built by the Amazon Appstore**: `AmazonAppstore.Library/LibraryContentProvider`, "sideloadedApps=3". It caches each sideloaded app's icon. That cache survived:
  - a higher versionCode;
  - an `uninstall -k`;
  - even a full uninstall and reinstall;
  - a plain-PNG icon instead of the adaptive one.
- **`pm trim-caches` cleared it.** That command empties every app's *cache* folder; it doesn't touch app data or settings. Straight after it, the grid showed the tada icon, with the adaptive icon too.
- **Which image Fire OS uses:** for sideloaded apps, the grid and the home row show the app **icon** centred on a grey card, never the `android:banner`. Black Pearl and IPTV Smarters look the same. Store apps get full-width artwork from Amazon's catalogue, which a sideloaded app can't have. The banner is still declared, and Android TV launchers use it.

## 2. The assets

- **Sources in `apps/tv/brand/`:**
  - `icon.svg` (the Sun tile, mark at 72%), `icon-round.svg`;
  - `icon-foreground.svg` (adaptive foreground, 108dp canvas, mark inside the 66dp safe zone, on a solid Sun background colour);
  - `icon-maskable.svg` (full-bleed Sun, mark inside the 80% safe circle, for PWAs);
  - `banner.svg` (Paper; the mark on the left, the **tada** wordmark on the right in Ink, its baseline on the mark's horizon bar);
  - `mark.svg` (splash screens).
- **The wordmark is outlined to paths** by `brand/outline-wordmark.py`, using fontTools on the bundled Bricolage Grotesque, pinned to weight 800 and opsz 96, with -0.05em tracking and the font's own kerning. The result is `brand/wordmark.svg`; no device needs the font.
- **One script exports every PNG:** `npx tsx apps/tv/scripts/make-icons.ts` writes the SVG sources from the shared mark, then renders with headless Chrome:
  - launcher icons and round icons for mdpi to xxxhdpi;
  - adaptive foregrounds;
  - the banner at xhdpi 320×180, xxhdpi 480×270 and xxxhdpi 640×360;
  - the splash screens (mark centred on Paper);
  - `brand/icon-512.png`;
  - the admin's PWA icons (`talk-icon.png` 192, `talk-icon-512.png`, `talk-icon-maskable.png`, now listed in `talk.webmanifest` with `purpose: maskable`);
  - `brand/preview.png`.
- **Version code:** `build.gradle` sets `versionCode` (and `versionName 1.0.N`) to the git commit count, so every APK is newer than the last. This one is 76.

Preview of every size (`preview.png`, also `apps/tv/brand/preview.png`):

![preview](TASK-024/preview.png)

## 3. Ship

1. `TADA_TV_URL=https://mytada-tv.web.app npm run tv:install` installed version 76. The grid still showed the cached X.
2. I tried, in order:
   1. restarting the launcher: Fire OS refuses ("protected package");
   2. `uninstall -k` and reinstall, which keeps the TV's data;
   3. `adb backup` of the app's data, to keep the pairing: Fire OS dropped it without showing the confirmation;
   4. **a full uninstall and reinstall**, as the task allows. That cleared the TV's saved device identity, so **the TV must be paired again**.

   The icon was still cached after all four.
3. `pm trim-caches` refreshed it: `after-apps.png` (not published) shows the tada sun. I also checked a build without the adaptive XML; both work, and the adaptive icon is what ships.
4. After screenshots:
   - `after-apps.png` (not published): the grid with the tada icon;
   - `after-home.png` (not published): the home row; tada is no longer pinned there after the uninstall;
   - `after-app-pairing.png` (not published): tada opens on its pairing screen.

Files: `apps/tv/brand/*`, `apps/tv/scripts/make-icons.ts`, `apps/tv/android/app/build.gradle`, `apps/tv/android/app/src/main/res/` (icons, banners, splash; two placeholders removed), `apps/admin/public/talk-icon*.png`, `talk.webmanifest`, CLAUDE.md (Fire TV packaging: icons and the cache).

## Tests and build

`npm run check && npm run build` pass: 572 unit, 60 rules, 11 Storage and 53 functions tests, and bundles clean. This task has no logic to unit-test: assets, a build setting and the export script. The checks were done on the stick.

## For Daniel

1. **Pair the TV again:** open tada on the TV. It shows a code; enter it in the admin (Settings › TVs › Add a TV). Then remove the old "Living room" TV from that list; it's the identity that was erased.
2. **Put tada back on the home row:** Apps (the grid icon) › highlight tada › ☰ (menu) › Move to front.
3. If a future reinstall ever shows the old icon again: `adb shell pm trim-caches 999G` (safe: caches only).

## Questions for the CTO

None.

## Shipped (2026-12-07)

- **Pushed:** 94ea7db to `main` (code in 40b3c6f).
- **Deploy (auto):** `apps/admin/` and `apps/tv/` changed; no rules, functions or shared code did.
  - `npm run deploy:admin` (572 unit tests, build): https://mytada-admin.web.app, release complete. `talk.webmanifest` now lists the 192, 512 and maskable icons, and `/talk-icon-maskable.png` returns 200.
  - `npm run deploy:tv` (572 unit tests, build): https://mytada-tv.web.app, release complete.
- **Firestick:** APK 1.0.76 (`TADA_TV_URL=https://mytada-tv.web.app`), freshly installed. It shows the tada icon and waits on its pairing screen.
- **TaskTracker:** `npm run tracker:sync` ran after this report's last commit.
