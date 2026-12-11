# Kids calendar (Phase 6)

iCal sync, kid tagging, events. Moved from CLAUDE.md in TASK-040.

1. `syncKidsCalendar` (every 15 min, all families) and the callable `syncCalendarNow` (admin "Sync now", also run after saving or removing the address) live in `functions/src/sync.ts`; parsing, kid tagging and icon keywords are pure in `functions/src/calendar.ts` (ical.js), tested with `functions/src/fixtures/*.ics`.
2. Events cover [midnight today, +30 days) in the family's effective zone. Doc id = hash(UID, original start), so moved occurrences keep their id; only changed events are written, and events the feed dropped (or that passed) are deleted. No address → all events deleted.
3. `events/{id}`: `title, start, end, allDay, kidIds, icon`. `kidIds` empty means everyone; all-day events start at midnight in the family zone, `end` exclusive.
4. `private/calendar`: parents may only set or clear `icalUrl`, which must match `GOOGLE_ICAL_URL` (rules `validCalendar`); `lastSyncAt/Count/Error` are the function's. The function only fetches Google addresses (plus `http://127.0.0.1` in the emulator).
5. The Functions web SDK appends " [400]" to callable error messages; admin's `errorText` strips it.
