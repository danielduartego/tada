import { describe, expect, it } from 'vitest';
import { EMPTY_DAY, activeTasks, clock, greeting, mmss, spacedCode, timeZoneLine } from './home';
import { isCredentials, newCredentials } from './device';

describe('activeTasks', () => {
  it('keeps active tasks in order', () => {
    const tasks = [
      { id: 'b', order: 2, active: true },
      { id: 'x', order: 0, active: false },
      { id: 'a', order: 1, active: true },
    ];
    expect(activeTasks(tasks).map((t) => t.id)).toEqual(['a', 'b']);
  });
});

describe('formatting', () => {
  it('mm:ss', () => {
    expect(mmss(600_000)).toBe('10:00');
    expect(mmss(61_001)).toBe('1:02');
    expect(mmss(-5)).toBe('0:00');
  });

  it('spaced code', () => {
    expect(spacedCode('ABC234')).toBe('ABC 234');
  });

  it('clock in the family timezone', () => {
    const t = Date.parse('2026-11-10T15:05:00Z');
    expect(clock(t, 'America/Regina')).toEqual({ time: '9:05', date: 'Tuesday, November 10' });
  });

  it('greets by the family time of day', () => {
    expect(greeting(Date.parse('2026-11-10T15:05:00Z'), 'America/Vancouver')).toBe('Good morning!');
    expect(greeting(Date.parse('2026-11-10T22:05:00Z'), 'America/Vancouver')).toBe(
      'Good afternoon!',
    );
    expect(greeting(Date.parse('2026-11-11T03:05:00Z'), 'America/Vancouver')).toBe('Good evening!');
  });
});

describe('device credentials', () => {
  it('generates ids and secrets the functions accept', () => {
    const c = newCredentials();
    expect(isCredentials(c)).toBe(true);
    expect(c.deviceSecret).toHaveLength(32);
    expect(newCredentials().deviceId).not.toBe(c.deviceId);
    expect(isCredentials({ deviceId: 'x', deviceSecret: 'y' })).toBe(false);
  });
});

describe('timeZoneLine', () => {
  const at = Date.parse('2026-12-01T12:00:00Z');
  it('shows the TV zone, the family zone and the offset', () => {
    expect(timeZoneLine('America/Regina', at, 'America/Toronto')).toBe(
      'TV America/Toronto · Family America/Regina · UTC-6',
    );
  });
  it('shows the stand-in when the family zone is swapped', () => {
    expect(timeZoneLine('America/Vancouver', at, 'UTC', () => 'America/Whitehorse')).toBe(
      'TV UTC · Family America/Vancouver → America/Whitehorse · UTC-7',
    );
  });
});

describe('footer empty day (TASK-019)', () => {
  it('says "Free day", short enough not to be cut beside two Wear chips', () => {
    expect(EMPTY_DAY).toBe('Free day');
    // The old "Nothing else today" was cut to "Nothing else ..." at 1920×1080.
    expect(EMPTY_DAY.length).toBeLessThanOrEqual(10);
  });
});
