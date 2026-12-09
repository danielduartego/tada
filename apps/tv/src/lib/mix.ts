/**
 * Today's cartoon mix (TASK-017), pure and unit-tested in mix.test.ts. The first Watch
 * press of the day builds `days/{today}.playlist`; every later press and every TV in the
 * family reuses it. Day docs' `played` lists what was really watched (≥ 30 s).
 */

/** A video counts as played after this much playing time. */
export const PLAYED_AFTER_MS = 30_000;
/** Rules cap `days.played` at this many ids. */
export const MAX_PLAYED = 50;
/** Rules cap `days.playlist` at this many ids. */
export const MAX_PLAYLIST = 200;

/** Uniform integer in [0, n). */
export type RandomInt = (n: number) => number;

/** Uniform integer in [0, n) from crypto.getRandomValues, without modulo bias. */
export const cryptoRandomInt: RandomInt = (n) => {
  if (n <= 1) return 0;
  const limit = Math.floor(0x1_0000_0000 / n) * n;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0]! < limit) return buf[0]! % n;
  }
};

/** Fisher–Yates on a copy. */
export function shuffle<T>(items: readonly T[], random: RandomInt = cryptoRandomInt): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const unique = (ids: readonly string[]) => [...new Set(ids)];

export type MixFallback = 'none' | 'yesterdayOnly' | 'all';

export interface Mix {
  playlist: string[];
  /** 'none': nothing from the last 2 days; otherwise the list was too short for that. */
  fallback: MixFallback;
}

/**
 * Today's playlist: every video not played on either of the previous 2 days, shuffled.
 * With nothing left, exclude only yesterday's; then use every video.
 */
export function buildPlaylist(
  videoIds: readonly string[],
  yesterdayPlayed: readonly string[],
  dayBeforePlayed: readonly string[],
  random: RandomInt = cryptoRandomInt,
): Mix {
  const all = unique(videoIds);
  const yesterday = new Set(yesterdayPlayed);
  const both = new Set([...yesterdayPlayed, ...dayBeforePlayed]);
  const steps: [MixFallback, string[]][] = [
    ['none', all.filter((id) => !both.has(id))],
    ['yesterdayOnly', all.filter((id) => !yesterday.has(id))],
    ['all', all],
  ];
  const [fallback, pick] = steps.find(([, ids]) => ids.length > 0) ?? ['none', []];
  return { playlist: shuffle(pick, random).slice(0, MAX_PLAYLIST), fallback };
}

/**
 * The order this session plays: today's playlist (videos since removed are dropped),
 * then videos added after it was built that weren't played in the last 2 days, in random
 * order. The player loops this whole list, so the playlist comes round again.
 */
export function playOrder(
  videoIds: readonly string[],
  playlist: readonly string[],
  excluded: readonly string[],
  random: RandomInt = cryptoRandomInt,
): string[] {
  const exists = new Set(videoIds);
  const today = unique(playlist).filter((id) => exists.has(id));
  const inToday = new Set(today);
  const skip = new Set(excluded);
  const extra = unique(videoIds).filter((id) => !inToday.has(id) && !skip.has(id));
  const order = [...today, ...shuffle(extra, random)];
  // Every playlist video was removed and the rest were watched lately: play them anyway.
  return order.length > 0 ? order : shuffle(unique(videoIds), random);
}

/** A day doc's id list (`playlist` / `played`), tolerating missing or odd values. */
export const idList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
