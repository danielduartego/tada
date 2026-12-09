import { describe, expect, it } from 'vitest';
import {
  BUDDY_SHAPES,
  COLORS,
  KID_COLORS,
  KID_SHADES,
  buddyFace,
  buddyFor,
  kidColorFor,
  kidShade,
  markSvg,
  migrateKid,
} from './brand';

describe('buddyFace: the face is the progress bar', () => {
  it('follows the brand sheet for 4 tasks', () => {
    expect(buddyFace(0, 4)).toBe('sleepy');
    expect(buddyFace(1, 4)).toBe('waking');
    expect(buddyFace(2, 4)).toBe('waking'); // halfway
    expect(buddyFace(3, 4)).toBe('smile'); // 1 to go
    expect(buddyFace(4, 4)).toBe('joy');
  });

  it('handles short and empty routines', () => {
    expect(buddyFace(0, 1)).toBe('sleepy');
    expect(buddyFace(1, 1)).toBe('joy');
    expect(buddyFace(1, 2)).toBe('smile');
    expect(buddyFace(0, 0)).toBe('smile');
    expect(buddyFace(5, 4)).toBe('joy'); // a task switched off after it was done
  });
});

describe('migration: old kids to buddies and the new palette', () => {
  it('maps the old colours by name', () => {
    expect(kidColorFor('#FF8F70', 3)).toBe('#E4502F'); // coral → Tomato
    expect(kidColorFor('#3fd0c9', 0)).toBe('#0E8F8A'); // teal → Lagoon
    expect(kidColorFor(' #B79CFF ', 0)).toBe('#7650C4'); // lilac → Grape
    expect(kidColorFor('#ffd166', 0)).toBe('#D99A00'); // sun → Honey
  });

  it('keeps a new colour, and puts anything else in order', () => {
    expect(kidColorFor('#7650c4', 0)).toBe('#7650C4');
    expect(kidColorFor('#123456', 0)).toBe(KID_COLORS[0]);
    expect(kidColorFor('', 1)).toBe(KID_COLORS[1]);
    expect(kidColorFor(undefined, 5)).toBe(KID_COLORS[1]);
  });

  it('assigns buddies by order and keeps valid ones', () => {
    expect([0, 1, 2, 3, 4].map((i) => buddyFor(undefined, i))).toEqual([...BUDDY_SHAPES, 'arch']);
    expect(buddyFor('flower', 0)).toBe('flower');
    expect(buddyFor('blob', 2)).toBe('triangle');
  });

  it('migrateKid writes only what is missing, and nothing the second time', () => {
    expect(migrateKid({ color: '#FF8F70' }, 0)).toEqual({ color: '#E4502F', buddy: 'arch' });
    expect(migrateKid({ color: '#3FD0C9' }, 1)).toEqual({ color: '#0E8F8A', buddy: 'squircle' });
    expect(migrateKid({ color: '#A78BFA', buddy: 'flower' }, 2)).toEqual({ color: '#7650C4' });
    expect(migrateKid({ color: '#0E8F8A' }, 3)).toEqual({ buddy: 'flower' });
    expect(migrateKid({ color: '#E4502F', buddy: 'arch' }, 0)).toBeNull();
    // Idempotent: applying the changes leaves nothing to do.
    const kid = { color: '#FFD166' };
    expect(migrateKid({ ...kid, ...migrateKid(kid, 2) }, 2)).toBeNull();
  });

  it('kidShade works for any colour', () => {
    expect(kidShade('#FF8F70').name).toBe('tomato');
    expect(kidShade('nope', 2).name).toBe('grape');
  });
});

// WCAG 2 contrast.
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const f = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

describe('text contrast', () => {
  const C = COLORS;
  it('every body text pair is at least 4.5:1', () => {
    const pairs: [string, string][] = [
      [C.ink, C.paper],
      [C.ink, C.card],
      [C.muted, C.paper],
      [C.muted, C.card],
      [C.muted, C.track],
      [C.ink, C.sand],
      [C.card, C.ink],
      [C.sun, C.ink],
      [C.ink, C.sun],
      [C.ink, C.sunLight],
      [C.card, C.leaf],
      [C.white, C.leaf],
      [C.card, C.leafDeep],
      ...KID_SHADES.map((s): [string, string] => [s.text, s.tint]),
      ...KID_SHADES.map((s): [string, string] => [s.text, C.card]),
    ];
    for (const [fg, bg] of pairs)
      expect(contrast(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });

  it('text on a kid colour: 4.5:1 for Grape and Honey; Tomato and Lagoon only for large text (3:1)', () => {
    for (const s of KID_SHADES) {
      const c = contrast(s.onBase, s.base);
      if (s.name === 'tomato' || s.name === 'lagoon') expect(c).toBeGreaterThanOrEqual(3);
      else expect(c, s.name).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('markSvg', () => {
  it('draws the mark in each variant', () => {
    expect(markSvg('paper')).toContain('fill="#FFB627"');
    expect(markSvg('ink')).toContain('fill="#FFFAF0"');
    expect(markSvg('sun', '#FFB627', 512)).toContain('width="512"');
  });
});
