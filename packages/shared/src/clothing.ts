/**
 * What to wear today: simple, predictable rules on the morning low, the rain chance and
 * snow (SPEC "Weather"). All thresholds and items live here; pure and unit-tested.
 */
import { isSnowCode, type Forecast } from './weather';

export interface Item {
  icon: string;
  label: string;
}

export const ITEMS = {
  raincoat: { icon: 'raincoat', label: 'Raincoat' },
  boots: { icon: 'boots', label: 'Boots' },
  coat: { icon: 'coat', label: 'Warm coat' },
  hat: { icon: 'hat', label: 'Hat' },
  mittens: { icon: 'mittens', label: 'Mittens' },
  snowBoots: { icon: 'boots', label: 'Snow boots' },
  snowPants: { icon: 'snowpants', label: 'Snow pants' },
  sunHat: { icon: 'sunhat', label: 'Sun hat' },
  neckWarmer: { icon: 'scarf', label: 'Neck warmer' },
} as const satisfies Record<string, Item>;

export type ItemKey = keyof typeof ITEMS;

/** The order items are listed in, everywhere. */
const ORDER: readonly ItemKey[] = [
  'coat',
  'raincoat',
  'snowPants',
  'snowBoots',
  'boots',
  'hat',
  'mittens',
  'neckWarmer',
  'sunHat',
];

export const RULES = {
  /** Rain chance (%) at or above which: raincoat and boots (not on a snowy day). */
  rainChance: 50,
  /** Morning low (°C) below which: warm coat and hat. */
  cold: 5,
  /** Morning low (°C) below which: also mittens. */
  freezing: 0,
  /** Today's high (°C) at or above which: sun hat. */
  hot: 25,
  /** Kids younger than this get one extra warm item below `cold` (little ones chill faster). */
  littleAge: 4,
} as const;

type Weather = Pick<Forecast, 'morningLow' | 'high' | 'rainChance' | 'code'>;

/** Clothing keys for one kid, in list order. `age` NaN (no birthday) counts as big. */
export function clothingFor(w: Weather, age: number): ItemKey[] {
  const out = new Set<ItemKey>();
  const snow = isSnowCode(w.code);
  if (snow) {
    out.add('snowBoots');
    out.add('snowPants');
  }
  // On a snowy day the precipitation chance is snow: snow gear, not rain gear.
  if (!snow && w.rainChance >= RULES.rainChance) {
    out.add('raincoat');
    out.add('boots');
  }
  if (w.morningLow < RULES.cold) {
    out.add('coat');
    out.add('hat');
    if (w.morningLow < RULES.freezing) out.add('mittens');
    if (age < RULES.littleAge) {
      // One extra warm item: mittens if not already, else a neck warmer.
      out.add(out.has('mittens') ? 'neckWarmer' : 'mittens');
    }
  }
  if (w.high >= RULES.hot) out.add('sunHat');
  return ORDER.filter((k) => out.has(k));
}

/** Everyone's items in one list (Time to go). */
export function combinedClothing(perKid: readonly (readonly ItemKey[])[]): ItemKey[] {
  const all = new Set(perKid.flat());
  return ORDER.filter((k) => all.has(k));
}

export const items = (keys: readonly ItemKey[]): Item[] => keys.map((k) => ITEMS[k]);

export interface WearRow<K> {
  /** The kids this row is for: one, or all of them when they wear the same things. */
  kids: K[];
  /** "Both" or "Everyone" on a shared row, null on a kid's own row. */
  label: string | null;
  keys: ItemKey[];
}

/**
 * The card's rows: one shared row ("Both" / "Everyone") when two or more kids have exactly
 * the same items, otherwise one row per kid.
 */
export function wearRows<K>(wear: readonly { kid: K; keys: readonly ItemKey[] }[]): WearRow<K>[] {
  const first = wear[0];
  const same =
    first !== undefined &&
    wear.length > 1 &&
    wear.every(
      (w) => w.keys.length === first.keys.length && w.keys.every((k, i) => k === first.keys[i]),
    );
  if (same)
    return [
      {
        kids: wear.map((w) => w.kid),
        label: wear.length === 2 ? 'Both' : 'Everyone',
        keys: [...first.keys],
      },
    ];
  return wear.map((w) => ({ kids: [w.kid], label: null, keys: [...w.keys] }));
}
