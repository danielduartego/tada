/**
 * Demo data for local development: one family, 2 kids (ages 3 and 5), 4 morning tasks,
 * 3 videos, settings and today's day with a few tasks done. Pure (no Firebase imports) so it can be unit-tested.
 */
import { createHash } from 'node:crypto';
import {
  dayDoc,
  deviceDoc,
  familyDoc,
  kidDoc,
  memberDoc,
  privateCalendarDoc,
  taskDoc,
  videoDoc,
  ymd,
  type Device,
  type Family,
  type Kid,
  type Member,
  type Task,
  type Video,
} from '@tada/shared';

export const DEMO_FAMILY_ID = 'demo-family';
export const DEMO_PARENT_UID = 'demo-parent';
export const DEMO_DEVICE_ID = 'demo-tv';
/** Dev-only credentials for the seeded TV (emulator data, never a real device). */
export const DEMO_DEVICE_SECRET = 'demo-tv-secret';

export interface SeedDoc {
  path: string;
  data: object;
}

/** yyyy-mm-dd for `years` years and `days` days before `today` (UTC calendar math). */
function birthdayFor(today: Date, years: number, days: number): string {
  const d = new Date(
    Date.UTC(today.getUTCFullYear() - years, today.getUTCMonth(), today.getUTCDate()),
  );
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export function buildDemoFamily(
  today: Date = new Date(),
  parentUid: string = DEMO_PARENT_UID,
): SeedDoc[] {
  const fid = DEMO_FAMILY_ID;

  const family: Family = {
    name: 'Demo Family',
    timezone: 'America/Vancouver',
    location: { lat: 49.2827, lon: -123.1207, label: 'Vancouver, BC' },
    settings: {
      leaveTimes: { mon: '08:15', tue: '08:15', wed: '08:15', thu: '08:15', fri: '08:15' },
      destinations: { mon: 'School', tue: 'School', wed: 'School', thu: 'School', fri: 'School' },
      morningWindow: { start: '06:30', end: '08:30' },
      cartoonMinutes: 20,
      unlockRule: 'both',
    },
  };

  // Birthdays ~100 days back keep the ages stable for a few months around `today`.
  const kids: Record<string, Kid> = {
    theo: {
      name: 'Theo',
      birthday: birthdayFor(today, 3, 100),
      avatar: '',
      color: '#E4502F',
      buddy: 'arch',
      order: 0,
    },
    ava: {
      name: 'Ava',
      birthday: birthdayFor(today, 5, 100),
      avatar: '',
      color: '#0E8F8A',
      buddy: 'squircle',
      order: 1,
    },
  };

  // The approved routine (docs/design/DESIGN.md). Shoes and backpack are on Time to go.
  const tasks: Record<string, Task> = {
    potty: { label: 'Potty', icon: 'potty', order: 0, active: true },
    dress: { label: 'Get dressed', icon: 'dress', order: 1, active: true },
    breakfast: { label: 'Breakfast', icon: 'breakfast', order: 2, active: true },
    teeth: { label: 'Brush teeth', icon: 'teeth', order: 3, active: true },
  };

  // Today, part way through the morning: Theo 2 of 4, Ava 3 of 4.
  const done = (...ids: string[]) => ({
    completed: Object.fromEntries(ids.map((id) => [id, today])),
  });
  const day = {
    kids: { theo: done('potty', 'dress'), ava: done('potty', 'dress', 'breakfast') },
    minutesWatched: 0,
  };

  // Placeholders: real YouTube IDs are chosen by the parent in admin (needed for Phase 4).
  const videos: Record<string, Video> = Object.fromEntries(
    [1, 2, 3].map((n) => [
      `demo${n}`,
      { youtubeId: `REPLACEME0${n}`, title: `Demo video ${n} (replace in admin)`, order: n - 1 },
    ]),
  );

  const member: Member = { uid: parentUid, role: 'owner', displayName: 'Demo Parent' };
  const device: Device = {
    familyId: fid,
    name: 'Living room TV',
    secretHash: createHash('sha256').update(DEMO_DEVICE_SECRET).digest('hex'),
  };

  return [
    { path: familyDoc(fid), data: family },
    { path: memberDoc(fid, parentUid), data: member },
    { path: privateCalendarDoc(fid), data: {} },
    ...Object.entries(kids).map(([id, data]) => ({ path: kidDoc(fid, id), data })),
    ...Object.entries(tasks).map(([id, data]) => ({ path: taskDoc(fid, id), data })),
    ...Object.entries(videos).map(([id, data]) => ({ path: videoDoc(fid, id), data })),
    { path: dayDoc(fid, ymd(today, family.timezone)), data: day },
    { path: deviceDoc(DEMO_DEVICE_ID), data: { ...device, pairedAt: today } },
  ];
}
