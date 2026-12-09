import { describe, expect, it } from 'vitest';
import { SLOW_TV_TIP, SLOW_WINDOW_MS, isSlowBurst, slowNotice } from './slowTv';

const TZ = 'America/Vancouver'; // UTC-7 all year (dates.ts swaps in Whitehorse where stale)
const at = (iso: string) => {
  const ms = Date.parse(iso);
  return { seconds: ms / 1000, nanoseconds: 0, toMillis: () => ms };
};
const now = (iso: string) => Date.parse(iso);

describe('slow TV bursts (TASK-027)', () => {
  it('more than 3 recoveries within 5 minutes', () => {
    const t = 1_000_000;
    expect(isSlowBurst([t, t + 10_000, t + 20_000], t + 30_000)).toBe(false);
    expect(isSlowBurst([t, t + 10_000, t + 20_000, t + 30_000], t + 30_000)).toBe(true);
    // Spread over more than 5 minutes: not a burst.
    const spread = [t, t + 2 * 60_000, t + 4 * 60_000, t + 6 * 60_000];
    expect(isSlowBurst(spread, t + 6 * 60_000)).toBe(false);
    expect(isSlowBurst([t, t + 1, t + 2, t + 3], t + SLOW_WINDOW_MS)).toBe(false);
  });
});

describe('the highlighted tip in Settings › TVs', () => {
  it('none without a slow report', () => {
    expect(slowNotice({}, now('2026-12-09T15:00:00Z'), TZ)).toBeNull();
  });

  it('says when, in the family time zone', () => {
    const slow = { lastSlowAt: at('2026-12-09T14:30:00Z') }; // 7:30 am
    expect(slowNotice(slow, now('2026-12-09T15:00:00Z'), TZ)).toBe('Your TV was slow this morning');
    expect(
      slowNotice({ lastSlowAt: at('2026-12-09T22:00:00Z') }, now('2026-12-09T23:00:00Z'), TZ),
    ).toBe('Your TV was slow today');
    expect(slowNotice(slow, now('2026-12-10T15:00:00Z'), TZ)).toBe('Your TV was slow yesterday');
    expect(slowNotice(slow, now('2026-12-12T15:00:00Z'), TZ)).toBe('Your TV was slow on Wednesday');
    expect(slowNotice(slow, now('2026-12-20T15:00:00Z'), TZ)).toBe('Your TV was slow on Dec 9');
    // 11 pm UTC-7 on the 8th is the 9th in UTC: still the 8th for the family.
    expect(
      slowNotice({ lastSlowAt: at('2026-12-09T06:00:00Z') }, now('2026-12-09T15:00:00Z'), TZ),
    ).toBe('Your TV was slow yesterday');
  });

  it('stays until a later smooth day, not a smooth session the same day', () => {
    const slow = at('2026-12-09T14:30:00Z');
    const later = now('2026-12-11T15:00:00Z');
    expect(
      slowNotice({ lastSlowAt: slow, lastSmoothAt: at('2026-12-09T20:00:00Z') }, later, TZ),
    ).toBe('Your TV was slow on Wednesday');
    expect(
      slowNotice({ lastSlowAt: slow, lastSmoothAt: at('2026-12-10T14:30:00Z') }, later, TZ),
    ).toBeNull();
    // A smooth day before the slow one doesn't hide it.
    expect(
      slowNotice({ lastSlowAt: slow, lastSmoothAt: at('2026-12-08T14:30:00Z') }, later, TZ),
    ).not.toBeNull();
  });

  it('the tip names the steps on the TV', () => {
    expect(SLOW_TV_TIP).toContain('Force stop');
    expect(SLOW_TV_TIP).toContain('restart the TV stick');
  });
});
