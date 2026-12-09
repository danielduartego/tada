import { describe, expect, it } from 'vitest';
import {
  addDays,
  dayBounds,
  dayLabel,
  eventView,
  eventsOn,
  timeLabel,
  tomorrowLine,
  week,
  whoFor,
  type EventView,
} from './events';

const TZ = 'America/Vancouver'; // UTC-7 all year since 2026-03-08
const at = (iso: string) => Date.parse(iso);
const ev = (
  id: string,
  title: string,
  start: string,
  end: string,
  extra: Partial<EventView> = {},
) => ({
  id,
  title,
  start: at(start),
  end: at(end),
  allDay: false,
  kidIds: [],
  icon: 'star',
  ...extra,
});

// Thursday 2026-11-12 in BC.
const TODAY = '2026-11-12';
const EVENTS: EventView[] = [
  ev('dance', 'Mila dance class', '2026-11-12T22:30:00Z', '2026-11-12T23:30:00Z', {
    kidIds: ['mila'],
    icon: 'dance',
  }),
  ev('early', 'Daycare drop-off', '2026-11-12T15:30:00Z', '2026-11-12T16:00:00Z'),
  ev('prod', 'Pro-D Day', '2026-11-13T07:00:00Z', '2026-11-14T07:00:00Z', { allDay: true }),
  ev('swim', 'Swim lessons', '2026-11-13T23:00:00Z', '2026-11-13T23:45:00Z'),
  ev('late', 'Late show', '2026-11-13T06:30:00Z', '2026-11-13T07:30:00Z'), // 11:30 pm Thu → 12:30 Fri
  ev('camp', 'Weekend camp', '2026-11-21T07:00:00Z', '2026-11-23T07:00:00Z', {
    allDay: true,
    kidIds: ['mila', 'noor'],
  }),
];
const KIDS = [
  { id: 'mila', name: 'Mila', color: '#B79CFF' },
  { id: 'noor', name: 'Noor', color: '#3FD0C9' },
];

describe('days', () => {
  it('bounds a day in the family zone', () => {
    expect(dayBounds(TODAY, TZ)).toEqual([at('2026-11-12T07:00:00Z'), at('2026-11-13T07:00:00Z')]);
  });
  it('adds days across months', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays(TODAY, 0)).toBe(TODAY);
  });
  it('labels days', () => {
    expect(dayLabel(TODAY, TODAY)).toBe('Today');
    expect(dayLabel('2026-11-13', TODAY)).toBe('Tomorrow');
    expect(dayLabel('2026-11-14', TODAY)).toBe('Saturday, Nov 14');
  });
});

describe('eventsOn', () => {
  it("lists a day's events by time, events crossing midnight on both days", () => {
    expect(eventsOn(EVENTS, TODAY, TZ).map((e) => e.id)).toEqual(['early', 'dance', 'late']);
  });
  it('puts all-day events first and shows multi-day events on each day', () => {
    expect(eventsOn(EVENTS, '2026-11-13', TZ).map((e) => e.id)).toEqual(['prod', 'late', 'swim']);
    expect(eventsOn(EVENTS, '2026-11-21', TZ).map((e) => e.id)).toEqual(['camp']);
    expect(eventsOn(EVENTS, '2026-11-22', TZ).map((e) => e.id)).toEqual(['camp']);
    expect(eventsOn(EVENTS, '2026-11-23', TZ)).toEqual([]);
  });
  it('includes a zero-length event', () => {
    const point = ev('p', 'Pickup', '2026-11-12T20:00:00Z', '2026-11-12T20:00:00Z');
    expect(eventsOn([point], TODAY, TZ)).toHaveLength(1);
  });
});

describe('labels', () => {
  it('formats times in the family zone', () => {
    expect(timeLabel(EVENTS[0]!, TZ)).toBe('3:30 pm');
    expect(timeLabel(EVENTS[1]!, TZ)).toBe('8:30 am');
    expect(timeLabel(EVENTS[2]!, TZ)).toBe('All day');
  });

  it('colours by kid: one kid gets theirs, none or several get sun', () => {
    expect(whoFor(EVENTS[0]!, KIDS)).toEqual({ color: '#B79CFF', names: 'Mila' });
    expect(whoFor(EVENTS[1]!, KIDS)).toEqual({ color: 'var(--sun)', names: 'Everyone' });
    expect(whoFor(EVENTS[5]!, KIDS)).toEqual({ color: 'var(--sun)', names: 'Mila & Noor' });
    // A tag for a deleted kid counts as nobody.
    expect(whoFor({ ...EVENTS[0]!, kidIds: ['gone'] }, KIDS).names).toBe('Everyone');
  });

  it('sums up tomorrow', () => {
    expect(tomorrowLine(EVENTS, TODAY, TZ)).toBe('Tomorrow: Pro-D Day and 2 more');
    expect(tomorrowLine(EVENTS.slice(3, 4), TODAY, TZ)).toBe('Tomorrow: Swim lessons 4:00 pm');
    expect(tomorrowLine([], TODAY, TZ)).toBeNull();
  });
});

describe('week', () => {
  it('covers today and the next 7 days', () => {
    const w = week(EVENTS, TODAY, TZ);
    expect(w.map((d) => d.day)).toEqual([
      '2026-11-12',
      '2026-11-13',
      '2026-11-14',
      '2026-11-15',
      '2026-11-16',
      '2026-11-17',
      '2026-11-18',
      '2026-11-19',
    ]);
    expect(w[0]!.label).toBe('Today');
    expect(w[1]!.events.map((e) => e.id)).toEqual(['prod', 'late', 'swim']);
    expect(w.flatMap((d) => d.events).map((e) => e.id)).not.toContain('camp');
  });
});

describe('eventView', () => {
  it('reads Firestore Timestamps and fills defaults', () => {
    const ts = (iso: string) => ({ toMillis: () => at(iso) });
    expect(
      eventView('x', {
        title: 'Swim',
        start: ts('2026-11-13T23:00:00Z'),
        end: ts('2026-11-13T23:45:00Z'),
        allDay: false,
        kidIds: undefined as unknown as string[],
        icon: '',
      } as never),
    ).toEqual({
      id: 'x',
      title: 'Swim',
      start: at('2026-11-13T23:00:00Z'),
      end: at('2026-11-13T23:45:00Z'),
      allDay: false,
      kidIds: [],
      icon: 'star',
    });
  });
});
