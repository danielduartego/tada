# TASK-012: Rebrand: parent app (admin)

Status: done
Deploy: auto
Spec: docs/design/rebrand/Admin*.dc.html (390×844 phone artboards; some taller); Brand.dc.html; the brand foundation from TASK-011

Rebuild the admin to match the artboards, phone-first, using the shared brand from TASK-011.

## Navigation

Bottom tab bar with four tabs: **Today, Routine, Calendar, Settings** (replaces the old six). Kids, Schedule, Cartoons and games, Family and location, and TVs live under Settings (AdminSettings.dc.html), each row showing its summary ("Leave at 8:15 on weekdays", "1 paired"). Wide screens: same pages, centred column, max 480px, or a side menu if it fits the brand.

## Pages (one per artboard)

- **Sign in** and **Create family**: new look.
- **Today** (new, AdminToday): the morning at a glance from the phone: countdown, each kid's buddy and progress, cartoons locked or unlocked with **Unlock**, **Undo last** and **Reset today**, and the weather line. These write to `days/{today}` like Parent mode on the TV; add rules tests for parents doing so.
- **Routine**, **Add a task**, **Edit a task**: voice status per task ("Built-in voice", "Your voice, 3 s", "No voice yet"), record or upload, "Show on the TV" switch, delete.
- **Calendar** and **Calendar setup**: upcoming events with kid tags, and the iCal setup.
- **Kids**, **Add a kid**, **Edit a kid**: name, birthday, colour and buddy picker. Hide the "Team Quest" section on Edit a kid until Team Quest ships (same `teamQuest` flag).
- **Schedule**, **Cartoons and games** (hide the Team Quest rounds part behind the flag), **Family and location**, **TVs**.

## Done when

- `npm run check && npm run build` pass; existing admin features keep working (re-run the TASK-005 browser flow on the new screens).
- No traces of the old navy theme in `apps/admin`.
- Screenshots of every page at 390×844 in `docs/reports/TASK-012/` next to the artboard screenshots.
- Shipped per the README.
