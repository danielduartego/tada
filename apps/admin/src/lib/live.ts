import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  doc,
  documentId,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  DEVICES,
  FAMILY_COLLECTIONS,
  daysCol,
  type Day,
  type Device,
  type Family,
  type Kid,
  type Task,
  type Video,
} from '@tada/shared';
import { auth, db } from './firebase';

/** The signed-in user; undefined until Auth has restored its session. */
export function useUser(): User | null | undefined {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  return user;
}

/** The family this user is a parent of (one per account); null if none, undefined while loading. */
export function useMyFamilyId(uid: string): string | null | undefined {
  const [fid, setFid] = useState<{ uid: string; fid: string | null } | undefined>(undefined);
  useEffect(
    () =>
      onSnapshot(
        query(collectionGroup(db, FAMILY_COLLECTIONS.members), where('uid', '==', uid), limit(1)),
        (s) => setFid({ uid, fid: s.docs[0]?.ref.parent.parent?.id ?? null }),
      ),
    [uid],
  );
  return fid?.uid === uid ? fid.fid : undefined;
}

export function useLiveDoc<T>(path: string): T | null | undefined {
  const [data, setData] = useState<{ path: string; data: T | null } | undefined>(undefined);
  useEffect(
    () =>
      onSnapshot(doc(db, path), (s) =>
        setData({ path, data: s.exists() ? (s.data() as T) : null }),
      ),
    [path],
  );
  return data?.path === path ? data.data : undefined;
}

export type DeviceRow = Device & { id: string };

/** TVs linked to the family. */
export function useFamilyDevices(familyId: string): DeviceRow[] | undefined {
  const [rows, setRows] = useState<{ fid: string; rows: DeviceRow[] } | undefined>(undefined);
  useEffect(
    () =>
      onSnapshot(query(collection(db, DEVICES), where('familyId', '==', familyId)), (s) =>
        setRows({
          fid: familyId,
          rows: s.docs
            .map((d) => ({ ...(d.data() as Device), id: d.id }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        }),
      ),
    [familyId],
  );
  return rows?.fid === familyId ? rows.rows : undefined;
}

export type WithId<T> = T & { id: string };

/** A family subcollection ordered by `order` (or `field`), kept live. undefined while loading. */
export function useLiveOrdered<T>(path: string, field = 'order'): WithId<T>[] | undefined {
  const [rows, setRows] = useState<{ path: string; rows: WithId<T>[] } | undefined>(undefined);
  useEffect(
    () =>
      onSnapshot(query(collection(db, path), orderBy(field)), (s) =>
        setRows({ path, rows: s.docs.map((d) => ({ ...(d.data() as T), id: d.id })) }),
      ),
    [path, field],
  );
  return rows?.path === path ? rows.rows : undefined;
}

/** The family's day docs from `since` (yyyy-mm-dd) on, kept live. undefined while loading. */
export function useDaysSince(familyId: string, since: string): WithId<Day>[] | undefined {
  const key = `${familyId}/${since}`;
  const [rows, setRows] = useState<{ key: string; rows: WithId<Day>[] } | undefined>(undefined);
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, daysCol(familyId)), where(documentId(), '>=', since)),
        (s) => setRows({ key, rows: s.docs.map((d) => ({ ...(d.data() as Day), id: d.id })) }),
      ),
    [familyId, since, key],
  );
  return rows?.key === key ? rows.rows : undefined;
}

/** What every signed-in page gets from the app shell. */
export interface FamilyData {
  familyId: string;
  family: Family;
  kids: WithId<Kid>[];
  tasks: WithId<Task>[];
  videos: WithId<Video>[];
}

/** Date.now(), refreshed every `ms`. */
export function useNow(ms = 30_000): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
