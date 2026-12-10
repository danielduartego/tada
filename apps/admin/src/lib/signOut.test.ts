import { describe, expect, it, vi } from 'vitest';
import { SIGN_OUT_FAILED, signOutOrSay } from './signOut';

// Firebase 13 (TASK-035): signOut() now rejects with auth/internal-error while IndexedDB is
// busy, instead of seeming to work. The parent must hear about it, not stay signed in silently.
describe('sign out (TASK-035)', () => {
  it('signs out and says nothing when it works', async () => {
    const say = vi.fn();
    await expect(signOutOrSay(() => Promise.resolve(), say)).resolves.toBe(true);
    expect(say).not.toHaveBeenCalled();
  });

  it('says so when Firebase refuses (IndexedDB busy), and never throws', async () => {
    const say = vi.fn();
    const refuse = () => Promise.reject(Object.assign(new Error('x'), { code: 'auth/internal-error' }));
    await expect(signOutOrSay(refuse, say)).resolves.toBe(false);
    expect(say).toHaveBeenCalledWith(SIGN_OUT_FAILED);
    expect(SIGN_OUT_FAILED).toMatch(/other tada tabs/);
  });
});
