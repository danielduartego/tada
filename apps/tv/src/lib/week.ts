/**
 * This week (ThisWeek.dc.html), pure and unit-tested: seven columns from today, with
 * short labels ("Today 12", "Fri 13") and the kid filter.
 */
import { addDays, eventsOn, type EventView } from '@tada/shared';

/** 'all' or a kid id. A kid sees their own events and everyone's (untagged) ones. */
export type WeekFilter = string;

export const forKid = (events: readonly EventView[], filter: WeekFilter): EventView[] =>
  filter === 'all' ? [...events] : events.filter((e) => e.kidIds.length === 0 || e.kidIds.includes(filter));

export interface WeekColumn {
  day: string;
  /** "Today", or the short weekday ("Fri"). */
  name: string;
  /** Day of the month. */
  num: number;
  events: EventView[];
}

export function weekColumns(
  events: readonly EventView[],
  today: string,
  timeZone: string,
  filter: WeekFilter = 'all',
  days = 7,
): WeekColumn[] {
  const shown = forKid(events, filter);
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(today, i);
    const [y, m, d] = day.split('-').map(Number) as [number, number, number];
    const name =
      i === 0
        ? 'Today'
        : new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' }).format(
            Date.UTC(y, m - 1, d),
          );
    return { day, name, num: d, events: eventsOn(shown, day, timeZone) };
  });
}
