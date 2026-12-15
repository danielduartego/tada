/**
 * Cartoon minutes accounting (pure, unit-tested). Only time the player reports as
 * playing counts: the meter runs between `play` and `pause` (pause, buffering, ended,
 * an error, Back, Time to go).
 *
 * `days/{today}.minutesWatched` is a whole number (rules: int 0–1440), so the TV also
 * keeps the exact milliseconds locally and starts from whichever is larger. Leaving and
 * coming back on the same TV loses nothing; another TV may give back under a minute.
 */

export const MINUTE = 60_000;
/** The warning chime and "2 minutes left". */
export const WARN_AT_MS = 2 * MINUTE;
/** How often minutesWatched is saved while the player is open. */
export const SAVE_EVERY_MS = 30_000;

export interface Meter {
  /** Playing time already banked. */
  usedMs: number;
  /** When the current playing stretch started, or null while not playing. */
  since: number | null;
}

export const newMeter = (usedMs: number): Meter => ({ usedMs: Math.max(0, usedMs), since: null });

/** Starts counting (a second `play` while playing changes nothing). */
export function play(m: Meter, at: number): Meter {
  return m.since === null ? { ...m, since: at } : m;
}

/** Stops counting and banks the stretch. */
export function pause(m: Meter, at: number): Meter {
  return m.since === null ? m : { usedMs: m.usedMs + Math.max(0, at - m.since), since: null };
}

export const usedMs = (m: Meter, at: number): number =>
  m.usedMs + (m.since === null ? 0 : Math.max(0, at - m.since));

/** Milliseconds left of today's allowance, never below 0. */
export const leftMs = (limitMinutes: number, used: number): number =>
  Math.max(0, limitMinutes * MINUTE - used);

/** Just after leave time still reads 0, until Time to go covers the screen. */
const LEAVING_MS = 5_000;

/**
 * The time left to show (TASK-045): the allowance or the time to go, whichever comes
 * first. No leave time today (null), or one already gone: the allowance.
 */
export function leftBeforeLeaving(allowanceMs: number, now: number, leaveAt: number | null): number {
  if (leaveAt === null || now - leaveAt >= LEAVING_MS) return allowanceMs;
  return Math.min(allowanceMs, Math.max(0, leaveAt - now));
}

/** Where today's meter starts: the saved minutes or this TV's exact count, whichever is more. */
export const startingUsedMs = (savedMinutes: number | undefined, localMs: number | null): number =>
  Math.max((savedMinutes ?? 0) * MINUTE, localMs ?? 0);

/** The value for `minutesWatched`: whole minutes, within the rules' 0–1440. */
export const minutesToSave = (used: number): number =>
  Math.min(1440, Math.max(0, Math.floor(used / MINUTE)));

/** The badge: whole minutes left, rounded up (so "1 min" until it's over). */
export const badgeMinutes = (left: number): number => Math.ceil(left / MINUTE);

/**
 * True once, when the time left drops to 2 minutes or less. Starting a session already
 * under 2 minutes doesn't fire it (that kid already heard it, or chose to come back).
 */
export function warningDue(prevLeft: number, left: number, fired: boolean): boolean {
  return !fired && left > 0 && prevLeft > WARN_AT_MS && left <= WARN_AT_MS;
}

/** The next video in a looping list (delta 1) or the previous one (delta -1). */
export const stepIndex = (i: number, n: number, delta: number): number =>
  n === 0 ? 0 : (((i + delta) % n) + n) % n;

/** Local key for this TV's exact count, per family and day. */
export const watchedKey = (familyId: string, day: string) => `tada.watched.${familyId}.${day}`;
