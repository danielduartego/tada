import { describe, expect, it } from 'vitest';
import {
  contentItems,
  dailyIndex,
  dailyItem,
  developmentIssues,
  growingUpToday,
  isDevelopmentItem,
  kidAgeKey,
} from './development';
import type { DevelopmentItem } from './types';

const item = (n: number, over: Partial<DevelopmentItem> = {}): DevelopmentItem => ({
  id: `4y-item-${n}`,
  area: 'language',
  kind: 'tip',
  title: `Item ${n}`,
  body: 'Read together every day. Let your child pick the book.',
  icon: 'book',
  ...over,
});

const addDays = (day: string, n: number) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

describe('kidAgeKey', () => {
  it('matches the age on the day, birthday included', () => {
    expect(kidAgeKey('2023-11-12', '2026-11-11')).toBe('3y'); // 2 the day before
    expect(kidAgeKey('2022-11-12', '2026-11-11')).toBe('3y'); // 3, turns 4 tomorrow
    expect(kidAgeKey('2022-11-12', '2026-11-12')).toBe('4y'); // 4 today
    expect(kidAgeKey('2021-11-12', '2026-11-12')).toBe('5y');
    expect(kidAgeKey('2019-01-01', '2026-11-12')).toBe('5y'); // 7 still gets 5y
  });

  it('gives under-3s the 3y content', () => {
    expect(kidAgeKey('2025-06-01', '2026-11-12')).toBe('3y');
  });

  it('a leap-day birthday turns over on Mar 1 in other years', () => {
    expect(kidAgeKey('2020-02-29', '2025-02-28')).toBe('4y');
    expect(kidAgeKey('2020-02-29', '2025-03-01')).toBe('5y');
  });

  it('is null without a usable birthday', () => {
    expect(kidAgeKey('', '2026-11-12')).toBeNull();
    expect(kidAgeKey(undefined, '2026-11-12')).toBeNull();
    expect(kidAgeKey('soon', '2026-11-12')).toBeNull();
    expect(kidAgeKey('2027-01-01', '2026-11-12')).toBeNull(); // not born yet
  });
});

describe('dailyIndex', () => {
  it('is the same all day and from any caller', () => {
    expect(dailyIndex('2026-11-12', 'kid-a', 30)).toBe(dailyIndex('2026-11-12', 'kid-a', 30));
  });

  it('moves to the next item each day and walks the whole list before repeating', () => {
    const seen = new Set<number>();
    let prev = dailyIndex('2026-11-12', 'kid-a', 30);
    seen.add(prev);
    for (let i = 1; i < 30; i++) {
      const next = dailyIndex(addDays('2026-11-12', i), 'kid-a', 30);
      expect(next).toBe((prev + 1) % 30);
      seen.add(next);
      prev = next;
    }
    expect(seen.size).toBe(30);
    expect(dailyIndex(addDays('2026-11-12', 30), 'kid-a', 30)).toBe(
      dailyIndex('2026-11-12', 'kid-a', 30),
    );
  });

  it('crosses month and year ends', () => {
    const a = dailyIndex('2026-12-31', 'k', 7);
    expect(dailyIndex('2027-01-01', 'k', 7)).toBe((a + 1) % 7);
  });

  it('offsets kids differently', () => {
    const ids = ['theo', 'ava', 'kid-3', 'kid-4', 'kid-5'];
    const picks = new Set(ids.map((id) => dailyIndex('2026-11-12', id, 30)));
    expect(picks.size).toBeGreaterThan(1);
  });

  it('stays in range, and is -1 for an empty list', () => {
    for (let i = 0; i < 100; i++) {
      const n = dailyIndex(addDays('2026-01-01', i), `kid${i}`, 7);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(7);
    }
    expect(dailyIndex('2026-11-12', 'k', 0)).toBe(-1);
  });
});

describe('dailyItem and growingUpToday', () => {
  const items = Array.from({ length: 5 }, (_, i) => item(i));

  it('picks the item at the daily index', () => {
    expect(dailyItem(items, '2026-11-12', 'ava')).toBe(items[dailyIndex('2026-11-12', 'ava', 5)]);
    expect(dailyItem([], '2026-11-12', 'ava')).toBeNull();
  });

  it('gives each kid an item from their own age', () => {
    const three = [item(1, { id: '3y-a' })];
    const five = [item(2, { id: '5y-a' })];
    const kids = [
      { id: 'theo', birthday: '2023-05-01' },
      { id: 'ava', birthday: '2021-03-01' },
      { id: 'baby', birthday: '' },
      { id: 'four', birthday: '2022-01-01' },
    ];
    const out = growingUpToday(kids, { '3y': three, '5y': five }, '2026-11-12');
    expect(out.map((o) => [o.kid.id, o.ageKey, o.item?.id ?? null])).toEqual([
      ['theo', '3y', '3y-a'],
      ['ava', '5y', '5y-a'],
      ['baby', null, null],
      ['four', '4y', null], // no 4y content loaded
    ]);
  });
});

describe('contentItems', () => {
  it('keeps only well-formed items', () => {
    expect(contentItems({ items: [item(1), { id: 'x' } as DevelopmentItem, item(2)] })).toEqual([
      item(1),
      item(2),
    ]);
    expect(contentItems(null)).toEqual([]);
    expect(contentItems({})).toEqual([]);
    expect(isDevelopmentItem(item(1, { area: 'cognitive' as never }))).toBe(false);
    expect(isDevelopmentItem(item(1, { kind: 'milestone' as never }))).toBe(false);
  });
});

describe('developmentIssues', () => {
  it('passes a good item', () => {
    expect(developmentIssues('4y', [item(1)])).toEqual([]);
  });

  it('counts sentences, not every question mark in a quote', () => {
    const body =
      'Ask "the red shirt or the blue shirt?" instead of "what do you want?" Small choices help.';
    expect(developmentIssues('4y', [item(1, { body })])).toEqual([]);
    const ending = 'Answer simply. Sometimes ask back: "Why do you think?"';
    expect(developmentIssues('4y', [item(1, { body: ending })])).toEqual([]);
  });

  it('flags each problem', () => {
    const bad = (over: Partial<DevelopmentItem>) => developmentIssues('4y', [item(1, over)]);
    expect(bad({ id: '5y-wrong-age' })[0]).toMatch(/id/);
    expect(bad({ id: '4y-Has Caps' })[0]).toMatch(/id/);
    expect(bad({ title: '' })[0]).toMatch(/title/);
    expect(bad({ title: 'x'.repeat(41) })[0]).toMatch(/title/);
    expect(bad({ title: 'A title.' })[0]).toMatch(/full stop/);
    expect(bad({ body: 'One. Two. Three.' })[0]).toMatch(/2 sentences/);
    expect(bad({ body: 'No ending' })[0]).toMatch(/end a sentence/);
    expect(bad({ body: `${'x'.repeat(200)}.` })[0]).toMatch(/body/);
    expect(bad({ icon: 'unicorn' })[0]).toMatch(/icon/);
    expect(bad({ body: 'Watch for signs of a speech delay.' })[0]).toMatch(/medical/);
    expect(bad({ body: 'Talk to your doctor about it.' })[0]).toMatch(/medical/);
    expect(bad({ area: 'cognitive' as never })[0]).toMatch(/fields/);
    expect(developmentIssues('4y', [item(1), item(1)])).toEqual(['4y/4y-item-1: duplicate id']);
  });
});
