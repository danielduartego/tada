/**
 * Kids calendar (syncKidsCalendar), pure parts: iCal parsing with recurrence, kid
 * tagging, icon keywords and the write plan. Unit-tested with fixture .ics files in
 * src/fixtures/.
 *
 * Times: an event with a TZID is read in that zone (Google always sends IANA names);
 * UTC stays UTC; floating times and all-day dates use the family's time zone. Every zone
 * goes through effectiveTimeZone (BC's permanent UTC-7 on stale tz data).
 */
import { createHash } from 'node:crypto';
import ICAL from 'ical.js';
import { effectiveTimeZone, wallTimeToUtc, ymd, type CalendarEvent } from '@tada/shared';

/** How far ahead events are written. */
export const WINDOW_DAYS = 30;
/** Stop expanding one recurring event after this many occurrences (runaway RRULEs). */
const MAX_OCCURRENCES = 2000;

export interface Occurrence {
  /** Stable across syncs: the event's UID and this occurrence's original start. */
  id: string;
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
}

const isZone = (tz: string): boolean => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

/** An ICAL.Time as an instant. */
function instant(t: ICAL.Time, familyTz: string): Date {
  const tzid = t.zone?.tzid;
  if (tzid === 'UTC' || tzid === 'Z') {
    return new Date(Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second));
  }
  const zone = !t.isDate && tzid && tzid !== 'floating' && isZone(tzid) ? tzid : familyTz;
  return t.isDate
    ? wallTimeToUtc(t.year, t.month, t.day, 0, 0, 0, effectiveTimeZone(familyTz))
    : wallTimeToUtc(t.year, t.month, t.day, t.hour, t.minute, t.second, effectiveTimeZone(zone));
}

export const occurrenceId = (uid: string, recurrenceId: string): string =>
  createHash('sha256').update(`${uid}|${recurrenceId}`).digest('hex').slice(0, 32);

const cancelled = (e: ICAL.Event) =>
  String(e.component.getFirstPropertyValue('status') ?? '').toUpperCase() === 'CANCELLED';

/**
 * Every occurrence that overlaps [from, to): single events, recurring events expanded
 * (RRULE, RDATE, EXDATE), moved or retitled occurrences (RECURRENCE-ID overrides), and
 * without cancelled events or cancelled occurrences.
 */
export function parseFeed(ics: string, from: Date, to: Date, familyTz: string): Occurrence[] {
  const root = new ICAL.Component(ICAL.parse(ics));
  const events = root.getAllSubcomponents('vevent').map((c) => new ICAL.Event(c));

  const masters = new Map<string, ICAL.Event>();
  const orphans: ICAL.Event[] = [];
  for (const e of events) if (!e.isRecurrenceException()) masters.set(e.uid, e);
  for (const e of events) {
    if (!e.isRecurrenceException()) continue;
    const m = masters.get(e.uid);
    if (m) m.relateException(e);
    else orphans.push(e);
  }

  const out: Occurrence[] = [];
  const add = (
    uid: string,
    recurrenceId: string,
    item: ICAL.Event,
    start: ICAL.Time,
    end: ICAL.Time | null,
  ) => {
    if (cancelled(item)) return;
    const s = instant(start, familyTz);
    // No DTEND: a timed event is a point in time, an all-day event lasts one day.
    let e = end ? instant(end, familyTz) : s;
    if (!end && start.isDate) {
      const next = start.clone();
      next.adjust(1, 0, 0, 0);
      e = instant(next, familyTz);
    }
    if (e < s) e = s;
    const overlaps = s < to && (e > from || (e.getTime() === s.getTime() && s >= from));
    if (!overlaps) return;
    out.push({
      id: occurrenceId(uid, recurrenceId),
      title: (item.summary ?? '').replace(/\s+/g, ' ').trim() || 'Event',
      start: s,
      end: e,
      allDay: start.isDate,
    });
  };

  for (const m of masters.values()) {
    if (!m.isRecurring()) {
      add(m.uid, m.startDate.toString(), m, m.startDate, m.endDate ?? null);
      continue;
    }
    const it = m.iterator();
    for (let i = 0, next = it.next(); next && i < MAX_OCCURRENCES; i++, next = it.next()) {
      if (instant(next, familyTz) >= to) break;
      const d = m.getOccurrenceDetails(next);
      add(m.uid, d.recurrenceId.toString(), d.item, d.startDate, d.endDate);
    }
  }
  // An override whose series isn't in the feed: show it on its own.
  for (const e of orphans) {
    add(e.uid, e.recurrenceId.toString(), e, e.startDate, e.endDate ?? null);
  }
  return out.sort(
    (a, b) => a.start.getTime() - b.start.getTime() || a.title.localeCompare(b.title),
  );
}

// ---------- Kids and icons ----------

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Ids of kids whose name is a whole word in the title (any case). None means everyone. */
export function tagKids(title: string, kids: readonly { id: string; name: string }[]): string[] {
  return kids
    .filter((k) => {
      const name = k.name.trim();
      if (!name) return false;
      return new RegExp(`(^|[^\\p{L}\\p{N}])${escape(name)}($|[^\\p{L}\\p{N}])`, 'iu').test(title);
    })
    .map((k) => k.id);
}

/** Keyword → icon, first match wins (so "Dentist" isn't a "Doctor"). */
export const ICON_KEYWORDS: readonly [RegExp, string][] = [
  [/\b(birthday|bday|b-day)\b/i, 'birthday'],
  [/\b(dentist|dental|orthodontist|teeth cleaning)\b/i, 'dentist'],
  [/\b(doctor|dr\.?|pediatrician|paediatrician|clinic|check-?up|vaccine|shots)\b/i, 'doctor'],
  [/\b(swim|swimming|swims|pool)\b/i, 'swim'],
  [/\b(dance|dancing|ballet|tap|hip hop)\b/i, 'dance'],
  [/\b(soccer|football)\b/i, 'soccer'],
  [/\b(library|story ?time|books?)\b/i, 'library'],
  [/\b(music|piano|guitar|violin|choir|singing)\b/i, 'music'],
  [/\b(school|preschool|daycare|kindergarten|class|pro-?d day)\b/i, 'school'],
];

export function pickIcon(title: string): string {
  return ICON_KEYWORDS.find(([re]) => re.test(title))?.[1] ?? 'star';
}

// ---------- Window and write plan ----------

/** [start of today, start of today + 30 days) in the family's time zone. */
export function syncWindow(now: number, familyTz: string): { from: Date; to: Date } {
  const tz = effectiveTimeZone(familyTz);
  const [y, m, d] = ymd(new Date(now), tz).split('-').map(Number) as [number, number, number];
  return {
    from: wallTimeToUtc(y, m, d, 0, 0, 0, tz),
    to: wallTimeToUtc(y, m, d + WINDOW_DAYS, 0, 0, 0, tz),
  };
}

export type EventDoc = Omit<CalendarEvent, 'start' | 'end'> & { start: Date; end: Date };

export function toEventDocs(
  occurrences: readonly Occurrence[],
  kids: readonly { id: string; name: string }[],
): Map<string, EventDoc> {
  return new Map(
    occurrences.map((o) => [
      o.id,
      {
        title: o.title,
        start: o.start,
        end: o.end,
        allDay: o.allDay,
        kidIds: tagKids(o.title, kids),
        icon: pickIcon(o.title),
      },
    ]),
  );
}

/** Which event docs to delete: those stored that the feed no longer has (or are past). */
export const toDelete = (stored: readonly string[], next: ReadonlyMap<string, unknown>): string[] =>
  stored.filter((id) => !next.has(id));
