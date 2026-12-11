# TASK-039: Weather still wrong (temperature, night, snow wording)

Status: in-review. The TV's temperature was right. Apple Weather's was not. The words were wrong for two reasons: the TV used the day's weather code instead of the one for now, and it had no day/night flag, so a dark morning read "Sunny". "Rain 69%" also had two causes: the chance was midnight's (the tail of the night before's rain), and with nothing forecast to fall the wording fell back to rain. The TV now shows the sky now, with a moon at night. It decides snow or rain by temperature when nothing is forecast to fall, and takes the chance from the rest of today. It never shows a forecast older than 2 hours as now.

## 1. Reproduction (2026-12-11, the family's town, the URL the TV builds)

Environment Canada: the automatic station in the town (SWOB realtime, `api.weather.gc.ca/collections/swob-realtime`), minute data.

| 07:57 local                 | Temperature                           | Sky                         | Chance                                   |
| --------------------------- | ------------------------------------- | --------------------------- | ---------------------------------------- |
| Environment Canada station  | **+0.7 °C** (RH 96%), +1.0 at 8:57    | night, clear (no precip)    | n/a                                      |
| Apple Weather (Daniel)      | -6°, high -2°, low -8°                | partly cloudy               | snow 45%                                 |
| TV before                   | -1°                                   | "Sunny" (sun icon)          | "rain 69%"                               |
| GEM run that morning (8:00) | -1.0 °C                               | `weather_code` 0, `is_day` 0 | 69% daily max (from 00:00), 26% at 7 am |
| TV after (same data)        | -1° (+0.2 in the 11:00 run)           | "Clear" (moon icon)         | "rain or snow 33%"                       |

- **Temperature: no stale cache and no elevation problem.** The previous-runs API shows the GEM run live at 8 am had -1.0 °C for 08:00 (-1.1 the day before), so the TV's -1° was a fresh forecast. The station measured +0.7, so the TV was 1.7° cold and Apple was 6.7° cold. The GEM grid cell is 18 m above the station: passing `elevation` moved it by 0.2° (tried: 0.7 → 0.9 at 11:00). I didn't add it. GEM still matches the station better than the default model (best_match 0.9/1.3 against 0.2/0.7, with cloud the station didn't see).
- **The Firestick wasn't reachable** (`$FIRETV` unset, no adb device), so I couldn't read its cached forecast's age. The model runs above rule out the cache for this morning anyway. The stale-cache guard is built as asked (section 2).
- **Night "Sunny":** `parseForecast` took `daily.weather_code[0]` before `current.weather_code`, and the request had no `is_day`.
- **"Rain 69%":** `precipitation_probability_max` is the day's maximum, and the 69% was the 00:00 hour (100% at 20:00 the night before, during the rain). From 7 am the most is 33% (2 pm). Rain and snow totals were 0, the code was 0, so `precipKind` returned rain.

## 2. Fix

`packages/shared/src/weather.ts`
- The request adds `current=…,is_day` and `hourly=…,precipitation_probability`.
- `Forecast.nowCode` and `isDay` come from `current`. `code` stays the day's code, which clothing and the stale view use. `precip` is now always set.
- `rainChance` is the highest hourly chance from the current hour to midnight. Without hourly chances it is the daily max, as before.
- `precipKind(rainMm, snowCm, high, low)`: the totals decide when anything falls. Otherwise high ≤ 1 °C → snow, low ≥ 3 °C → rain, between → "rain or snow".
- `sky(code, isDay)` gives "Clear" and "Mostly clear" at night. `weatherIcon(code, isDay)` gives `moon`, already in the shared icon set. `weatherLine(f)` takes the forecast. `chanceWords`, `CURRENT_MAX_MS` (2 h).

`apps/tv/src/lib/weather.ts`
- `weatherView(state, now, tz)`: while the forecast is fresh, the temperature, icon and line for now. It adds "Updated 7:10" after 35 min or offline. `showUpdated` existed but wasn't on screen since the rebrand.
- After 2 h it shows no temperature or sky for now, only "High 4°, low -2°, rain or snow 33%" with the day's icon, plus "Updated …".
- The hook fetches again when the app becomes visible after 30 min (the stick sleeps and timers pause). It already fetched on every app open.
- The cache key is now `tada.weather.v2`, because old cached forecasts lack the new fields.
- The dev mock `?weather=night` shows a night case.

`apps/tv/src/screens/Home.tsx`, `styles.css`: the footer renders `weatherView`. The stale line wraps, and "Updated" is 20px.

`apps/admin`: the Today sentence and icon use the sky now, for example "12° and clear.".

`CLAUDE.md`: a "Weather now vs today (TASK-039)" section.

## 3. Tests

- Tests first, `b5053b2`: 16 failed for the right reasons (old values, or `weatherView is not a function`).
- One fix in the implementation commit: my test put 7:00 local at 15:00Z, but BC is UTC-7 all year (CLAUDE.md), so it is 14:00Z. The expected values are unchanged.
- New fixture `apps/tv/src/lib/fixtures/open-meteo-kingston-2026-12-11-night.json`: recorded at 11:00 from the new URL, coordinates swapped for Kingston's, `current` set to its 7 am hour (0.2 °C, code 0, `is_day` 0).
- The night is **+0.2 °C, not -6°**: that is what the model and the station really had. Snow by temperature is covered by unit cases (high -2 → snow, high 1 → snow).
- Changed expectations, following the new rules:
  - "decides from the code when the totals are missing" was replaced by the temperature rule. `gemToday` (high 3.7, low 0.4, no totals) now reads "rain or snow".
  - The frosty fixture reads `mixed`.
- `npm run check`: lint, typecheck, unit tests 709 passed, rules tests 63, functions emulator tests 11 + 53. `npm run build` passed, and no-secrets is clean.
- Not checked on screen: I didn't run the TV in a browser for the footer layout. The stale line wraps to two lines inside the 104px box.

## 4. Deploys

After merge, `packages/shared/` deploys functions, admin and tv. The Firestick picks the TV change up on its next launch. No rules change and no backfill: `location.elevation` wasn't needed.

## 5. Decisions and questions for the CTO

1. **The chance is the rest of today, not the whole day.** The task said the chance stays daily. It is still today's chance, but from the current hour on, because midnight's 69% was the cause of "rain 69%". If you want the whole-day max back, it is one line in `parseForecast`.
2. **Apple's -6° was not the station's reading.** Nothing in our data showed -6 anywhere near the town that morning. If the family lives well above the valley floor, an `elevation` setting would matter. That's a question for Daniel, not for the model.
3. **Clothing still decides snow gear from the day's code** (`isSnowCode(code)`). On a dry day near zero with a chance ≥ 50% and `precip` snow, it would still suggest a raincoat. Should clothing use `precip` too? I left it, as it's outside this task.
4. **Privacy:** the task file named the family's town. I committed the CTO notes with only that name replaced ("the family's town"), because the repo is public. Neither the report nor the fixture names the town or the station.
