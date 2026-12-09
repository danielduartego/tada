/**
 * The TV tells the admin it was slow (TASK-027): `devices/{id}.lastSlowAt` after a burst of
 * stall recoveries, `lastSmoothAt` after a calm session (once a day, remembered in prefs).
 * Rules: a linked TV may set only these two fields on its own doc, to the server's time.
 */
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { deviceDoc } from '@tada/shared';
import { db } from './firebase';
import { getPref, setPref } from './prefs';

const report = (what: string) => (e: unknown) => console.warn(`TaDa: ${what} failed`, e);

export function markTvSlow(deviceId: string): void {
  updateDoc(doc(db, deviceDoc(deviceId)), { lastSlowAt: serverTimestamp() }).catch(
    report('mark slow'),
  );
}

const smoothKey = (day: string) => `tada.smooth.${day}`;

export async function markTvSmooth(deviceId: string, today: string): Promise<void> {
  if ((await getPref(smoothKey(today))) === '1') return;
  await setPref(smoothKey(today), '1');
  updateDoc(doc(db, deviceDoc(deviceId)), { lastSmoothAt: serverTimestamp() }).catch(
    report('mark smooth'),
  );
}
