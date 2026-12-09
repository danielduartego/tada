import { describe, expect, it } from 'vitest';
import { parentRoute, parseRoute, routeHash, tabOf, type Route } from './routes';

const ALL: Route[] = [
  { page: 'today' },
  { page: 'routine' },
  { page: 'taskAdd' },
  { page: 'taskEdit', id: 't1' },
  { page: 'calendar' },
  { page: 'calendarSetup' },
  { page: 'settings' },
  { page: 'kids' },
  { page: 'kidAdd' },
  { page: 'kidEdit', id: 'k1' },
  { page: 'schedule' },
  { page: 'cartoons' },
  { page: 'family' },
  { page: 'tvs' },
  { page: 'talk' },
];

describe('routes', () => {
  it('round-trips every page through its hash', () => {
    for (const r of ALL) expect(parseRoute(routeHash(r))).toEqual(r);
  });

  it('opens Today for an empty or unknown hash', () => {
    for (const h of ['', '#', '#/', '#/nope', '#/today/extra', '#/%E0%A4%A'])
      expect(parseRoute(h).page).toBe('today');
  });

  it('keeps the TASK-005 hashes working', () => {
    expect(parseRoute('#/kids')).toEqual({ page: 'kids' });
    expect(parseRoute('#/tvs')).toEqual({ page: 'tvs' });
    expect(parseRoute('#/family')).toEqual({ page: 'family' });
    expect(parseRoute('#/routine')).toEqual({ page: 'routine' });
  });

  it('#/talk opens the Talk page (the home screen shortcut)', () => {
    expect(parseRoute('#/talk')).toEqual({ page: 'talk' });
  });

  it('falls back to the list for unknown settings pages', () => {
    expect(parseRoute('#/settings/nope')).toEqual({ page: 'settings' });
  });

  it('encodes ids', () => {
    expect(routeHash({ page: 'taskEdit', id: 'a b' })).toBe('#/routine/a%20b');
    expect(parseRoute('#/routine/a%20b')).toEqual({ page: 'routine' });
    expect(parseRoute('#/settings/kids/abc_12')).toEqual({ page: 'kidEdit', id: 'abc_12' });
  });

  it('puts every page under its tab, with a back arrow below the top level', () => {
    expect(ALL.map(tabOf)).toEqual([
      'today',
      'routine',
      'routine',
      'routine',
      'calendar',
      'calendar',
      'settings',
      'settings',
      'settings',
      'settings',
      'settings',
      'settings',
      'settings',
      'settings',
      'today',
    ]);
    expect(parentRoute({ page: 'today' })).toBeNull();
    expect(parentRoute({ page: 'talk' })).toBeNull();
    expect(parentRoute({ page: 'settings' })).toBeNull();
    expect(parentRoute({ page: 'kidEdit', id: 'k' })).toEqual({ page: 'kids' });
    expect(parentRoute({ page: 'tvs' })).toEqual({ page: 'settings' });
    expect(parentRoute({ page: 'taskAdd' })).toEqual({ page: 'routine' });
    expect(parentRoute({ page: 'calendarSetup' })).toEqual({ page: 'calendar' });
  });
});
