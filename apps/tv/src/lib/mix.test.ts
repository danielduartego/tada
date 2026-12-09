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

describe('buildPlaylist', () => {
  const videos = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6'];

  it("leaves out everything played on either of the last 2 days", () => {
    for (let i = 0; i < 30; i++) {
      const { playlist, fallback } = buildPlaylist(videos, ['v1', 'v2'], ['v3']);
      expect(fallback).toBe('none');
      expect(sorted(playlist)).toEqual(['v4', 'v5', 'v6']);
    }
  });

  it('falls back to leaving out only yesterday', () => {
    const { playlist, fallback } = buildPlaylist(['v1', 'v2', 'v3'], ['v1'], ['v2', 'v3']);
    expect(fallback).toBe('yesterdayOnly');
    expect(sorted(playlist)).toEqual(['v2', 'v3']);
  });

  it('falls back to every video', () => {
    const { playlist, fallback } = buildPlaylist(['v1', 'v2'], ['v1', 'v2'], []);
    expect(fallback).toBe('all');
    expect(sorted(playlist)).toEqual(['v1', 'v2']);
  });

  it('never repeats a video', () => {
    const { playlist } = buildPlaylist(['v1', 'v2', 'v1', 'v3', 'v2'], [], []);
    expect(sorted(playlist)).toEqual(['v1', 'v2', 'v3']);
  });

  it('handles an empty list and a single video', () => {
    expect(buildPlaylist([], ['v1'], ['v2'])).toEqual({ playlist: [], fallback: 'none' });
    expect(buildPlaylist(['v1'], [], [])).toEqual({ playlist: ['v1'], fallback: 'none' });
    // One video, watched yesterday: it still plays today.
    expect(buildPlaylist(['v1'], ['v1'], ['v1'])).toEqual({ playlist: ['v1'], fallback: 'all' });
  });

  it('ignores played ids that are no longer videos', () => {
    const { playlist, fallback } = buildPlaylist(['v1', 'v2'], ['gone'], ['old']);
    expect(fallback).toBe('none');
    expect(sorted(playlist)).toEqual(['v1', 'v2']);
  });

  it('shuffles with the given random source', () => {
    expect(buildPlaylist(['a', 'b', 'c'], [], [], keep).playlist).toEqual(['a', 'b', 'c']);
    expect(buildPlaylist(['a', 'b', 'c'], [], [], () => 0).playlist).toEqual(['b', 'c', 'a']);
  });

  it('stays within the rules cap', () => {
    const many = Array.from({ length: MAX_PLAYLIST + 30 }, (_, i) => `v${i}`);
    expect(buildPlaylist(many, [], []).playlist).toHaveLength(MAX_PLAYLIST);
  });
});

describe('playOrder', () => {
  it("plays today's playlist first, as saved", () => {
    expect(playOrder(['v1', 'v2', 'v3'], ['v3', 'v1', 'v2'], [])).toEqual(['v3', 'v1', 'v2']);
  });

  it('drops removed videos and adds new ones that were not watched lately', () => {
    const order = playOrder(['v1', 'v3', 'new1', 'new2', 'late'], ['v3', 'gone', 'v1'], ['late']);
    expect(order.slice(0, 2)).toEqual(['v3', 'v1']);
    expect(sorted(order.slice(2))).toEqual(['new1', 'new2']);
  });

  it('never repeats a video', () => {
    const order = playOrder(['v1', 'v2'], ['v1', 'v1', 'v2'], []);
    expect(order).toEqual(['v1', 'v2']);
  });

  it('plays recent videos when nothing else is left', () => {
    expect(sorted(playOrder(['v1', 'v2'], ['gone'], ['v1', 'v2']))).toEqual(['v1', 'v2']);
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
