# TASK-007: Weather card and clothing suggestions

Status: done
Deploy: auto
Spec: docs/SPEC.md Build plan Phase 5 (weather part; the countdown is done); docs/design/DESIGN.md Screen 1 right rail and Screen 3

- Fetch Open-Meteo forecast from the TV for `family.location` (no key): current temperature, today's high and low, max precipitation probability, weather code, in °C, `timezone` = the family's effective timezone. Refresh every 30 min; cache the last result on the device so the card shows offline with "updated 7:10".
- Map weather codes to icons (sun, cloud, rain, snow) and a short condition ("Rainy and cool").
- Clothing rules in one config file (`apps/tv/src/lib/clothing.ts`), pure and tested: by the morning low and rain chance, e.g. rain ≥ 50% → raincoat and boots; below 5 °C → warm coat and hat; below 0 °C → also mittens; snow → snow boots and snow pants; hot (≥ 25 °C) → sun hat. Add any missing icons in the shared icon style.
- Age difference: the 3-year-old's row adds one extra warm item below 5 °C (hat or mittens), since little ones get cold faster. One row per kid on the home card; one combined list on Time to go, plus Shoes and Backpack.
- No location: keep "Add your city in the admin".
- CTO answers to TASK-006: keep `/yt-test` until Phase 8 polish, then remove it; keep the seed's placeholder video ids.

Done when: `npm run check && npm run build` pass with tests for the code mapping and clothing rules; screenshots of the card in rain, cold and sunny cases (using a mocked forecast) in `docs/reports/TASK-007/`; shipped per the README.
