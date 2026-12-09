# TASK-019: Home footer: empty-day text cut off

Status: done

## What changed

- **Empty day.** The home footer's event slot now says **"Free day"** (`EMPTY_DAY` in `apps/tv/src/lib/home.ts`, the words from ThisWeek.dc.html). It used to say "Nothing else today", which was cut to "Nothing else …".
- **Spacing.** The footer gap and the space before the event slot are now 24px (were 34px), in `apps/tv/src/styles.css`. That gives the event title 20px more room before anything is cut.
- **Test.** `apps/tv/src/lib/home.test.ts` checks the text is "Free day" and short.

Files: `apps/tv/src/lib/home.ts`, `home.test.ts`, `screens/Home.tsx`, `styles.css`.

## Tests and build

`npm run check && npm run build` pass:

| Suite | Tests |
| --- | --- |
| Unit | 506 |
| Firestore rules | 49 |
| Storage rules | 10 |
| Functions (emulator) | 36 |

## Browser run (emulators, 1920×1080, no events today)

I measured every footer text (`scrollWidth > clientWidth` means cut). Nothing was cut in any of these:

| Weather | Wear | Event slot |
| --- | --- | --- |
| sunny | 0 chips ("Nothing extra today") | Free day |
| hot | 1 chip (Sun hat) | Free day, 143 px of text in a 565 px slot |
| rain | 2 chips (Raincoat, Boots) | Free day, 143 px in a 411 px slot |
| cold | 2 chips + "+2" | Free day |
| snow | 2 chips + "+4" | Free day |

No console errors. Screenshots: `docs/reports/TASK-019/footer-*.png`. `footer-rain-2-chips.png` is the empty day beside two chips.

## Decisions

- A real event title can still be cut with "…" when it's longer than the slot (for example "Mila's swimming lesson" beside two chips). Only the gap was shrunk; the font sizes stay at the 10-foot sizes.
- The CTO's answer to TASK-018 needs no change: Team Quest's praise and finale lines already play with Sound off.

## Questions for the CTO

None.

## Ship

- **Commits.** `265f71a` (change) and `1b63203` (report) are pushed to `main`.
- **Deploy.** Only `apps/tv/` changed, so `npm run deploy:tv` ran (unit tests, TV build, `hosting:tv`): "release complete". No rules or functions were deployed, and the admin site is unchanged.
- **Live:** https://mytada-tv.web.app. The Firestick loads the hosted app, so no new APK is needed; it picks up the change the next time the app starts.
