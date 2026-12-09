# TASK-025: Weather: check the temperature, remove clothing chips on TV home

Status: done
Deploy: auto
Spec: Daniel's report 2026-12-07: "something is wrong with the temperature"; TASK-007 weather code

## 1. Find out what's wrong with the temperature

Reproduce against production first, then fix the cause.
- Read the family doc in production (`location`, `timezone`) and confirm lat/lon really are the family's town, not the seed's Vancouver or a geocoding mix-up.
- Call Open-Meteo directly with the exact URL the TV builds and compare the current temperature, high and low with an independent source (Environment Canada's local forecast or Open-Meteo's own website for those coordinates). Note all three numbers in the report.
- Check, in this order: units (°C, `temperature_unit`), which value the big number shows (current vs daily max vs morning low), the `timezone` parameter (BC is permanent UTC-7; use the effective zone), the hour index used for "now" and the "morning low" window, rounding, and stale cache (the last good forecast cached on the device: its age, and whether it's ever refreshed after an error).
- Also compare the TV, the admin Today line and the Time to go screen: they must show the same numbers.
- Fix the root cause; add tests with a recorded Open-Meteo response for the family's town (including a winter day around 0 °C and negative values).

## 2. Remove the clothing chips from the TV home

- On the home footer, remove the "Wear" label and clothing chips next to the weather. Keep the weather icon, temperature and condition; give the freed space to today's event.
- Keep clothing on the Time to go screen ("Before the door") and the admin Today line unless they turn out to use the wrong temperature; fix them with the same data.
- Update tests and the TASK-019 footer layout checks.

Done when: `npm run check && npm run build` pass; the report states the cause found and the three temperature readings before and after; screenshot of the new footer in `docs/reports/TASK-025/`; shipped per the README.
