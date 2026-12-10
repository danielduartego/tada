/**
 * Sign out without failing silently (TASK-035). Since Firebase 13, `signOut()` rejects with
 * `auth/internal-error` while IndexedDB is busy (often another tada tab holding it), where it
 * used to seem to work and sign the parent back in on the next load.
 */
export const SIGN_OUT_FAILED = "Couldn't sign out. Close other tada tabs and try again.";

export async function signOutOrSay(
  doSignOut: () => Promise<void>,
  say: (message: string) => void,
): Promise<boolean> {
  try {
    await doSignOut();
    return true;
  } catch {
    say(SIGN_OUT_FAILED);
    return false;
  }
}
