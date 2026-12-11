import { describe, expect, it } from 'vitest';
import type { Forecast, TimestampLike } from '@tada/shared';
import { lastDone, listWords, overrideFor, tasksToGo, weatherSentence } from './today';

const ts = (ms: number): TimestampLike => ({
  seconds: Math.floor(ms / 1000),
  nanoseconds: 0,
  toMillis: () => ms,
}) as TimestampLike;

describe('lastDone', () => {
  it('finds the newest check across kids', () => {
    const day = {
      kids: {
        theo: { completed: { potty: ts(10), dress: ts(30) } },
        ava: { completed: { potty: ts(20) } },
      },
    };
    expect(lastDone(day, ['theo', 'ava'], ['potty', 'dress'])).toEqual({
      kidId: 'theo',
      taskId: 'dress',
    });
  });

  it('treats a pending server timestamp as newest, and skips removed kids and tasks', () => {
    const day = {
      kids: {
        theo: { completed: { potty: ts(10), gone: ts(99) } },
        ava: { completed: { potty: null as never } },
        old: { completed: { potty: ts(500) } },
      },
    };
    expect(lastDone(day, ['theo', 'ava'], ['potty'])).toEqual({ kidId: 'ava', taskId: 'potty' });
  });

  it('is null with nothing checked', () => {
    expect(lastDone(null, ['theo'], ['potty'])).toBeNull();
    expect(lastDone({ kids: {} }, ['theo'], ['potty'])).toBeNull();
  });
});

describe('overrideFor', () => {
  it('overrides only when the rule disagrees', () => {
    expect(overrideFor(true, false)).toBe('unlocked');
    expect(overrideFor(false, true)).toBe('locked');
    expect(overrideFor(true, true)).toBeNull();
    expect(overrideFor(false, false)).toBeNull();
  });
});

describe('tasksToGo', () => {
  const kids = [
    { kidId: 'a', done: 2, total: 4 },
    { kidId: 'b', done: 3, total: 4 },
  ];
  it('counts everyone for "both", the closest kid for "perKid"', () => {
    expect(tasksToGo('both', kids)).toBe(3);
    expect(tasksToGo('perKid', kids)).toBe(1);
    expect(tasksToGo('both', [])).toBe(0);
  });
});

describe('weatherSentence', () => {
  const drizzle: Forecast = {
    date: '2026-11-12',
    temp: 15.6,
    high: 16,
    low: 9,
    morningLow: 9,
    rainChance: 70,
    code: 53,
    nowCode: 53,
    isDay: true,
    precip: 'rain',
  };

  it('matches the artboard for two kids dressed the same', () => {
    expect(
      weatherSentence(drizzle, [
        { name: 'Theo', age: 4 },
        { name: 'Ava', age: 5 },
      ]),
    ).toBe('16° and drizzly. Raincoat and boots for both.');
  });

  it('names each kid when they differ, and stops at the weather when nothing extra is needed', () => {
    const cold = { ...drizzle, rainChance: 0, code: 3, nowCode: 3, morningLow: 2, temp: 2 };
    expect(
      weatherSentence(cold, [
        { name: 'Theo', age: 3 },
        { name: 'Ava', age: 5 },
      ]),
    ).toBe('2° and cloudy. Warm coat, hat and mittens for Theo. Warm coat and hat for Ava.');
    const nice = { ...drizzle, rainChance: 0, code: 0, nowCode: 0, morningLow: 12, temp: 18 };
    expect(weatherSentence(nice, [{ name: 'Ava', age: 5 }])).toBe('18° and sunny.');
  });

  it('says the sky now, not the day: clear at night, snowy when the day is only cloudy (TASK-039)', () => {
    const night = { ...drizzle, rainChance: 0, code: 3, nowCode: 0, isDay: false, morningLow: 12 };
    expect(weatherSentence({ ...night, temp: 12 }, [{ name: 'Ava', age: 5 }])).toBe(
      '12° and clear.',
    );
    const snowingNow = { ...night, nowCode: 73, isDay: true, temp: 12 };
    expect(weatherSentence(snowingNow, [])).toBe('12° and snowy.');
  });

  it('lists words with "and"', () => {
    expect(listWords([])).toBe('');
    expect(listWords(['Hat'])).toBe('Hat');
    expect(listWords(['Warm coat', 'Hat', 'Mittens'])).toBe('Warm coat, hat and mittens');
  });
});
