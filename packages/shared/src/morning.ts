/**
 * Pure morning logic for the home screen and the two full screens (unit-tested in
 * morning.test.ts). Times are computed in the family's timezone.
 */
import { KID_COLORS, kidColorFor } from './brand';
import { effectiveTimeZone } from './dates';
import { formatTimeOfDay } from './time';
import type {
  CartoonOverride,
  Day,
  FamilySettings,
  TimestampLike,
  UnlockRule,
  Weekday,
} from './types';

/** Kid colours (docs/design/rebrand): Tomato, Lagoon, Grape, Honey. */
export const KID_PALETTE = KID_COLORS;

/**
 * The kid's colour in the tada palette: kept, mapped from a v1 colour (before the buddies
 * migration has run), or a palette colour by position.
 */
export const kidColor = (color: string | undefined | null, index: number): string =>
  kidColorFor(color, index);

const WEEKDAYS: Record<string, Weekday> = {
  Mon: 'mon',
  Tue: 'tue',
  Wed: 'wed',
  Thu: 'thu',
  Fri: 'fri',
  Sat: 'sat',
  Sun: 'sun',
};

/** Weekday and seconds since local midnight of `now` in `timeZone`. */
export function localTime(now: number, timeZone: string): { weekday: Weekday; seconds: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: effectiveTimeZone(timeZone),
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(now));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '0';
  return {
    weekday: WEEKDAYS[get('weekday')] ?? 'mon',
    seconds: Number(get('hour')) * 3600 + Number(get('minute')) * 60 + Number(get('second')),
  };
}

/** "08:15" → seconds since midnight, or null if it isn't a valid HH:mm. */
export function parseTimeOfDay(t: string | undefined): number | null {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(t ?? '');
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 : null;
}

/** Epoch ms of `HH:mm` on the same local day as `now`. */
function sameDayAt(now: number, timeZone: string, seconds: number): number {
  return now + (seconds - localTime(now, timeZone).seconds) * 1000 - (now % 1000);
}

export interface Leave {
  /** Epoch ms of today's leave time. */
  at: number;
  /** "8:15" (12-hour, no am/pm, as on the TV and admin Today) */
  label: string;
  destination: string | null;
}

/**
 * Where the family goes on `weekday`. Reads `destinations` (per weekday) and, for older
 * docs, a single `destination` string that applies to every day with a leave time.
 */
export function destinationFor(settings: FamilySettings, weekday: Weekday): string | null {
  if (!settings.leaveTimes[weekday]) return null;
  const perDay = settings.destinations?.[weekday];
  if (typeof perDay === 'string' && perDay.trim()) return perDay.trim();
  const legacy = (settings as { destination?: unknown }).destination;
  return typeof legacy === 'string' && legacy.trim() ? legacy.trim() : null;
}

/** Today's leave time, or null when today has none. */
export function leaveToday(now: number, settings: FamilySettings, timeZone: string): Leave | null {
  const { weekday } = localTime(now, timeZone);
  const raw = settings.leaveTimes[weekday];
  const secs = parseTimeOfDay(raw);
  if (secs === null || raw === undefined) return null;
  return {
    at: sameDayAt(now, timeZone, secs),
    label: formatTimeOfDay(raw),
    destination: destinationFor(settings, weekday),
  };
}

export type CountdownTone = 'go' | 'warn' | 'late';

export interface Countdown {
  leave: Leave;
  /** Whole minutes left, rounded up (0 at leave time). */
  minutes: number;
  /** Bar fill, 1 at the start of the morning window down to 0 at leave time. */
  fraction: number;
  tone: CountdownTone;
}

/**
 * The top-bar countdown: from the start of the morning window until leave time.
 * null when today has no leave time or it's outside that span (the card is hidden).
 */
export function countdown(
  now: number,
  settings: FamilySettings,
  timeZone: string,
): Countdown | null {
  const leave = leaveToday(now, settings, timeZone);
  if (!leave) return null;
  const left = leave.at - now;
  if (left <= 0) return null;
  const startSecs = parseTimeOfDay(settings.morningWindow.start);
  const start = startSecs === null ? leave.at - 3600_000 : sameDayAt(now, timeZone, startSecs);
  if (now < start || start >= leave.at) return null;
  const minutes = Math.ceil(left / 60_000);
  return {
    leave,
    minutes,
    fraction: Math.min(1, Math.max(0, left / (leave.at - start))),
    tone: minutes <= 5 ? 'late' : minutes <= 15 ? 'warn' : 'go',
  };
}

/** Always on the list; clothing from the weather card joins them in Phase 5. */
export const BEFORE_THE_DOOR = [
  { icon: 'shoes', label: 'Shoes' },
  { icon: 'backpack', label: 'Backpack' },
] as const;

/** How long Time to go stays up before returning home on its own. */
export const TIME_TO_GO_MS = 10 * 60_000;

/** Time to go is shown from leave time for 10 minutes (Phase 5 calls this). */
export function shouldShowTimeToGo(
  now: number,
  settings: FamilySettings,
  timeZone: string,
): boolean {
  const leave = leaveToday(now, settings, timeZone);
  return leave !== null && now >= leave.at && now < leave.at + TIME_TO_GO_MS;
}

export interface KidProgress {
  kidId: string;
  done: number;
  total: number;
}

/** Done counts per kid for today's routine; completions of removed tasks don't count. */
export function progress(
  kidIds: readonly string[],
  taskIds: readonly string[],
  day: Pick<Day, 'kids'> | null | undefined,
): KidProgress[] {
  return kidIds.map((kidId) => {
    const completed = day?.kids?.[kidId]?.completed ?? {};
    return {
      kidId,
      done: taskIds.filter((t) => t in completed).length,
      total: taskIds.length,
    };
  });
}

const finished = (p: KidProgress) => p.total > 0 && p.done >= p.total;

/**
 * The unlock rule: "both" needs every kid done, "perKid" any kid done. A Parent-mode
 * override wins. Cartoon time unlocked is shown once when this turns true (Phase 3).
 */
export function cartoonUnlocked(
  rule: UnlockRule,
  kids: readonly KidProgress[],
  override?: CartoonOverride,
): boolean {
  if (override === 'unlocked') return true;
  if (override === 'locked') return false;
  if (kids.length === 0) return false;
  return rule === 'perKid' ? kids.some(finished) : kids.every(finished);
}

/** Minutes before leave time when a warning plays (spec: 10, 5 and 1). */
export const WARNINGS = [10, 5, 1] as const;
export type Warning = (typeof WARNINGS)[number];

/**
 * The warning to play now, if any: a threshold is due during the minute after the
 * countdown crosses it, and only if it hasn't played yet. A TV switched on with 7 minutes
 * left plays the 5 and 1, not a late 10.
 */
export function dueWarning(msLeft: number, played: ReadonlySet<Warning>): Warning | null {
  for (const w of WARNINGS) {
    const at = w * 60_000;
    if (msLeft <= at && msLeft > at - 60_000 && !played.has(w)) return w;
  }
  return null;
}

/**
 * Cartoon time opens by itself once a day: when the rule is met, today's doc has no
 * `cartoonUnlockedAt` yet, and the doc comes from the server (a stale cache can't
 * reopen it after a reload).
 */
export function shouldOpenCartoon(o: {
  unlocked: boolean;
  unlockedAt: TimestampLike | undefined | null;
  fromCache: boolean;
}): boolean {
  return o.unlocked && !o.unlockedAt && !o.fromCache;
}

export type FocusTarget = { kidId: string; taskId: string } | 'cartoon';

/**
 * Where focus goes after `kidId` finishes `taskId`: that kid's next undone task (after
 * this one, wrapping), then the next kid's first undone task (in kid order, wrapping),
 * then the cartoon tile. `done` already includes the task just finished.
 */
export function nextFocus(
  kidIds: readonly string[],
  taskIds: readonly string[],
  done: (kidId: string, taskId: string) => boolean,
  kidId: string,
  taskId: string,
): FocusTarget {
  const t0 = Math.max(0, taskIds.indexOf(taskId));
  for (let i = 1; i <= taskIds.length; i++) {
    const t = taskIds[(t0 + i) % taskIds.length]!;
    if (!done(kidId, t)) return { kidId, taskId: t };
  }
  const k0 = Math.max(0, kidIds.indexOf(kidId));
  for (let i = 1; i < kidIds.length; i++) {
    const k = kidIds[(k0 + i) % kidIds.length]!;
    const t = taskIds.find((t) => !done(k, t));
    if (t) return { kidId: k, taskId: t };
  }
  return 'cartoon';
}

/** At most one prompt per tile every `gapMs`, so arrowing around isn't noisy. */
export function promptAllowed(last: number | undefined, now: number, gapMs = 3000): boolean {
  return last === undefined || now - last >= gapMs;
}
