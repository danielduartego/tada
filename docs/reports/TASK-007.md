# TASK-007 report: Weather card and clothing suggestions

Status: done

## What changed

**Weather** (`apps/tv/src/lib/weather.ts`)
- The TV fetches the Open-Meteo forecast for `family.location` (no key) in °C, with `timezone` set to the family's effective time zone and `forecast_days=1`.
  - It reads: current temperature and weather code, today's high, low, max precipitation probability and weather code, and hourly temperatures.
- **The morning low is the lowest temperature from 6 to 9 am** (from the hourly data, falling back to the daily low). The clothing rules use it, because the daily low is usually the middle of the night.
- **Icons:** WMO code → `sun` (0–1), `cloud` (2–3, fog), `rain` (drizzle, rain, showers, storms) or `snow` (71–77, 85–86).
- **Condition text:** the sky from the day's code and the feel from today's high, e.g. "Rainy and cool", "Sunny and mild", "Snowy and freezing".
- **Refresh and cache:**
  - It refreshes every 30 min.
  - The last forecast is kept on the device (Capacitor Preferences or localStorage) for the same place and day, so it shows at once on start and while offline.
  - When the last fetch failed, or the data is over 35 min old, the card adds "Updated 7:10".
  - A cached forecast from another day isn't shown.
- **Dev only:** `?weather=rain|cold|sunny|snow|hot` swaps in a fixed forecast, like `?now=`. Production builds strip it.

**Clothing** (`apps/tv/src/lib/clothing.ts`, one config file)
- `RULES` holds the thresholds and `ITEMS` the icon and label of each item.
- The rules:
  - **Rain ≥ 50%:** raincoat and boots.
  - **Morning low < 5 °C:** warm coat and hat. **Below 0 °C:** also mittens.
  - **Snow code:** snow boots and snow pants, and no rain gear, since the precipitation chance on a snowy day is snow.
  - **High ≥ 25 °C:** sun hat.
- **Kids under 4 get one extra warm item below 5 °C:** mittens, or an "Extra layer" when mittens are already on (below 0 °C). A kid with no birthday counts as big.
- Items always list in one fixed order, and `combinedClothing` merges the kids without repeats.

**Screens**
- **Home weather card:** the icon box, the temperature at 72, the condition, and "High · Low · Rain %". Then "WHAT TO WEAR" with one row per kid: a kid-colour dot and compact chips with icons in the kid's colour. A dry, mild day says "Nothing extra today".
  - No location: "Add your city in the admin" (unchanged).
  - Waiting for the first forecast: "Getting the weather…".
  - Offline with no cache: "Can't get the weather right now".
  - On a snowy day each kid has 5–6 chips, so the Today card now shrinks to make room instead of running off the screen.
- **Time to go:** Shoes and Backpack, then everyone's clothing in one list.

**Icons** (`packages/shared/src/icons.ts`, same 24×24 stroke style): `coat`, `mittens`, `snowpants`, `sunhat` and `layer`. `sun`, `cloud`, `snow` and `thermometer` were already in the set.

## Tests and build

- `npm run check && npm run build` pass: 161 unit (+22), 31 Firestore rules, 1 Storage, 18 functions emulator.
- New unit tests:
  - **weather:** the request URL, parsing a real Open-Meteo response for the family's town (the morning low uses 6–9 am only), the fallbacks, rejecting incomplete responses, every code group → icon, the condition wording, degree rounding, and when "Updated" shows.
  - **clothing:** each rule at its edge, rain plus cold, snow (no rain gear), the under-4 extra item (mittens, or a layer below 0 °C, nothing when not cold), age 4 and a missing birthday count as big, the combined list, and that every item's icon exists in the shared set.
- **Browser run** (emulators, headless Chrome, 1920×1080, seeded family in Vancouver with Theo 3 and Ava 5):
  - **Rain:** 9°, "Rainy and cool". Both kids get Raincoat and Boots.
  - **Cold:** −2°, "Cloudy and cold". Theo gets Warm coat, Hat, Mittens and Extra layer; Ava gets Warm coat, Hat and Mittens.
  - **Sunny:** 18°, "Sunny and mild". "Nothing extra today" for both.
  - **Snow:** −3°, "Snowy and freezing". Coat, snow pants, snow boots, hat and mittens (plus a layer for Theo). It fits the rail.
  - **Live Open-Meteo, no mock:** Vancouver 14°, "Rainy and cool", 77% rain.
  - **Time to go** on the cold day: Shoes, Backpack, Warm coat, Hat, Mittens, Extra layer.
  - **Offline** (Open-Meteo blocked) after one good fetch: the cached forecast shows with "Updated 10:24". With the cache cleared too, it shows "Can't get the weather right now".
  - The run found one bug, now fixed: if the cache was read after the failed fetch, it cleared the offline flag, so "Updated" didn't show.

## Screenshots (`docs/reports/TASK-007/`)

- [Rain](TASK-007/w-rain.png)
- [Cold](TASK-007/w-cold.png)
- [Sunny](TASK-007/w-sunny.png)
- [Snow](TASK-007/w-snow.png)
- [Live forecast](TASK-007/w-live.png)
- [Time to go, cold day](TASK-007/w-timetogo.png)
- [Offline, cached](TASK-007/w-offline.png)

## Decisions

- **No rain gear on snowy days.** Open-Meteo's precipitation probability includes snow, so a 70% snow day would otherwise list a raincoat as well.
- **The big icon and the condition follow the day's code**, not the current one, so "Rainy" at 7 am means rain is expected today. The temperature shown is the current one.
- **The little-kid age cut-off is "under 4"** (`RULES.littleAge`), so it follows the kid's birthday, not a fixed name.
- **`/yt-test` and the seed's placeholder video ids stay**, as the CTO answered.

## Questions for the CTO

1. Should the clothing rules use the morning low (6–9 am, as now) or the whole day's low? The spec says "morning low", and the daily low is often hours before the kids leave.
2. Should "Extra layer" for the little one below 0 °C be something more specific, such as a scarf or neck warmer?

## Blocked

Nothing.

## Shipped

- Pushed to `main`: `a262405` (TASK-007) and `5b261e2` (report).
- Deployed on 2026-11-11 (Deploy: auto). `apps/tv` and `packages/shared` (icons) changed, so I deployed everything that imports shared. Each script passed its own tests and build first:
  - `deploy:tv`: https://mytada-tv.web.app (weather card, clothing, Time to go list)
  - `deploy:admin`: https://mytada-admin.web.app (same shared icon set; no visible change)
  - `deploy:functions` (northamerica-northeast1): `createPairingCode`, `claimPairingCode`, `tvSession`, `unlinkDevice`, `createFamily`. Their behaviour is unchanged; they were redeployed only because shared changed.
  - No rules changed, so there was no rules deploy.
- **Fire TV:** restarted the app on the stick (it loads the hosted TV app, so no new APK was needed). The live card shows the family's town: 11°, "Cloudy and cool", High 15° · Low 7° · Rain 31%, and "Nothing extra today" for Mila and Noor (screenshot not published: real family data).
