import type { AgeKey, DateKey } from './types';

/** UTC offset of `timeZone` at `at`, in minutes (e.g. -420 for UTC-7). */
export function utcOffsetMinutes(timeZone: string, at: Date): number {
  const name =
    new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
      .formatToParts(at)
      .find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  if (!m) return 0;
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
}

/**
 * The instant when the wall clock in `timeZone` reads y-m-d h:mi:s (month 1–12). In a
 * spring-forward gap it lands an hour later; in the repeated fall-back hour, on the
 * first one. Callers pass an already effective time zone.
 */
export function wallTimeToUtc(
  y: number,
  mo: number,
  d: number,
  h: number,
  mi: number,
  s: number,
  timeZone: string,
): Date {
  const wall = Date.UTC(y, mo - 1, d, h, mi, s);
  const first = wall - utcOffsetMinutes(timeZone, new Date(wall)) * 60_000;
  const offset = utcOffsetMinutes(timeZone, new Date(first));
  return new Date(wall - offset * 60_000);
}

/** "UTC-7", "UTC+5:30", "UTC". */
export function formatOffset(minutes: number): string {
  if (minutes === 0) return 'UTC';
  const a = Math.abs(minutes);
  const mm = a % 60;
  return `UTC${minutes < 0 ? '-' : '+'}${Math.floor(a / 60)}${mm ? `:${String(mm).padStart(2, '0')}` : ''}`;
}

/**
 * Zones whose rules changed recently enough that a runtime's tz database may be stale,
 * with a probe date after the change, the correct offset then, and a zone that old
 * databases already have right.
 *
 * British Columbia moved to permanent daylight time (UTC-7) on 2026-03-08. Older data
 * (Node 22, some Android WebViews) still puts America/Vancouver at UTC-8 in winter.
 * Yukon (America/Whitehorse) has been permanent UTC-7 since 2020.
 */
const STALE_ZONES: Record<string, { probe: Date; offset: number; fallback: string }> = {
  'America/Vancouver': {
    probe: new Date('2026-12-01T12:00:00Z'),
    offset: -7 * 60,
    fallback: 'America/Whitehorse',
  },
};

const effective = new Map<string, string>();

/**
 * The zone to compute with for a family timezone: `tz` itself, or a stand-in when this
 * runtime's tz data is out of date for it (see STALE_ZONES). Memoized per zone.
 * `probe` is injectable so tests can simulate stale and current data.
 */
export function effectiveTimeZone(
  tz: string,
  probe: (timeZone: string, at: Date) => number = utcOffsetMinutes,
): string {
  const memo = probe === utcOffsetMinutes;
  if (memo && effective.has(tz)) return effective.get(tz)!;
  const rule = STALE_ZONES[tz];
  let result = tz;
  if (rule) {
    try {
      if (probe(tz, rule.probe) !== rule.offset) result = rule.fallback;
    } catch {
      result = rule.fallback;
    }
  }
  if (memo) effective.set(tz, result);
  return result;
}

/** The calendar date of `date` in `timeZone`, as yyyy-mm-dd (the days/{id} key). */
export function ymd(date: Date, timeZone: string): DateKey {
  // en-CA formats as yyyy-mm-dd.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: effectiveTimeZone(timeZone),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Whole years between a yyyy-mm-dd birthday and a yyyy-mm-dd day. */
export function ageInYears(birthday: DateKey, today: DateKey): number {
  const [by, bm, bd] = birthday.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number];
  const hadBirthday = tm > bm || (tm === bm && td >= bd);
  return ty - by - (hadBirthday ? 0 : 1);
}

/** Development-content bucket for an age; under 4 is 3y, 5 and up is 5y. */
export function ageKey(age: number): AgeKey {
  if (age <= 3) return '3y';
  if (age === 4) return '4y';
  return '5y';
}
