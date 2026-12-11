# TASK-039: Weather still wrong (temperature, night, snow wording)

Status: in-progress
Deploy: auto
Spec: Daniel's report 2026-12-11 07:57 (BC): Apple Weather for the family's town showed -6°, partly cloudy, high -2°, low -8°, snow 45%, sunrise 8:35. The TV showed -1°, "Sunny, rain 69%".

CTO read of `packages/shared/src/weather.ts` (verify each, then fix at the root):
- The condition uses **today's daily `weather_code`** first (`first(d.weather_code) ?? current.weather_code`), so "now" shows the day's summary code, and there's no `is_day`, so night shows "Sunny".
- `precipKind` defaults to **rain** whenever the snow and rain totals are 0 and the code isn't a precipitation code, even at -6 °C.
- The temperature is 5° off. Possible causes: a stale cache on the TV (last good forecast from the day before), the GEM grid cell's elevation versus the valley floor, or the model itself.

Steps:
1. **Reproduce**: call the exact `forecastUrl` for the family's location now, and log `current.time`, `temperature_2m`, `weather_code`, `elevation` and the timezone. Also read the TV's cached forecast age on the Firestick (adb + the WebView console). Compare with Environment Canada's station in the town. Name the real cause in the report.
2. **Temperature**: fix the cause. If it's the grid elevation, add `elevation` to the request: store `location.elevation` (from the geocoding result, which returns it) and pass it so Open-Meteo downscales to the valley. Backfill the family's location. If it's the cache, refresh on app open and never show a forecast older than 2 hours as current: show "updated 7:10" or hide it.
3. **Now vs today**: the big icon and word come from `current.weather_code` with `current.is_day` (add `is_day` to `current`). Night: "Clear" with a moon, and night variants for partly cloudy. Today's high, low and chance stay daily.
4. **Snow vs rain**: decide from today's totals when present; otherwise by temperature (today's max ≤ 1 °C → snow, min ≥ 3 °C → rain, between → "rain or snow"). Words: "snow 45%", "rain 45%", "rain or snow 45%".
5. **Tests**: a recorded response (coordinates swapped, as in the other fixtures) for a winter night (-6°, snow chance, `is_day` 0), and the stale-cache case.

Done when: `npm run check && npm run build` pass; the report shows the before and after readings next to Environment Canada's; opened as a PR. The TV picks it up on its next launch.
