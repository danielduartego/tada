# Weather

Open-Meteo model choice, now vs today, rain or snow, stale forecasts. Moved from CLAUDE.md in TASK-040.

## Weather model (TASK-025)

1. `forecastUrl` adds `models=gem_seamless` for places in Canada (`weatherModel`, a lat/lon box): Open-Meteo's default picked GFS for the family's valley town, 2–4 °C warm in the valley against Environment Canada. Elsewhere the default stays. The TV's device cache key includes the model.
2. Tests use recorded responses (a western Canadian valley town, coordinates swapped for Kingston, ON's) in `apps/tv/src/lib/fixtures/` (GEM and the old default on 2026-12-08, a below-zero 2026-12-06).
3. The home footer shows weather (icon, current temperature, "Rainy, rain 87%") and today's event; no Wear chips.

## Weather now vs today (TASK-039)

1. The footer icon and sky word come from `current.weather_code` with `current.is_day` (`Forecast.nowCode`, `isDay`): night says "Clear"/"Mostly clear" with the `moon` icon. `code` stays the day's (clothing, the stale view). High, low and chance stay daily; the chance is the highest hourly `precipitation_probability` from the current hour to midnight (midnight's is last night's).
2. `precipKind(rainMm, snowCm, high, low)`: the day's totals when anything falls, else high ≤ 1 °C snow, low ≥ 3 °C rain, between "rain or snow".
3. `weatherView` (TV): "Updated 7:10" after 35 min or offline; after `CURRENT_MAX_MS` (2 h) no temperature or sky for now, only "High 4°, low -2°, rain or snow 33%". The hook refetches when the app is visible again after 30 min; the device cache key is `tada.weather.v2`.
4. Checked against Environment Canada's SWOB observations (`api.weather.gc.ca/collections/swob-realtime`); the grid cell is 18 m above the valley station, so no `elevation` parameter.
