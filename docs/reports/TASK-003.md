# TASK-003 report: Apply the approved TV design, plus cartoon and time-to-go screens

Status: done

## What changed

**Seed data** (`functions/scripts/demoFamily.ts` and its test)
- The routine is now 4 tasks: Potty, Get dressed, Breakfast, Brush teeth (keys and icons as in the task). Wake, shoes and backpack are removed.
- The kids use palette colours: Theo is coral `#FF8F70`, Ava is teal `#3FD0C9`.
- `settings.destination` is set to `'School'`.
- The seed now writes today's `days/{yyyy-mm-dd}` (family timezone) with Theo at 2 of 4 and Ava at 3 of 4, so the done tiles and progress show on a fresh emulator.
- The test checks the 4 tasks and their order, and that the seeded day only references existing tasks.

**Shared** (`packages/shared`)
- `TASK_ICONS` now lists the design's icon keys: potty, dress, breakfast, teeth, hair, shoes, backpack, raincoat, boots, hat. `toilet`, `wake`, `jacket` and `bed` are gone; the TV draws any unknown key as a star.
- New optional `FamilySettings.destination` ("School"), shown on the countdown and both full screens. The rules don't validate settings fields, so no rules change.

**Design foundation** (`apps/tv/src/ui/`, `apps/tv/src/assets/fonts/`)
- `tokens.css`: every DESIGN.md token as a CSS variable (colours, kid colours, glows, radii, font stacks). I chose CSS variables over `tokens.ts`, which the task allowed. `KID_PALETTE` is also in `lib/morning.ts` for the fallback logic.
- Fonts: Fredoka 600/700 and Nunito 700/800 (latin) as local woff2, with their OFL licences, about 65 KB in total. Vite bundles them, and the built CSS loads nothing from Google.
- `icons.tsx` holds the icon data, plus sun, cloud, snow and thermometer for weather. `Icon.tsx` draws them. `iconKey()` resolves aliases (dance → music, library → book) and falls back to `star`.
- `parts.tsx`: `KidAvatar`, `TaskTile` (undone, done, focused), `ProgressBar`, `Chip`, `Card`, and `FullScreen` (the shared layout of screens 2 and 3, a focus scope, with `aria-hidden` confetti).

**Morning home** (`screens/Home.tsx`, `styles.css`)
- Rebuilt to Screen 1 at 1920×1080 from live Firestore data: family, kids, tasks, and now today's day doc, so done tiles, the "2 of 4" pills and the cartoon tile's "5 of 8 done" are real.
- Kid colour comes from `kids/{id}.color`. If it's missing or not a hex value, it's assigned from the palette by order.
- The countdown card shows from the start of the morning window until today's leave time. The bar is `go`, then `warn` at 15 min or less and `late` at 5 min or less. With no leave time today, the card is hidden.
- Weather and Today cards show empty states: "Weather coming soon", with the family's location label or "Add your city in the admin", and "No events today" with "Next 7 days ›".
- 3 or 4 kids: columns shrink and tiles stay at least 200px wide (238px with 4 kids). The star pill wraps under the name, and each column scrolls.
- Default focus is the first undone task, kid by kid. When everything is done, it's the cartoon tile. The cartoon tile opens Cartoon time when the unlock rule is met.

**Full screens** (`screens/CartoonUnlocked.tsx`, `screens/TimeToGo.tsx`)
- Built from Screens 2 and 3 with real avatars and names, cartoon minutes from settings, today's leave time and destination, and "before the door" chips. Shoes and Backpack always show. TimeToGo takes a `clothing` prop for Phase 5.
- Parent mode has "Preview: cartoon time" and "Preview: time to go". Back closes a full screen.
- Watch is focused by default and shows "Player coming soon".
- On Time to go, the whole screen is a single D-pad target, so OK anywhere, Back, or 10 minutes returns home.

**Triggers** (`lib/morning.ts`, pure)
- `shouldShowTimeToGo(now, settings, timeZone)` is true from leave time for 10 minutes.
- `cartoonUnlocked(rule, progress, override)` is the unlock rule: `both` needs every kid done, `perKid` any kid done, and the Parent-mode override wins.
- Also here: `progress()`, `countdown()`, `leaveToday()` and `kidColor()`. No screen opens by itself yet; Phases 3 and 5 only need to call these functions.

**Other**
- `lib/clock.ts`: `appNow()`. In `vite dev` only, `?now=<ISO time>` shifts the TV clock so the morning screens can be checked at any hour. The production bundle doesn't contain it (verified).
- `focusDefault()` now scrolls the target into view inside a scrolling kid column.
- The emoji placeholders and `tileSize()` are removed, with their tests.
- `CLAUDE.md` folder map updated.

## Tests and build

- `npm run check && npm run build`: pass.
  - 59 unit tests, 26 Firestore rules tests, 1 Storage rules test, 18 functions emulator tests.
  - New: `morning.test.ts` (16 tests: kid colour fallback, timezone and weekday, leave time, countdown and tones, `shouldShowTimeToGo`, progress, unlock rule and overrides) and `Icon.test.tsx` (4 tests: every task key draws, unknown → star, aliases, stroke vs fill).
  - The time tests use `America/Regina` (no DST), so they don't depend on the installed tzdata version.
- Browser run on the emulators (headless Chrome at 1920×1080, seeded data, `?now=…07:57` Vancouver):
  - Pairing → home with all 4 fonts loaded. Focus starts on Theo's Breakfast; "Leave in 18 min · School 8:15"; pills "2 of 4" and "3 of 4"; cartoon tile "5 of 8 done".
  - D-pad reaches tiles, the cartoon tile and the rail.
  - Holding OK opens Parent mode; each preview opens its full screen. Focus stays inside it, Back or OK closes it, and focus returns to the first undone task.
  - With 4 live kids, two of them without valid colours, the fallback gives lilac and sun.
  - No console errors.

## Screenshots (1920×1080, seeded emulator data)

- [Screen 1: Morning home](TASK-003/1-morning-home.png)
- [Screen 2: Cartoon time](TASK-003/2-cartoon-time.png)
- [Screen 3: Time to go](TASK-003/3-time-to-go.png)
- [Extra: 4 kids, colour fallback](TASK-003/4-four-kids.png)

## Decisions

- **`destination` field.** The design shows a destination ("School"), but the data model had none. I added `settings.destination?`, one per family rather than one per weekday. Admin can edit it when Schedule is built.
- **`shouldShowTimeToGo` signature.** It takes `timeZone` as a third argument, because the leave time is local to the family and the timezone isn't in `settings`.
- **Countdown visibility.** The card shows only from the morning window start until leave time, so it isn't on screen all afternoon. After leave time, Time to go takes over (Phase 5).
- **Time to go needs no visible button.** The full screen itself is the OK target, matching "OK … returns to the home screen".
- **Clock without AM/PM**, as on the design. The greeting changes with the time of day: morning, afternoon or evening.

## Questions for the CTO

1. **Vancouver time zone.** Headless Chrome's timezone data puts `America/Vancouver` at UTC-7 in November (BC's permanent daylight time), while Node 22's puts it at UTC-8. The TV uses the WebView's data, and the Fire TV's Android WebView may have either version. Worth checking on the stick that the clock is right. If the stick is out of date, the fix is a timezone setting, not code.
2. **Destination per weekday?** Should it be per weekday (e.g. "Swim club" on Saturdays), or is one per family enough for now?
3. **Clothing chips:** I've assumed Phase 5 gives one clothing list for the whole family on Time to go, and one row per kid on the home weather card.

## Blocked

Nothing in this task. TASK-002's two console steps are still open for the live TV: the authorized domain and Token Creator. The live `tvSession` returns a 500 (`iam.serviceAccounts.signBlob` denied) until the Token Creator role is granted.

## Shipped

- Pushed to `main`: `b954482` (TASK-003) and `ce4f662` (report).
- Deployed on 2026-11-11 (`deploy:tv`, `deploy:admin` and `deploy:functions`, all passing their pre-deploy tests and build):
  - TV: https://mytada-tv.web.app (new design; fonts served from Hosting)
  - Admin: https://mytada-admin.web.app (rebuilt for the shared `TASK_ICONS` and `destination` change)
  - Functions (northamerica-northeast1): `createPairingCode`, `claimPairingCode`, `tvSession`, `createFamily`, `unlinkDevice`
- No rules change, so Firestore and Storage rules weren't redeployed.
- The Fire TV APK loads the hosted TV site, so the stick gets the new design on its next launch, with no new APK needed.
