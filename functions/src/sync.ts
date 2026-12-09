/**
 * syncKidsCalendar: fetch a family's Kids calendar (secret iCal address in
 * private/calendar), and mirror its next 30 days into events/. Only changed events are
 * written, and events the feed no longer has (or that have passed) are deleted. The
 * result, or a parent-friendly error, goes back on private/calendar for the admin.
 */
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import {
  FAMILIES,
  eventDoc,
  eventsCol,
  familyDoc,
  isGoogleIcalUrl,
  kidsCol,
  privateCalendarDoc,
  type Family,
  type PrivateCalendar,
  type SyncCalendarNowResponse,
} from '@tada/shared';
import { parseFeed, syncWindow, toDelete, toEventDocs, type EventDoc } from './calendar';
import { familyOf, type Caller } from './handlers';

export interface SyncCtx {
  db: Firestore;
  now: () => number;
  /** GET the feed; rejects with SyncError for HTTP errors. */
  fetchText: (url: string) => Promise<string>;
  /** In the emulator, a local http:// feed is allowed too (fixture runs). */
  allowLocalFeeds?: boolean;
}

/** An error whose message is shown to the parent in the admin. */
export class SyncError extends Error {}

export type SyncResult =
  | { status: 'synced'; count: number }
  | { status: 'no-calendar'; count: 0 }
  | { status: 'error'; error: string };

const MAX_FEED_BYTES = 5_000_000;
const FETCH_TIMEOUT_MS = 20_000;
const BATCH = 400;
const LOCAL_FEED = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//;

/** The real fetcher: size and time limited, friendly errors. */
export async function fetchFeed(url: string): Promise<string> {
  let r: Response;
  try {
    r = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), redirect: 'follow' });
  } catch {
    throw new SyncError("Couldn't reach Google Calendar. TaDa will try again in 15 minutes.");
  }
  if (r.status === 404 || r.status === 401 || r.status === 403) {
    throw new SyncError(
      "Google Calendar didn't accept this address. Copy the secret address in iCal format again.",
    );
  }
  if (!r.ok) throw new SyncError(`Google Calendar answered ${r.status}. TaDa will try again.`);
  const text = await r.text();
  if (text.length > MAX_FEED_BYTES) throw new SyncError('This calendar is too big to sync.');
  return text;
}

const sameDoc = (a: EventDoc, b: Record<string, unknown>): boolean => {
  const ms = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : NaN);
  return (
    a.title === b.title &&
    a.allDay === b.allDay &&
    a.icon === b.icon &&
    a.start.getTime() === ms(b.start) &&
    a.end.getTime() === ms(b.end) &&
    JSON.stringify(a.kidIds) === JSON.stringify(b.kidIds)
  );
};

/** Commits set/delete operations in batches under Firestore's 500-write limit. */
async function commitAll(
  db: Firestore,
  ops: ({ set: string; data: Record<string, unknown> } | { del: string })[],
): Promise<void> {
  for (let i = 0; i < ops.length; i += BATCH) {
    const batch = db.batch();
    for (const op of ops.slice(i, i + BATCH)) {
      if ('del' in op) batch.delete(db.doc(op.del));
      else batch.set(db.doc(op.set), op.data);
    }
    await batch.commit();
  }
}

async function clearEvents(db: Firestore, familyId: string): Promise<void> {
  const stored = await db.collection(eventsCol(familyId)).select().get();
  await commitAll(
    db,
    stored.docs.map((d) => ({ del: eventDoc(familyId, d.id) })),
  );
}

export async function syncFamilyCalendar(ctx: SyncCtx, familyId: string): Promise<SyncResult> {
  const { db } = ctx;
  const privateRef = db.doc(privateCalendarDoc(familyId));
  const priv = (await privateRef.get()).data() as PrivateCalendar | undefined;
  const url = priv?.icalUrl?.trim();

  // The calendar was removed in the admin: its events and sync results go too.
  if (!url) {
    await clearEvents(db, familyId);
    if (priv && ('lastSyncAt' in priv || 'lastSyncError' in priv || 'lastSyncCount' in priv)) {
      await privateRef.set(
        {
          lastSyncAt: FieldValue.delete(),
          lastSyncError: FieldValue.delete(),
          lastSyncCount: FieldValue.delete(),
        },
        { merge: true },
      );
    }
    return { status: 'no-calendar', count: 0 };
  }

  try {
    if (!isGoogleIcalUrl(url) && !(ctx.allowLocalFeeds && LOCAL_FEED.test(url))) {
      throw new SyncError('That is not a Google Calendar secret iCal address.');
    }
    const [familySnap, kidsSnap, storedSnap, ics] = await Promise.all([
      db.doc(familyDoc(familyId)).get(),
      db.collection(kidsCol(familyId)).orderBy('order').get(),
      db.collection(eventsCol(familyId)).get(),
      ctx.fetchText(url),
    ]);
    if (!/BEGIN:VCALENDAR/.test(ics)) {
      throw new SyncError("That address didn't return a calendar. Copy the iCal address again.");
    }
    const tz = (familySnap.data() as Family | undefined)?.timezone ?? 'UTC';
    const kids = kidsSnap.docs.map((d) => ({ id: d.id, name: String(d.get('name') ?? '') }));
    const { from, to } = syncWindow(ctx.now(), tz);

    let next: Map<string, EventDoc>;
    try {
      next = toEventDocs(parseFeed(ics, from, to, tz), kids);
    } catch {
      throw new SyncError("TaDa couldn't read this calendar.");
    }

    const stored = new Map(storedSnap.docs.map((d) => [d.id, d.data()]));
    const ops: Parameters<typeof commitAll>[1] = [];
    for (const [id, ev] of next) {
      const old = stored.get(id);
      if (old && sameDoc(ev, old)) continue;
      ops.push({
        set: eventDoc(familyId, id),
        data: { ...ev, start: Timestamp.fromDate(ev.start), end: Timestamp.fromDate(ev.end) },
      });
    }
    for (const id of toDelete([...stored.keys()], next)) ops.push({ del: eventDoc(familyId, id) });
    await commitAll(db, ops);

    await privateRef.set(
      {
        lastSyncAt: Timestamp.fromMillis(ctx.now()),
        lastSyncCount: next.size,
        lastSyncError: FieldValue.delete(),
      },
      { merge: true },
    );
    return { status: 'synced', count: next.size };
  } catch (e) {
    const error =
      e instanceof SyncError
        ? e.message
        : 'Something went wrong syncing the calendar. TaDa will try again.';
    if (!(e instanceof SyncError)) console.error(`syncKidsCalendar ${familyId}`, e);
    await privateRef.set(
      { lastSyncAt: Timestamp.fromMillis(ctx.now()), lastSyncError: error },
      { merge: true },
    );
    return { status: 'error', error };
  }
}

/** Every family, one after another (few families; each sync is a fetch and a batch). */
export async function syncAllFamilies(ctx: SyncCtx): Promise<Record<string, SyncResult>> {
  const families = await ctx.db.collection(FAMILIES).select().get();
  const results: Record<string, SyncResult> = {};
  for (const f of families.docs) {
    try {
      results[f.id] = await syncFamilyCalendar(ctx, f.id);
    } catch (e) {
      console.error(`syncKidsCalendar ${f.id}`, e);
      results[f.id] = { status: 'error', error: String(e) };
    }
  }
  return results;
}

// ---------- syncCalendarNow (the admin's "Sync now") ----------

export async function syncCalendarNow(
  ctx: SyncCtx,
  caller: Caller | undefined,
): Promise<SyncCalendarNowResponse> {
  if (!caller) throw new HttpsError('unauthenticated', 'Sign in first.');
  const familyId = await familyOf(ctx.db, caller.uid);
  if (!familyId) throw new HttpsError('failed-precondition', 'Create your family first.');
  // No address (just removed): the sync clears the events and reports 0.
  const r = await syncFamilyCalendar(ctx, familyId);
  // failed-precondition, not unavailable: the admin shows this message as is.
  if (r.status === 'error') throw new HttpsError('failed-precondition', r.error);
  return { count: r.count };
}
