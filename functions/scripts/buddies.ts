/**
 * The buddies migration (TASK-011), shared by `npm run migrate:buddies` and the emulator
 * seed: every kid gets a buddy shape (by order) and a colour from the new palette
 * (old coral → Tomato, teal → Lagoon, lilac → Grape, sun → Honey, anything else by order).
 * Idempotent: kids that already have both are left alone.
 */
import type { Firestore } from 'firebase-admin/firestore';
import { FAMILIES, kidsCol, migrateKid } from '@tada/shared';

export interface KidChange {
  path: string;
  name: string;
  changes: Record<string, string>;
}

export async function migrateBuddies(db: Firestore, write: boolean): Promise<KidChange[]> {
  const out: KidChange[] = [];
  const families = await db.collection(FAMILIES).get();
  for (const fam of families.docs) {
    const kids = await db.collection(kidsCol(fam.id)).orderBy('order').get();
    for (const [i, kid] of kids.docs.entries()) {
      const data = kid.data();
      const changes = migrateKid(data, i);
      if (!changes) continue;
      out.push({ path: kid.ref.path, name: String(data.name ?? kid.id), changes });
      if (write) await kid.ref.update(changes);
    }
  }
  return out;
}
