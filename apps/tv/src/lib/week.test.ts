import { describe, expect, it } from 'vitest';
import type { EventView } from '@tada/shared';
import { forKid, weekColumns } from './week';

const TZ = 'America/Regina'; // UTC-6 all year
const at = (iso: string) => new Date(`${iso}-06:00`).getTime();
const ev = (id: string, start: string, kidIds: string[] = [], allDay = false): EventView => ({
  id,
  title: id,
  start: at(start),
  end: at(start) + 3600_000,
  allDay,
  kidIds,
  icon: 'star',
});

const events = [
  ev('dropoff', '2026-11-12T08:30:00'),
  ev('dance', '2026-11-12T15:30:00', ['ava']),
  ev('swim', '2026-11-13T16:00:00', ['theo']),
  ev('both', '2026-11-14T10:00:00', ['theo', 'ava']),
  ev('later', '2026-11-19T10:00:00'), // day 8: not shown
];

describe('weekColumns', () => {
  it('labels seven days from today', () => {
    const cols = weekColumns(events, '2026-11-12', TZ);
    expect(cols.map((c) => `${c.name} ${c.num}`)).toEqual([
      'Today 12',
      'Fri 13',
      'Sat 14',
      'Sun 15',
      'Mon 16',
      'Tue 17',
      'Wed 18',
    ]);
    expect(cols[0]!.events.map((e) => e.id)).toEqual(['dropoff', 'dance']);
    expect(cols.flatMap((c) => c.events).some((e) => e.id === 'later')).toBe(false);
  });

  it('crosses a month end', () => {
    const cols = weekColumns([], '2026-11-28', TZ);
    expect(cols.map((c) => c.num)).toEqual([28, 29, 30, 1, 2, 3, 4]);
  });
});

describe('kid filter', () => {
  it('Everyone shows all events', () => {
    expect(forKid(events, 'all')).toHaveLength(5);
  });

  it("a kid sees their own and everyone's events, not the other kid's", () => {
    expect(forKid(events, 'theo').map((e) => e.id)).toEqual(['dropoff', 'swim', 'both', 'later']);
    expect(forKid(events, 'ava').map((e) => e.id)).toEqual(['dropoff', 'dance', 'both', 'later']);
    expect(weekColumns(events, '2026-11-12', TZ, 'theo')[0]!.events.map((e) => e.id)).toEqual([
      'dropoff',
    ]);
  });
});
