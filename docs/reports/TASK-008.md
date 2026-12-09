# TASK-008 report: Kids calendar sync

Status: done

## What changed

**Functions**
- `functions/src/calendar.ts` (pure) parses the feed with ical.js.
  - It expands RRULE (weekly, daily, yearly, COUNT, UNTIL), RDATE and EXDATE.
  - It applies RECURRENCE-ID overrides (moved or retitled occurrences) and drops cancelled events and cancelled occurrences.
  - **Times:** a TZID is read in that zone (Google sends IANA names), UTC stays UTC, and floating times and all-day dates use the family's zone. Every zone goes through `effectiveTimeZone`.
  - **Kid tagging:** the kid's name as a whole word in any case, Unicode-aware, so "Mila's" matches but "Noora" isn't Noor. No name means everyone (`kidIds: []`).
  - **Icons:** keywords, first match wins: birthday, dentist, doctor, swim, dance, soccer, library, music, school, otherwise `star`.
- `functions/src/sync.ts` does the Firestore side:
  - **`syncKidsCalendar`** (scheduled every 15 min) syncs every family.
  - **`syncCalendarNow`** (callable, parent only) syncs the caller's family.
  - It writes [midnight today, +30 days) in the family's zone.
  - The doc id is a hash of the UID and the occurrence's original start, so a moved occurrence keeps its doc.
  - Only events that changed are written. Events the feed dropped, or that have passed, are deleted.
  - Results go on `private/calendar`: `lastSyncAt`, `lastSyncCount` and `lastSyncError` (in parent-friendly words).
  - On an error the events are kept. When there is no address, all events are deleted and the sync fields cleared.
- **Safety:**
  - The function only fetches addresses matching `GOOGLE_ICAL_URL`. In the emulator only, it also accepts `http://127.0.0.1` for fixture feeds, so a parent can't point it at other hosts.
  - Fetches time out at 20 s, and feeds are capped at 5 MB.
- `ical.js` 2.2.1 is a runtime dependency of the functions.

**Shared**
- `CalendarEvent` is now `{ title, start, end, allDay, kidIds, icon }`. It had a single optional `kidId`, and nothing used it yet.
- `PrivateCalendar` gains `lastSyncCount`.
- `CALLABLES.syncCalendarNow` and its types, plus `GOOGLE_ICAL_URL` / `isGoogleIcalUrl`.
- `wallTimeToUtc` (a wall-clock time in a zone → instant, DST-safe) in `dates.ts`.
- New icons: `swim`, `doctor`, `dentist`, `school`, `birthday`, `soccer`, and `scarf` for the neck warmer.

**Rules:** parents may only set or clear `icalUrl` on `private/calendar`. It must look like a Google secret iCal address (`validCalendar`, which mirrors `GOOGLE_ICAL_URL`). The `lastSync*` fields are the function's, and parents may write no other private doc (they can still delete).

**Admin** (Family page, new "Kids calendar" panel)
- Help text, the address field, and validation before saving.
- Saving or removing the address runs `syncCalendarNow` at once, so a parent sees "17 events in the next 30 days", the error, or "Calendar removed. Its events are off the TV."
- It shows "Synced 5 min ago · 17 upcoming events. TaDa checks every 15 minutes." or the last error, with **Sync now** and **Remove** buttons.
- `errorText` now drops the " [400]" that the Functions web SDK appends to every callable error message. The TVs page showed it too.

**TV**
- **Today card:** today's events (icon box in the kid's colour, or `sun` for everyone; the title; "Ava · 3:30 pm" or "Everyone · All day"), at most 2 with "+N more", then the "Tomorrow:" line and "Next 7 days ›".
  - On a tall weather day (snow), rows that don't fit are hidden whole, and the Tomorrow line goes first.
- **OK on the card** opens a full-screen week: today and the next 7 days in a 4 × 2 grid, up to 3 events a day, and "Nothing planned" on empty days. OK or Back closes it.

**CTO answers to TASK-007:** the morning low stays, and "Extra layer" is now "Neck warmer" (new `scarf` icon).

## Tests and build

- `npm run check && npm run build` pass: 189 unit (+28), 32 Firestore rules (+1), 1 Storage, 31 functions emulator (+13).
- **Parsing, recurrence, tagging and icons** (`functions/src/calendar.test.ts`, fixtures `basic.ics` and `recurring.ics` in Google's format):
  - **Feed contents:** TZID, UTC, floating and all-day times; cancelled, past and far-future events skipped; all-day end times; stable ids.
  - **Recurrence:** weekly TU/TH with an EXDATE, a moved occurrence and a cancelled one; COUNT=2; UNTIL; a yearly birthday from 2025; an event already in progress at the window start.
  - **Kid tagging:** possessives, "Noora" vs Noor, accents, hyphens and regex characters.
  - **Icons:** keywords, priority, no matches inside other words.
  - **Deletes:** when an event leaves the feed, its doc is deleted.
- **Sync on the Firestore emulator** (`functions/src/sync.emulator.test.ts`):
  - **Writes:** the events with tags and icons, and the sync fields.
  - **Recurring feed:** 12 events, including 7 swims.
  - **Nothing rewritten** when the feed is unchanged (update times compared).
  - **Deletes:** dropped and past events.
  - **Errors:** a Google error keeps the events and records the message, and the next good sync clears it. A non-calendar response is an error.
  - **Addresses:** a non-Google address is refused without a fetch, and a local feed is allowed only in the emulator. Removing the address clears events and sync fields.
  - **Coverage and the callable:** `syncAllFamilies` covers every family. `syncCalendarNow` refuses unauthenticated and family-less callers, clears events after Remove, and passes the error text on.
- **TV unit tests:** events on a day (crossing midnight, multi-day, all-day first), time labels, kid colours, the Tomorrow line, the week.
- **Rules:** valid and invalid addresses (other hosts, http, extra path, query, over 600 characters), no `lastSync*` writes, no replacing the doc, no other private docs, and another family is refused.
- **Emulator run with a fixture feed** (all emulators, a demo feed served on `127.0.0.1:8765`, the seeded family's kids Theo and Ava):
  - **Callable over HTTP as a signed-in parent:** `{"result":{"count":17}}`. Without a token: `UNAUTHENTICATED`.
  - **TV** (headless Chrome, 1920×1080, `?now=` Thursday 7:40):
    - Thursday: Daycare drop-off 8:30 am, Ava dance class 3:30 pm, "+1 more", and "Tomorrow: Pro-D Day (no school) and 1 more".
    - Friday: the all-day Pro-D Day is first.
    - Sunday: "No events today", "Tomorrow: Theo dentist 10:00 am".
    - The week matches the feed: Thursday the 19th is empty because of the EXDATE.
  - **Admin** (phone size, signed in through the Auth emulator's Google popup):
    - "Sync now" on a made-up Google address made a real request to Google, which refused it. The admin showed "Google Calendar didn't accept this address. Copy the secret address in iCal format again."
    - A non-Google address was refused before saving.
    - The fixture feed synced 17 events.
    - Remove cleared the events and the sync fields.

## Screenshots (`docs/reports/TASK-008/`)

- [TV Today card](TASK-008/tv-today.png)
- [Today card on a snowy day](TASK-008/tv-today-snowy-day.png)
- [Friday (all-day event)](TASK-008/tv-friday.png)
- [No events today](TASK-008/tv-no-events.png)
- [Next 7 days](TASK-008/tv-week.png)
- [Admin: synced](TASK-008/admin-synced.png)
- [Admin: Google refused the address](TASK-008/admin-google-error.png)
- [Admin: not a Google address](TASK-008/admin-bad-address.png)

## Decisions

- **ical.js instead of node-ical.** It handles RECURRENCE-ID overrides, EXDATE and RDATE through `relateException` and `getOccurrenceDetails`. I convert times myself from the event's wall time and IANA zone (`wallTimeToUtc` with `effectiveTimeZone`), so DST and BC's permanent UTC-7 don't depend on the feed's VTIMEZONE blocks or the server's tz data.
- **The scheduled job loops over all families** (each with one fetch and one batch). That's fine for now; with many families it should fan out (e.g. a task per family).
- **"Sync now" with no address clears the events** instead of failing, so Remove takes the events off the TV at once.
- **A Google 404/401/403** becomes "didn't accept this address", since a reset or mistyped secret address gives one of those.
- **Daycare and preschool get the `school` icon.**

## For Daniel: set up the Kids calendar

1. In Google Calendar on a computer (calendar.google.com), next to "Other calendars" (or "My calendars"), click **+** → **Create new calendar**. Name it "Kids" and set the time zone to Vancouver. Click **Create calendar**.
2. Add events to it, with the kid's name in the title when it's just for one of them ("Mila dance class", "Noor dentist"). An event with no name shows for both kids.
3. Open **Settings** → under "Settings for my calendars" click **Kids** → **Integrate calendar** → copy **Secret address in iCal format** (it ends with `basic.ics`). Don't use the public address.
4. In the admin (https://mytada-admin.web.app) → **Family** → **Kids calendar**, paste it and tap **Add calendar**. It syncs at once and then every 15 minutes.
5. The address is a password for that calendar. It's stored only where parents and the sync function can read it, never on the TV. If it ever leaks, use **Reset** next to it in Google Calendar, then paste the new one.

Google itself can take a few minutes to update the iCal feed after you edit an event, so changes may take up to about 15 to 30 minutes to reach the TV, or a little sooner with **Sync now**.

## Questions for the CTO

1. Should events also be tagged by keywords like "both", "everyone" or "kids" (all kids, the same as no name), or should a name be the only way to tag?
2. Should the admin also list the next few synced events, so a parent can check the tagging without walking to the TV?

## Blocked

Nothing.

## Shipped

- Pushed to `main`: `5e22ec8` (TASK-008) and `11b2a18` (report).
- Deployed on 2026-11-12 (Deploy: auto: rules, functions, admin and TV all changed). Each script passed its own tests and build first:
  - `deploy:rules`: Firestore rules (the new `private/calendar` validation) and indexes, plus Storage rules, after 32 + 1 rules tests.
  - `deploy:functions` (northamerica-northeast1):
    - **New:** `syncKidsCalendar` (scheduled every 15 min) and `syncCalendarNow` (callable).
    - **Updated:** `createPairingCode`, `claimPairingCode`, `tvSession`, `unlinkDevice`, `createFamily`.
    - The CLI enabled the Cloud Scheduler API for the schedule.
  - `deploy:admin`: https://mytada-admin.web.app (Family → Kids calendar)
  - `deploy:tv`: https://mytada-tv.web.app (Today card, week screen, Neck warmer)
- **Fire TV:** I restarted the app over adb. TaDa is the foreground app and the console shows no errors. The stick was asleep (the TV is off), so I took no screenshot rather than wake the living-room TV.
- Your family has no calendar address yet, so the scheduled job does nothing until you add one ("For Daniel" above).
