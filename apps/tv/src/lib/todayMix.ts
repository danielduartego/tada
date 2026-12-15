/**
 * Today's cartoon order (TASK-017, a rotation since TASK-045). The first Watch press of the
 * day saves the playlist on days/{today} in a transaction, so two TVs pressing at once
 * agree; every later press, reload and TV goes on with what's left of it. The selection
 * itself is pure, in mix.ts.
 */
import {
  collection,
  doc,
  documentId,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { addDays, dayDoc, daysCol } from '@tada/shared';
import { db } from './firebase';
import { HISTORY_DAYS, buildPlaylist, idList, playOrder } from './mix';

/** What each earlier day played, oldest day first. */
async function history(familyId: string, today: string): Promise<string[][]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, daysCol(familyId)),
        where(documentId(), '>=', addDays(today, -HISTORY_DAYS)),
        where(documentId(), '<', today),
      ),
    );
    return snap.docs.map((d) => idList(d.data().played));
  } catch (e) {
    console.warn('TaDa: cartoon history failed', e);
    return [];
  }
}

/** Today's doc from the live snapshot, for when the server can't be reached. */
export interface CachedDay {
  playlist: readonly string[] | undefined;
  played: readonly string[] | undefined;
}

/** The video ids to play this session, in order. */
export async function todaysOrder(
  familyId: string,
  today: string,
  videoIds: readonly string[],
  cached: CachedDay,
): Promise<string[]> {
  // Today's saved mix if this TV has it, else a new one (the first press of the day).
  const mix = cached.playlist?.length
    ? [...cached.playlist]
    : buildPlaylist(videoIds, await history(familyId, today));

  const ref = doc(db, dayDoc(familyId, today));
  let playlist = mix;
  // This TV's own writes may not have reached the server yet.
  let played = [...(cached.played ?? [])];
  try {
    const day = await runTransaction(db, async (tx) => {
      const data = (await tx.get(ref)).data();
      const saved = idList(data?.playlist);
      if (saved.length === 0 && mix.length > 0)
        tx.set(ref, { playlist: mix, updatedAt: serverTimestamp() }, { merge: true });
      return { playlist: saved.length > 0 ? saved : mix, played: idList(data?.played) };
    });
    playlist = day.playlist;
    played = [...day.played, ...played];
  } catch (e) {
    // Offline: a new mix is queued for the server.
    console.warn('TaDa: playlist transaction failed', e);
    if (!cached.playlist?.length && mix.length > 0)
      setDoc(ref, { playlist: mix, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
  }
  return playOrder(videoIds, playlist, played);
}
