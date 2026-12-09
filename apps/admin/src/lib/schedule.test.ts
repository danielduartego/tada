import { describe, expect, it } from 'vitest';
import type { FamilySettings } from '@tada/shared';
import { cleanTime, copyMondayToWeekdays, dayMaps, setDayOn, setDestination, setLeaveTime } from './schedule';

const base: FamilySettings = {
  leaveTimes: { mon: '08:15', tue: '08:15' },
  destinations: { mon: 'School', tue: 'School' },
  morningWindow: { start: '06:30', end: '08:30' },
  cartoonMinutes: 20,
  unlockRule: 'both',
};

describe('schedule writers', () => {
  it('turning a day off removes it from both maps', () => {
    const m = setDayOn(dayMaps(base), 'tue', false);
    expect(m.leaveTimes).toEqual({ mon: '08:15' });
    expect(m.destinations).toEqual({ mon: 'School' });
  });

  it('turning a day on uses Monday\'s time, and School on weekdays only', () => {
    const m = setDayOn(setLeaveTime(dayMaps(base), 'mon', '07:50'), 'wed', true);
    expect(m.leaveTimes.wed).toBe('07:50');
    expect(m.destinations.wed).toBe('School');
    const sat = setDayOn(dayMaps(base), 'sat', true);
    expect(sat.leaveTimes.sat).toBe('08:15');
    expect(sat.destinations.sat).toBeUndefined();
  });

  it('turning an on day on again keeps its values', () => {
    const m = setDayOn(setDestination(dayMaps(base), 'tue', 'Swim'), 'tue', true);
    expect(m.destinations.tue).toBe('Swim');
  });

  it('a blank destination is removed; long ones are cut to 40', () => {
    expect(setDestination(dayMaps(base), 'mon', '  ').destinations.mon).toBeUndefined();
    expect(setDestination(dayMaps(base), 'mon', 'x'.repeat(50)).destinations.mon).toHaveLength(40);
  });

  it('copies Monday to Tuesday–Friday, leaving the weekend alone', () => {
    const start = setDayOn(setDestination(setLeaveTime(dayMaps(base), 'mon', '07:45'), 'mon', 'Daycare'), 'sat', true);
    const m = copyMondayToWeekdays(start);
    for (const d of ['mon', 'tue', 'wed', 'thu', 'fri'] as const) {
      expect(m.leaveTimes[d], d).toBe('07:45');
      expect(m.destinations[d], d).toBe('Daycare');
    }
    expect(m.leaveTimes.sat).toBe(start.leaveTimes.sat);
    expect(m.destinations.sat).toBe(start.destinations.sat);
  });

  it('copying an off Monday turns Tuesday–Friday off', () => {
    const m = copyMondayToWeekdays(setDayOn(dayMaps(base), 'mon', false));
    expect(m.leaveTimes).toEqual({});
    expect(m.destinations).toEqual({});
  });

  it('reads an old single destination string', () => {
    const old = { ...base, destinations: undefined, destination: 'School' } as FamilySettings;
    expect(dayMaps(old).destinations).toEqual({ mon: 'School', tue: 'School' });
  });

  it('defaults weekdays to School when destinations were never set', () => {
    const fresh = { ...base, leaveTimes: { mon: '08:15', sat: '09:00' }, destinations: undefined };
    expect(dayMaps(fresh).destinations).toEqual({ mon: 'School' });
    // Once set (even to empty), the family's choice stands.
    expect(dayMaps({ ...fresh, destinations: {} }).destinations).toEqual({});
  });

  it('cleans time input values', () => {
    expect(cleanTime('07:05')).toBe('07:05');
    expect(cleanTime('07:05:00')).toBe('07:05');
    expect(cleanTime('25:00')).toBeNull();
    expect(cleanTime('')).toBeNull();
  });
});
