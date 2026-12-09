import { describe, expect, it } from 'vitest';
import { dropIndex, moved, movedTo, nextOrder } from './ordering';

describe('ordering', () => {
  it('new rows go last', () => {
    expect(nextOrder([])).toBe(0);
    expect(nextOrder([{ order: 0 }, { order: 4 }, { order: 2 }])).toBe(5);
  });
  it('moves a row up or down, not past the ends', () => {
    expect(moved(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
    expect(moved(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b']);
    expect(moved(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
    expect(moved(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'b', 'c']);
  });

  it('moves a row to any position', () => {
    expect(movedTo(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(movedTo(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(movedTo(['a', 'b', 'c'], 1, 9)).toEqual(['a', 'c', 'b']);
    expect(movedTo(['a', 'b'], 5, 0)).toEqual(['a', 'b']);
  });
  it('drops a dragged row by its middle', () => {
    const mids = [30, 90, 150, 210];
    expect(dropIndex(mids, 0, 30)).toBe(0);
    expect(dropIndex(mids, 0, 100)).toBe(1);
    expect(dropIndex(mids, 0, 400)).toBe(3);
    expect(dropIndex(mids, 3, 10)).toBe(0);
    expect(dropIndex(mids, 2, 120)).toBe(2);
  });
});
