import { describe, expect, it } from 'vitest';
import type { FamilySettings } from './index';
import {
  KID_PALETTE,
  destinationFor,
  dueWarning,
  nextFocus,
  promptAllowed,
  shouldOpenCartoon,
  type Warning,
  cartoonUnlocked,
  countdown,
  kidColor,
  leaveToday,
  localTime,
  parseTimeOfDay,
  progress,
  shouldShowTimeToGo,
} from './morning';

// Regina has no DST, so these don't depend on the tzdata version installed.
const TZ = 'America/Regina';
const settings: FamilySettings = {
  leaveTimes: { mon: '08:15', tue: '08:15', wed: '08:15', thu: '08:15', fri: '08:15' },
  destinations: { mon: 'School', tue: 'School', wed: 'School', thu: 'School', fri: 'Swim' },
  morningWindow: { start: '06:30', end: '08:30' },
  cartoonMinutes: 20,
  unlockRule: 'both',
};
/** Tuesday 2026-11-10 at hh:mm in Regina (UTC-6 all year). */
const tue = (hhmm: string) => Date.parse(`2026-11-10T${hhmm}:00-06:00`);
const sat = (hhmm: string) => Date.parse(`2026-11-14T${hhmm}:00-06:00`);

describe('kidColor', () => {
  it("keeps the kid's colour, and maps a v1 colour to the new palette", () => {
    expect(kidColor('#0E8F8A', 0)).toBe('#0E8F8A');
    expect(kidColor('#3FD0C9', 0)).toBe('#0E8F8A'); // v1 teal → Lagoon
    expect(kidColor(' #abc ', 3)).toBe(KID_PALETTE[3]); // not a kid colour: by order
  });

  it('falls back to the palette by order when missing or invalid', () => {
    expect(kidColor(undefined, 0)).toBe(KID_PALETTE[0]);
    expect(kidColor('', 1)).toBe(KID_PALETTE[1]);
    expect(kidColor('blue', 2)).toBe(KID_PALETTE[2]);
    expect(kidColor(null, 5)).toBe(KID_PALETTE[1]);
  });
});

describe('time of day', () => {
  it('parses HH:mm', () => {
    expect(parseTimeOfDay('08:15')).toBe(8 * 3600 + 15 * 60);
    expect(parseTimeOfDay('8:05')).toBe(8 * 3600 + 5 * 60);
    expect(parseTimeOfDay('24:00')).toBeNull();
    expect(parseTimeOfDay(undefined)).toBeNull();
  });

  it('reads weekday and time in the family timezone', () => {
    expect(localTime(tue('07:57'), TZ)).toEqual({ weekday: 'tue', seconds: 7 * 3600 + 57 * 60 });
    // 23:30 Monday in Regina is already Tuesday in UTC.
    expect(localTime(Date.parse('2026-11-10T05:30:00Z'), TZ).weekday).toBe('mon');
  });
});

describe('leaveToday', () => {
  it("returns today's leave time and destination", () => {
    expect(leaveToday(tue('07:00'), settings, TZ)).toEqual({
      at: tue('08:15'),
      label: '8:15',
      destination: 'School',
    });
  });

  it('labels an afternoon leave time in 12-hour form, without am/pm', () => {
    const late = { ...settings, leaveTimes: { ...settings.leaveTimes, tue: '19:38' } };
    expect(leaveToday(tue('07:00'), late, TZ)?.label).toBe('7:38');
  });

  it('is null on a day with no leave time', () => {
    expect(leaveToday(sat('07:00'), settings, TZ)).toBeNull();
  });
});

describe('countdown', () => {
  it('counts down and changes colour at 15 and 5 minutes', () => {
    expect(countdown(tue('07:57'), settings, TZ)).toMatchObject({ minutes: 18, tone: 'go' });
    expect(countdown(tue('08:00'), settings, TZ)).toMatchObject({ minutes: 15, tone: 'warn' });
    expect(countdown(tue('08:10'), settings, TZ)).toMatchObject({ minutes: 5, tone: 'late' });
    expect(countdown(tue('08:14'), settings, TZ)?.minutes).toBe(1);
  });

  it('fills the bar from the morning window start to leave time', () => {
    expect(countdown(tue('06:30'), settings, TZ)?.fraction).toBe(1);
    expect(countdown(tue('07:22'), settings, TZ)?.fraction).toBeCloseTo(53 / 105);
  });

  it('is hidden before the window, after leaving and on days off', () => {
    expect(countdown(tue('06:00'), settings, TZ)).toBeNull();
    expect(countdown(tue('08:15'), settings, TZ)).toBeNull();
    expect(countdown(sat('07:30'), settings, TZ)).toBeNull();
  });
});

describe('shouldShowTimeToGo', () => {
  it('shows from leave time for 10 minutes', () => {
    expect(shouldShowTimeToGo(tue('08:14'), settings, TZ)).toBe(false);
    expect(shouldShowTimeToGo(tue('08:15'), settings, TZ)).toBe(true);
    expect(shouldShowTimeToGo(tue('08:24'), settings, TZ)).toBe(true);
    expect(shouldShowTimeToGo(tue('08:25'), settings, TZ)).toBe(false);
  });

  it('never shows on a day without a leave time', () => {
    expect(shouldShowTimeToGo(sat('08:15'), settings, TZ)).toBe(false);
  });

  it('uses the family timezone, not UTC', () => {
    expect(shouldShowTimeToGo(Date.parse('2026-11-10T14:16:00Z'), settings, TZ)).toBe(true);
    expect(shouldShowTimeToGo(Date.parse('2026-11-10T08:16:00Z'), settings, TZ)).toBe(false);
  });
});

describe('progress and unlock rule', () => {
  const at = { seconds: 0, nanoseconds: 0, toMillis: () => 0 };
  const day = {
    kids: {
      theo: { completed: { potty: at, dress: at, gone: at } },
      ava: { completed: { potty: at, dress: at, breakfast: at, teeth: at } },
    },
  };
  const tasks = ['potty', 'dress', 'breakfast', 'teeth'];

  it('counts only tasks still in the routine', () => {
    expect(progress(['theo', 'ava', 'new'], tasks, day)).toEqual([
      { kidId: 'theo', done: 2, total: 4 },
      { kidId: 'ava', done: 4, total: 4 },
      { kidId: 'new', done: 0, total: 4 },
    ]);
    expect(progress(['theo'], tasks, null)).toEqual([{ kidId: 'theo', done: 0, total: 4 }]);
  });

  it('"both" waits for every kid, "perKid" for any kid', () => {
    const p = progress(['theo', 'ava'], tasks, day);
    expect(cartoonUnlocked('both', p)).toBe(false);
    expect(cartoonUnlocked('perKid', p)).toBe(true);
    const all = p.map((k) => ({ ...k, done: k.total }));
    expect(cartoonUnlocked('both', all)).toBe(true);
  });

  it('never unlocks with no kids or no tasks', () => {
    expect(cartoonUnlocked('both', [])).toBe(false);
    expect(cartoonUnlocked('perKid', [{ kidId: 'a', done: 0, total: 0 }])).toBe(false);
  });

  it('a Parent-mode override wins', () => {
    const p = progress(['theo', 'ava'], tasks, day);
    expect(cartoonUnlocked('both', p, 'unlocked')).toBe(true);
    expect(cartoonUnlocked('perKid', p, 'locked')).toBe(false);
  });
});

describe('destinationFor (per weekday)', () => {
  it('uses the weekday destination', () => {
    expect(destinationFor(settings, 'tue')).toBe('School');
    expect(destinationFor(settings, 'fri')).toBe('Swim');
    expect(leaveToday(Date.parse('2026-11-13T07:00:00-06:00'), settings, TZ)?.destination).toBe(
      'Swim',
    );
  });

  it('is null on a day with no leave time, even if a destination is set', () => {
    const s = { ...settings, destinations: { sat: 'Park' } };
    expect(destinationFor(s, 'sat')).toBeNull();
    expect(leaveToday(sat('07:00'), s, TZ)).toBeNull();
  });

  it('reads an old single `destination` string for every day with a leave time', () => {
    const old = { ...settings, destination: ' School ' } as unknown as FamilySettings;
    delete (old as Partial<FamilySettings>).destinations;
    expect(destinationFor(old, 'mon')).toBe('School');
    expect(destinationFor(old, 'fri')).toBe('School');
    expect(destinationFor(old, 'sun')).toBeNull();
  });

  it('per-weekday wins over the old string; blanks fall through', () => {
    const both = {
      ...settings,
      destinations: { mon: '  ' },
      destination: 'School',
    } as FamilySettings;
    expect(destinationFor(both, 'mon')).toBe('School');
    expect(destinationFor({ ...settings, destinations: {} }, 'mon')).toBeNull();
    expect(destinationFor({ ...settings, destinations: undefined }, 'mon')).toBeNull();
  });
});

describe('dueWarning', () => {
  const none = new Set<Warning>();
  const min = (m: number, s = 0) => m * 60_000 + s * 1000;

  it('fires 10, 5 and 1 as the countdown crosses them', () => {
    expect(dueWarning(min(10, 1), none)).toBeNull();
    expect(dueWarning(min(10), none)).toBe(10);
    expect(dueWarning(min(9, 30), none)).toBe(10);
    expect(dueWarning(min(5), none)).toBe(5);
    expect(dueWarning(min(1), none)).toBe(1);
    expect(dueWarning(min(0, 1), none)).toBe(1);
    expect(dueWarning(0, none)).toBeNull();
  });

  it('fires each warning once', () => {
    const played = new Set<Warning>();
    const fired: Warning[] = [];
    for (let s = 11 * 60; s >= 0; s--) {
      const w = dueWarning(s * 1000, played);
      if (w) {
        played.add(w);
        fired.push(w);
      }
    }
    expect(fired).toEqual([10, 5, 1]);
  });

  it("doesn't play a warning late (TV switched on with 7 min left)", () => {
    expect(dueWarning(min(7), none)).toBeNull();
    expect(dueWarning(min(8, 59), none)).toBeNull();
  });
});

describe('shouldOpenCartoon (once a day)', () => {
  const at = { seconds: 1, nanoseconds: 0, toMillis: () => 1000 };
  it('opens when unlocked, not yet opened today, and confirmed by the server', () => {
    expect(shouldOpenCartoon({ unlocked: true, unlockedAt: undefined, fromCache: false })).toBe(
      true,
    );
  });
  it("doesn't reopen once cartoonUnlockedAt is stored (reload, second TV)", () => {
    expect(shouldOpenCartoon({ unlocked: true, unlockedAt: at, fromCache: false })).toBe(false);
  });
  it("doesn't trust a cached day or a locked rule", () => {
    expect(shouldOpenCartoon({ unlocked: true, unlockedAt: undefined, fromCache: true })).toBe(
      false,
    );
    expect(shouldOpenCartoon({ unlocked: false, unlockedAt: undefined, fromCache: false })).toBe(
      false,
    );
  });
});

describe('nextFocus', () => {
  const kids = ['theo', 'ava'];
  const tasks = ['potty', 'dress', 'breakfast', 'teeth'];
  const doneSet = (...ids: string[]) => {
    const set = new Set(ids);
    return (k: string, t: string) => set.has(`${k}/${t}`);
  };

  it("goes to the same kid's next undone task", () => {
    const done = doneSet('theo/potty');
    expect(nextFocus(kids, tasks, done, 'theo', 'potty')).toEqual({
      kidId: 'theo',
      taskId: 'dress',
    });
  });

  it('skips done tasks and wraps around within the kid', () => {
    const done = doneSet('theo/dress', 'theo/breakfast', 'theo/teeth');
    expect(nextFocus(kids, tasks, done, 'theo', 'teeth')).toEqual({
      kidId: 'theo',
      taskId: 'potty',
    });
  });

  it("then the other kid's first undone task", () => {
    const done = doneSet('theo/potty', 'theo/dress', 'theo/breakfast', 'theo/teeth', 'ava/potty');
    expect(nextFocus(kids, tasks, done, 'theo', 'teeth')).toEqual({
      kidId: 'ava',
      taskId: 'dress',
    });
    // From the last kid, wraps to the first.
    const done2 = doneSet('ava/potty', 'ava/dress', 'ava/breakfast', 'ava/teeth');
    expect(nextFocus(kids, tasks, done2, 'ava', 'teeth')).toEqual({
      kidId: 'theo',
      taskId: 'potty',
    });
  });

  it('then the cartoon tile when everything is done', () => {
    const all = () => true;
    expect(nextFocus(kids, tasks, all, 'ava', 'dress')).toBe('cartoon');
  });
});

describe('promptAllowed', () => {
  it('allows one prompt per tile every 3 s', () => {
    expect(promptAllowed(undefined, 0)).toBe(true);
    expect(promptAllowed(1000, 3999)).toBe(false);
    expect(promptAllowed(1000, 4000)).toBe(true);
  });
});
