/**
 * Spatial D-pad navigation, ported from Black Pearl's src/tv.js `nearest()`.
 * Pure geometry so it can be unit-tested without a DOM.
 */

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const KEY_TO_DIRECTION: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

/** Overlap allowed before a candidate counts as "behind" the current element. */
const TOLERANCE = 2;
/** Off-axis distance weighs double, so the move stays in its row or column. */
const CROSS_WEIGHT = 2;

/**
 * Returns the index of the best candidate in `dir` from `cur`, or -1 if none.
 * Score = gap along the direction + 2 × centre offset across it.
 */
export function nearest(cur: Rect, candidates: readonly Rect[], dir: Direction): number {
  const cx = (cur.left + cur.right) / 2;
  const cy = (cur.top + cur.bottom) / 2;
  let best = -1;
  let bestScore = Infinity;

  candidates.forEach((b, i) => {
    const bx = (b.left + b.right) / 2;
    const by = (b.top + b.bottom) / 2;
    let main: number;
    let cross: number;
    switch (dir) {
      case 'right':
        if (b.left < cur.right - TOLERANCE) return;
        main = b.left - cur.right;
        cross = Math.abs(by - cy);
        break;
      case 'left':
        if (b.right > cur.left + TOLERANCE) return;
        main = cur.left - b.right;
        cross = Math.abs(by - cy);
        break;
      case 'down':
        if (b.top < cur.bottom - TOLERANCE) return;
        main = b.top - cur.bottom;
        cross = Math.abs(bx - cx);
        break;
      case 'up':
        if (b.bottom > cur.top + TOLERANCE) return;
        main = cur.top - b.bottom;
        cross = Math.abs(bx - cx);
        break;
    }
    const score = main + cross * CROSS_WEIGHT;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });

  return best;
}
