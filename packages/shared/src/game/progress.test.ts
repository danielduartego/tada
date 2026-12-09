import { describe, expect, it } from 'vitest';
import { DEFAULT_GAME_ROUNDS_PER_DAY } from '../collections';
import {
  applyFirstTry,
  gameAge,
  isMastered,
  levelOf,
  openSkills,
  pickSkill,
  readProgress,
  startLevel,
  type KidGame,
  type SkillProgress,
} from './progress';
import { mulberry32 } from './rng';
import { gameRoundsLeft, gameSettings } from './settings';
import { SKILL_IDS, topLevel, type SkillId } from './skills';

const game = (age: number, skills: KidGame['skills'] = {}): KidGame => ({ age, rounds: 0, skills });
const at = (level: number, streak = 0, lastAt = 1): SkillProgress => ({
  level,
  streak,
  asked: 5,
  right: 3,
  lastAt,
});

describe('start level by age', () => {
  it.each([
    // age → colours (from 3, 4 levels), count (from 3, 5 levels), numbers (from 4), letters (from 5)
    [2, 1, 1, 1, 1],
    [3, 1, 1, 1, 1],
    [4, 2, 2, 1, 1],
    [5, 3, 3, 2, 1],
    [6, 4, 4, 3, 2],
    [9, 4, 5, 4, 5],
  ])('age %i', (age, colours, count, numbers, letters) => {
    expect(startLevel('colours', age)).toBe(colours);
    expect(startLevel('count', age)).toBe(count);
    expect(startLevel('numbers', age)).toBe(numbers);
    expect(startLevel('letters', age)).toBe(letters);
    expect(startLevel('sizes', age)).toBeLessThanOrEqual(3);
  });
});

describe('open skills', () => {
  it('opens skills by age; under 3 counts as 3', () => {
    expect(openSkills(game(2))).toEqual(['colours', 'shapes', 'sizes', 'count']);
    expect(openSkills(game(3))).toEqual(['colours', 'shapes', 'sizes', 'count']);
    expect(openSkills(game(4))).toEqual(['colours', 'shapes', 'sizes', 'count', 'numbers', 'more']);
    expect(openSkills(game(5))).toEqual([...SKILL_IDS]);
  });

  it('opens the next skill early when every open skill is at level 3+', () => {
    const almost = { colours: at(3), shapes: at(3), sizes: at(3), count: at(2) };
    expect(openSkills(game(3, almost))).not.toContain('numbers');
    const ready = { ...almost, count: at(3) };
    // Only the next one by fromAge (numbers before more, both from 4; letters from 5 waits).
    expect(openSkills(game(3, ready))).toEqual(['colours', 'shapes', 'sizes', 'count', 'numbers']);
  });

  it('keeps a skill open once it has progress', () => {
    const s = { colours: at(1), letters: at(1) };
    expect(openSkills(game(3, s))).toContain('letters');
  });

  it('a 4-year-old at level 3+ everywhere gets letters early', () => {
    const s = Object.fromEntries(
      ['colours', 'shapes', 'sizes', 'count', 'numbers', 'more'].map((id) => [id, at(3)]),
    );
    expect(openSkills(game(4, s))).toContain('letters');
    expect(openSkills(game(4, s))).not.toContain('patterns');
  });
});

describe('adapting on first tries', () => {
  const step = (p: SkillProgress | undefined, ok: boolean, skill: SkillId = 'count') =>
    applyFirstTry(skill, p, 2, ok, 1000);

  it('moves up after 3 right in a row and resets the streak', () => {
    let p = step(undefined, true);
    expect(p).toEqual({ level: 2, streak: 1, asked: 1, right: 1, lastAt: 1000 });
    p = step(p, true);
    p = step(p, true);
    expect(p.level).toBe(3);
    expect(p.streak).toBe(0);
    expect(p.asked).toBe(3);
    expect(p.right).toBe(3);
  });

  it('moves down after 2 wrong in a row', () => {
    let p = step(undefined, false);
    expect(p.streak).toBe(-1);
    p = step(p, false);
    expect(p.level).toBe(1);
    expect(p.streak).toBe(0);
    expect(p.right).toBe(0);
  });

  it('a wrong answer breaks a right streak (and the other way round)', () => {
    let p = step(step(step(undefined, true), true), false);
    expect(p.level).toBe(2);
    expect(p.streak).toBe(-1);
    p = step(p, true);
    expect(p.streak).toBe(1);
  });

  it('never goes below level 1', () => {
    let p = at(1);
    for (let i = 0; i < 6; i++) p = step(p, false);
    expect(p.level).toBe(1);
    expect(p.streak).toBe(-2);
  });

  it('never goes above the top; a full streak there means mastered', () => {
    let p = at(topLevel('sizes'), 0);
    expect(isMastered('sizes', p)).toBe(false);
    for (let i = 0; i < 5; i++) p = step(p, true, 'sizes');
    expect(p.level).toBe(3);
    expect(p.streak).toBe(3);
    expect(isMastered('sizes', p)).toBe(true);
  });
});

describe('picking the next skill', () => {
  it('never repeats the previous skill', () => {
    const rng = mulberry32(5);
    for (let i = 0; i < 300; i++) expect(pickSkill(game(3), 'colours', rng)).not.toBe('colours');
  });

  it('picks only open skills', () => {
    const rng = mulberry32(5);
    for (let i = 0; i < 300; i++)
      expect(['colours', 'shapes', 'sizes', 'count']).toContain(pickSkill(game(3), null, rng));
  });

  it('favours the least recently asked', () => {
    const rng = mulberry32(11);
    const g = game(3, {
      colours: at(1, 0, 400),
      shapes: at(1, 0, 300),
      sizes: at(1, 0, 200),
      count: at(1, 0, 100),
    });
    const counts: Record<string, number> = {};
    for (let i = 0; i < 4000; i++) {
      const s = pickSkill(g, null, rng);
      counts[s] = (counts[s] ?? 0) + 1;
    }
    expect(counts.count!).toBeGreaterThan(counts.sizes!);
    expect(counts.sizes!).toBeGreaterThan(counts.shapes!);
    expect(counts.shapes!).toBeGreaterThan(counts.colours!);
  });

  it('gives a mastered skill a quarter of the weight', () => {
    const rng = mulberry32(3);
    const base = {
      colours: at(1, 0, 5),
      shapes: at(1, 0, 5),
      sizes: at(1, 0, 5),
      count: at(1, 0, 5),
    };
    const mastered = { ...base, sizes: at(3, 3, 5) };
    const share = (g: KidGame) => {
      let n = 0;
      for (let i = 0; i < 8000; i++) if (pickSkill(g, null, rng) === 'sizes') n++;
      return n / 8000;
    };
    const normal = share(game(3, base));
    const review = share(game(3, mastered));
    expect(review).toBeLessThan(normal / 2);
    expect(review).toBeGreaterThan(0);
  });
});

describe('readProgress', () => {
  const NOW = Date.parse('2026-11-30T17:00:00Z');
  const kid = { birthday: '2021-06-01' };

  it('handles a missing doc', () => {
    for (const raw of [undefined, null, 'x', 42, [], {}])
      expect(readProgress(raw, kid, NOW)).toEqual({ age: 5, rounds: 0, skills: {} });
  });

  it('cleans junk: unknown skills, bad numbers, out-of-range levels, future times', () => {
    const g = readProgress(
      {
        rounds: -3,
        skills: {
          colours: { level: 99, streak: 7, asked: 4, right: 9, lastAt: NOW + 1e9 },
          shapes: { level: 0, streak: -9, asked: 'many', right: null, lastAt: 'yesterday' },
          count: { level: 2.6, streak: 1, asked: 10, right: 4, lastAt: { toMillis: () => 123 } },
          sizes: 'level 2',
          swimming: { level: 2 },
          __proto__: { level: 1 },
        },
        extra: true,
      },
      kid,
      NOW,
    );
    expect(g.rounds).toBe(0);
    expect(Object.keys(g.skills).sort()).toEqual(['colours', 'count', 'shapes']);
    expect(g.skills.colours).toEqual({ level: 4, streak: 3, asked: 4, right: 4, lastAt: NOW });
    expect(g.skills.shapes).toEqual({ level: 1, streak: -2, asked: 0, right: 0, lastAt: 0 });
    expect(g.skills.count).toEqual({ level: 3, streak: 1, asked: 10, right: 4, lastAt: 123 });
  });

  it('works out the age from the birthday; missing or odd birthdays play as 3', () => {
    expect(readProgress({}, { birthday: '2024-01-01' }, NOW).age).toBe(3);
    expect(readProgress({}, {}, NOW).age).toBe(3);
    expect(readProgress({}, { birthday: 'soon' }, NOW).age).toBe(3);
    expect(gameAge('2017-12-01', '2026-11-30')).toBe(8);
    expect(gameAge('2017-11-30', '2026-11-30')).toBe(9);
  });

  it('levelOf uses the saved level, else the start level for the age', () => {
    const g = readProgress({ skills: { count: { level: 1 } } }, kid, NOW);
    expect(levelOf(g, 'count')).toBe(1);
    expect(levelOf(g, 'colours')).toBe(3);
  });
});

describe('gameSettings', () => {
  it('defaults to on with 2 rounds a day', () => {
    expect(gameSettings(undefined)).toEqual({
      enabled: true,
      roundsPerDay: DEFAULT_GAME_ROUNDS_PER_DAY,
    });
    expect(gameSettings({ settings: {} })).toEqual({ enabled: true, roundsPerDay: 2 });
  });

  it('keeps valid settings and clamps junk', () => {
    expect(gameSettings({ settings: { game: { enabled: false, roundsPerDay: 4 } } })).toEqual({
      enabled: false,
      roundsPerDay: 4,
    });
    expect(gameSettings({ settings: { game: { enabled: 'yes', roundsPerDay: 99 } } })).toEqual({
      enabled: true,
      roundsPerDay: 5,
    });
    expect(gameSettings({ settings: { game: { roundsPerDay: 0 } } }).roundsPerDay).toBe(1);
  });

  it('counts the rounds left today', () => {
    expect(gameRoundsLeft({ enabled: true, roundsPerDay: 2 }, undefined)).toBe(2);
    expect(gameRoundsLeft({ enabled: true, roundsPerDay: 2 }, 1)).toBe(1);
    expect(gameRoundsLeft({ enabled: true, roundsPerDay: 2 }, 5)).toBe(0);
  });
});
