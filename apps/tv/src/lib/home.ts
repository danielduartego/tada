/** Pure helpers for the home and pairing screens (unit-tested in home.test.ts). */
import {
  effectiveTimeZone,
  formatOffset,
  formatTimeAt, utcOffsetMinutes, type Task } from '@tada/shared';

/** The footer's event slot on a day with nothing left (ThisWeek.dc.html's words; TASK-019). */
export const EMPTY_DAY = 'Free day';

/** Active tasks in routine order (Firestore already orders by `order`; this keeps it stable). */
export function activeTasks<T extends Pick<Task, 'active' | 'order'>>(tasks: readonly T[]): T[] {
  return tasks.filter((t) => t.active === true).sort((a, b) => a.order - b.order);
}

/** "9:41" style countdown, never negative. */
export function mmss(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** "ABC 234": a space in the middle makes six characters easier to read off a TV. */
export const spacedCode = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`;

/** Greeting for the top bar. */
export function greeting(now: number, timeZone: string): string {
  const h = Number(
    new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' }).format(now),
  );
  if (h < 12) return 'Good morning!';
  if (h < 18) return 'Good afternoon!';
  return 'Good evening!';
}

/** Big clock ("7:57", no AM/PM, as on the design) and date ("Tuesday, November 10"). */
export function clock(now: number, timeZone: string): { time: string; date: string } {
  const at = new Date(now);
  return {
    time: formatTimeAt(now, timeZone),
    date: new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    }).format(at),
  };
}

/**
 * Parent mode's time zone line, to confirm the clock on the Firestick:
 * "TV America/Toronto · Family America/Vancouver → America/Whitehorse · UTC-7".
 */
export function timeZoneLine(
  familyTz: string,
  now: number,
  tvTz: string = Intl.DateTimeFormat().resolvedOptions().timeZone,
  effective: (tz: string) => string = effectiveTimeZone,
): string {
  const eff = effective(familyTz);
  const family = eff === familyTz ? familyTz : `${familyTz} → ${eff}`;
  return `TV ${tvTz} · Family ${family} · ${formatOffset(utcOffsetMinutes(eff, new Date(now)))}`;
}
