/** "Sync now" for the Kids calendar, shared by Calendar and Calendar setup. */
import { useState } from 'react';
import { syncCalendarNow } from './api';
import { errorText } from './format';

export type SyncNote = { ok: boolean; text: string } | null;

export function useCalendarSync() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<SyncNote>(null);

  /** Waits for `after` (a save), then syncs. Resolves true when it all worked. */
  const sync = async (after?: Promise<unknown>, removed = false): Promise<boolean> => {
    setBusy(true);
    setNote(null);
    try {
      await after;
      const { count } = await syncCalendarNow({});
      setNote({
        ok: true,
        text: removed
          ? 'Calendar removed. Its events are off the TV.'
          : count === 1
            ? '1 event in the next 30 days.'
            : `${count} events in the next 30 days.`,
      });
      return true;
    } catch (e) {
      setNote({ ok: false, text: errorText(e) });
      return false;
    } finally {
      setBusy(false);
    }
  };

  return { busy, note, setNote, sync };
}
