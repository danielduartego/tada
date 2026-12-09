import { describe, expect, it } from 'vitest';
import { gameSettings, readProgress } from '@tada/shared';
import { gameSettingsPatch, kidQuest, shiftLevel, stepRounds } from './game';

const NOW = Date.parse('2026-11-30T17:00:00Z');
const TZ = 'America/Vancouver';
const THEO = { birthday: '2023-05-02' }; // 3
const AVA = { birthday: '2021-06-01' }; // 5

describe('settings', () => {
  it('a family without settings.game shows on, 2 rounds', () => {
    expect(gameSettings({ settings: {} })).toEqual({ enabled: true, roundsPerDay: 2 });
  });

  it('rounds a day stay between 1 and 5', () => {
    expect(stepRounds(2, 1)).toBe(3);
    expect(stepRounds(5, 1)).toBe(5);
    expect(stepRounds(1, -1)).toBe(1);
    expect(stepRounds(9, -1)).toBe(5);
  });

  it('always writes the whole map (the rules want both keys)', () => {
    expect(gameSettingsPatch({ enabled: false, roundsPerDay: 3 })).toEqual({
      'settings.game': { enabled: false, roundsPerDay: 3 },
    });
  });
});

describe("a kid's Team Quest card", () => {
  it('no saved progress: start levels for their age, nothing played, later skills greyed', () => {
    const q = kidQuest(undefined, THEO, NOW, TZ);
    expect(q.roundsText).toBe('No rounds yet');
    const open = q.rows.filter((r) => r.open).map((r) => r.skill);
    expect(open).toEqual(['colours', 'shapes', 'sizes', 'count']);
    const count = q.rows.find((r) => r.skill === 'count')!;
    expect(count).toMatchObject({ level: 1, top: 5, detail: 'Not played yet', canDown: false, canUp: true });
    expect(count.levelText).toBe('Finds the group with 1 to 3, level 1 of 5');
    const letters = q.rows.find((r) => r.skill === 'letters')!;
    expect(letters).toMatchObject({ open: false, detail: 'Opens at age 5', canDown: false, canUp: false });
    // Open rows first, then the greyed ones.
    expect(q.rows.findIndex((r) => !r.open)).toBe(4);
    expect(q.rows.slice(4).every((r) => !r.open)).toBe(true);
  });

  it('saved progress: level words, right first try, rounds', () => {
    const raw = { rounds: 12, skills: { count: { level: 3, streak: 1, asked: 10, right: 8, lastAt: 1 } } };
    const q = kidQuest(raw, AVA, NOW, TZ);
    expect(q.roundsText).toBe('12 rounds played');
    const count = q.rows.find((r) => r.skill === 'count')!;
    expect(count.levelText).toBe('Counts up to 5, level 3 of 5');
    expect(count.detail).toBe('8 of 10 right first try');
    expect(kidQuest({ rounds: 1 }, AVA, NOW, TZ).roundsText).toBe('1 round played');
  });

  it('junk progress is cleaned, never shown raw', () => {
    const q = kidQuest(
      { rounds: 'lots', skills: { count: { level: 77, asked: -4, right: 9 }, swimming: { level: 2 } } },
      THEO,
      NOW,
      TZ,
    );
    expect(q.roundsText).toBe('No rounds yet');
    expect(q.rows.map((r) => r.skill)).not.toContain('swimming');
    expect(q.rows.find((r) => r.skill === 'count')).toMatchObject({ level: 5, detail: 'Not played yet', canUp: false });
  });

  it('a skill with saved progress stays open before its age', () => {
    const q = kidQuest({ skills: { letters: { level: 1, asked: 2, right: 1 } } }, THEO, NOW, TZ);
    expect(q.rows.find((r) => r.skill === 'letters')).toMatchObject({ open: true, detail: '1 of 2 right first try' });
  });
});

describe('moving a level by hand', () => {
  const game = (skills = {}) => readProgress({ skills }, THEO, NOW, TZ);

  it('plus and minus move one level and reset the streak, keeping the counts', () => {
    const g = game({ count: { level: 2, streak: 2, asked: 6, right: 5, lastAt: 9 } });
    expect(shiftLevel(g, 'count', 1)).toEqual({ level: 3, streak: 0, asked: 6, right: 5, lastAt: 9 });
    expect(shiftLevel(g, 'count', -1)).toEqual({ level: 1, streak: 0, asked: 6, right: 5, lastAt: 9 });
  });

  it('starts from the age level when nothing is saved', () => {
    expect(shiftLevel(readProgress({}, AVA, NOW, TZ), 'colours', 1)).toEqual({
      level: 4,
      streak: 0,
      asked: 0,
      right: 0,
      lastAt: 0,
    });
  });

  it('does nothing at the floor or the top', () => {
    expect(shiftLevel(game({ count: { level: 1 } }), 'count', -1)).toBeNull();
    expect(shiftLevel(game({ count: { level: 5 } }), 'count', 1)).toBeNull();
    expect(shiftLevel(game({ sizes: { level: 3 } }), 'sizes', 1)).toBeNull();
  });
});
