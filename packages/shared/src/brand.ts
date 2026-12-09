/**
 * The tada brand (docs/design/rebrand/Brand.dc.html, approved 2026-11-26), as data shared by
 * the TV and the admin: colour tokens, kid colours with their tints, the sun mark, and the
 * buddies (each kid's shape) with the faces that show their progress. Pure and unit-tested
 * (brand.test.ts checks text contrast).
 */
import type { BuddyShape } from './types';

/** Colour tokens. Text pairs are checked in brand.test.ts. */
export const COLORS = {
  paper: '#F4ECDD',
  card: '#FFFAF0',
  ink: '#1B2140',
  muted: '#555A78',
  sun: '#FFB627',
  sunLight: '#FFC44D',
  leaf: '#17824F',
  leafDeep: '#0F5F39',
  /** Borders and dividers on Paper. */
  line: '#D9CDB6',
  /** Progress track, weather box. */
  track: '#E8DDC8',
  /** Other days on the week screen. */
  sand: '#ECE2CF',
  /** Empty dots and the lock disc on Ink. */
  inkSoft: '#2E3560',
  white: '#FFFFFF',
} as const;

export const FONTS = {
  display: "'Bricolage Grotesque', 'Arial Narrow', system-ui, sans-serif",
  body: "'Lexend', system-ui, sans-serif",
} as const;

export type KidColorName = 'tomato' | 'lagoon' | 'grape' | 'honey';

export interface KidShade {
  name: KidColorName;
  /** The kid's colour: buddy, filled "next" tile, badges. */
  base: string;
  /** Done tiles and soft panels. */
  tint: string;
  /** Text and icons on `tint` (≥ 4.5:1). */
  text: string;
  /** Text and icons on `base` (large text only for tomato and lagoon, see brand.test.ts). */
  onBase: string;
  /** The 3D edge under a filled tile. */
  edge: string;
}

export const KID_SHADES: readonly KidShade[] = [
  {
    name: 'tomato',
    base: '#E4502F',
    tint: '#F8D8CC',
    text: '#A9321A',
    onBase: '#FFFFFF',
    edge: '#B5391D',
  },
  {
    name: 'lagoon',
    base: '#0E8F8A',
    tint: '#CBE7E2',
    text: '#0A6B67',
    onBase: '#FFFFFF',
    edge: '#0A6B67',
  },
  {
    name: 'grape',
    base: '#7650C4',
    tint: '#E2D8F5',
    text: '#5B3A9E',
    onBase: '#FFFFFF',
    edge: '#5B3A9E',
  },
  {
    name: 'honey',
    base: '#D99A00',
    tint: '#F6E7BF',
    text: '#7A5600',
    onBase: '#1B2140',
    edge: '#A87700',
  },
];

/** The four kid colours, in order (rules accept only these). */
export const KID_COLORS = ['#E4502F', '#0E8F8A', '#7650C4', '#D99A00'] as const;
export type KidColor = (typeof KID_COLORS)[number];

export const BUDDY_SHAPES = ['arch', 'squircle', 'triangle', 'flower'] as const;

/** Old (v1 navy theme) kid colours → the new palette. */
const OLD_COLORS: Readonly<Record<string, KidColor>> = {
  '#ff8f70': '#E4502F', // coral → Tomato
  '#3fd0c9': '#0E8F8A', // teal → Lagoon
  '#b79cff': '#7650C4', // lilac → Grape
  '#ffd166': '#D99A00', // sun → Honey
};

const norm = (c: string | null | undefined) => (c ?? '').trim().toLowerCase();

export const isKidColor = (c: unknown): c is KidColor =>
  typeof c === 'string' && (KID_COLORS as readonly string[]).includes(c);

export const isBuddyShape = (s: unknown): s is BuddyShape =>
  typeof s === 'string' && (BUDDY_SHAPES as readonly string[]).includes(s);

const at = <T>(list: readonly T[], i: number) =>
  list[((i % list.length) + list.length) % list.length]!;

/** A kid's colour in the new palette: kept, mapped from the old one, or by order. */
export function kidColorFor(color: string | null | undefined, index: number): KidColor {
  const exact = KID_COLORS.find((k) => norm(k) === norm(color));
  return exact ?? OLD_COLORS[norm(color)] ?? at(KID_COLORS, index);
}

/** A kid's buddy shape: kept when valid, else by order. */
export const buddyFor = (buddy: unknown, index: number): BuddyShape =>
  isBuddyShape(buddy) ? buddy : at(BUDDY_SHAPES, index);

/** The shades for a kid colour (any colour: mapped like kidColorFor). */
export function kidShade(color: string | null | undefined, index = 0): KidShade {
  const c = kidColorFor(color, index);
  return KID_SHADES.find((s) => s.base === c)!;
}

/**
 * The one-off migration for one kid (TASK-011): the changes to write, or null when the
 * kid already has a valid buddy and colour. `index` is the kid's place in order.
 */
export function migrateKid(
  kid: { color?: unknown; buddy?: unknown },
  index: number,
): { color?: KidColor; buddy?: BuddyShape } | null {
  const out: { color?: KidColor; buddy?: BuddyShape } = {};
  if (!isKidColor(kid.color))
    out.color = kidColorFor(typeof kid.color === 'string' ? kid.color : '', index);
  if (!isBuddyShape(kid.buddy)) out.buddy = buddyFor(kid.buddy, index);
  return Object.keys(out).length ? out : null;
}

// ---------- Buddies and faces ----------

/** A buddy's body in a 100×104 viewBox. */
export type BodyPart =
  | { d: string; stroke?: number }
  | { circle: readonly [cx: number, cy: number, r: number] }
  | { rect: readonly [x: number, y: number, w: number, h: number, rx: number] };

export const BUDDY_BODIES: Readonly<
  Record<BuddyShape, { parts: readonly BodyPart[]; faceY: number }>
> = {
  arch: {
    parts: [{ d: 'M12 94V48a38 38 0 0 1 76 0v46a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4z' }],
    faceY: 2,
  },
  squircle: { parts: [{ rect: [7, 14, 86, 82, 33] }], faceY: 3 },
  // Drawn with a thick round-joined stroke in the same colour, so its corners are soft.
  triangle: { parts: [{ d: 'M50 18L86 86H14z', stroke: 18 }], faceY: 12 },
  flower: {
    parts: [
      { circle: [33, 38, 27] },
      { circle: [33, 70, 27] },
      { circle: [67, 38, 27] },
      { circle: [67, 70, 27] },
      { rect: [30, 34, 40, 40, 0] },
    ],
    faceY: 2,
  },
};

export type Face = 'sleepy' | 'waking' | 'smile' | 'joy';

/** A face's marks (Ink, stroke 4.6, round caps), before the shape's `faceY` offset. */
export interface FaceDef {
  /** Filled eye dots. */
  dots: readonly (readonly [cx: number, cy: number, r: number])[];
  /** Stroked lines (eyes shut, mouths). */
  lines: readonly string[];
  /** A filled open mouth. */
  mouth?: string;
  /** Soft cheeks (white, 40%). */
  cheeks?: boolean;
}

export const FACES: Readonly<Record<Face, FaceDef>> = {
  // 0 done: both eyes shut, a flat mouth.
  sleepy: { dots: [], lines: ['M29 52q6.5 5 13 0M58 52q6.5 5 13 0M45 68h10'] },
  // Halfway: one eye open.
  waking: { dots: [[35.5, 52, 5.2]], lines: ['M58 52q6.5 5 13 0M43 67q7 5 14 0'] },
  // One to go (and the everyday face): both eyes open, a smile.
  smile: {
    dots: [
      [35.5, 52, 5.6],
      [64.5, 52, 5.6],
    ],
    lines: ['M40 65q10 9 20 0'],
  },
  // All done: happy eyes, a big open smile, cheeks.
  joy: {
    dots: [],
    lines: ['M29 55q6.5-8 13 0M58 55q6.5-8 13 0'],
    mouth: 'M38 64q12 17 24 0z',
    cheeks: true,
  },
};

/**
 * The face is the progress bar: sleepy with nothing done, waking once something is done,
 * smiling with one to go, joy when all are done. No tasks: the everyday smile.
 */
export function buddyFace(done: number, total: number): Face {
  if (total <= 0) return 'smile';
  if (done >= total) return 'joy';
  if (done <= 0) return 'sleepy';
  return total - done === 1 ? 'smile' : 'waking';
}

// ---------- The sun mark ----------

export type MarkVariant = 'paper' | 'ink' | 'sun';

/** The mark (64×64): sun, eyes, rays, horizon. Colours per background. */
export const MARK = {
  sun: 'M9 45a23 23 0 0 1 46 0z',
  eyes: [
    [24.5, 35, 3],
    [39.5, 35, 3],
  ] as const,
  rays: 'M32 9v7M14.5 16.5l4.5 5M49.5 16.5l-4.5 5',
  horizon: [3, 45, 58, 6, 3] as const,
  colors: {
    paper: { sun: COLORS.sun, eyes: COLORS.ink, rays: COLORS.sun, horizon: COLORS.ink },
    ink: { sun: COLORS.sun, eyes: COLORS.card, rays: COLORS.sun, horizon: COLORS.card },
    sun: { sun: COLORS.card, eyes: COLORS.ink, rays: COLORS.card, horizon: COLORS.ink },
  } satisfies Record<MarkVariant, { sun: string; eyes: string; rays: string; horizon: string }>,
} as const;

/** The mark as a standalone SVG string (favicons, icon generation). */
export function markSvg(variant: MarkVariant = 'paper', background?: string, size = 64): string {
  const c = MARK.colors[variant];
  const [hx, hy, hw, hh, hr] = MARK.horizon;
  const bg = background ? `<rect width="64" height="64" rx="14" fill="${background}"/>` : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">${bg}` +
    `<path d="${MARK.sun}" fill="${c.sun}"/>` +
    MARK.eyes
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c.eyes}"/>`)
      .join('') +
    `<path d="${MARK.rays}" stroke="${c.rays}" stroke-width="4.5" stroke-linecap="round" fill="none"/>` +
    `<rect x="${hx}" y="${hy}" width="${hw}" height="${hh}" rx="${hr}" fill="${c.horizon}"/></svg>`
  );
}

export const BRAND_NAME = 'tada';
export const TAGLINE = 'Ready, set, ta-da.';
