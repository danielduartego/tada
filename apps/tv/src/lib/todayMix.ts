/**
 * Today's cartoon order (TASK-017). The first Watch press of the day saves the shuffled
 * playlist on days/{today} in a transaction, so two TVs pressing at once agree; every later
 * press, reload and TV reuses it. The selection itself is pure, in mix.ts.
 */
import { doc, getDoc, runTransaction, serverTimestamp, setDoc } from 'firebase/firestore';
import { addDays, dayDoc } from '@tada/shared';
import { db } from './firebase';
import { buildPlaylist, idList, playOrder, type Mix } from './mix';

const playedOn = async (familyId: string, day: string): Promise<string[]> => {
  try {
    const snap = await getDoc(doc(db, dayDoc(familyId, day)));
    return idList(snap.data()?.played);
  } catch {
    return [];
  }
};

const logFallback = (mix: Mix) => {
  if (mix.fallback === 'yesterdayOnly')
    console.info('TaDa: few cartoons left, only leaving out yesterday’s today');
  else if (mix.fallback === 'all')
    console.info('TaDa: every cartoon was watched lately, picking from all of them');
};

/**
 * The video ids to play this session, in order. `cached` is today's playlist from the
 * live day snapshot, used when the transaction can't reach the server (offline).
 */
export async function todaysOrder(
  familyId: string,
  today: string,
  videoIds: readonly string[],
  cached: readonly string[] | undefined,
): Promise<string[]> {
  const [yesterday, dayBefore] = await Promise.all([
    playedOn(familyId, addDays(today, -1)),
    playedOn(familyId, addDays(today, -2)),
  ]);
  const excluded = [...yesterday, ...dayBefore];
  const fresh = () => {
    const mix = buildPlaylist(videoIds, yesterday, dayBefore);
    logFallback(mix);
    return mix.playlist;
  };

  const ref = doc(db, dayDoc(familyId, today));
  let playlist: string[];
  try {
    playlist = await runTransaction(db, async (tx) => {
      const saved = idList((await tx.get(ref)).data()?.playlist);
      if (saved.length > 0) return saved;
      const mix = fresh();
      if (mix.length > 0) tx.set(ref, { playlist: mix, updatedAt: serverTimestamp() }, { merge: true });
      return mix;
    });
  } catch (e) {
    // Offline: today's saved mix if this TV has it, else a new one queued for the server.
    console.warn('TaDa: playlist transaction failed', e);
    playlist = cached && cached.length > 0 ? [...cached] : fresh();
    if (!cached?.length && playlist.length > 0)
      setDoc(ref, { playlist, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
  }
  return playOrder(videoIds, playlist, excluded);
}
