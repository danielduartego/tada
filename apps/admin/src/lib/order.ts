/** Ordered lists (kids, tasks, videos): new rows go last, reorder rewrites `order`. */
import { doc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { movedTo } from './ordering';

export { nextOrder } from './ordering';

/** Move row `from` to position `to`, writing `order` = position for every row that changed. */
export function reorder(
  pathOf: (id: string) => string,
  rows: readonly { id: string; order: number }[],
  from: number,
  to: number,
): Promise<void> {
  const batch = writeBatch(db);
  movedTo(rows, from, to).forEach((r, i) => {
    if (r.order !== i) batch.update(doc(db, pathOf(r.id)), { order: i });
  });
  return batch.commit();
}
