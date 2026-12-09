/**
 * Kids calendar views, pure and unit-tested (the TV's Today card and week screen, the admin's
 * preview): which events fall on a day in the family's time zone, their time labels, and
 * the kid colour of each.
 */
import { effectiveTimeZone, wallTimeToUtc } from './dates';
import { formatTimeAt } from './time';
import type { CalendarEvent } from './types';

export interface EventView {
  id: string;
  title: string;
  /** Epoch ms. */
  start: number;
  end: number;
  allDay: boolean;
  kidIds: string[];
  icon: string;
}

/** From a Firestore event doc (Timestamps) to plain numbers. */
export function eventView(id: string, e: CalendarEvent): EventView {
  const ms = (t: unknown) =>
    typeof (t as { toMillis?: unknown })?.toMillis === 'function'
      ? (t as { toMillis: () => number }).toMillis()
      : Number(t);
  return {
    id,
    title: e.title,
    start: ms(e.start),
    end: ms(e.end),
    allDay: e.allDay === true,
    kidIds: Array.isArray(e.kidIds) ? e.kidIds : [],
    icon: e.icon || 'star',
  };
}

/** [start, end) of a yyyy-mm-dd day in the family's time zone, epoch ms. */
export function dayBounds(day: string, timeZone: string): [number, number] {
  const tz = effectiveTimeZone(timeZone);
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return [
    wallTimeToUtc(y, m, d, 0, 0, 0, tz).getTime(),
    wallTimeToUtc(y, m, d + 1, 0, 0, 0, tz).getTime(),
  ];
}

/** The day `n` days after `day` (yyyy-mm-dd). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Events on `day`: all-day ones first, then by start. A multi-day event shows on each day. */
export function eventsOn(events: readonly EventView[], day: string, timeZone: string): EventView[] {
  const [from, to] = dayBounds(day, timeZone);
  return events
    .filter((e) => e.start < to && (e.end > from || (e.end === e.start && e.start >= from)))
    .sort(
      (a, b) =>
        Number(b.allDay) - Number(a.allDay) || a.start - b.start || a.title.localeCompare(b.title),
    );
}

/** "3:30 pm", or "All day". */
export function timeLabel(e: EventView, timeZone: string): string {
  if (e.allDay) return 'All day';
  return formatTimeAt(e.start, timeZone, { ampm: true });
}

/** "Friday, Nov 13" for the week screen; "Today" and "Tomorrow" for the first two. */
export function dayLabel(day: string, today: string): string {
  if (day === today) return 'Today';
  if (day === addDays(today, 1)) return 'Tomorrow';
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(Date.UTC(y, m - 1, d));
}

/** One kid tagged: their colour and name. None or several: `sun` and "Everyone" / "A & B". */
export function whoFor(
  e: EventView,
  kids: readonly { id: string; name: string; color: string }[],
): { color: string; names: string } {
  const tagged = kids.filter((k) => e.kidIds.includes(k.id));
  if (tagged.length === 1) return { color: tagged[0]!.color, names: tagged[0]!.name };
  return {
    color: 'var(--sun)',
    names: tagged.length === 0 ? 'Everyone' : tagged.map((k) => k.name).join(' & '),
  };
}

/** "Tomorrow: Swim lessons 4:00 pm" (+ "and 2 more"), or null with nothing tomorrow. */
export function tomorrowLine(
  events: readonly EventView[],
  today: string,
  timeZone: string,
): string | null {
  const list = eventsOn(events, addDays(today, 1), timeZone);
  const first = list[0];
  if (!first) return null;
  const time = first.allDay ? '' : ` ${timeLabel(first, timeZone)}`;
  const more = list.length > 1 ? ` and ${list.length - 1} more` : '';
  return `Tomorrow: ${first.title}${time}${more}`;
}

/** Today and the next 7 days, each with its events (the week screen). */
export function week(
  events: readonly EventView[],
  today: string,
  timeZone: string,
): { day: string; label: string; events: EventView[] }[] {
  return Array.from({ length: 8 }, (_, i) => {
    const day = addDays(today, i);
    return { day, label: dayLabel(day, today), events: eventsOn(events, day, timeZone) };
  });
}
