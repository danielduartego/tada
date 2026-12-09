/** Pure ordering helpers (kids, tasks, videos): new rows go last; moving swaps neighbours. */

/** `order` for a new row: last + 1 (0 for the first). */
export function nextOrder(rows: readonly { order: number }[]): number {
  return rows.reduce((m, r) => Math.max(m, Number.isFinite(r.order) ? r.order : -1), -1) + 1;
}

/** The list with row `index` moved by `delta` (-1 up, +1 down); unchanged at the ends. */
export function moved<T>(rows: readonly T[], index: number, delta: -1 | 1): T[] {
  const to = index + delta;
  if (index < 0 || index >= rows.length || to < 0 || to >= rows.length) return [...rows];
  const next = [...rows];
  [next[index], next[to]] = [next[to]!, next[index]!];
  return next;
}


/** The list with row `from` moved to position `to` (clamped). */
export function movedTo<T>(rows: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= rows.length) return [...rows];
  const next = [...rows];
  const [row] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, row!);
  return next;
}

/**
 * Where a dragged row lands: the number of other rows whose middle is above the dragged
 * row's middle. `mids` are the rows' middles when the drag started.
 */
export function dropIndex(mids: readonly number[], from: number, center: number): number {
  return mids.filter((m, i) => i !== from && m < center).length;
}
