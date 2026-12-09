# TASK-025: Weather: check the temperature, remove clothing chips on TV home

Status: done. The temperature was wrong because of the forecast model, not our code. Open-Meteo's default model for the family's town read 2–4 °C warm in the valley. The TV and the admin now ask for Environment Canada's model (GEM) and match Environment Canada. The home footer no longer shows clothing chips.

## 1. What was wrong with the temperature

**The family's place is right.** Production `families/{fid}` has the town's `location` and `timezone` `America/Vancouver`. It isn't the seed's Vancouver.

**Three readings, 2026-12-08 at 10:00 (UTC-7):**

| Source                                          | Now    | High   | Low    |
| ----------------------------------------------- | ------ | ------ | ------ |
| Environment Canada, local station              | 3.0 °C | +3     | +1     |
| **Before:** Open-Meteo default (`best_match`)   | 3.9 °C | 7.2 °C | 1.2 °C |
| **After:** Open-Meteo `gem_seamless`            | 2.7 °C | 3.7 °C | 0.4 °C |

The TV shows the current temperature rounded, so it was 4° and is now 3°. The high was 4 °C too warm.

**Yesterday, against what was measured.** Environment Canada recorded a high of 2.7 and a low of 0.9 on 2026-12-07.
- Default model: 4.8 / 0.3.
- GEM: 3.6 / 0.8.
- The previous week shows the same pattern: the default model was 1.5–4 °C warmer than GEM most days.

**Cause.** In western Canada, Open-Meteo's `best_match` is NOAA's GFS: its numbers for the town were identical to `gfs_seamless`. GFS is a coarse global model, and the town sits in a narrow valley beside the lake, so the model's terrain doesn't match the town. Canada's HRDPS (2.5 km), part of `gem_seamless`, resolves the valley. It is the same model family Environment Canada forecasts with.

**What I checked and found correct:**
- **Units:** `temperature_unit=celsius`.
- **The big number** is `current.temperature_2m`, not the high or the morning low.
- **Time zone:** the effective zone is sent; Open-Meteo answers with UTC-7.
- **"Now" and the morning low:** they use the local hourly times, 6 to 9 am.
- **Rounding:** `Math.round`, and -0.4 shows "0°", not "-0°".
- **The device cache:**
  - it is used only for the same place and day;
  - every successful fetch replaces it;
  - after an error it retries every 30 min and shows "Updated 7:10".
- **The same numbers everywhere:** the TV, the admin Today line and Time to go all use the same `forecastUrl` and `parseForecast`. Time to go shows clothing only, no number.

## 2. The fix

- `@tada/shared` `weather.ts`:
  - **`weatherModel(loc)`** returns `gem_seamless` for places inside a Canada box (lat 41.6–83.2, lon -141.1 to -52.5), and null elsewhere, which keeps Open-Meteo's default.
  - `forecastUrl` adds `models=gem_seamless` when it applies. GEM provides every field we read: current temperature, weather code, hourly temperatures, high, low and rain chance.
- The TV's device cache key now includes the model, so a cached forecast from the old model isn't shown first.
- **Recorded responses** for the tests, in `apps/tv/src/lib/fixtures/`:
  - the town on 2026-12-08 with GEM;
  - the town on 2026-12-08 with the old default;
  - a below-zero day, 2026-12-06 with GEM: high 3.0, low -3.0, morning low -3.0, the 7 am "now" at -2.4.

## 3. Home footer without clothing chips

- The "Wear" label and chips are gone from the TV home footer. The weather (icon, temperature, "Rainy, rain 100%") and today's event remain. The event slot gets the room: it is 950 px wide; with two chips it had about 550.
- Clothing stays on Time to go ("Before the door") and in the admin Today sentence. Both use the corrected forecast.
- The `Chip` component and the `.wear-bit` and `.chip` styles had no other users, so I removed them.

**Layout check (same method as TASK-019).** I measured every footer text at 1920×1080: a text is cut when `scrollWidth > clientWidth`.

| Weather             | Event                                   | Cut                     |
| ------------------- | --------------------------------------- | ----------------------- |
| live town, 3°        | none ("Free day")                       | nothing                 |
| live town, 3°        | a 61-character title                    | only that title, at 950 px |
| `?weather=snow`, -3° | the same title                         | only that title         |
| `?weather=cold`, -2° | the same title                         | only that title         |

The admin Today page showed "3° and rainy. Warm coat, raincoat, boots, hat and mittens for Theo…", the same 3° as the TV. There were no console errors.

Screenshots in `docs/reports/TASK-025/`:
- `footer-live-kingston.png` (not published)
- `footer-long-event.png` (not published)
- `footer-snow.png` (not published)
- `admin-today.png`

## Tests and build

`npm run check && npm run build` pass:

| Suite                        | Tests | New                                                                                                                                 |
| ---------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Unit                         | 575   | 3: which model for which place, and the URL; the town's GEM vs the old default (recorded); a below-zero day (negatives, the 6–9 am low, winter clothes for ages 5 and 3) |
| Firestore rules              | 60    | none                                                                                                                                |
| Storage rules                | 11    | none                                                                                                                                |
| Functions (on the emulators) | 53    | none                                                                                                                                |

`no-secrets` is clean.

## Questions for the CTO

1. On a snowy day the footer reads "Snowy, rain 70%". It's Open-Meteo's precipitation chance, so "snow 70%" would read better. I didn't change it, because it's outside this task. Should a later task change it?

## Shipped (2026-12-08)

- **Pushed:** 2239c85 to `main` (code in 7cd80d6).
- **Deploy (auto):** `apps/tv/` and `packages/shared/` changed.
  - The shared change (`weather.ts`) is imported only by the TV and the admin; the functions bundle contains none of it (no `open-meteo` in `functions/dist/index.js`).
  - No rules changed, so I deployed no rules and no functions.
  - `npm run deploy:admin` (575 unit tests, build): https://mytada-admin.web.app, release complete.
  - `npm run deploy:tv` (575 unit tests, build): https://mytada-tv.web.app, release complete.
  - Both live bundles ask Open-Meteo for `gem_seamless`.
- **Firestick:** it runs the hosted build, so it gets the change the next time tada starts. No APK is needed.
- **TaskTracker:** `npm run tracker:sync` ran after this report's last commit.
