# TASK-016: 12-hour times everywhere

Status: done
Deploy: auto
Spec: docs/design/rebrand/ (times as drawn: "8:15", "3:30 pm")

The admin Today screenshot in TASK-012 shows "School 19:38". The artboards use 12-hour times.

- One shared formatter in `packages/shared` used by TV and admin: 12-hour, no leading zero.
- No "am/pm" where the artboards show none (clock, countdown, leave time on the TV, Today on the admin); "am/pm" in lists that span the day (This week, Calendar, Schedule inputs' labels).
- Replace every other time formatting in both apps with it; tests for 0:05, 8:15, 12:00, 13:30, 23:59.
- CTO answer to TASK-012: after leave time, Today keeps the current "Off for the day" label for now; an evening view goes to the backlog.

Done when: `npm run check && npm run build` pass; shipped per the README.
