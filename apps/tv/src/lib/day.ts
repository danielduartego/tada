/**
 * The TV's writes to families/{fid}/days/{today}: only TV_DAY_FIELDS (firestore.rules
 * validTvDay). Each write touches single nested fields (merge / field paths), so two
 * quick presses, or two TVs, never overwrite each other's completions. Writes apply
 * locally at once and queue while offline; callers don't wait for the server.
 */
import {
  FieldPath,
  arrayUnion,
  deleteField,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { dayDoc, videoDoc, type CartoonOverride } from '@tada/shared';
import { db } from './firebase';

const ref = (familyId: string, day: string) => doc(db, dayDoc(familyId, day));

const report = (what: string) => (e: unknown) => console.warn(`TaDa: ${what} failed`, e);

/** Mark one task done for one kid. */
export function markDone(familyId: string, day: string, kidId: string, taskId: string): void {
  setDoc(
    ref(familyId, day),
    { kids: { [kidId]: { completed: { [taskId]: serverTimestamp() } } }, updatedAt: serverTimestamp() },
    { merge: true },
  ).catch(report('mark done'));
}

/** Parent mode: undo one task. */
export function undoTask(familyId: string, day: string, kidId: string, taskId: string): void {
  updateDoc(
    ref(familyId, day),
    new FieldPath('kids', kidId, 'completed', taskId),
    deleteField(),
    'updatedAt',
    serverTimestamp(),
  ).catch(report('undo'));
}

/**
 * Parent mode: clear today's progress, the cartoon override, the once-a-day open and the
 * Team Quest rounds played (the cartoon mix and watched list stay).
 */
export function resetToday(familyId: string, day: string): void {
  setDoc(
    ref(familyId, day),
    {
      kids: {},
      gameRounds: 0,
      cartoonOverride: deleteField(),
      cartoonUnlockedAt: deleteField(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  ).catch(report('reset'));
}

/** Parent mode: force cartoons unlocked or locked, or back to the unlock rule (null). */
export function setCartoonOverride(
  familyId: string,
  day: string,
  value: CartoonOverride | null,
): void {
  setDoc(
    ref(familyId, day),
    { cartoonOverride: value ?? deleteField(), updatedAt: serverTimestamp() },
    { merge: true },
  ).catch(report('cartoon override'));
}

/** Cartoon time opened by itself today: stored so it doesn't open again (reload, other TV). */
export function markCartoonOpened(familyId: string, day: string): void {
  setDoc(
    ref(familyId, day),
    { cartoonUnlockedAt: serverTimestamp(), updatedAt: serverTimestamp() },
    { merge: true },
  ).catch(report('cartoon opened'));
}

/** The cartoon player's running total for today, in whole minutes (rules: int 0–1440). */
export function saveMinutesWatched(familyId: string, day: string, minutes: number): void {
  setDoc(
    ref(familyId, day),
    { minutesWatched: minutes, updatedAt: serverTimestamp() },
    { merge: true },
  ).catch(report('minutes watched'));
}

/** A video played for 30 s today (rules: append one id, at most 50). */
export function markPlayed(familyId: string, day: string, videoId: string): void {
  setDoc(
    ref(familyId, day),
    { played: arrayUnion(videoId), updatedAt: serverTimestamp() },
    { merge: true },
  ).catch(report('played'));
}

/**
 * Flags a video "can't play on TV" (TASK-026): YouTube refused it with `code`. The only
 * write a TV makes outside days/{today} (rules: just `tvError`, on an existing video).
 */
export function markVideoBroken(familyId: string, videoId: string, code: number): void {
  updateDoc(doc(db, videoDoc(familyId, videoId)), {
    tvError: { code, at: serverTimestamp(), by: 'tv' },
  }).catch(report('mark video broken'));
}
