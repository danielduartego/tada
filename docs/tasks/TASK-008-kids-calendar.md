# TASK-008: Kids calendar sync

Status: done
Deploy: auto
Spec: docs/SPEC.md "Key design decisions" (kids calendar), Build plan Phase 6; docs/design/DESIGN.md Screen 1 Today card

- Admin, Family page (or a new Calendar section): field for the Kids Google Calendar's secret iCal address, with short help: "Google Calendar → Settings for your Kids calendar → Integrate calendar → Secret address in iCal format". Validate it looks like an `https://calendar.google.com/calendar/ical/…/basic.ics` URL. Store it in `families/{fid}/private/calendar` (parents read and write, TVs can't read). Show last sync time and the last error.
- Function `syncKidsCalendar`, scheduled every 15 min, plus a callable "Sync now" for the admin button:
  - fetch and parse the iCal (use a maintained parser such as `node-ical`), expanding recurring events, exceptions and cancellations
  - write the next 30 days to `events/` (title, start, end, allDay, kidIds, icon), delete events no longer in the feed
  - tag kids when their name appears in the title (case-insensitive, whole word); no name means both kids
  - pick an icon by keyword (dance, swim, library, doctor, dentist, school, birthday, soccer, music); otherwise `star`
  - use the family's effective timezone for all-day events
- TV Today card: today's events (time, title, kid colour or `sun` for both), "Tomorrow:" line, and "Next 7 days ›" opening a simple full-screen week list.
- CTO answers to TASK-007: keep the morning low; rename "Extra layer" to "Neck warmer".

Done when: `npm run check && npm run build` pass with tests for parsing, recurrence, kid tagging, icon keywords and deletes (fixture .ics files); emulator run with a fixture feed; shipped per the README. Note in the report the steps Daniel must do to create the Kids calendar and paste its address.
