/**
 * The one time-of-day formatter for the TV and the admin (unit-tested in time.test.ts):
 * 12-hour, no leading zero, as on the artboards ("8:15", "3:30 pm").
 *
 * Without `ampm` it's the bare time (clock, countdown, leave time, admin Today); with it,
 * " am" / " pm" for lists that span the day (This week, Calendar, Schedule rows).
 */
import { effectiveTimeZone } from './dates';

export interface TimeFormat {
  /** Add " am" / " pm". */
  ampm?: boolean;
}

/** 0–23 h and 0–59 min → "12:05", "8:15", "1:30 pm". */
export function formatTime(
  hours: number,
  minutes: number,
  { ampm = false }: TimeFormat = {},
): string {
  const h = ((Math.trunc(hours) % 24) + 24) % 24;
  const m = ((Math.trunc(minutes) % 60) + 60) % 60;
  const t = `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')}`;
  return ampm ? `${t} ${h < 12 ? 'am' : 'pm'}` : t;
}

/** A stored "HH:mm" ("08:15", "19:38") → "8:15" / "7:38 pm". Anything else comes back as is. */
export function formatTimeOfDay(t: string, opts?: TimeFormat): string {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(t);
  return m ? formatTime(Number(m[1]), Number(m[2]), opts) : t;
}

/** The time of an instant in `timeZone` (the family's effective zone is applied). */
export function formatTimeAt(ms: number, timeZone: string, opts?: TimeFormat): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: effectiveTimeZone(timeZone),
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(ms));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? '0');
  return formatTime(get('hour'), get('minute'), opts);
}
