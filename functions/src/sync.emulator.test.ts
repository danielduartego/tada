/**
 * syncKidsCalendar on the Firestore emulator, with fixture feeds instead of Google.
 * Run with `npm run test:functions`.
 */
import { readFileSync } from 'node:fs';
import { deleteApp, initializeApp, type App } from 'firebase-admin/app';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_FAMILY_SETTINGS,
  eventsCol,
  familyDoc,
  kidDoc,
  memberDoc,
  privateCalendarDoc,
} from '@tada/shared';
import {
  SyncError,
  syncAllFamilies,
  syncCalendarNow,
  syncFamilyCalendar,
  type SyncCtx,
} from './sync';

const FID = 'sync-family';
const URL_OK =
  'https://calendar.google.com/calendar/ical/kids%40group.calendar.google.com/private-0123abcd/basic.ics';
const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

let app: App;
let db: Firestore;
let clock: number;
let feed: string | Error;
let fetched: string[];
let ctx: SyncCtx;

const events = async () =>
  (await db.collection(eventsCol(FID)).orderBy('start').get()).docs.map((d) => ({
    id: d.id,
    updated: d.updateTime.toMillis(),
    ...(d.data() as { title: string; kidIds: string[]; icon: string; allDay: boolean }),
  }));
const priv = async () => (await db.doc(privateCalendarDoc(FID)).get()).data() ?? {};

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('Run with `npm run test:functions` (needs the Firestore emulator).');
  }
  app = initializeApp({ projectId: 'demo-tada' }, 'sync-test');
  db = getFirestore(app);
  ctx = {
    db,
    now: () => clock,
    fetchText: async (url) => {
      fetched.push(url);
      if (feed instanceof Error) throw feed;
      return feed;
    },
  };
});

afterAll(() => app && deleteApp(app));

beforeEach(async () => {
  clock = Date.parse('2026-11-12T16:00:00Z'); // Thursday 9 am in BC
  feed = fixture('basic.ics');
  fetched = [];
  await db.recursiveDelete(db.doc(familyDoc(FID)));
  await db.doc(familyDoc(FID)).set({
    name: 'Sync family',
    timezone: 'America/Vancouver',
    location: null,
    settings: DEFAULT_FAMILY_SETTINGS,
  });
  await db.doc(kidDoc(FID, 'mila')).set({ name: 'Mila', order: 0, color: '#B79CFF' });
  await db.doc(kidDoc(FID, 'noor')).set({ name: 'Noor', order: 1, color: '#3FD0C9' });
  await db.doc(memberDoc(FID, 'parent-sync')).set({ uid: 'parent-sync', role: 'owner' });
  await db.doc(privateCalendarDoc(FID)).set({ icalUrl: URL_OK });
});

describe('syncFamilyCalendar', () => {
  it('writes the next 30 days with kid tags and icons, and records the sync', async () => {
    expect(await syncFamilyCalendar(ctx, FID)).toEqual({ status: 'synced', count: 5 });
    expect(fetched).toEqual([URL_OK]);
    const ev = await events();
    expect(ev.map((e) => [e.title, e.kidIds, e.icon, e.allDay])).toEqual([
      ['Mila dance class', ['mila'], 'dance', false],
      ['Pro-D Day (no school)', [], 'school', true],
      ['Library story time', [], 'library', false],
      ['Noor dentist', ['noor'], 'dentist', false],
      ['Noor and Mila weekend camp', ['mila', 'noor'], 'star', true],
    ]);
    const p = await priv();
    expect(p.lastSyncCount).toBe(5);
    expect(p.lastSyncAt.toMillis()).toBe(clock);
    expect(p.lastSyncError).toBeUndefined();
    expect(p.icalUrl).toBe(URL_OK);
  });

  it('expands recurring events', async () => {
    feed = fixture('recurring.ics');
    expect(await syncFamilyCalendar(ctx, FID)).toEqual({ status: 'synced', count: 12 });
    const swims = (await events()).filter((e) => e.icon === 'swim');
    expect(swims).toHaveLength(7);
  });

  it('rewrites nothing when the feed is unchanged', async () => {
    feed = fixture('basic.ics');
    await syncFamilyCalendar(ctx, FID);
    const before = await events();
    await new Promise((r) => setTimeout(r, 20));
    await syncFamilyCalendar(ctx, FID);
    expect(await events()).toEqual(before);
  });

  it('deletes events removed from the calendar, and events that have passed', async () => {
    feed = fixture('basic.ics');
    await syncFamilyCalendar(ctx, FID);
    feed = fixture('basic.ics')
      .split(/(?=BEGIN:VEVENT)/)
      .filter((part) => !part.includes('UID:dentist-1@google.com'))
      .join('');
    expect(await syncFamilyCalendar(ctx, FID)).toEqual({ status: 'synced', count: 4 });
    expect((await events()).map((e) => e.title)).not.toContain('Noor dentist');

    // Saturday the 14th: dance and Pro-D Day are over (the window starts at midnight).
    clock = Date.parse('2026-11-14T16:00:00Z');
    await syncFamilyCalendar(ctx, FID);
    expect((await events()).map((e) => e.title)).toEqual([
      'Library story time',
      'Noor and Mila weekend camp',
    ]);
  });

  it('records a friendly error and keeps the events when Google fails', async () => {
    feed = fixture('basic.ics');
    await syncFamilyCalendar(ctx, FID);
    clock += 15 * 60_000;
    feed = new SyncError("Google Calendar didn't accept this address.");
    expect(await syncFamilyCalendar(ctx, FID)).toEqual({
      status: 'error',
      error: "Google Calendar didn't accept this address.",
    });
    expect(await events()).toHaveLength(5);
    const p = await priv();
    expect(p.lastSyncError).toBe("Google Calendar didn't accept this address.");
    expect(p.lastSyncAt.toMillis()).toBe(clock);

    // The next good sync clears the error.
    feed = fixture('basic.ics');
    await syncFamilyCalendar(ctx, FID);
    expect((await priv()).lastSyncError).toBeUndefined();
  });

  it('rejects a feed that is not a calendar', async () => {
    feed = '<html>Sign in</html>';
    const r = await syncFamilyCalendar(ctx, FID);
    expect(r.status).toBe('error');
    expect((await priv()).lastSyncError).toMatch(/didn't return a calendar/);
  });

  it('refuses addresses that are not Google Calendar (no fetch), unless local in the emulator', async () => {
    await db.doc(privateCalendarDoc(FID)).set({ icalUrl: 'http://169.254.169.254/latest' });
    expect(await syncFamilyCalendar(ctx, FID)).toEqual({
      status: 'error',
      error: 'That is not a Google Calendar secret iCal address.',
    });
    expect(fetched).toEqual([]);

    await db.doc(privateCalendarDoc(FID)).set({ icalUrl: 'http://127.0.0.1:9999/kids.ics' });
    expect((await syncFamilyCalendar(ctx, FID)).status).toBe('error');
    feed = fixture('basic.ics');
    const local = await syncFamilyCalendar({ ...ctx, allowLocalFeeds: true }, FID);
    expect(local).toEqual({ status: 'synced', count: 5 });
  });

  it('clears the events when the calendar is removed', async () => {
    feed = fixture('basic.ics');
    await syncFamilyCalendar(ctx, FID);
    await db.doc(privateCalendarDoc(FID)).update({ icalUrl: FieldValue.delete() });
    expect(await syncFamilyCalendar(ctx, FID)).toEqual({ status: 'no-calendar', count: 0 });
    expect(await events()).toEqual([]);
    expect(await priv()).toEqual({});
  });

  it('syncAllFamilies covers every family', async () => {
    feed = fixture('basic.ics');
    const results = await syncAllFamilies(ctx);
    expect(results[FID]).toEqual({ status: 'synced', count: 5 });
  });
});

describe('syncCalendarNow', () => {
  const code = async (p: Promise<unknown>) => {
    try {
      await p;
    } catch (e) {
      return (e as { code?: string }).code;
    }
    return 'resolved';
  };

  it('syncs the caller’s family', async () => {
    feed = fixture('basic.ics');
    expect(await syncCalendarNow(ctx, { uid: 'parent-sync', token: {} })).toEqual({ count: 5 });
  });

  it('needs a signed-in parent with a family', async () => {
    expect(await code(syncCalendarNow(ctx, undefined))).toBe('unauthenticated');
    expect(await code(syncCalendarNow(ctx, { uid: 'stranger', token: {} }))).toBe(
      'failed-precondition',
    );
  });

  it('clears the events at once when the address was removed', async () => {
    await syncCalendarNow(ctx, { uid: 'parent-sync', token: {} });
    await db.doc(privateCalendarDoc(FID)).set({});
    expect(await syncCalendarNow(ctx, { uid: 'parent-sync', token: {} })).toEqual({ count: 0 });
    expect(await events()).toEqual([]);
  });

  it('passes the sync error to the admin', async () => {
    feed = new SyncError("Couldn't reach Google Calendar.");
    try {
      await syncCalendarNow(ctx, { uid: 'parent-sync', token: {} });
      expect.unreachable();
    } catch (e) {
      expect((e as { code: string; message: string }).code).toBe('failed-precondition');
      expect((e as Error).message).toBe("Couldn't reach Google Calendar.");
    }
  });
});
