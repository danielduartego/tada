/**
 * Pure writers for Schedule: each returns the new `settings` maps to save with
 * updateDoc({ 'settings.leaveTimes': …, 'settings.destinations': … }).
 */
import type { FamilySettings, TimeOfDay, Weekday } from '@tada/shared';

export const WEEKDAYS: readonly Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const SCHOOL_DAYS: readonly Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
export const DAY_NAMES: Record<Weekday, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};
export const DEFAULT_LEAVE: TimeOfDay = '08:15';

export type DayMaps = Pick<FamilySettings, 'leaveTimes'> & {
  destinations: NonNullable<FamilySettings['destinations']>;
};

/**
 * The current maps. Reads an old single `destination` string into every leave day, and
 * for a family that never set destinations, defaults weekdays with a leave time to School.
 */
export function dayMaps(settings: FamilySettings): DayMaps {
  const leaveTimes = { ...settings.leaveTimes };
  const destinations = { ...(settings.destinations ?? {}) };
  const legacy = (settings as { destination?: unknown }).destination;
  const fallback =
    typeof legacy === 'string' && legacy.trim()
      ? legacy.trim()
      : settings.destinations === undefined
        ? 'School'
        : null;
  if (fallback) {
    for (const d of WEEKDAYS) {
      if (!leaveTimes[d] || destinations[d]) continue;
      if (fallback !== 'School' || SCHOOL_DAYS.includes(d)) destinations[d] = fallback;
    }
  }
  return { leaveTimes, destinations };
}

/** Turn a day on (with a leave time, and "School" on weekdays) or off (gone from both maps). */
export function setDayOn(maps: DayMaps, day: Weekday, on: boolean): DayMaps {
  const leaveTimes = { ...maps.leaveTimes };
  const destinations = { ...maps.destinations };
  if (on) {
    leaveTimes[day] ??= maps.leaveTimes.mon ?? DEFAULT_LEAVE;
    if (!destinations[day] && SCHOOL_DAYS.includes(day)) destinations[day] = 'School';
  } else {
    delete leaveTimes[day];
    delete destinations[day];
  }
  return { leaveTimes, destinations };
}

export function setLeaveTime(maps: DayMaps, day: Weekday, time: TimeOfDay): DayMaps {
  return { ...maps, leaveTimes: { ...maps.leaveTimes, [day]: time } };
}

export function setDestination(maps: DayMaps, day: Weekday, place: string): DayMaps {
  const destinations = { ...maps.destinations };
  const v = place.trim().slice(0, 40);
  if (v) destinations[day] = v;
  else delete destinations[day];
  return { ...maps, destinations };
}

/** Copy Monday's leave time and destination to Tuesday–Friday (Monday off turns them off). */
export function copyMondayToWeekdays(maps: DayMaps): DayMaps {
  let next = maps;
  for (const d of SCHOOL_DAYS.slice(1)) {
    const on = !!maps.leaveTimes.mon;
    next = setDayOn(next, d, on);
    if (on) {
      next = setLeaveTime(next, d, maps.leaveTimes.mon!);
      next = setDestination(next, d, maps.destinations.mon ?? '');
    }
  }
  return next;
}

/** "HH:mm" for an <input type=time> value, or null if it isn't one. */
export function cleanTime(v: string): TimeOfDay | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)/.exec(v);
  return m ? `${m[1]}:${m[2]}` : null;
}
