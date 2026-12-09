import { createContext, useContext } from 'react';

export type SaveState =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved' }
  | { kind: 'error'; text: string };

/**
 * Every change saves on its own: pages hand the write's promise to `save`, and the app
 * shows "Saving…", "Saved" or the error.
 */
export const SaveContext = createContext<(write: Promise<unknown>) => void>(() => {});

export const useSave = () => useContext(SaveContext);

/** A friendly message for a failed Firestore write. */
export function writeError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  if (code === 'permission-denied') return "Couldn't save: that value isn't allowed.";
  if (code === 'unavailable') return "Couldn't save: you seem to be offline. Try again.";
  return "Couldn't save. Check your connection and try again.";
}
