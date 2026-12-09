/**
 * Team Quest writes (TASK-014). Like lib/day.ts, writes apply locally at once and queue
 * while offline; callers don't wait. Rules: gameProgress keys skills/rounds/updatedAt only,
 * for a kid of this family; days.gameRounds an int 0–50.
 */
import {
  collection,
  doc,
  getDocs,
  getDocsFromCache,
  increment,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  dayDoc,
  gameProgressCol,
  gameProgressDoc,
  readProgress,
  type KidGame,
  type ProgressChange,
} from '@tada/shared';
import { db } from './firebase';

const report = (what: string) => (e: unknown) => console.warn(`TaDa: ${what} failed`, e);

/** How long the game waits for the server before using cached progress. */
export const LOAD_WAIT_MS = 4000;

/**
 * Every kid's saved progress, cleaned (missing docs = a fresh start for their age). The
 * server gets LOAD_WAIT_MS; offline (or a stalled connection) uses the cached copy, or a
 * fresh start, so the game never sits on "Getting ready…".
 */
export async function loadGames(
  familyId: string,
  kids: readonly { id: string; birthday?: unknown }[],
  now: number,
  timeZone: string,
): Promise<Record<string, KidGame>> {
  const raw = new Map<string, unknown>();
  const col = collection(db, gameProgressCol(familyId));
  const fromCache = () => getDocsFromCache(col).catch(() => null);
  try {
    const snap = await Promise.race([
      getDocs(col).catch((e: unknown) => {
        report('load game progress')(e);
        return fromCache();
      }),
      new Promise<null>((r) => setTimeout(() => r(null), LOAD_WAIT_MS)).then(fromCache),
    ]);
    for (const d of snap?.docs ?? []) raw.set(d.id, d.data());
  } catch (e) {
    report('load game progress')(e);
  }
  return Object.fromEntries(kids.map((k) => [k.id, readProgress(raw.get(k.id), k, now, timeZone)]));
}

/** After a turn: that kid's one skill (merge keeps their other skills). */
export function saveTurn(familyId: string, change: ProgressChange): void {
  setDoc(
    doc(db, gameProgressDoc(familyId, change.kidId)),
    { skills: { [change.skill]: change.progress }, updatedAt: serverTimestamp() },
    { merge: true },
  ).catch(report('save turn'));
}

/** A finished round: one more for today and for each player. */
export function saveRound(familyId: string, today: string, players: readonly string[]): void {
  setDoc(
    doc(db, dayDoc(familyId, today)),
    { gameRounds: increment(1), updatedAt: serverTimestamp() },
    { merge: true },
  ).catch(report('save round'));
  for (const kidId of players) {
    setDoc(
      doc(db, gameProgressDoc(familyId, kidId)),
      { rounds: increment(1), updatedAt: serverTimestamp() },
      { merge: true },
    ).catch(report('save rounds'));
  }
}
