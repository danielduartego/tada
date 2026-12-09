import { describe, expect, it } from 'vitest';
import { TASK_ICONS } from './collections';
import { ICONS, iconKey } from './icons';

describe('icon set', () => {
  it('has artwork for every task icon key', () => {
    for (const k of TASK_ICONS) expect(ICONS[k], k).toBeDefined();
  });
  it('falls back to star, and maps aliases', () => {
    expect(iconKey('toilet')).toBe('star');
    expect(iconKey(undefined)).toBe('star');
    expect(iconKey('dance')).toBe('music');
  });
  it('only star and play are filled', () => {
    expect(Object.keys(ICONS).filter((k) => ICONS[k]!.fill)).toEqual(['star', 'play', 'pause']);
  });
});
