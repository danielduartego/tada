# TASK-016: 12-hour times everywhere

Status: done

## What changed

- **`packages/shared/src/time.ts`** (new) is now the only time-of-day formatter. It uses 12-hour time with no leading zero:
  - `formatTime(h, m, { ampm? })` formats hours and minutes.
  - `formatTimeOfDay('19:38', { ampm? })` formats a stored `HH:mm` leave time.
  - `formatTimeAt(ms, timeZone, { ampm? })` formats a moment in the family's effective time zone.
  - With `{ ampm: true }`, it adds " am" or " pm".
  - It is exported from `@tada/shared`.
- **Times without am/pm**, as drawn:
  - The TV clock (`apps/tv/src/lib/home.ts` `clock`).
  - The leave time (`morning.ts` `leaveToday().label`). This label is used by the TV countdown, "School at 8:15", Time to go, and the admin Today card, which showed "School 19:38" in the TASK-012 screenshot and now shows "School 7:38".
  - The Settings schedule summary ("Leave at 8:15 on weekdays").
- **Times with am/pm**, for lists that span the day:
  - Event times (`events.ts` `timeLabel`). These cover This week, the TV home event chip, "Tomorrow: … 4:00 pm" and the admin Calendar.
  - The admin Schedule day rows ("8:15 am, School").
- **Removed:** `shortTime`, which only dropped the leading zero. `timeLabel`'s Intl-plus-regex formatting was replaced. There is no other time-of-day formatting left in either app. `mmss` and the admin `clock(seconds)` stay because they format durations (countdown, voice clip length), not times of day.
- **Tests:**
  - `time.test.ts` covers 0:05, 8:15, 12:00, 13:30 and 23:59 for all three functions, with and without am/pm, plus midnight in UTC, which never shows as "24:00".
  - New cases cover an evening leave label (`19:38` → `7:38`) and the Settings summary (`13:30` → `1:30`).
- **`CLAUDE.md`**: `time.ts` is added to the folder map.

## Results

- `npm run check`: lint, typecheck, 285 unit tests (+14), 34 Firestore rules tests, 7 Storage tests and 31 functions tests. All pass.
- `npm run build`: TV, admin and functions build.
- No browser run. The change is text-only and goes through the tested pure helpers.

## Decisions

- **Schedule rows and the Schedule artboard:** the artboard draws "8:15, School" with no am/pm. The task asks for am/pm on the Schedule labels, so the rows say "8:15 am, School". The time inputs themselves stay native `type="time"`, which the phone shows in its own 12- or 24-hour format.
- **TV clock time zone:** the clock now goes through `effectiveTimeZone`, like every other time. This matters only on stale time-zone data, where BC needs the swap.
- **After leave time:** following the CTO's answer, Today keeps "Off for the day". The evening view is in the backlog.

## Questions for the CTO

- Should the Schedule rows drop am/pm to match the artboard, since morning leave times rarely need it?

## Ship

- **Commits:** ab66521 (the implementation) and 5064ccc (report and status). Both are pushed to `origin/main`.
- **Deploy (auto):** `packages/shared` changed, so everything that imports it was deployed. Firestore and Storage rules didn't change and weren't redeployed.
  - Admin: https://mytada-admin.web.app (deploy complete).
  - TV: https://mytada-tv.web.app (deploy complete).
  - Functions in northamerica-northeast1: all 7 updated (claimPairingCode, createFamily, createPairingCode, syncCalendarNow, syncKidsCalendar, tvSession, unlinkDevice).
