import { deleteObject, ref } from 'firebase/storage';
import { taskAudioPath } from '@tada/shared';
import { storage } from './firebase';

/** Removes the clip from Storage (if it's there) and the task. */
export async function removeTaskAudio(familyId: string, taskId: string): Promise<void> {
  await deleteObject(ref(storage, taskAudioPath(familyId, taskId))).catch((e: unknown) => {
    if ((e as { code?: string }).code !== 'storage/object-not-found') throw e;
  });
}
