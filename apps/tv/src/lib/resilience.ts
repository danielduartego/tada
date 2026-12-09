/**
 * Offline banner and burn-in guard (SPEC "Risks"), pure and unit-tested:
 * - the banner shows once Firestore has been disconnected for more than 30 s;
 * - the whole layout shifts a few pixels every 5 minutes;
 * - outside the morning window, after 10 minutes with no key press, the screen dims to 60%.
 */
import type { FamilySettings } from '@tada/shared';
import { localTime, parseTimeOfDay } from '@tada/shared';

export const OFFLINE_BANNER_MS = 30_000;
export const SHIFT_EVERY_MS = 5 * 60_000;
export const IDLE_DIM_MS = 10 * 60_000;
/** Dimmed brightness (the overlay is black at 1 − DIM_LEVEL). */
export const DIM_LEVEL = 0.6;

/** Offsets in px, a slow loop around the centre; never more than 4 px from it. */
export const SHIFTS: readonly (readonly [x: number, y: number])[] = [
  [0, 0],
  [3, -2],
  [4, 2],
  [1, 4],
  [-2, 3],
  [-4, 0],
  [-3, -3],
  [0, -4],
];

/** The layout offset for this 5-minute slot. */
export function burnInShift(now: number): { x: number; y: number } {
  const i = Math.floor(now / SHIFT_EVERY_MS) % SHIFTS.length;
  const [x, y] = SHIFTS[(i + SHIFTS.length) % SHIFTS.length]!;
  return { x, y };
}

/**
 * When the TV went offline: kept while still offline, the current time when it just went
 * offline, null once back online.
 */
export function offlineSince(prev: number | null, offline: boolean, now: number): number | null {
  if (!offline) return null;
  return prev ?? now;
}

export const showOfflineBanner = (since: number | null, now: number) =>
  since !== null && now - since > OFFLINE_BANNER_MS;

/** Inside the family's morning window (start inclusive, end exclusive; may cross midnight). */
export function inMorningWindow(now: number, settings: FamilySettings, timeZone: string): boolean {
  const start = parseTimeOfDay(settings.morningWindow?.start);
  const end = parseTimeOfDay(settings.morningWindow?.end);
  if (start === null || end === null || start === end) return false;
  const { seconds } = localTime(now, timeZone);
  return start < end ? seconds >= start && seconds < end : seconds >= start || seconds < end;
}

/** Dim outside the morning window after 10 idle minutes; never while cartoons play. */
export function shouldDim(o: {
  now: number;
  lastInputAt: number;
  morning: boolean;
  playing: boolean;
}): boolean {
  return !o.morning && !o.playing && o.now - o.lastInputAt >= IDLE_DIM_MS;
}
