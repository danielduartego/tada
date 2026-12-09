/**
 * The running Team Quest turn, for the phone's Talk page (TASK-021):
 * families/{fid}/live/game. Each turn is a whole new doc, which also drops the last
 * voice answer and its words; the round's end leaves only `active: false`. Writes apply
 * locally at once and queue while offline; callers don't wait.
 */
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { liveGameDoc, type Question, type VoiceResult } from '@tada/shared';
import { db } from './firebase';

const report = (what: string) => (e: unknown) => console.warn(`TaDa: ${what} failed`, e);

export interface LiveTurn {
  turnId: string;
  kidId: string;
  kidName: string;
  title: string;
  question: Question;
  removed: number[];
  /** The last voice answer's judgement, carried over so the phone can't miss it (TASK-023). */
  voiceResult?: VoiceResult;
}

/** A new turn (a new doc: any earlier voice answer is gone). */
export function publishTurn(familyId: string, t: LiveTurn): void {
  // Plain data only (Firestore refuses undefined).
  const question = JSON.parse(JSON.stringify(t.question)) as Question;
  setDoc(doc(db, liveGameDoc(familyId)), {
    ...t,
    kidName: t.kidName.slice(0, 30),
    title: t.title.slice(0, 80),
    question,
    active: true,
    updatedAt: serverTimestamp(),
  }).catch(report('live turn'));
}

/** How the TV judged a voice answer: right or wrong (TASK-023). */
export function publishResult(familyId: string, voiceResult: VoiceResult): void {
  updateDoc(doc(db, liveGameDoc(familyId)), { voiceResult, updatedAt: serverTimestamp() }).catch(
    report('live result'),
  );
}

/** A wrong card left play: the same kid tries again (same turn). */
export function publishRemoved(familyId: string, removed: number[]): void {
  updateDoc(doc(db, liveGameDoc(familyId)), { removed, updatedAt: serverTimestamp() }).catch(
    report('live removed'),
  );
}

/** The round ended (finale, stop, idle, Back): no turn, no words left behind. */
export function endLiveGame(familyId: string): void {
  setDoc(doc(db, liveGameDoc(familyId)), { active: false, updatedAt: serverTimestamp() }).catch(
    report('live end'),
  );
}
