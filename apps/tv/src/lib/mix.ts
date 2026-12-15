/**
 * Today's cartoon mix (TASK-017), pure and unit-tested in mix.test.ts. The first Watch
 * press of the day builds `days/{today}.playlist`; every later press and every TV in the
 * family reuses it. Day docs' `played` lists what was really watched (≥ 30 s).
 */

/** A video counts as played after this much playing time. */
export const PLAYED_AFTER_MS = 30_000;
/** Rules cap `days.played` at this many ids. */
export const MAX_PLAYED = 50;
/** How many days of `played` the rotation looks back on. */
export const HISTORY_DAYS = 90;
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

/**
 * Today's playlist (TASK-045): a rotation over every video. Never played first, then the
 * ones played longest ago, so a video comes back only after the others had their turn.
 * `history` is each earlier day's `played`, oldest day first.
 *
 * Videos last played on the same day are shuffled, so each time round has a new order. A
 * day where one time round ended and the next began (a video came up again) is shuffled
 * in two parts, or a video could get two turns before another's one.
 */
export function buildPlaylist(
  videoIds: readonly string[],
  history: readonly (readonly string[])[],
  random: RandomInt = cryptoRandomInt,
): string[] {
  const all = unique(videoIds);
  const exists = new Set(all);
  /** Groups in the order played; a video stays only in the last one it's in. */
  const groups: string[][] = [];
  const lastGroup = new Map<string, number>();
  let round = new Set<string>();
  for (const day of history) {
    groups.push([]);
    for (const id of unique(day)) {
      if (!exists.has(id)) continue;
      if (round.has(id)) {
        round = new Set();
        groups.push([]);
      }
      round.add(id);
      groups.at(-1)!.push(id);
      lastGroup.set(id, groups.length - 1);
    }
  }
  const never = all.filter((id) => !lastGroup.has(id));
  const again = groups.flatMap((ids, i) =>
    shuffle(
      ids.filter((id) => lastGroup.get(id) === i),
      random,
    ),
  );
  return [...shuffle(never, random), ...again].slice(0, MAX_PLAYLIST);
}

/**
 * The order this session plays: what's left of today's playlist (videos since removed are
 * dropped), then videos missing from it (added since) in random order, then today's played
 * ones, earliest first. So pressing Watch again goes on instead of starting over.
 */
export function playOrder(
  videoIds: readonly string[],
  playlist: readonly string[],
  playedToday: readonly string[],
  random: RandomInt = cryptoRandomInt,
): string[] {
  const exists = new Set(videoIds);
  const played = unique(playedToday).filter((id) => exists.has(id));
  const done = new Set(played);
  const next = unique(playlist).filter((id) => exists.has(id) && !done.has(id));
  const known = new Set([...next, ...played]);
  const added = unique(videoIds).filter((id) => !known.has(id));
  return [...next, ...shuffle(added, random), ...played];
}

/** A day doc's id list (`playlist` / `played`), tolerating missing or odd values. */
export const idList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
