import { describe, expect, it } from 'vitest';
import { DEFAULT_FAMILY_SETTINGS, type FamilySettings } from '@tada/shared';
import {
  IDLE_DIM_MS,
  SHIFTS,
  SHIFT_EVERY_MS,
  burnInShift,
  inMorningWindow,
  offlineSince,
  shouldDim,
  showOfflineBanner,
} from './resilience';

const TZ = 'America/Regina'; // UTC-6 all year
const at = (hhmm: string) => new Date(`2026-11-12T${hhmm}:00-06:00`).getTime();
const settings = (start: string, end: string): FamilySettings => ({
  ...DEFAULT_FAMILY_SETTINGS,
  morningWindow: { start, end },
});

describe('burnInShift', () => {
  const t0 = at('07:00');

  it('stays put within a 5-minute slot', () => {
    expect(burnInShift(t0)).toEqual(burnInShift(t0 + SHIFT_EVERY_MS - 1 - (t0 % SHIFT_EVERY_MS)));
  });

  it('moves every 5 minutes and loops through every offset', () => {
    const seen = new Set<string>();
    let prev = burnInShift(t0);
    for (let i = 1; i <= SHIFTS.length; i++) {
      const next = burnInShift(t0 + i * SHIFT_EVERY_MS);
      if (i < SHIFTS.length) expect(next).not.toEqual(prev);
      seen.add(`${next.x},${next.y}`);
      prev = next;
    }
    expect(seen.size).toBe(SHIFTS.length);
    expect(burnInShift(t0 + SHIFTS.length * SHIFT_EVERY_MS)).toEqual(burnInShift(t0));
  });

  it('is only a few pixels, and neighbours differ by a small step', () => {
    for (const [x, y] of SHIFTS) expect(Math.hypot(x, y)).toBeLessThanOrEqual(4.5);
    for (let i = 0; i < SHIFTS.length; i++) {
      const [ax, ay] = SHIFTS[i]!;
      const [bx, by] = SHIFTS[(i + 1) % SHIFTS.length]!;
      expect(Math.hypot(ax - bx, ay - by)).toBeLessThanOrEqual(5);
    }
  });
});

describe('offline banner', () => {
  it('waits more than 30 s of being offline', () => {
    let since = offlineSince(null, true, 1000);
    expect(since).toBe(1000);
    since = offlineSince(since, true, 20_000);
    expect(since).toBe(1000); // keeps the first time
    expect(showOfflineBanner(since, 31_000)).toBe(false);
    expect(showOfflineBanner(since, 31_001)).toBe(true);
  });

  it('clears as soon as it is back online', () => {
    expect(offlineSince(1000, false, 60_000)).toBeNull();
    expect(showOfflineBanner(null, 1e9)).toBe(false);
  });
});

describe('inMorningWindow', () => {
  it('uses the family window, start inclusive and end exclusive', () => {
    const s = settings('06:30', '09:00');
    expect(inMorningWindow(at('06:29'), s, TZ)).toBe(false);
    expect(inMorningWindow(at('06:30'), s, TZ)).toBe(true);
    expect(inMorningWindow(at('08:59'), s, TZ)).toBe(true);
    expect(inMorningWindow(at('09:00'), s, TZ)).toBe(false);
    expect(inMorningWindow(at('15:00'), s, TZ)).toBe(false);
  });

  it('handles a window across midnight and a missing one', () => {
    const s = settings('22:00', '02:00');
    expect(inMorningWindow(at('23:00'), s, TZ)).toBe(true);
    expect(inMorningWindow(at('01:00'), s, TZ)).toBe(true);
    expect(inMorningWindow(at('12:00'), s, TZ)).toBe(false);
    expect(inMorningWindow(at('07:00'), settings('', ''), TZ)).toBe(false);
  });
});

describe('shouldDim', () => {
  const base = { now: at('15:00'), lastInputAt: at('15:00') - IDLE_DIM_MS, morning: false, playing: false };

  it('dims after 10 idle minutes outside the morning', () => {
    expect(shouldDim(base)).toBe(true);
    expect(shouldDim({ ...base, lastInputAt: base.lastInputAt + 1 })).toBe(false);
  });

  it('never dims in the morning window or while cartoons play', () => {
    expect(shouldDim({ ...base, morning: true })).toBe(false);
    expect(shouldDim({ ...base, playing: true })).toBe(false);
  });
});
