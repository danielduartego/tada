import { describe, expect, it } from 'vitest';
import { nearest, type Rect } from './spatial';

const box = (left: number, top: number, w = 200, h = 200): Rect => ({
  left,
  top,
  right: left + w,
  bottom: top + h,
});

// 3×2 grid with 40px gaps:
//  0 1 2
//  3 4 5
const grid = [box(0, 0), box(240, 0), box(480, 0), box(0, 240), box(240, 240), box(480, 240)];
const from = (i: number) => {
  const cur = grid[i]!;
  return { cur, others: grid.map((r) => (r === cur ? box(-9999, -9999, 0, 0) : r)) };
};

describe('nearest', () => {
  it('moves one step in each direction inside a grid', () => {
    const { cur, others } = from(4);
    expect(nearest(cur, others, 'up')).toBe(1);
    expect(nearest(cur, others, 'left')).toBe(3);
    expect(nearest(cur, others, 'right')).toBe(5);
  });

  it('returns -1 at an edge', () => {
    const { cur, others } = from(0);
    expect(nearest(cur, others.slice(1), 'up')).toBe(-1);
    expect(nearest(box(0, 0), [box(240, 0)], 'left')).toBe(-1);
  });

  it('prefers the candidate in the same row over a closer diagonal one', () => {
    const cur = box(0, 0);
    const sameRowFar = box(400, 0);
    const diagonalNear = box(220, 180);
    expect(nearest(cur, [diagonalNear, sameRowFar], 'right')).toBe(1);
  });

  it('allows a small overlap before treating a candidate as behind', () => {
    const cur = box(0, 0);
    expect(nearest(cur, [box(199, 0)], 'right')).toBe(0);
    expect(nearest(cur, [box(190, 0)], 'right')).toBe(-1);
  });

  it('moves from a tall rail item to the nearest tile on its left', () => {
    const rail = box(1500, 0, 300, 600);
    const tiles = [box(1200, 0), box(1200, 400)];
    expect(nearest(rail, tiles, 'left')).toBe(0);
  });
});
