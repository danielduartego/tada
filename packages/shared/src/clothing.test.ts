import { describe, expect, it } from 'vitest';
import { ICONS } from './index';
import { ITEMS, RULES, clothingFor, combinedClothing, items, wearRows } from './clothing';

const day = (over: Partial<Parameters<typeof clothingFor>[0]> = {}) => ({
  morningLow: 10,
  high: 18,
  rainChance: 0,
  code: 2,
  ...over,
});
const BIG = 5;
const LITTLE = 3;

describe('clothingFor', () => {
  it('needs nothing extra on a mild dry day', () => {
    expect(clothingFor(day(), BIG)).toEqual([]);
    expect(clothingFor(day(), LITTLE)).toEqual([]);
  });

  it('rain ≥ 50% → raincoat and boots', () => {
    expect(clothingFor(day({ rainChance: 49 }), BIG)).toEqual([]);
    expect(clothingFor(day({ rainChance: 50 }), BIG)).toEqual(['raincoat', 'boots']);
  });

  it('below 5 °C → warm coat and hat; below 0 °C → also mittens', () => {
    expect(clothingFor(day({ morningLow: 5 }), BIG)).toEqual([]);
    expect(clothingFor(day({ morningLow: 4.9 }), BIG)).toEqual(['coat', 'hat']);
    expect(clothingFor(day({ morningLow: 0 }), BIG)).toEqual(['coat', 'hat']);
    expect(clothingFor(day({ morningLow: -0.1 }), BIG)).toEqual(['coat', 'hat', 'mittens']);
  });

  it('snow → snow boots and snow pants, and no rain gear for a snowy precipitation chance', () => {
    expect(clothingFor(day({ code: 73, morningLow: -6, rainChance: 70 }), BIG)).toEqual([
      'coat',
      'snowPants',
      'snowBoots',
      'hat',
      'mittens',
    ]);
    expect(clothingFor(day({ code: 85, morningLow: 1 }), BIG)).toEqual([
      'coat',
      'snowPants',
      'snowBoots',
      'hat',
    ]);
  });

  it('hot (≥ 25 °C) → sun hat', () => {
    expect(clothingFor(day({ high: 24.9 }), BIG)).toEqual([]);
    expect(clothingFor(day({ high: 25 }), BIG)).toEqual(['sunHat']);
  });

  it('rain and cold together: coat, raincoat, boots, hat', () => {
    expect(clothingFor(day({ rainChance: 80, morningLow: 3 }), BIG)).toEqual([
      'coat',
      'raincoat',
      'boots',
      'hat',
    ]);
  });

  describe('little ones (under 4) get one extra warm item below 5 °C', () => {
    it('mittens between 0 and 5 °C', () => {
      expect(clothingFor(day({ morningLow: 3 }), LITTLE)).toEqual(['coat', 'hat', 'mittens']);
    });
    it('a neck warmer below 0 °C, where mittens are already on', () => {
      expect(clothingFor(day({ morningLow: -4 }), LITTLE)).toEqual([
        'coat',
        'hat',
        'mittens',
        'neckWarmer',
      ]);
    });
    it('nothing extra when it is not cold', () => {
      expect(clothingFor(day({ morningLow: 5, rainChance: 80 }), LITTLE)).toEqual(
        clothingFor(day({ morningLow: 5, rainChance: 80 }), BIG),
      );
    });
    it('a 4-year-old and a kid without a birthday count as big', () => {
      expect(clothingFor(day({ morningLow: 3 }), RULES.littleAge)).toEqual(['coat', 'hat']);
      expect(clothingFor(day({ morningLow: 3 }), NaN)).toEqual(['coat', 'hat']);
    });
  });
});

describe('combinedClothing', () => {
  it('merges the kids in list order without repeats', () => {
    const big = clothingFor(day({ morningLow: 3, rainChance: 60 }), BIG);
    const little = clothingFor(day({ morningLow: 3, rainChance: 60 }), LITTLE);
    expect(combinedClothing([big, little])).toEqual([
      'coat',
      'raincoat',
      'boots',
      'hat',
      'mittens',
    ]);
    expect(combinedClothing([])).toEqual([]);
  });
});

describe('items', () => {
  it('every item has an icon in the shared set', () => {
    for (const it of Object.values(ITEMS)) expect(ICONS[it.icon], it.icon).toBeDefined();
  });
  it('gives icons and labels', () => {
    expect(items(['coat', 'snowBoots'])).toEqual([
      { icon: 'coat', label: 'Warm coat' },
      { icon: 'boots', label: 'Snow boots' },
    ]);
  });
});

describe('wearRows', () => {
  it('shares one "Both" row when two kids wear the same things', () => {
    expect(
      wearRows([
        { kid: 'theo', keys: ['raincoat', 'boots'] },
        { kid: 'ava', keys: ['raincoat', 'boots'] },
      ]),
    ).toEqual([{ kids: ['theo', 'ava'], label: 'Both', keys: ['raincoat', 'boots'] }]);
  });

  it('says "Everyone" for three or more, and shares an empty list too', () => {
    const rows = wearRows([
      { kid: 'a', keys: [] },
      { kid: 'b', keys: [] },
      { kid: 'c', keys: [] },
    ]);
    expect(rows).toEqual([{ kids: ['a', 'b', 'c'], label: 'Everyone', keys: [] }]);
  });

  it('keeps a row per kid when anything differs', () => {
    const rows = wearRows([
      { kid: 'theo', keys: ['coat', 'hat', 'mittens', 'neckWarmer'] },
      { kid: 'ava', keys: ['coat', 'hat', 'mittens'] },
    ]);
    expect(rows.map((r) => [r.kids, r.label, r.keys.length])).toEqual([
      [['theo'], null, 4],
      [['ava'], null, 3],
    ]);
  });

  it('a single kid gets their own row', () => {
    expect(wearRows([{ kid: 'ava', keys: ['hat'] }])).toEqual([
      { kids: ['ava'], label: null, keys: ['hat'] },
    ]);
    expect(wearRows([])).toEqual([]);
  });

  it('follows the real rules: same age group, same items', () => {
    const rain = { morningLow: 9, high: 12, rainChance: 80, code: 61 };
    expect(
      wearRows([
        { kid: 'a', keys: clothingFor(rain, 5) },
        { kid: 'b', keys: clothingFor(rain, 6) },
      ]),
    ).toHaveLength(1);
  });
});
