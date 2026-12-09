import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, orderBy, query, type FirestoreError } from 'firebase/firestore';
import { appNow } from './clock';
import { db } from './firebase';

export type WithId<T> = T & { id: string };

export interface Live<T> {
  /** undefined while loading; null for a missing document. */
  data: T | undefined;
  error: FirestoreError | null;
  /** True while the data is only from the local cache, not yet confirmed by the server. */
  fromCache: boolean;
}

/** A document, kept live. */
export function useLiveDoc<T>(path: string): Live<T | null> {
  const [state, setState] = useState<Live<T | null>>({
    data: undefined,
    error: null,
    fromCache: true,
  });
  useEffect(
    () =>
      onSnapshot(
        doc(db, path),
        { includeMetadataChanges: true },
        (s) =>
          setState({
            data: s.exists() ? (s.data() as T) : null,
            error: null,
            fromCache: s.metadata.fromCache,
          }),
        (error) => setState((p) => ({ ...p, error })),
      ),
    [path],
  );
  return state;
}

/** A collection ordered by `field` (default `order`), kept live. */
export function useLiveOrdered<T>(path: string, field = 'order'): Live<WithId<T>[]> {
  const [state, setState] = useState<Live<WithId<T>[]>>({
    data: undefined,
    error: null,
    fromCache: true,
  });
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, path), orderBy(field)),
        (s) =>
          setState({
            data: s.docs.map((d) => ({ ...(d.data() as T), id: d.id })),
            error: null,
            fromCache: s.metadata.fromCache,
          }),
        (error) => setState((p) => ({ ...p, error })),
      ),
    [path, field],
  );
  return state;
}

/** The TV's clock (`appNow`), re-rendering every `ms`. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(appNow);
  useEffect(() => {
    const t = setInterval(() => setNow(appNow()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
