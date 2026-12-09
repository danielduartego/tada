# TASK-024: Fire TV launcher icon and banner

Status: done
Deploy: auto
Spec: docs/design/rebrand/Brand.dc.html (the sun mark, wordmark, colours); Daniel's report 2026-12-07: the Fire TV apps menu shows an unrelated icon for TaDa

TASK-011 was meant to replace the launcher icon and banner, but the Fire TV menu still shows something unrelated.

## 1. Find out why first

- `adb connect $FIRETV`, then screenshot the Fire TV home and the Apps row (`adb exec-out screencap -p`), and save them to `docs/reports/TASK-024/before-*.png`.
- Check what the installed APK actually declares (`aapt dump badging` on the built APK, the manifest's `android:icon`, `android:roundIcon` and `android:banner`, the `mipmap-*` and `drawable-*` folders, any leftover Capacitor default assets, and whether the installed package is the latest build).
- Check which image Fire OS uses for sideloaded apps in the app grid and on the home row, and the sizes it expects. Note the findings in the report.

## 2. Design the assets (tada brand)

- **App icon:** the sun mark (from Brand.dc.html) on Sun `#FFB627`, Ink details, as an Android adaptive icon (foreground with safe padding, solid Sun background) plus legacy PNGs for every density, and a 512×512 PNG.
- **TV banner** (320×180, plus higher-density versions as Fire OS expects): Paper `#F4ECDD` or Sun background, the sun mark left and the **tada** wordmark in Bricolage Grotesque 800 (outlined to paths, not live text), Ink. Readable at small size from the couch.
- Splash screen: the same mark centred on Paper.
- Keep the source SVGs in `apps/tv/brand/` and a script that exports every PNG size from them, so it's repeatable.
- Show the icon and banner as a single preview image (all sizes side by side) in the report before installing.

## 3. Ship

- Rebuild and install: `TADA_TV_URL=https://mytada-tv.web.app npm run tv:install`. If the old icon is cached, uninstall first (`adb uninstall com.danielduartego.tada`) and reinstall; note that this needs re-pairing the TV, and do it only if the icon doesn't update otherwise (tell Daniel in the report).
- Screenshot the Fire TV home and Apps row after: `docs/reports/TASK-024/after-*.png`.
- Use the same mark for the admin's PWA icons (192, 512, maskable) if they differ.

Done when: the Fire TV menu shows the tada icon and banner (after screenshots), `npm run check && npm run build` pass, shipped per the README.
