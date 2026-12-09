/**
 * Backfill for kids' name clips (TASK-018), pure part. Kids made before kidNameVoice have
 * no clip and won't get one until their doc changes, so the backfill writes the smallest
 * change that makes the deployed trigger run (nameVoiceAction then says "make").
 */
import type { Firestore } from 'firebase-admin/firestore';
import { FAMILY_COLLECTIONS, nameVoiceAction, type Kid } from '@tada/shared';

export type KidVoiceFields = Partial<
  Pick<Kid, 'name' | 'nameAudioUrl' | 'nameAudioBy' | 'nameAudioFor'>
>;

/** The patch that asks for a clip, or null when the kid has one (or a parent's recording). */
export function backfillPatch(kid: KidVoiceFields): Record<string, string> | null {
  if (nameVoiceAction(null, kid).kind !== 'make') return null;
  // A write must change the doc to fire the trigger: 'auto' is new for kids made before it.
  return kid.nameAudioBy === 'auto' ? { nameAudioFor: '' } : { nameAudioBy: 'auto' };
}

export interface Backfill {
  path: string;
  name: string;
  patch: Record<string, string>;
}

/** Every kid in every family that needs a clip; writes the patches when `write`. */
export async function backfillNameVoices(db: Firestore, write: boolean): Promise<Backfill[]> {
  const kids = await db.collectionGroup(FAMILY_COLLECTIONS.kids).get();
  const out: Backfill[] = [];
  for (const doc of kids.docs) {
    const kid = doc.data() as KidVoiceFields;
    const patch = backfillPatch(kid);
    if (!patch) continue;
    out.push({ path: doc.ref.path, name: String(kid.name ?? ''), patch });
    if (write) await doc.ref.update(patch);
  }
  return out;
}
