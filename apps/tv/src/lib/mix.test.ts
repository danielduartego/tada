import { describe, expect, it } from 'vitest';
import {
  MAX_PLAYLIST,
  buildPlaylist,
  cryptoRandomInt,
  idList,
  playOrder,
  shuffle,
  type RandomInt,
} from './mix';

/** Always picks the last slot: Fisher–Yates then keeps the input order. */
const keep: RandomInt = (n) => n - 1;
const sorted = (a: readonly string[]) => [...a].sort();

describe('shuffle', () => {
  it('is a permutation and leaves the input alone', () => {
    const input = ['a', 'b', 'c', 'd', 'e'];
    for (let i = 0; i < 50; i++) expect(sorted(shuffle(input))).toEqual(input);
    expect(input).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(shuffle(input, keep)).toEqual(input);
    expect(shuffle(input, () => 0)).toEqual(['b', 'c', 'd', 'e', 'a']);
  });

  it('handles empty and one-item lists', () => {
    expect(shuffle([])).toEqual([]);
    expect(shuffle(['a'])).toEqual(['a']);
  });

  it('reaches every order of three (crypto)', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) seen.add(shuffle(['a', 'b', 'c']).join(''));
    expect(seen.size).toBe(6);
  });
});

describe('cryptoRandomInt', () => {
  it('stays in range', () => {
    for (let i = 0; i < 200; i++) {
      const r = cryptoRandomInt(7);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(7);
    }
    expect(cryptoRandomInt(1)).toBe(0);
    expect(cryptoRandomInt(0)).toBe(0);
  });
});

describe('buildPlaylist: a real rotation (TASK-045)', () => {
  const videos = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6'];

  it('puts videos never played first, then the ones played longest ago', () => {
    for (let i = 0; i < 30; i++) {
      // History is one list per day, oldest day first.
      const list = buildPlaylist(videos, [['v1', 'v2'], ['v3']]);
      expect(sorted(list.slice(0, 3))).toEqual(['v4', 'v5', 'v6']);
      expect(sorted(list.slice(3, 5))).toEqual(['v1', 'v2']);
      expect(list[5]).toBe('v3');
    }
  });

  it('goes by the last time a video played', () => {
    expect(buildPlaylist(['v1', 'v2', 'v3'], [['v1'], ['v2'], ['v3'], ['v1']])).toEqual([
      'v2',
      'v3',
      'v1',
    ]);
  });

  it('a video comes back only after all the others played, day after day', () => {
    const many = Array.from({ length: 17 }, (_, i) => `v${i}`);
    const history: string[][] = [];
    const count = new Map(many.map((id) => [id, 0]));
    for (let day = 0; day < 60; day++) {
      const today = buildPlaylist(many, history).slice(0, 3 + (day % 3));
      for (const id of today) {
        const n = count.get(id)!;
        expect(n).toBe(Math.min(...count.values())); // nobody is a round behind
        count.set(id, n + 1);
      }
      history.push(today);
    }
  });

  it('shuffles videos played on the same day, and the new ones', () => {
    const orders = new Set<string>();
    for (let i = 0; i < 200; i++) orders.add(buildPlaylist(['a', 'b', 'c'], [['a', 'b', 'c']]).join(''));
    expect(orders.size).toBe(6);
    expect(buildPlaylist(['a', 'b', 'c'], [], keep)).toEqual(['a', 'b', 'c']);
    expect(buildPlaylist(['a', 'b', 'c'], [], () => 0)).toEqual(['b', 'c', 'a']);
  });

  it('never repeats a video and ignores played ids that are no longer videos', () => {
    expect(sorted(buildPlaylist(['v1', 'v2', 'v1'], [['gone']]))).toEqual(['v1', 'v2']);
  });

  it('handles an empty list and a single video', () => {
    expect(buildPlaylist([], [['v1']])).toEqual([]);
    expect(buildPlaylist(['v1'], [['v1'], ['v1']])).toEqual(['v1']);
  });

  it('stays within the rules cap', () => {
    const many = Array.from({ length: MAX_PLAYLIST + 30 }, (_, i) => `v${i}`);
    expect(buildPlaylist(many, [])).toHaveLength(MAX_PLAYLIST);
  });
});

describe('playOrder', () => {
  it("plays today's playlist as saved", () => {
    expect(playOrder(['v1', 'v2', 'v3'], ['v3', 'v1', 'v2'], [])).toEqual(['v3', 'v1', 'v2']);
  });

  it('pressing Watch again goes on with the next video, not the first (TASK-045)', () => {
    expect(playOrder(['v1', 'v2', 'v3', 'v4'], ['v3', 'v1', 'v2', 'v4'], ['v3', 'v1'])).toEqual([
      'v2',
      'v4',
      'v3',
      'v1',
    ]);
  });

  it('drops removed videos; ones added today play before anything repeats', () => {
    const order = playOrder(['v1', 'v3', 'new1', 'new2'], ['v3', 'gone', 'v1'], ['v3', 'gone']);
    expect(order[0]).toBe('v1');
    expect(sorted(order.slice(1, 3))).toEqual(['new1', 'new2']);
    expect(order.slice(3)).toEqual(['v3']);
  });

  it('never repeats a video', () => {
    expect(playOrder(['v1', 'v2'], ['v1', 'v1', 'v2'], ['v1', 'v1'])).toEqual(['v2', 'v1']);
  });

  it('with everything played today, starts again from the earliest', () => {
    expect(playOrder(['v1', 'v2'], ['v1', 'v2'], ['v2', 'v1'])).toEqual(['v2', 'v1']);
    expect(playOrder([], ['v1'], [])).toEqual([]);
  });
});

describe('idList', () => {
  it('keeps only strings', () => {
    expect(idList(['a', 3, null, 'b'])).toEqual(['a', 'b']);
    expect(idList(undefined)).toEqual([]);
    expect(idList('a')).toEqual([]);
  });
});
