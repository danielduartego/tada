/**
 * The TaDa icon set (docs/design/DESIGN.md "Icon set"), as plain data so the TV and the
 * admin draw exactly the same SVGs: 24×24 viewBox, `currentColor`, round caps and joins.
 * Each app has a tiny `Icon` component that renders these parts.
 */
export type IconPart =
  | { d: string }
  | { circle: readonly [cx: number, cy: number, r: number] }
  | { rect: readonly [x: number, y: number, w: number, h: number, rx: number] }
  | { ellipse: readonly [cx: number, cy: number, rx: number, ry: number] };

export interface IconDef {
  /** Filled shape (star, play); otherwise stroked. */
  fill: boolean;
  parts: readonly IconPart[];
}

const s = (...parts: IconPart[]): IconDef => ({ fill: false, parts });
const f = (...parts: IconPart[]): IconDef => ({ fill: true, parts });

export const ICONS: Readonly<Record<string, IconDef>> = {
  potty: s({ d: 'M7 3h6v7H7zM4 10h16a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6zM9 16l-1 5h8l-1-5' }),
  dress: s({ d: 'M8 3L3 6l2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 0 1-8 0z' }),
  breakfast: s({ d: 'M3 11h18a9 9 0 0 1-18 0zM7 21h10M10 7c0-2 4-2 4-4' }),
  teeth: s({ d: 'M4 20L15 9M13 7l4 4M14 4l6 6 1.5-1.5-6-6z' }),
  hair: s({ d: 'M3 8h18v4H3zM6 12v6M10 12v6M14 12v6M18 12v6' }),
  shoes: s({ d: 'M3 17V8l4 1 3 3 7 1a4 4 0 0 1 4 4H3zM3 20h18' }),
  backpack: s({ d: 'M6 8a6 6 0 0 1 12 0v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1zM9 21v-6h6v6M9 8h6' }),
  raincoat: s({ d: 'M8 3h8l4 5-2 2v11H6V10L4 8zM12 3v18' }),
  boots: s({ d: 'M7 3h5v10l6 3a2 2 0 0 1 2 2v3H7z' }),
  hat: s({ d: 'M5 15a7 7 0 0 1 14 0zM3 15h18v3H3z' }),
  rain: s({
    d: 'M7 15a5 5 0 1 1 1-9.9A6 6 0 0 1 19 8a4 4 0 0 1-1 7H7zM8 18l-1 3M12 18l-1 3M16 18l-1 3',
  }),
  check: s({ d: 'M5 12l5 5 9-10' }),
  lock: s({ rect: [5, 11, 14, 10, 2.5] }, { d: 'M8 11V7a4 4 0 0 1 8 0v4' }),
  clock: s({ circle: [12, 13, 8] }, { d: 'M12 9v4l3 2M9 2h6' }),
  door: s({ d: 'M5 21V4a1 1 0 0 1 1-1h9v18M15 3l4 2v16H3M11 12h.01' }),
  music: s({
    d: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z',
  }),
  book: s({ d: 'M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h6' }),
  sun: s(
    { circle: [12, 12, 4] },
    {
      d: 'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    },
  ),
  cloud: s({ d: 'M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8H7z' }),
  snow: s({
    d: 'M7 14a5 5 0 1 1 1-9.9A6 6 0 0 1 19 6a4 4 0 0 1-1 8H7zM8 18h.01M12 18h.01M16 18h.01M10 21h.01M14 21h.01',
  }),
  thermometer: s({ d: 'M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0z' }),
  // Clothing (weather card, Time to go).
  coat: s({ d: 'M9 3h6l5 4-2 3v11H6V10L4 7zM12 6v15M9 3l3 3 3-3M9 14h1M14 14h1' }),
  mittens: s({ d: 'M6 17h8V8a4 4 0 0 0-8 0zM14 12l2-2a2 2 0 0 1 3 3l-5 4M6 21h8M6 17v4M14 17v4' }),
  snowpants: s({ d: 'M6 3h12v5l-2 13h-3l-1-10-1 10H8L6 8zM6 7h12' }),
  sunhat: s({ d: 'M7 13a5 5 0 0 1 10 0zM2 13h20c0 2-4 3.5-10 3.5S2 15 2 13z' }),
  scarf: s({ d: 'M6 4h12v5H6zM6 9c0 2 2.5 3 6 3s6-1 6-3M9 12v8M13 12v6' }),
  // Calendar events (syncKidsCalendar picks these by keyword).
  swim: s(
    { circle: [16, 6, 2] },
    {
      d: 'M5 13l5-5 4 3M2 17c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M2 21c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5',
    },
  ),
  doctor: s({ rect: [3, 3, 18, 18, 4] }, { d: 'M12 8v8M8 12h8' }),
  dentist: s({
    d: 'M7 3C4.5 3 3 5 3 7.5c0 3 1.5 4.5 2 7 .5 3 1 6.5 3 6.5s1.5-5 4-5 2 5 4 5 2.5-3.5 3-6.5c.5-2.5 2-4 2-7C21 5 19.5 3 17 3c-2 0-3 1-5 1S9 3 7 3z',
  }),
  school: s({ d: 'M3 21h18M5 21V10l7-5 7 5v11M10 21v-5h4v5M12 5V2l3 1-3 1' }),
  birthday: s({
    d: 'M4 21h16M5 21v-8h14v8M5 16c2 1 3-1 5 0s3 1 5 0 3-1 4 0M12 13V9M12 6a1 1 0 0 0 1-1c0-1-1-2-1-2s-1 1-1 2a1 1 0 0 0 1 1z',
  }),
  soccer: s(
    { circle: [12, 12, 9] },
    { d: 'M12 7l4 3-1.5 5h-5L8 10zM12 3v4M16 10l4.5-1.5M14.5 15l2.5 4M9.5 15L7 19M8 10L3.5 8.5' },
  ),
  // Admin navigation.
  // Growing Up
  heart: s({ d: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z' }),
  chat: s({ d: 'M4 5h16v11H9l-5 4zM8 10.5h.01M12 10.5h.01M16 10.5h.01' }),
  puzzle: s({ d: 'M5 7h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4H5z' }),
  pencil: s({ d: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4' }),
  blocks: s(
    { rect: [4, 13, 7, 7, 1.5] },
    { rect: [13, 13, 7, 7, 1.5] },
    { rect: [8.5, 4, 7, 7, 1.5] },
  ),
  scissors: s({ circle: [6, 6, 3] }, { circle: [6, 18, 3] }, { d: 'M8.5 7.5L20 18M8.5 16.5L20 6' }),
  leaf: s({ d: 'M5 19C5 10 11 5 20 4c-1 9-6 15-15 15zM5 19l8-8' }),
  moon: s({ d: 'M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z' }),
  eye: s({ d: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z' }, { circle: [12, 12, 3] }),
  home: s({ d: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' }),
  // Rebrand (docs/design/rebrand)
  rocket: s(
    { d: 'M12 2c4 3 5 8 5 12H7c0-4 1-9 5-12zM7 14l-3 4h4M17 14l3 4h-4M10 18v3M14 18v3' },
    { circle: [12, 9, 2] },
  ),
  calendar: s({ rect: [3, 5, 18, 16, 2] }, { d: 'M3 10h18M8 3v4M16 3v4' }),
  speaker: s({ d: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11' }),
  updown: s({ d: 'M12 4v16M7 9l5-5 5 5M7 15l5 5 5-5' }),
  apple: s({
    d: 'M12 7.5c-4-3-9 0-9 6 0 5 4 8.5 6 8.5 1 0 2-.8 3-.8s2 .8 3 .8c2 0 6-3.5 6-8.5 0-6-5-9-9-6zM12 7.5c0-2 .8-3.8 2.6-5',
  }),
  balloon: s({ ellipse: [12, 9, 6, 7] }, { d: 'M12 16l-1.5 2.2h3zM12 18.2c0 1.8-2 1.8-2 3.8' }),
  globe: s({ circle: [12, 12, 9] }, { d: 'M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18' }),
  back: s({ d: 'M15 5l-7 7 7 7' }),
  next: s({ d: 'M9 5l7 7-7 7' }),
  plus: s({ d: 'M12 5v14M5 12h14' }),
  minus: s({ d: 'M5 12h14' }),
  close: s({ d: 'M6 6l12 12M18 6L6 18' }),
  mic: s({ rect: [9, 3, 6, 11, 3] }, { d: 'M5 11a7 7 0 0 0 14 0M12 18v3' }),
  upload: s({ d: 'M12 16V4M7 9l5-5 5 5M4 20h16' }),
  undo: s({ d: 'M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2' }),
  refresh: s({ d: 'M20 5v5h-5M4 19v-5h5M19.5 10A8 8 0 0 0 5 8.5M4.5 14A8 8 0 0 0 19 15.5' }),
  pin: s({ d: 'M12 21s-7-6.5-7-11a7 7 0 0 1 14 0c0 4.5-7 11-7 11z' }, { circle: [12, 10, 2.5] }),
  people: s(
    { circle: [8, 8, 3.2] },
    { circle: [17, 9, 2.6] },
    { d: 'M2.5 20a5.5 5.5 0 0 1 11 0M14 20a4.5 4.5 0 0 1 7.5-3.3' },
  ),
  sliders: s({ d: 'M4 7h9M17 7h3M4 17h3M11 17h9' }, { circle: [15, 7, 2] }, { circle: [9, 17, 2] }),
  time: s({ circle: [12, 12, 9] }, { d: 'M12 7v5l3.5 2' }),
  tv: s({ rect: [3, 5, 18, 12, 2] }, { d: 'M8 21h8M12 17v4' }),
  star: f({ d: 'M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z' }),
  play: f({ d: 'M7 4.5v15l12.5-7.5z' }),
  pause: f({ rect: [6, 4.5, 4.5, 15, 1.5] }, { rect: [13.5, 4.5, 4.5, 15, 1.5] }),
};

/** Aliases used by the design doc and calendar icons. */
const ALIAS: Readonly<Record<string, string>> = { dance: 'music', library: 'book' };

export const ICON_NAMES = Object.keys(ICONS);

/** The icon drawn for `name`: itself, an alias, or `star` for anything unknown. */
export function iconKey(name: string | undefined | null): string {
  const n = ALIAS[name ?? ''] ?? name ?? '';
  return n in ICONS ? n : 'star';
}
