import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  arrayRemove,
  arrayUnion,
  collection,
  collectionGroup,
  deleteDoc,
  deleteField,
  FieldPath,
  serverTimestamp,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  TASK_ICONS,
  KID_COLORS,
  BUDDY_SHAPES,
  isGoogleIcalUrl,
  dayDoc,
  developmentContentDoc,
  deviceDoc,
  eventDoc,
  familyDoc,
  gameProgressDoc,
  gameVoiceDoc,
  kidDoc,
  liveGameDoc,
  memberDoc,
  pairingCodeDoc,
  privateCalendarDoc,
  taskDoc,
  trackerBoardDoc,
  voiceUsageDoc,
  videoDoc,
  type TvClaims,
} from '@tada/shared';

const A = 'famA';
const B = 'famB';
const DAY = 24 * 60 * 60 * 1000;
/** UTC date offset by `days`; ±2 days is never "today" in any timezone. */
const utcDay = (days = 0) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
const TODAY = utcDay();

/** Valid parent-written docs (firestore.rules validKid / validTask / validVideo). */
const KID = {
  name: 'Kid',
  birthday: '2022-01-01',
  avatar: '',
  color: '#E4502F',
  buddy: 'arch',
  order: 0,
};
const TASK = { label: 'Brush teeth', icon: 'teeth', order: 0, active: true };
const VIDEO = { youtubeId: 'aBcD3fGh_-9', title: 'Cartoon', order: 0 };
const ICAL_URL =
  'https://calendar.google.com/calendar/ical/kids%40group.calendar.google.com/private-0123abcd/basic.ics';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-tada',
    firestore: {
      rules: readFileSync(fileURLToPath(new URL('./firestore.rules', import.meta.url)), 'utf8'),
    },
  });
});

afterAll(() => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const fid of [A, B]) {
      await setDoc(doc(db, familyDoc(fid)), {
        name: fid,
        timezone: 'America/Vancouver',
        settings: { cartoonMinutes: 20 },
      });
      await setDoc(doc(db, memberDoc(fid, `parent-${fid}`)), {
        uid: `parent-${fid}`,
        role: 'owner',
      });
      await setDoc(doc(db, kidDoc(fid, 'k1')), KID);
      await setDoc(doc(db, taskDoc(fid, 't1')), TASK);
      await setDoc(doc(db, videoDoc(fid, 'v1')), VIDEO);
      await setDoc(doc(db, dayDoc(fid, TODAY)), { kids: {}, minutesWatched: 0 });
      await setDoc(doc(db, eventDoc(fid, 'e1')), { title: 'Dance' });
      await setDoc(doc(db, privateCalendarDoc(fid)), {
        icalUrl: ICAL_URL,
        lastSyncAt: Timestamp.now(),
        lastSyncCount: 3,
      });
    }
    await setDoc(doc(db, deviceDoc('tvA')), { familyId: A, name: 'Living room' });
    await setDoc(doc(db, deviceDoc('tvGone')), { familyId: null, name: 'Old TV' });
    await setDoc(doc(db, pairingCodeDoc('ABC123')), { deviceId: 'tvNew' });
    await setDoc(doc(db, developmentContentDoc('3y')), { tips: [] });
  });
});

const parent = (fid: string): Firestore =>
  env.authenticatedContext(`parent-${fid}`).firestore() as unknown as Firestore;
const tv = (deviceId: string): Firestore =>
  env
    .authenticatedContext(`tv-${deviceId}`, { role: 'tv', deviceId } satisfies TvClaims)
    .firestore() as unknown as Firestore;
const stranger = (): Firestore =>
  env.authenticatedContext('stranger').firestore() as unknown as Firestore;
const anon = (): Firestore => env.unauthenticatedContext().firestore() as unknown as Firestore;

const familyReadPaths = (fid: string) => [
  familyDoc(fid),
  kidDoc(fid, 'k1'),
  taskDoc(fid, 't1'),
  videoDoc(fid, 'v1'),
  dayDoc(fid, TODAY),
  eventDoc(fid, 'e1'),
];

describe('parents', () => {
  it('read everything in their own family', async () => {
    const db = parent(A);
    for (const p of [...familyReadPaths(A), memberDoc(A, 'parent-famA'), privateCalendarDoc(A)]) {
      await assertSucceeds(getDoc(doc(db, p)));
    }
  });

  it('cannot read another family', async () => {
    const db = parent(B);
    for (const p of [...familyReadPaths(A), memberDoc(A, 'parent-famA'), privateCalendarDoc(A)]) {
      await assertFails(getDoc(doc(db, p)));
    }
  });

  it('write kids, tasks, videos and days in their family only', async () => {
    const own = parent(A);
    const other = parent(B);
    const writes: [string, object][] = [
      [kidDoc(A, 'k2'), KID],
      [taskDoc(A, 't2'), TASK],
      [videoDoc(A, 'v2'), VIDEO],
      [dayDoc(A, utcDay(-5)), { x: 1 }],
    ];
    for (const [p, data] of writes) {
      await assertSucceeds(setDoc(doc(own, p), data));
      await assertFails(setDoc(doc(other, p), data));
    }
    await assertSucceeds(deleteDoc(doc(own, kidDoc(A, 'k1'))));
    await assertFails(deleteDoc(doc(other, taskDoc(A, 't1'))));
  });

  it('set or clear only a Google Calendar secret iCal address in private/calendar', async () => {
    const db = parent(A);
    const cal = doc(db, privateCalendarDoc(A));
    expect(isGoogleIcalUrl(ICAL_URL)).toBe(true);
    await assertSucceeds(updateDoc(cal, { icalUrl: ICAL_URL.replace('0123abcd', 'ffff') }));
    await assertSucceeds(updateDoc(cal, { icalUrl: deleteField() }));
    await assertSucceeds(setDoc(cal, { icalUrl: ICAL_URL }, { merge: true }));
    await assertFails(setDoc(doc(parent(B), privateCalendarDoc(A)), { icalUrl: ICAL_URL }));
    // Replacing the doc would wipe the sync results: the admin merges instead.
    await assertFails(setDoc(cal, { icalUrl: ICAL_URL }));
    for (const bad of [
      'x',
      'https://secret.example/ical',
      'http://calendar.google.com/calendar/ical/a/b/basic.ics',
      'https://calendar.google.com.evil.com/calendar/ical/a/b/basic.ics',
      'https://calendar.google.com/calendar/ical/a/b/basic.ics?x=1',
      'https://calendar.google.com/calendar/ical/a/b/c/basic.ics',
      `https://calendar.google.com/calendar/ical/${'a'.repeat(600)}/b/basic.ics`,
    ]) {
      expect(isGoogleIcalUrl(bad), bad).toBe(false);
      await assertFails(updateDoc(cal, { icalUrl: bad }));
    }
    await assertFails(updateDoc(cal, { icalUrl: 42 }));
    // Sync results are the function's.
    await assertFails(updateDoc(cal, { lastSyncError: 'x' }));
    await assertFails(updateDoc(cal, { lastSyncCount: 0 }));
    await assertFails(updateDoc(cal, { icalUrl: ICAL_URL, lastSyncAt: Timestamp.now() }));
    // Only the calendar doc, but parents may delete private docs.
    await assertFails(setDoc(doc(db, `${familyDoc(A)}/private/other`), { icalUrl: ICAL_URL }));
    await assertSucceeds(deleteDoc(cal));
  });

  it('kids need a 1–30 character name, a kid colour and a buddy shape', async () => {
    const db = parent(A);
    const kid = (data: object) => setDoc(doc(db, kidDoc(A, 'k3')), { ...KID, ...data });
    await assertSucceeds(kid({ name: 'x'.repeat(30) }));
    for (const color of KID_COLORS) await assertSucceeds(kid({ color }));
    for (const buddy of BUDDY_SHAPES) await assertSucceeds(kid({ buddy }));
    await assertFails(kid({ name: '' }));
    await assertFails(kid({ name: 'x'.repeat(31) }));
    await assertFails(kid({ name: 42 }));
    await assertFails(kid({ color: 'blue' }));
    await assertFails(kid({ color: '#FF8F70' })); // the old coral
    await assertFails(kid({ color: '#e4502f' })); // exact values only
    await assertFails(kid({ buddy: 'circle' }));
    await assertFails(kid({ buddy: null }));
    const noBuddy: Record<string, unknown> = { ...KID };
    delete noBuddy.buddy;
    await assertFails(setDoc(doc(db, kidDoc(A, 'k4')), noBuddy));
    await assertFails(updateDoc(doc(db, kidDoc(A, 'k1')), { color: 'red' }));
    await assertFails(updateDoc(doc(db, kidDoc(A, 'k1')), { buddy: 'blob' }));
    await assertSucceeds(
      updateDoc(doc(db, kidDoc(A, 'k1')), { buddy: 'flower', color: '#D99A00' }),
    );
    await assertSucceeds(updateDoc(doc(db, kidDoc(A, 'k1')), { order: 3 }));
    // TVs still can't write kids.
    await assertFails(updateDoc(doc(tv('tvA'), kidDoc(A, 'k1')), { buddy: 'flower' }));
  });

  it("a kid's name clip: a Storage URL, 'auto' or 'parent', and the name it says (TASK-018)", async () => {
    const db = parent(A);
    const ref = doc(db, kidDoc(A, 'k1'));
    const url = 'https://firebasestorage.googleapis.com/v0/b/mytada/o/x?alt=media&token=t';
    // A parent's recording, and going back to the automatic voice.
    await assertSucceeds(updateDoc(ref, { nameAudioUrl: url, nameAudioBy: 'parent' }));
    await assertSucceeds(
      updateDoc(ref, {
        nameAudioBy: 'auto',
        nameAudioUrl: deleteField(),
        nameAudioFor: deleteField(),
      }),
    );
    await assertSucceeds(updateDoc(ref, { nameAudioUrl: 'http://127.0.0.1:9199/v0/b/x/o/y' }));
    await assertSucceeds(updateDoc(ref, { nameAudioFor: 'Mila' }));
    await assertFails(updateDoc(ref, { nameAudioUrl: 'https://evil.example.com/x.mp3' }));
    await assertFails(updateDoc(ref, { nameAudioUrl: url + 'x'.repeat(2048) }));
    await assertFails(updateDoc(ref, { nameAudioBy: 'robot' }));
    await assertFails(updateDoc(ref, { nameAudioFor: 'x'.repeat(31) }));
    await assertFails(updateDoc(ref, { nameAudioFor: 7 }));
    // TVs still can't write kids.
    await assertFails(updateDoc(doc(tv('tvA'), kidDoc(A, 'k1')), { nameAudioUrl: url }));
  });

  it('tasks need a 1–24 character label and an icon from TASK_ICONS', async () => {
    const db = parent(A);
    const task = (data: object) => setDoc(doc(db, taskDoc(A, 't3')), { ...TASK, ...data });
    for (const icon of TASK_ICONS) await assertSucceeds(task({ icon }));
    await assertSucceeds(task({ label: 'x'.repeat(24) }));
    await assertFails(task({ label: 'x'.repeat(25) }));
    await assertFails(task({ label: '' }));
    await assertFails(task({ icon: 'toilet' }));
    await assertFails(updateDoc(doc(db, taskDoc(A, 't1')), { icon: 'rocket' }));
    await assertSucceeds(updateDoc(doc(db, taskDoc(A, 't1')), { active: false }));
  });

  it('a task audioUrl must be a Storage download URL', async () => {
    const db = parent(A);
    const ref = doc(db, taskDoc(A, 't1'));
    const url =
      'https://firebasestorage.googleapis.com/v0/b/mytada.firebasestorage.app/o/families%2FA%2Faudio%2Ft1?alt=media&token=abc';
    await assertSucceeds(updateDoc(ref, { audioUrl: url }));
    await assertSucceeds(
      updateDoc(ref, {
        audioUrl: 'http://127.0.0.1:9199/v0/b/demo-tada.appspot.com/o/x?alt=media',
      }),
    );
    await assertSucceeds(updateDoc(ref, { audioUrl: deleteField() }));
    await assertFails(updateDoc(ref, { audioUrl: 'https://evil.example.com/clip.mp3' }));
    await assertFails(updateDoc(ref, { audioUrl: 'javascript:alert(1)' }));
    await assertFails(updateDoc(ref, { audioUrl: 42 }));
    await assertFails(updateDoc(ref, { audioUrl: `${url}${'x'.repeat(2048)}` }));
    // Its length, for the admin's "Your voice, 3 s".
    await assertSucceeds(updateDoc(ref, { audioUrl: url, audioSeconds: 3.2 }));
    await assertSucceeds(updateDoc(ref, { audioSeconds: deleteField() }));
    await assertFails(updateDoc(ref, { audioSeconds: 30 }));
    await assertFails(updateDoc(ref, { audioSeconds: -1 }));
    await assertFails(updateDoc(ref, { audioSeconds: '3' }));
    // TVs still can't touch tasks.
    await assertFails(updateDoc(doc(tv('tvA'), taskDoc(A, 't1')), { audioUrl: url }));
  });

  it('videos need an 11-character YouTube id', async () => {
    const db = parent(A);
    const video = (youtubeId: unknown) =>
      setDoc(doc(db, videoDoc(A, 'v3')), { ...VIDEO, youtubeId });
    await assertSucceeds(video('AAAAAAAAAAA'));
    await assertFails(video('short'));
    await assertFails(video('aBcD3fGh_-9x'));
    await assertFails(video('aBcD3fGh!-9'));
    await assertFails(video(12345678901));
  });

  it("set and clear a video's can't-play flag (Check videos, TASK-026)", async () => {
    const v1 = doc(parent(A), videoDoc(A, 'v1'));
    await assertSucceeds(updateDoc(v1, { tvError: { code: 0, at: Timestamp.now(), by: 'check' } }));
    await assertSucceeds(updateDoc(v1, { tvError: { code: 101, at: Timestamp.now() } }));
    await assertSucceeds(updateDoc(v1, { tvError: deleteField() }));
    await assertFails(updateDoc(v1, { tvError: { code: 101 } }));
    await assertFails(updateDoc(v1, { tvError: { code: -1, at: Timestamp.now() } }));
    await assertFails(updateDoc(v1, { tvError: { code: 101, at: Timestamp.now(), by: 'me' } }));
    await assertFails(updateDoc(v1, { tvError: 'broken' }));
  });

  it('cartoon minutes stay between 5 and 60', async () => {
    const fam = doc(parent(A), familyDoc(A));
    await assertSucceeds(updateDoc(fam, { 'settings.cartoonMinutes': 5 }));
    await assertSucceeds(updateDoc(fam, { 'settings.cartoonMinutes': 60 }));
    await assertFails(updateDoc(fam, { 'settings.cartoonMinutes': 4 }));
    await assertFails(updateDoc(fam, { 'settings.cartoonMinutes': 61 }));
    await assertFails(updateDoc(fam, { 'settings.cartoonMinutes': 12.5 }));
  });

  it('update their family settings but cannot create or delete families', async () => {
    await assertSucceeds(updateDoc(doc(parent(A), familyDoc(A)), { name: 'New name' }));
    await assertFails(updateDoc(doc(parent(B), familyDoc(A)), { name: 'Hijack' }));
    await assertFails(setDoc(doc(parent(A), familyDoc('famNew')), { name: 'x' }));
    await assertFails(deleteDoc(doc(parent(A), familyDoc(A))));
  });

  it('cannot write members (functions only), so they cannot add themselves elsewhere', async () => {
    await assertFails(setDoc(doc(parent(A), memberDoc(A, 'someone')), { role: 'parent' }));
    await assertFails(setDoc(doc(parent(A), memberDoc(B, 'parent-famA')), { role: 'owner' }));
    await assertFails(setDoc(doc(stranger(), memberDoc(A, 'stranger')), { role: 'owner' }));
  });

  it("find their own family through a members collection-group query, and no one else's", async () => {
    const mine = await assertSucceeds(
      getDocs(query(collectionGroup(parent(A), 'members'), where('uid', '==', 'parent-famA'))),
    );
    if (mine.docs.map((d) => d.ref.parent.parent?.id).join() !== A) throw new Error('wrong family');
    await assertFails(
      getDocs(query(collectionGroup(parent(A), 'members'), where('uid', '==', 'parent-famB'))),
    );
    await assertFails(getDocs(collectionGroup(parent(A), 'members')));
    await assertFails(
      getDocs(query(collectionGroup(anon(), 'members'), where('uid', '==', 'parent-famA'))),
    );
    // A user with no family gets an empty result, not an error.
    const none = await assertSucceeds(
      getDocs(query(collectionGroup(stranger(), 'members'), where('uid', '==', 'stranger'))),
    );
    if (!none.empty) throw new Error('stranger has a family');
  });

  it('cannot write events (sync function only)', async () => {
    await assertFails(setDoc(doc(parent(A), eventDoc(A, 'e2')), { title: 'x' }));
    await assertFails(updateDoc(doc(parent(A), eventDoc(A, 'e1')), { title: 'x' }));
  });

  it("run today from the admin's Today page: mark done, undo, unlock, reset (own family only)", async () => {
    const own = doc(parent(A), dayDoc(A, TODAY));
    const other = doc(parent(B), dayDoc(A, TODAY));
    const done = {
      kids: { k1: { completed: { t1: serverTimestamp() } } },
      updatedAt: serverTimestamp(),
    };
    await assertSucceeds(setDoc(own, done, { merge: true }));
    await assertFails(setDoc(other, done, { merge: true }));
    const undo = [new FieldPath('kids', 'k1', 'completed', 't1'), deleteField()] as const;
    await assertSucceeds(updateDoc(own, ...undo, 'updatedAt', serverTimestamp()));
    await assertFails(updateDoc(other, ...undo, 'updatedAt', serverTimestamp()));
    const unlock = { cartoonOverride: 'unlocked', updatedAt: serverTimestamp() };
    await assertSucceeds(setDoc(own, unlock, { merge: true }));
    await assertFails(setDoc(other, unlock, { merge: true }));
    const reset = {
      kids: {},
      cartoonOverride: deleteField(),
      cartoonUnlockedAt: deleteField(),
      updatedAt: serverTimestamp(),
    };
    await assertSucceeds(setDoc(own, reset, { merge: true }));
    await assertFails(setDoc(other, reset, { merge: true }));
  });

  it('must use a yyyy-mm-dd id for days', async () => {
    await assertFails(setDoc(doc(parent(A), `families/${A}/days/today`), { kids: {} }));
  });
});

describe('TVs', () => {
  it('read their family data', async () => {
    const db = tv('tvA');
    for (const p of familyReadPaths(A)) await assertSucceeds(getDoc(doc(db, p)));
  });

  it('cannot read members, the private iCal doc, or another family', async () => {
    const db = tv('tvA');
    await assertFails(getDoc(doc(db, memberDoc(A, 'parent-famA'))));
    await assertFails(getDoc(doc(db, privateCalendarDoc(A))));
    for (const p of familyReadPaths(B)) await assertFails(getDoc(doc(db, p)));
  });

  it("write today's day doc", async () => {
    const db = tv('tvA');
    const today = doc(db, dayDoc(A, TODAY));
    await assertSucceeds(
      updateDoc(today, {
        'kids.k1.completed.t1': Timestamp.now(),
        minutesWatched: 12,
        cartoonOverride: 'unlocked',
        updatedAt: Timestamp.now(),
      }),
    );
    // Reset day = clear kids (no delete).
    await assertSucceeds(updateDoc(today, { kids: {} }));
  });

  it("create today's day doc on first load", async () => {
    await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), dayDoc(A, TODAY))));
    await assertSucceeds(setDoc(doc(tv('tvA'), dayDoc(A, TODAY)), { kids: {}, minutesWatched: 0 }));
  });

  it('write the exact shapes the TV app sends (lib/day.ts)', async () => {
    await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), dayDoc(A, TODAY))));
    const today = doc(tv('tvA'), dayDoc(A, TODAY));
    // markDone: merge creates the doc, then adds a second task without touching the first.
    const done = (kid: string, task: string) =>
      setDoc(
        today,
        {
          kids: { [kid]: { completed: { [task]: serverTimestamp() } } },
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    await assertSucceeds(done('k1', 't1'));
    await assertSucceeds(done('k1', 't2'));
    // undoTask
    await assertSucceeds(
      updateDoc(
        today,
        new FieldPath('kids', 'k1', 'completed', 't1'),
        deleteField(),
        'updatedAt',
        serverTimestamp(),
      ),
    );
    // setCartoonOverride / markCartoonOpened
    await assertSucceeds(
      setDoc(today, { cartoonOverride: 'locked', updatedAt: serverTimestamp() }, { merge: true }),
    );
    await assertSucceeds(setDoc(today, { cartoonOverride: deleteField() }, { merge: true }));
    await assertSucceeds(setDoc(today, { cartoonUnlockedAt: serverTimestamp() }, { merge: true }));
    // resetToday
    await assertSucceeds(
      setDoc(
        today,
        {
          kids: {},
          cartoonOverride: deleteField(),
          cartoonUnlockedAt: deleteField(),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ),
    );
    // A merge can't sneak in another field.
    await assertFails(setDoc(today, { kids: {}, hacked: true }, { merge: true }));
  });

  it("sets today's playlist once and never overwrites or removes it (TASK-017)", async () => {
    await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), dayDoc(A, TODAY))));
    const today = doc(tv('tvA'), dayDoc(A, TODAY));
    // The first Watch press: the doc may not exist yet.
    await assertSucceeds(
      setDoc(
        today,
        { playlist: ['v2', 'v1', 'v3'], updatedAt: serverTimestamp() },
        { merge: true },
      ),
    );
    // Another TV (or this one again) can't swap in its own mix…
    await assertFails(setDoc(today, { playlist: ['v1', 'v2', 'v3'] }, { merge: true }));
    await assertFails(updateDoc(today, { playlist: ['v9'] }));
    await assertFails(updateDoc(today, { playlist: arrayUnion('v4') }));
    // …or clear it to set a new one.
    await assertFails(updateDoc(today, { playlist: deleteField() }));
    await assertFails(setDoc(today, { kids: {}, minutesWatched: 0 }));
    // Writing the same list again, or other fields, is fine.
    await assertSucceeds(setDoc(today, { playlist: ['v2', 'v1', 'v3'] }, { merge: true }));
    await assertSucceeds(updateDoc(today, { minutesWatched: 3 }));
    // Not a list, or too long.
    await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), dayDoc(A, TODAY))));
    await assertFails(setDoc(today, { playlist: 'v1' }, { merge: true }));
    const tooMany = Array.from({ length: 201 }, (_, i) => `v${i}`);
    await assertFails(setDoc(today, { playlist: tooMany }, { merge: true }));
    await assertSucceeds(setDoc(today, { playlist: tooMany.slice(0, 200) }, { merge: true }));
  });

  it('appends watched videos to played, one id at a time (TASK-017)', async () => {
    await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), dayDoc(A, TODAY))));
    const today = doc(tv('tvA'), dayDoc(A, TODAY));
    const played = (id: unknown) =>
      setDoc(today, { played: arrayUnion(id), updatedAt: serverTimestamp() }, { merge: true });
    // The exact write lib/day.ts sends, creating the doc and then adding to it.
    await assertSucceeds(played('v1'));
    await assertSucceeds(played('Ab3_x-9'));
    // arrayUnion of an id already there changes nothing.
    await assertSucceeds(played('v1'));
    // Not an id.
    await assertFails(played(42));
    await assertFails(played('a/b'));
    await assertFails(played(''));
    await assertFails(played('x'.repeat(65)));
    // Never removed, replaced or rewritten.
    await assertFails(updateDoc(today, { played: arrayRemove('v1') }));
    await assertFails(updateDoc(today, { played: ['v1', 'Ab3_x-9', 'v2', 'v3'] }));
    await assertFails(updateDoc(today, { played: ['Ab3_x-9', 'v1'] }));
    await assertFails(updateDoc(today, { played: deleteField() }));
    await assertFails(updateDoc(today, { played: arrayUnion('v2', 'v3') }));
    // At most 50.
    for (let i = 2; i < 50; i++) await assertSucceeds(played(`v${i}`));
    await assertFails(played('v50'));
    // Parents (Today, reset) may still write anything on the day.
    await assertSucceeds(updateDoc(doc(parent(A), dayDoc(A, TODAY)), { played: deleteField() }));
  });

  it('cannot write other days', async () => {
    const db = tv('tvA');
    await assertFails(setDoc(doc(db, dayDoc(A, utcDay(-2))), { kids: {}, minutesWatched: 0 }));
    await assertFails(setDoc(doc(db, dayDoc(A, utcDay(2))), { kids: {}, minutesWatched: 0 }));
  });

  it('cannot write unknown fields or bad values on today', async () => {
    const today = doc(tv('tvA'), dayDoc(A, TODAY));
    await assertFails(updateDoc(today, { hacked: true }));
    await assertFails(updateDoc(today, { minutesWatched: -1 }));
    await assertFails(updateDoc(today, { minutesWatched: 1441 }));
    await assertFails(updateDoc(today, { minutesWatched: 2.5 }));
    await assertFails(updateDoc(today, { cartoonOverride: 'forever' }));
    await assertFails(updateDoc(today, { kids: 'all done' }));
  });

  it('cannot delete days', async () => {
    await assertFails(deleteDoc(doc(tv('tvA'), dayDoc(A, TODAY))));
  });

  it("flag a video it can't play, and nothing else on it (TASK-026)", async () => {
    const db = tv('tvA');
    const v1 = doc(db, videoDoc(A, 'v1'));
    const flag = (e: Record<string, unknown>) => updateDoc(v1, { tvError: e });
    await assertSucceeds(flag({ code: 150, at: serverTimestamp(), by: 'tv' }));
    // Shape: a whole-number code, the server's time, by 'tv'.
    // A client time (a minute off, so it can't equal request.time to the millisecond).
    await assertFails(flag({ code: 150, at: Timestamp.fromMillis(Date.now() - 60_000), by: 'tv' }));
    await assertFails(flag({ code: 150, at: serverTimestamp() }));
    await assertFails(flag({ code: 150, at: serverTimestamp(), by: 'check' }));
    await assertFails(flag({ code: '150', at: serverTimestamp(), by: 'tv' }));
    await assertFails(flag({ code: 1.5, at: serverTimestamp(), by: 'tv' }));
    await assertFails(flag({ code: 150, at: serverTimestamp(), by: 'tv', note: 'x' }));
    // Nothing else on the video, no new videos, no deleting, no other family.
    await assertFails(
      updateDoc(v1, { tvError: { code: 150, at: serverTimestamp(), by: 'tv' }, title: 'x' }),
    );
    await assertFails(updateDoc(v1, { title: 'x' }));
    await assertFails(
      setDoc(doc(db, videoDoc(A, 'v9')), {
        ...VIDEO,
        tvError: { code: 150, at: serverTimestamp(), by: 'tv' },
      }),
    );
    await assertFails(deleteDoc(v1));
    await assertFails(
      updateDoc(doc(db, videoDoc(B, 'v1')), {
        tvError: { code: 150, at: serverTimestamp(), by: 'tv' },
      }),
    );
    await assertFails(
      updateDoc(doc(tv('tvGone'), videoDoc(A, 'v1')), {
        tvError: { code: 150, at: serverTimestamp(), by: 'tv' },
      }),
    );
  });

  it('report themselves slow or smooth, and nothing else on the device (TASK-027)', async () => {
    const own = doc(tv('tvA'), deviceDoc('tvA'));
    await assertSucceeds(updateDoc(own, { lastSlowAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(own, { lastSmoothAt: serverTimestamp() }));
    await assertSucceeds(
      updateDoc(own, { lastSlowAt: serverTimestamp(), lastSmoothAt: serverTimestamp() }),
    );
    // The server's time only, nothing else, never another TV, never once unlinked.
    await assertFails(updateDoc(own, { lastSlowAt: Timestamp.fromMillis(Date.now() - 60_000) }));
    await assertFails(updateDoc(own, { lastSlowAt: 'now' }));
    await assertFails(updateDoc(own, { lastSlowAt: serverTimestamp(), name: 'x' }));
    await assertFails(updateDoc(own, { lastSlowAt: serverTimestamp(), familyId: B }));
    await assertFails(
      updateDoc(doc(tv('tvA'), deviceDoc('tvGone')), { lastSlowAt: serverTimestamp() }),
    );
    await assertFails(
      updateDoc(doc(tv('tvGone'), deviceDoc('tvGone')), { lastSlowAt: serverTimestamp() }),
    );
    // Parents still may only unlink.
    await assertFails(
      updateDoc(doc(parent(A), deviceDoc('tvA')), { lastSlowAt: serverTimestamp() }),
    );
  });

  it('cannot write anything outside days', async () => {
    const db = tv('tvA');
    await assertFails(updateDoc(doc(db, familyDoc(A)), { name: 'x' }));
    // Valid shapes, so only the TV role is what's refused.
    await assertFails(setDoc(doc(db, kidDoc(A, 'k1')), KID));
    await assertFails(setDoc(doc(db, taskDoc(A, 't9')), TASK));
    await assertFails(setDoc(doc(db, videoDoc(A, 'v9')), VIDEO));
    await assertFails(updateDoc(doc(db, familyDoc(A)), { 'settings.cartoonMinutes': 30 }));
    await assertFails(setDoc(doc(db, eventDoc(A, 'e9')), { title: 'x' }));
    await assertFails(setDoc(doc(db, privateCalendarDoc(A)), { icalUrl: ICAL_URL }));
    await assertFails(updateDoc(doc(db, deviceDoc('tvA')), { familyId: B }));
    await assertFails(updateDoc(doc(db, deviceDoc('tvA')), { lastSeenAt: Timestamp.now() }));
  });

  it('read their own device doc only', async () => {
    await assertSucceeds(getDoc(doc(tv('tvA'), deviceDoc('tvA'))));
    await assertSucceeds(getDoc(doc(tv('tvGone'), deviceDoc('tvGone'))));
    await assertFails(getDoc(doc(tv('tvA'), deviceDoc('tvGone'))));
  });

  it('lose all family access once unlinked', async () => {
    const db = tv('tvGone');
    for (const p of familyReadPaths(A)) await assertFails(getDoc(doc(db, p)));
    await assertFails(updateDoc(doc(db, dayDoc(A, TODAY)), { minutesWatched: 1 }));
  });

  it('cannot fake a TV token without a device doc', async () => {
    const db = tv('tvMissing');
    await assertFails(getDoc(doc(db, familyDoc(A))));
  });

  it('cannot claim a family with a tv token whose device points elsewhere', async () => {
    const db = tv('tvA');
    await assertFails(updateDoc(doc(db, dayDoc(B, TODAY)), { minutesWatched: 1 }));
  });
});

describe('devices', () => {
  it('parents read and list their own TVs', async () => {
    await assertSucceeds(getDoc(doc(parent(A), deviceDoc('tvA'))));
    await assertFails(getDoc(doc(parent(B), deviceDoc('tvA'))));
    await assertSucceeds(
      getDocs(query(collection(parent(A), 'devices'), where('familyId', '==', A))),
    );
    await assertFails(getDocs(query(collection(parent(B), 'devices'), where('familyId', '==', A))));
  });

  it('parents can unlink their TV and nothing else', async () => {
    const ref = doc(parent(A), deviceDoc('tvA'));
    await assertFails(updateDoc(ref, { familyId: B }));
    await assertFails(updateDoc(ref, { familyId: null, name: 'renamed' }));
    await assertFails(updateDoc(doc(parent(B), deviceDoc('tvA')), { familyId: null }));
    await assertSucceeds(updateDoc(ref, { familyId: null }));
  });

  it('nobody can create, claim or delete devices from a client', async () => {
    await assertFails(setDoc(doc(parent(A), deviceDoc('tvNew')), { familyId: A, name: 'x' }));
    await assertFails(updateDoc(doc(parent(A), deviceDoc('tvGone')), { familyId: A }));
    await assertFails(deleteDoc(doc(parent(A), deviceDoc('tvA'))));
  });
});

describe('top-level shared collections', () => {
  it('pairing codes are functions-only', async () => {
    for (const db of [parent(A), tv('tvA'), stranger(), anon()]) {
      await assertFails(getDoc(doc(db, pairingCodeDoc('ABC123'))));
      await assertFails(setDoc(doc(db, pairingCodeDoc('ZZZ999')), { deviceId: 'x' }));
    }
  });

  it('development content is readable when signed in and never writable', async () => {
    for (const db of [parent(A), tv('tvA'), stranger()]) {
      await assertSucceeds(getDoc(doc(db, developmentContentDoc('3y'))));
      await assertFails(setDoc(doc(db, developmentContentDoc('3y')), { tips: [] }));
    }
    await assertFails(getDoc(doc(anon(), developmentContentDoc('3y'))));
  });

  it('strangers and anonymous users see no family data', async () => {
    for (const db of [stranger(), anon()]) {
      for (const p of familyReadPaths(A)) await assertFails(getDoc(doc(db, p)));
      await assertFails(getDoc(doc(db, deviceDoc('tvA'))));
    }
  });
});

describe('Team Quest (TASK-013)', () => {
  const PROGRESS = {
    skills: { colours: { level: 2, streak: 1, asked: 4, right: 3, lastAt: 1 } },
    rounds: 3,
    updatedAt: Timestamp.now(),
  };

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, gameProgressDoc(A, 'k1')), PROGRESS);
      await setDoc(doc(db, gameProgressDoc(B, 'k1')), PROGRESS);
      await setDoc(doc(db, deviceDoc('tvB')), { familyId: B, name: 'B TV' });
    });
  });

  describe('gameProgress', () => {
    it('parents and the family TVs read it', async () => {
      await assertSucceeds(getDoc(doc(parent(A), gameProgressDoc(A, 'k1'))));
      await assertSucceeds(getDoc(doc(tv('tvA'), gameProgressDoc(A, 'k1'))));
    });

    it('outsiders cannot read or write it', async () => {
      const path = gameProgressDoc(A, 'k1');
      for (const db of [parent(B), tv('tvB'), tv('tvGone'), stranger(), anon()]) {
        await assertFails(getDoc(doc(db, path)));
        await assertFails(setDoc(doc(db, path), PROGRESS));
        await assertFails(updateDoc(doc(db, path), { rounds: 4 }));
        await assertFails(deleteDoc(doc(db, path)));
      }
    });

    it('parents create, update and delete it', async () => {
      const db = parent(A);
      await assertSucceeds(setDoc(doc(db, gameProgressDoc(A, 'k2')), PROGRESS));
      await assertSucceeds(updateDoc(doc(db, gameProgressDoc(A, 'k1')), { rounds: 0, skills: {} }));
      await assertSucceeds(deleteDoc(doc(db, gameProgressDoc(A, 'k1'))));
      // The same shape checks as TVs.
      await assertFails(setDoc(doc(db, gameProgressDoc(A, 'k2')), { ...PROGRESS, stars: 3 }));
    });

    it('a TV creates and updates it for a kid of its family', async () => {
      const db = tv('tvA');
      await env.withSecurityRulesDisabled((ctx) =>
        deleteDoc(doc(ctx.firestore(), gameProgressDoc(A, 'k1'))),
      );
      await assertSucceeds(setDoc(doc(db, gameProgressDoc(A, 'k1')), PROGRESS));
      // The turn save: one skill by field path.
      await assertSucceeds(
        updateDoc(doc(db, gameProgressDoc(A, 'k1')), {
          'skills.count': { level: 1, streak: 0, asked: 1, right: 1, lastAt: 2 },
          updatedAt: serverTimestamp(),
        }),
      );
      await assertSucceeds(
        setDoc(
          doc(db, gameProgressDoc(A, 'k1')),
          { rounds: 4, updatedAt: serverTimestamp() },
          { merge: true },
        ),
      );
      await assertSucceeds(
        setDoc(doc(db, gameProgressDoc(A, 'k1')), { rounds: 100000 }, { merge: true }),
      );
    });

    it('a TV cannot write progress for a kid that is not in its family', async () => {
      await assertFails(setDoc(doc(tv('tvA'), gameProgressDoc(A, 'nobody')), PROGRESS));
      // k1 exists in B, not that it matters: tvA isn't B's TV.
      await assertFails(setDoc(doc(tv('tvA'), gameProgressDoc(B, 'k1')), PROGRESS));
    });

    it('a TV writes only skills, rounds and updatedAt, in range', async () => {
      const ref = doc(tv('tvA'), gameProgressDoc(A, 'k1'));
      await assertFails(updateDoc(ref, { stars: 5 }));
      await assertFails(updateDoc(ref, { skills: 'all of them' }));
      await assertFails(updateDoc(ref, { skills: ['colours'] }));
      const many = Object.fromEntries(
        Array.from({ length: 31 }, (_, i) => [`s${i}`, { level: 1 }]),
      );
      await assertFails(updateDoc(ref, { skills: many }));
      const thirty = Object.fromEntries(
        Array.from({ length: 30 }, (_, i) => [`s${i}`, { level: 1 }]),
      );
      await assertSucceeds(updateDoc(ref, { skills: thirty }));
      await assertFails(updateDoc(ref, { rounds: -1 }));
      await assertFails(updateDoc(ref, { rounds: 100001 }));
      await assertFails(updateDoc(ref, { rounds: 1.5 }));
      await assertFails(updateDoc(ref, { rounds: '3' }));
      await assertFails(updateDoc(ref, { updatedAt: 'now' }));
    });

    it('accepts the exact writes the TV sends (lib/gameSave.ts, TASK-014)', async () => {
      const db = tv('tvA');
      await env.withSecurityRulesDisabled((ctx) =>
        deleteDoc(doc(ctx.firestore(), gameProgressDoc(A, 'k1'))),
      );
      // saveTurn: one skill, merged (creates the doc on the first turn).
      const turn = (skill: string, level: number) =>
        setDoc(
          doc(db, gameProgressDoc(A, 'k1')),
          {
            skills: { [skill]: { level, streak: 1, asked: 1, right: 1, lastAt: Date.now() } },
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      await assertSucceeds(turn('colours', 2));
      await assertSucceeds(turn('count', 1));
      // saveRound: +1 for the kid and for today.
      await assertSucceeds(
        setDoc(
          doc(db, gameProgressDoc(A, 'k1')),
          { rounds: increment(1), updatedAt: serverTimestamp() },
          { merge: true },
        ),
      );
      await assertSucceeds(
        setDoc(
          doc(db, dayDoc(A, TODAY)),
          { gameRounds: increment(1), updatedAt: serverTimestamp() },
          { merge: true },
        ),
      );
      // resetToday (Parent mode) sets today's rounds back to 0.
      await assertSucceeds(
        setDoc(
          doc(db, dayDoc(A, TODAY)),
          {
            kids: {},
            gameRounds: 0,
            cartoonOverride: deleteField(),
            cartoonUnlockedAt: deleteField(),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        ),
      );
    });

    it('a TV never deletes it', async () => {
      await assertFails(deleteDoc(doc(tv('tvA'), gameProgressDoc(A, 'k1'))));
    });
  });

  describe('days.gameRounds', () => {
    it('a TV counts rounds on today, as an int from 0 to 50', async () => {
      const today = doc(tv('tvA'), dayDoc(A, TODAY));
      await assertSucceeds(updateDoc(today, { gameRounds: 1, updatedAt: serverTimestamp() }));
      await assertSucceeds(setDoc(today, { gameRounds: 50 }, { merge: true }));
      await assertSucceeds(updateDoc(today, { gameRounds: 0 }));
      await assertFails(updateDoc(today, { gameRounds: 51 }));
      await assertFails(updateDoc(today, { gameRounds: -1 }));
      await assertFails(updateDoc(today, { gameRounds: 1.5 }));
      await assertFails(updateDoc(today, { gameRounds: 'two' }));
    });

    it('not on another day, and not from outside the family', async () => {
      await assertFails(setDoc(doc(tv('tvA'), dayDoc(A, utcDay(-2))), { gameRounds: 1 }));
      for (const db of [tv('tvB'), tv('tvGone'), stranger(), anon()])
        await assertFails(updateDoc(doc(db, dayDoc(A, TODAY)), { gameRounds: 1 }));
    });
  });

  describe('settings.game', () => {
    it('parents set it: enabled a bool, roundsPerDay an int from 1 to 5', async () => {
      const fam = doc(parent(A), familyDoc(A));
      await assertSucceeds(updateDoc(fam, { 'settings.game': { enabled: true, roundsPerDay: 2 } }));
      await assertSucceeds(
        updateDoc(fam, { 'settings.game': { enabled: false, roundsPerDay: 5 } }),
      );
      await assertSucceeds(updateDoc(fam, { 'settings.game.roundsPerDay': 1 }));
      await assertFails(updateDoc(fam, { 'settings.game.roundsPerDay': 0 }));
      await assertFails(updateDoc(fam, { 'settings.game.roundsPerDay': 6 }));
      await assertFails(updateDoc(fam, { 'settings.game.roundsPerDay': 2.5 }));
      await assertFails(updateDoc(fam, { 'settings.game.enabled': 'yes' }));
      await assertFails(updateDoc(fam, { 'settings.game': { enabled: true } }));
      await assertFails(
        updateDoc(fam, { 'settings.game': { enabled: true, roundsPerDay: 2, extra: 1 } }),
      );
      await assertFails(updateDoc(fam, { 'settings.game': true }));
      // Missing is fine (defaults: on, 2 a day).
      await assertSucceeds(updateDoc(fam, { 'settings.game': deleteField() }));
    });

    it('TVs and outsiders cannot change it', async () => {
      for (const db of [tv('tvA'), parent(B), stranger(), anon()])
        await assertFails(
          updateDoc(doc(db, familyDoc(A)), {
            'settings.game': { enabled: false, roundsPerDay: 1 },
          }),
        );
    });
  });

  describe('game voice (TASK-020)', () => {
    const VOICE = 'EXAVITQu4vr4xnSDxMaL';

    it('parents pick an ElevenLabs voice id, with an optional name', async () => {
      const fam = doc(parent(A), familyDoc(A));
      await assertSucceeds(updateDoc(fam, { 'settings.gameVoice': { voiceId: VOICE } }));
      await assertSucceeds(
        updateDoc(fam, { 'settings.gameVoice': { voiceId: VOICE, name: 'Sarah' } }),
      );
      await assertFails(updateDoc(fam, { 'settings.gameVoice': { voiceId: 'short' } }));
      await assertFails(updateDoc(fam, { 'settings.gameVoice': { voiceId: 'a/b/c/d/e/f/g' } }));
      await assertFails(
        updateDoc(fam, { 'settings.gameVoice': { voiceId: VOICE, name: 'x'.repeat(41) } }),
      );
      await assertFails(
        updateDoc(fam, { 'settings.gameVoice': { voiceId: VOICE, apiKey: 'sk_123' } }),
      );
      await assertSucceeds(updateDoc(fam, { 'settings.gameVoice': deleteField() }));
      await assertFails(
        updateDoc(doc(tv('tvA'), familyDoc(A)), { 'settings.gameVoice': { voiceId: VOICE } }),
      );
    });

    it('members read the manifest; nobody but the functions writes it', async () => {
      await env.withSecurityRulesDisabled((ctx) =>
        setDoc(doc(ctx.firestore(), gameVoiceDoc(A, VOICE)), { voiceId: VOICE, lines: {} }),
      );
      await assertSucceeds(getDoc(doc(parent(A), gameVoiceDoc(A, VOICE))));
      await assertSucceeds(getDoc(doc(tv('tvA'), gameVoiceDoc(A, VOICE))));
      await assertFails(getDoc(doc(parent(B), gameVoiceDoc(A, VOICE))));
      await assertFails(
        setDoc(doc(parent(A), gameVoiceDoc(A, VOICE)), { voiceId: VOICE, lines: {} }),
      );
      await assertFails(
        updateDoc(doc(tv('tvA'), gameVoiceDoc(A, VOICE)), { 'lines.your-turn': 'https://x' }),
      );
      await assertFails(deleteDoc(doc(parent(A), gameVoiceDoc(A, VOICE))));
    });

    it("a kid's nameAudioVoice is a short string", async () => {
      const ref = doc(parent(A), kidDoc(A, 'k1'));
      await assertSucceeds(updateDoc(ref, { nameAudioVoice: VOICE }));
      await assertSucceeds(updateDoc(ref, { nameAudioVoice: 'google' }));
      await assertFails(updateDoc(ref, { nameAudioVoice: 'x'.repeat(41) }));
      await assertFails(updateDoc(ref, { nameAudioVoice: 3 }));
    });
  });
});

describe('answer by voice: live/game (TASK-021)', () => {
  const TURN = {
    active: true,
    turnId: 'r1-0',
    kidId: 'k1',
    kidName: 'Kid',
    title: 'Find the number five!',
    question: { kind: 'pick-symbol', promptClip: 'number-5', options: [{ glyph: '5' }], answer: 0 },
    removed: [],
    updatedAt: Timestamp.now(),
  };
  const ANSWER = {
    id: 'a1',
    turnId: 'r1-0',
    option: 0,
    transcript: 'five',
    at: Timestamp.now(),
  };
  const seed = (data: object) =>
    env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), liveGameDoc(A)), data));

  it("the family's TVs write the turn; members read it; others can't", async () => {
    await assertSucceeds(setDoc(doc(tv('tvA'), liveGameDoc(A)), TURN));
    await assertSucceeds(updateDoc(doc(tv('tvA'), liveGameDoc(A)), { removed: [0] }));
    await assertSucceeds(getDoc(doc(tv('tvA'), liveGameDoc(A))));
    await assertSucceeds(getDoc(doc(parent(A), liveGameDoc(A))));
    await assertFails(getDoc(doc(parent(B), liveGameDoc(A))));
    await assertFails(getDoc(doc(stranger(), liveGameDoc(A))));
    await assertFails(setDoc(doc(tv('tvA'), liveGameDoc(B)), TURN));
    await assertFails(setDoc(doc(tv('tvGone'), liveGameDoc(A)), TURN));
    await assertFails(setDoc(doc(parent(B), liveGameDoc(A)), TURN));
    // One doc only, and only the game's fields.
    const other = `${liveGameDoc(A).replace(/\/game$/, '')}/other`;
    await assertFails(setDoc(doc(tv('tvA'), other), TURN));
    await assertFails(setDoc(doc(tv('tvA'), liveGameDoc(A)), { ...TURN, score: 3 }));
    await assertFails(setDoc(doc(tv('tvA'), liveGameDoc(A)), { ...TURN, kidName: 'x'.repeat(31) }));
    await assertFails(setDoc(doc(tv('tvA'), liveGameDoc(A)), { ...TURN, active: 'yes' }));
    // Ending the round: just active false.
    await assertSucceeds(
      setDoc(doc(tv('tvA'), liveGameDoc(A)), { active: false, updatedAt: Timestamp.now() }),
    );
    await assertFails(deleteDoc(doc(tv('tvA'), liveGameDoc(A))));
  });

  it('only parents of the family write voiceAnswer; a TV keeps it or drops it', async () => {
    await seed(TURN);
    await assertFails(updateDoc(doc(tv('tvA'), liveGameDoc(A)), { voiceAnswer: ANSWER }));
    await assertFails(updateDoc(doc(parent(B), liveGameDoc(A)), { voiceAnswer: ANSWER }));
    await assertSucceeds(updateDoc(doc(parent(A), liveGameDoc(A)), { voiceAnswer: ANSWER }));
    // The TV updates the turn and keeps the answer, but can't change it…
    await assertSucceeds(updateDoc(doc(tv('tvA'), liveGameDoc(A)), { removed: [1] }));
    await assertFails(
      updateDoc(doc(tv('tvA'), liveGameDoc(A)), { 'voiceAnswer.option': 'notUnderstood' }),
    );
    // …and a new turn (a whole new doc) drops it.
    await assertSucceeds(setDoc(doc(tv('tvA'), liveGameDoc(A)), { ...TURN, turnId: 'r1-1' }));
    expect((await getDoc(doc(parent(A), liveGameDoc(A)))).data()?.voiceAnswer).toBeUndefined();
  });

  it('a voice answer has its shape', async () => {
    await seed(TURN);
    const ref = doc(parent(A), liveGameDoc(A));
    await assertSucceeds(updateDoc(ref, { voiceAnswer: { ...ANSWER, option: 'notUnderstood' } }));
    await assertFails(updateDoc(ref, { voiceAnswer: { ...ANSWER, option: 4 } }));
    await assertFails(updateDoc(ref, { voiceAnswer: { ...ANSWER, option: 'maybe' } }));
    await assertFails(updateDoc(ref, { voiceAnswer: { ...ANSWER, transcript: 'x'.repeat(301) } }));
    await assertFails(updateDoc(ref, { voiceAnswer: { ...ANSWER, audio: 'AAAA' } }));
    await assertSucceeds(deleteDoc(ref));
  });
});

describe('TaskTracker: tracker/board (TASK-022)', () => {
  const seed = () =>
    env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), trackerBoardDoc()), { tasks: [], syncedAt: '2026-12-07' }),
    );
  const withClaim = (claims: Record<string, unknown>) =>
    env.authenticatedContext('daniel', claims).firestore() as unknown as Firestore;

  it('only an account with tracker: true reads it', async () => {
    await seed();
    await assertSucceeds(getDoc(doc(withClaim({ tracker: true }), trackerBoardDoc())));
    await assertFails(getDoc(doc(withClaim({ tracker: false }), trackerBoardDoc())));
    await assertFails(getDoc(doc(withClaim({ tracker: 'yes' }), trackerBoardDoc())));
    await assertFails(getDoc(doc(parent(A), trackerBoardDoc())));
    await assertFails(getDoc(doc(tv('tvA'), trackerBoardDoc())));
    await assertFails(getDoc(doc(anon(), trackerBoardDoc())));
  });

  it('no client writes, not even with the claim', async () => {
    const db = withClaim({ tracker: true });
    await assertFails(setDoc(doc(db, trackerBoardDoc()), { tasks: [], syncedAt: 'x' }));
    await assertFails(setDoc(doc(db, 'tracker/other'), { x: 1 }));
    await seed();
    await assertFails(deleteDoc(doc(db, trackerBoardDoc())));
  });
});

describe('answer by voice follow-ups (TASK-023)', () => {
  const TURN = {
    active: true,
    turnId: 'r1-0',
    kidId: 'k1',
    kidName: 'Kid',
    title: 'Find the number five!',
    question: { kind: 'pick-symbol', promptClip: 'number-5', options: [{ glyph: '5' }], answer: 0 },
    removed: [],
    updatedAt: Timestamp.now(),
    voiceAnswer: { id: 'a1', turnId: 'r1-0', option: 0, transcript: 'five', at: Timestamp.now() },
  };
  const seed = () =>
    env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), liveGameDoc(A)), TURN));

  it('the TV writes its judgement of a voice answer, and nothing else new', async () => {
    await seed();
    const ref = doc(tv('tvA'), liveGameDoc(A));
    await assertSucceeds(updateDoc(ref, { voiceResult: { answerId: 'a1', right: true } }));
    await assertSucceeds(updateDoc(ref, { voiceResult: { answerId: 'a1', right: false } }));
    await assertFails(updateDoc(ref, { voiceResult: { answerId: 'a1', right: 'yes' } }));
    await assertFails(updateDoc(ref, { voiceResult: { answerId: 'a1', right: true, by: 'tv' } }));
    await assertFails(updateDoc(ref, { 'voiceAnswer.option': 1 }));
    // Carried into the next turn's doc.
    const { voiceAnswer: _drop, ...turn } = TURN;
    void _drop;
    await assertSucceeds(
      setDoc(ref, { ...turn, turnId: 'r1-1', voiceResult: { answerId: 'a1', right: true } }),
    );
    await assertFails(
      updateDoc(doc(parent(B), liveGameDoc(A)), { voiceResult: { answerId: 'a1', right: true } }),
    );
  });

  it('a voice answer may say the daily limit is reached', async () => {
    await seed();
    await assertSucceeds(
      updateDoc(doc(parent(A), liveGameDoc(A)), {
        voiceAnswer: { ...TURN.voiceAnswer, option: 'dailyLimit', transcript: '' },
      }),
    );
  });

  it("the daily count is the functions' (parents may only read it)", async () => {
    const ref = doc(parent(A), voiceUsageDoc(A));
    await assertFails(setDoc(ref, { day: TODAY, count: 0, seconds: 0 }));
    await assertFails(getDoc(doc(tv('tvA'), voiceUsageDoc(A))));
  });
});
