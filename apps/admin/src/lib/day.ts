/**
 * The Today page's writes to families/{fid}/days/{today}, the same as Parent mode on the
 * TV (apps/tv/src/lib/day.ts): single nested fields with merge or field paths, so a TV and
 * a phone checking at the same time never overwrite each other. Each returns the write for
 * useSave's toast.
 */
import {
  FieldPath,
  deleteField,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { dayDoc, type CartoonOverride } from '@tada/shared';
import { db } from './firebase';

const ref = (familyId: string, day: string) => doc(db, dayDoc(familyId, day));

export function markDone(familyId: string, day: string, kidId: string, taskId: string) {
  return setDoc(
    ref(familyId, day),
    {
      kids: { [kidId]: { completed: { [taskId]: serverTimestamp() } } },
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export function undoTask(familyId: string, day: string, kidId: string, taskId: string) {
  return updateDoc(
    ref(familyId, day),
    new FieldPath('kids', kidId, 'completed', taskId),
    deleteField(),
    'updatedAt',
    serverTimestamp(),
  );
}

/** Clears today's checks, the cartoon override and the once-a-day open. */
export function resetToday(familyId: string, day: string) {
  return setDoc(
    ref(familyId, day),
    {
      kids: {},
      cartoonOverride: deleteField(),
      cartoonUnlockedAt: deleteField(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

/** Force cartoons unlocked or locked, or back to the unlock rule (null). */
export function setCartoonOverride(familyId: string, day: string, value: CartoonOverride | null) {
  return setDoc(
    ref(familyId, day),
    { cartoonOverride: value ?? deleteField(), updatedAt: serverTimestamp() },
    { merge: true },
  );
}
