import { describe, expect, it } from 'vitest';
import { KID_COLORS } from '@tada/shared';
import { BATCH_LIMIT, chunk, daysWithKid, kidDeletePlan, nextBuddy, nextKidColor, unlockLabels } from './kids';

describe('kids helpers', () => {
  it('picks the next unused kid colour', () => {
    expect(nextKidColor([])).toBe(KID_COLORS[0]);
    expect(nextKidColor(['#e4502f'])).toBe(KID_COLORS[1]);
    expect(nextKidColor([KID_COLORS[1]])).toBe(KID_COLORS[0]);
    expect(nextKidColor([...KID_COLORS])).toBe(KID_COLORS[0]);
  });
  it('picks the next unused buddy shape', () => {
    expect(nextBuddy([])).toBe('arch');
    expect(nextBuddy(['arch'])).toBe('squircle');
    expect(nextBuddy([undefined, 'squircle'])).toBe('arch');
    expect(nextBuddy(['arch', 'squircle', 'triangle', 'flower'])).toBe('arch');
  });
  it('words the unlock rule by the number of kids', () => {
    expect(unlockLabels(['Theo', 'Ava']).both).toBe('When Theo and Ava are both done');
    expect(unlockLabels(['Theo', 'Ava']).perKid).toBe('Each kid when they finish');
    expect(unlockLabels(['Theo']).both).toBe('When Theo is done');
    expect(unlockLabels(['a', 'b', 'c']).both).toBe('When everyone is done');
    expect(unlockLabels([]).both).toBe('When every kid is done');
  });
});

describe('deleting a kid', () => {
  it('finds every day with their progress', () => {
    const days = [
      { id: '2026-11-09', data: { kids: { theo: {}, ava: {} } } },
      { id: '2026-11-10', data: { kids: { ava: {} } } },
      { id: '2026-11-11', data: {} },
      { id: '2026-11-12', data: { kids: { theo: { completed: {} } } } },
    ];
    expect(daysWithKid(days, 'theo')).toEqual(['2026-11-09', '2026-11-12']);
    expect(daysWithKid(days, 'nobody')).toEqual([]);
  });

  it('splits writes into batches', () => {
    expect(chunk([], 400)).toEqual([]);
    expect(chunk([1, 2, 3], 400)).toEqual([[1, 2, 3]]);
    const many = Array.from({ length: 901 }, (_, i) => i);
    expect(chunk(many, 400).map((g) => g.length)).toEqual([400, 400, 101]);
    expect(chunk(many, 400).flat()).toEqual(many);
  });
});

describe('deleting a kid', () => {
  it('clears them from each day, then deletes their Team Quest progress and the kid', () => {
    const plan = kidDeletePlan('fam', 'theo', ['2026-11-09', '2026-11-12']);
    expect(plan).toEqual([
      [
        { op: 'clearDay', path: 'families/fam/days/2026-11-09' },
        { op: 'clearDay', path: 'families/fam/days/2026-11-12' },
        { op: 'delete', path: 'families/fam/gameProgress/theo' },
        { op: 'delete', path: 'families/fam/kids/theo' },
      ],
    ]);
  });

  it('with no days, still removes the progress doc and the kid', () => {
    expect(kidDeletePlan('fam', 'theo', [])).toEqual([
      [
        { op: 'delete', path: 'families/fam/gameProgress/theo' },
        { op: 'delete', path: 'families/fam/kids/theo' },
      ],
    ]);
  });

  it('the kid and the progress go in the last batch, under the write limit', () => {
    const days = Array.from({ length: 450 }, (_, i) => `2026-01-${String((i % 28) + 1).padStart(2, '0')}`);
    const plan = kidDeletePlan('fam', 'theo', days);
    expect(plan).toHaveLength(2);
    expect(plan[0]!.every((w) => w.op === 'clearDay')).toBe(true);
    expect(plan[1]!.slice(-2).map((w) => w.path)).toEqual(['families/fam/gameProgress/theo', 'families/fam/kids/theo']);
    for (const g of plan) expect(g.length).toBeLessThanOrEqual(BATCH_LIMIT + 2);
  });
});
