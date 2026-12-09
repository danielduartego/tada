/**
 * A slow Firestick (TASK-027): Fire OS keeps YouTube and Netflix in memory and apps can't
 * close them, so the cartoon player recovers by itself (TASK-026) and parents get a tip in
 * Settings › TVs. The TV writes `devices/{id}.lastSlowAt` after a burst of stall
 * recoveries and `lastSmoothAt` (once a day) after a calm session; the admin highlights
 * the tip from a slow day until a later smooth day. Pure, unit-tested.
 */
import { ymd } from './dates';
import type { Device } from './types';

/** More than this many stall recoveries… */
export const SLOW_RECOVERIES = 3;
/** …within this window is a slow TV. */
export const SLOW_WINDOW_MS = 5 * 60_000;
/** A session that played this long without a slow burst counts as a smooth day. */
export const SMOOTH_PLAY_MS = 5 * 60_000;

export const SLOW_TV_TIP =
  'Cartoons stuttering? Close YouTube and Netflix on the TV first (Settings › Applications › Manage installed applications › Force stop), or restart the TV stick.';

/** Whether the recoveries (epoch ms) include more than 3 within any 5 minutes up to `now`. */
export function isSlowBurst(recoveries: readonly number[], now: number): boolean {
  return recoveries.filter((t) => t <= now && now - t < SLOW_WINDOW_MS).length > SLOW_RECOVERIES;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Whole days from yyyy-mm-dd `a` to `b`. */
const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** The hour (0–23) of `at` in `timeZone`. */
function hourIn(at: number, timeZone: string): number {
  const h = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' })
    .formatToParts(new Date(at))
    .find((p) => p.type === 'hour')?.value;
  return Number(h ?? 0);
}

/**
 * "Your TV was slow this morning" while the last slow day hasn't been followed by a smooth
 * day, else null. `when`: this morning, today, yesterday, on Monday, or on Dec 1.
 */
export function slowNotice(
  device: Pick<Device, 'lastSlowAt' | 'lastSmoothAt'>,
  now: number,
  timeZone: string,
): string | null {
  const slow = device.lastSlowAt?.toMillis?.();
  if (slow === undefined) return null;
  const slowDay = ymd(new Date(slow), timeZone);
  const smooth = device.lastSmoothAt?.toMillis?.();
  if (smooth !== undefined && ymd(new Date(smooth), timeZone) > slowDay) return null;
  const days = daysBetween(slowDay, ymd(new Date(now), timeZone));
  let when: string;
  if (days <= 0) when = hourIn(slow, timeZone) < 12 ? 'this morning' : 'today';
  else if (days === 1) when = 'yesterday';
  else if (days < 7) when = `on ${WEEKDAYS[new Date(`${slowDay}T12:00:00Z`).getUTCDay()]}`;
  else when = `on ${MONTHS[Number(slowDay.slice(5, 7)) - 1]} ${Number(slowDay.slice(8, 10))}`;
  return `Your TV was slow ${when}`;
}
