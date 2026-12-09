import { describe, expect, it } from 'vitest';
import {
  AGE_KEYS,
  DEVELOPMENT_AREAS,
  DEVELOPMENT_KINDS,
  developmentIssues,
  type DevelopmentArea,
} from '@tada/shared';
import { DEVELOPMENT_CONTENT } from './developmentContent';

describe('Growing Up content', () => {
  it.each(AGE_KEYS)('%s passes every shape and wording check', (age) => {
    expect(developmentIssues(age, DEVELOPMENT_CONTENT[age])).toEqual([]);
  });

  it.each(AGE_KEYS)('%s has about 30 items covering every area and both kinds', (age) => {
    const items = DEVELOPMENT_CONTENT[age];
    expect(items.length).toBeGreaterThanOrEqual(28);
    expect(items.length).toBeLessThanOrEqual(34);
    for (const area of Object.keys(DEVELOPMENT_AREAS) as DevelopmentArea[]) {
      expect(items.filter((i) => i.area === area).length).toBeGreaterThanOrEqual(6);
    }
    for (const kind of Object.keys(DEVELOPMENT_KINDS)) {
      expect(items.some((i) => i.kind === kind)).toBe(true);
    }
  });

  it('ids are unique across ages', () => {
    const ids = AGE_KEYS.flatMap((a) => DEVELOPMENT_CONTENT[a].map((i) => i.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has only the item fields (the TV and admin read nothing else)', () => {
    for (const age of AGE_KEYS)
      for (const item of DEVELOPMENT_CONTENT[age])
        expect(Object.keys(item).sort()).toEqual(['area', 'body', 'icon', 'id', 'kind', 'title']);
  });
});
