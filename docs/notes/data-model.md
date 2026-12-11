# Data model and Firestore rules

Read for any change to Firestore data, rules, or the admin's writes. Moved from CLAUDE.md in TASK-040.

## Firestore rule: everything is under the family

**Every family-owned Firestore path starts with `families/{familyId}`.** Kids, tasks, days, events, videos, members and private are all subcollections of the family document. Never create a family-owned top-level collection, and never build a path string by hand. Use the helpers in `@tada/shared` (`familyDoc`, `kidsCol`, `dayDoc(familyId, 'yyyy-mm-dd')`, …), which reject ids that contain `/`.

The only top-level collections are the shared ones from the spec: `devices/{deviceId}`, `pairingCodes/{code}` and `content/development/ages/{ageKey}`, plus `tracker/board` (TaskTracker, TASK-022, not family data). Security rules must scope parents and TV devices to their own `families/{familyId}`. TV tokens may write only `days/{today}`, and only functions write `events`.

## Data model decisions (Phase 1, beyond the spec)

1. **The iCal URL is in `families/{fid}/private/calendar`** (`icalUrl`, `lastSyncAt`, `lastSyncError`), not on the family doc. TVs read the family doc, and the URL must stay parent and function only.
2. **Development content is at `content/development/ages/{ageKey}`.** The spec's 3-segment path is a collection, not a document. It is readable by any signed-in user and writable by no client.
3. **Who is who:**
   - A **parent** has `families/{fid}/members/{uid}`.
   - A **TV** has custom claims `{ role: 'tv', deviceId }` (`TvClaims`) **and** `devices/{deviceId}.familyId == fid`. Unlinking (setting `familyId` to null) cuts access immediately.
4. **"Today" for TV writes** is any date that is today somewhere in UTC-12..UTC+14, because rules can't do IANA timezones. Clients compute the day key with `ymd(now, family.timezone)`.
   - TVs may write only the `TV_DAY_FIELDS`, with `minutesWatched` an int from 0 to 1440.
   - TVs can never delete a day. Reset clears `kids`.
5. **Parents:**
   - read and update their family doc, with no create or delete;
   - full CRUD on kids, tasks, videos, days and private;
   - read-only on events and members;
   - may only unlink a device.
6. **Functions only (Admin SDK):** creating a family and its owner member, invites, `pairingCodes`, pairing devices, `events`, and device `lastSeenAt`.
7. **`days.cartoonOverride`** (`'unlocked' | 'locked'`) is Parent mode's force unlock or lock. Otherwise the unlock rule decides.

## Admin (TASK-005)

1. Every admin change saves on its own through `useSave()` (toast: Saving…, Saved, or the error). No global Save button.
2. Rules validate parent writes: kid `name` 1–30 and hex `color`; task `label` 1–24 and `icon` in `TASK_ICONS` (keep the list in `firestore.rules` in sync, the rules test loops over `TASK_ICONS`); video `youtubeId` 11 × `[A-Za-z0-9_-]`; `settings.cartoonMinutes` int 5–60.
3. New families get Mon–Fri leave times and destinations "School".
