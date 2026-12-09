# TASK-003: Apply the approved TV design, plus cartoon and time-to-go screens

Status: done
Deploy: auto
Spec: docs/design/DESIGN.md (all of it), docs/SPEC.md "Screens"

Start only after TASK-002 is done; build on its live data and pairing.

## 1. Seed data fix

TASK-002 kept 6 tasks in `functions/scripts/demoFamily.ts`. Change the demo routine to 4 tasks per kid, in this order:

| key | label | icon |
| --- | --- | --- |
| potty | Potty | potty |
| dress | Get dressed | dress |
| breakfast | Breakfast | breakfast |
| teeth | Brush teeth | teeth |

Remove wake, shoes and backpack from the routine (shoes and backpack live on the Time to go screen). Update `demoFamily.test.ts`.

## 2. Design foundation

- `apps/tv/src/ui/tokens.ts` (or CSS variables) with every token in DESIGN.md.
- Bundle Fredoka and Nunito as local woff2 files.
- `apps/tv/src/ui/Icon.tsx` with the icon set. Unknown keys fall back to `star`.
- Reusable pieces: `KidAvatar`, `TaskTile` (undone, done, focused), `ProgressBar`, `Chip`, `Card`, `FullScreen` (the shared layout of screens 2 and 3).

## 3. Morning home

Rebuild the home shell to match "Screen 1" exactly at 1920×1080, still driven by Firestore (kids, kid colors, tasks). Kid color comes from `kids/{id}.color`; if missing, assign from the kid palette by order.

Weather and calendar have no data yet (Phases 5 and 6). Render the cards in the new style with friendly empty states ("Weather coming soon", "No events today") and keep the layout ready for the real data.

Countdown: show the bar from the family's leave time for today if set, otherwise hide the card.

## 4. Full screens

- Build `CartoonUnlocked` and `TimeToGo` from DESIGN.md screens 2 and 3. Use real kid avatars and names, cartoon minutes from settings, today's leave time and destination, and the "before the door" list: Shoes and Backpack always, plus clothing from weather when available.
- Until Phases 3–5 wire the real triggers, open them from Parent mode: add "Preview: cartoon time" and "Preview: time to go". Keep each screen's trigger as a single function (`shouldShowTimeToGo(now, settings)`) with unit tests, so later phases only call it.
- Back closes a full screen. Watch is focused by default and, for now, shows "Player coming soon".

## Done when

- `npm run check && npm run build` pass; new unit tests for Icon fallback, kid color fallback and `shouldShowTimeToGo`.
- Screenshots of the three screens at 1920×1080 (seeded emulator data) saved to `docs/reports/TASK-003/` and linked in the report.
- Shipped per the README (push, deploy changed targets).
