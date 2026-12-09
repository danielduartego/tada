import { describe, expect, it } from 'vitest';
import {
  ageInYears,
  ageKey,
  effectiveTimeZone,
  wallTimeToUtc,
  formatOffset,
  utcOffsetMinutes,
  ymd,
} from './dates';

describe('ymd', () => {
  it('uses the family timezone, not UTC', () => {
    const lateEveningVancouver = new Date('2026-11-11T06:30:00Z'); // 22:30 Nov 10 PST
    expect(ymd(lateEveningVancouver, 'America/Vancouver')).toBe('2026-11-10');
    expect(ymd(lateEveningVancouver, 'UTC')).toBe('2026-11-11');
  });
});

describe('ageInYears', () => {
  it('counts a birthday only once it has happened', () => {
    expect(ageInYears('2021-11-10', '2026-11-10')).toBe(5);
    expect(ageInYears('2021-11-11', '2026-11-10')).toBe(4);
    expect(ageInYears('2023-02-28', '2026-11-10')).toBe(3);
  });
});

describe('ageKey', () => {
  it('clamps to the content buckets', () => {
    expect(ageKey(2)).toBe('3y');
    expect(ageKey(4)).toBe('4y');
    expect(ageKey(7)).toBe('5y');
  });
});

describe('effectiveTimeZone', () => {
  const stale = () => -8 * 60;
  const current = () => -7 * 60;

  it('swaps Vancouver for Whitehorse when the tz data still says UTC-8 in winter', () => {
    expect(effectiveTimeZone('America/Vancouver', stale)).toBe('America/Whitehorse');
  });

  it('keeps Vancouver when the tz data has permanent UTC-7', () => {
    expect(effectiveTimeZone('America/Vancouver', current)).toBe('America/Vancouver');
  });

  it('probes a winter date after the change', () => {
    const seen: string[] = [];
    effectiveTimeZone('America/Vancouver', (tz, at) => {
      seen.push(`${tz} ${at.toISOString()}`);
      return -420;
    });
    expect(seen).toEqual(['America/Vancouver 2026-12-01T12:00:00.000Z']);
  });

  it('leaves other zones alone without probing', () => {
    let probed = false;
    const probe = () => {
      probed = true;
      return 0;
    };
    expect(effectiveTimeZone('America/Toronto', probe)).toBe('America/Toronto');
    expect(effectiveTimeZone('Europe/Lisbon', probe)).toBe('Europe/Lisbon');
    expect(probed).toBe(false);
  });

  it('falls back when the probe throws (unknown zone data)', () => {
    const boom = () => {
      throw new RangeError('bad zone');
    };
    expect(effectiveTimeZone('America/Vancouver', boom)).toBe('America/Whitehorse');
  });

  it('on this runtime, always gives UTC-7 for BC in winter', () => {
    const tz = effectiveTimeZone('America/Vancouver');
    expect(utcOffsetMinutes(tz, new Date('2026-12-01T12:00:00Z'))).toBe(-420);
    expect(effectiveTimeZone('America/Vancouver')).toBe(tz); // memoized
  });
});

describe('offsets', () => {
  it('reads and formats UTC offsets', () => {
    expect(utcOffsetMinutes('America/Regina', new Date('2026-07-01T12:00:00Z'))).toBe(-360);
    expect(utcOffsetMinutes('Asia/Kolkata', new Date('2026-07-01T12:00:00Z'))).toBe(330);
    expect(utcOffsetMinutes('UTC', new Date())).toBe(0);
    expect(formatOffset(-420)).toBe('UTC-7');
    expect(formatOffset(330)).toBe('UTC+5:30');
    expect(formatOffset(0)).toBe('UTC');
  });

  it('ymd uses the effective zone (BC is UTC-7 in winter)', () => {
    // 06:30Z on Dec 2 is 23:30 Dec 1 at UTC-7 (and 22:30 at the stale UTC-8): Dec 1 either way,
    // but 07:30Z is 00:30 Dec 2 at UTC-7.
    expect(ymd(new Date('2026-12-02T07:30:00Z'), 'America/Vancouver')).toBe('2026-12-02');
  });
});

describe('wallTimeToUtc', () => {
  it('converts a wall time in a zone to the instant', () => {
    expect(wallTimeToUtc(2026, 11, 12, 15, 30, 0, 'America/Whitehorse').toISOString()).toBe(
      '2026-11-12T22:30:00.000Z',
    );
    expect(wallTimeToUtc(2026, 7, 1, 9, 0, 0, 'America/Toronto').toISOString()).toBe(
      '2026-07-01T13:00:00.000Z',
    );
    expect(wallTimeToUtc(2026, 1, 15, 0, 0, 0, 'America/Toronto').toISOString()).toBe(
      '2026-01-15T05:00:00.000Z',
    );
    expect(wallTimeToUtc(2026, 3, 1, 8, 0, 0, 'UTC').toISOString()).toBe(
      '2026-03-01T08:00:00.000Z',
    );
    expect(wallTimeToUtc(2026, 6, 1, 9, 0, 0, 'Asia/Kolkata').toISOString()).toBe(
      '2026-06-01T03:30:00.000Z',
    );
  });

  it('handles the days DST changes', () => {
    // Toronto springs forward 2026-03-08 at 02:00 and falls back 2026-11-01 at 02:00.
    expect(wallTimeToUtc(2026, 3, 8, 9, 0, 0, 'America/Toronto').toISOString()).toBe(
      '2026-03-08T13:00:00.000Z',
    );
    expect(wallTimeToUtc(2026, 11, 1, 9, 0, 0, 'America/Toronto').toISOString()).toBe(
      '2026-11-01T14:00:00.000Z',
    );
    expect(wallTimeToUtc(2026, 3, 8, 0, 0, 0, 'America/Toronto').toISOString()).toBe(
      '2026-03-08T05:00:00.000Z',
    );
  });
});
