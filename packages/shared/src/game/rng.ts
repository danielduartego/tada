/**
 * Team Quest randomness. Every random choice in the game takes an `Rng` (a function
 * returning [0, 1)), so tests pass a seeded one and get the same questions every run.
 */

/** A number in [0, 1), like Math.random. */
export type Rng = () => number;

/** Small seeded generator (mulberry32): fast, 32-bit state, good enough for a game. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [0, n). */
export const randInt = (rng: Rng, n: number): number =>
  n <= 1 ? 0 : Math.min(n - 1, Math.floor(rng() * n));

/** Integer in [min, max], both included. */
export const randBetween = (rng: Rng, min: number, max: number): number =>
  min + randInt(rng, max - min + 1);

/** One item of a non-empty list. */
export function pick<T>(rng: Rng, items: readonly T[]): T {
  if (items.length === 0) throw new Error('pick from an empty list');
  return items[randInt(rng, items.length)]!;
}

/** Fisher–Yates on a copy. */
export function shuffled<T>(rng: Rng, items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** `n` different items from `items` (all of them if there are fewer), in random order. */
export const sample = <T>(rng: Rng, items: readonly T[], n: number): T[] =>
  shuffled(rng, items).slice(0, Math.max(0, n));

/**
 * Index chosen with probability proportional to its weight. Weights must be ≥ 0 and not
 * all 0 (then it falls back to uniform).
 */
export function weightedIndex(rng: Rng, weights: readonly number[]): number {
  const total = weights.reduce((s, w) => s + Math.max(0, w), 0);
  if (total <= 0) return randInt(rng, weights.length);
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= Math.max(0, weights[i]!);
    if (r < 0) return i;
  }
  return weights.length - 1;
}
