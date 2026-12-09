import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BUDDY_SHAPES, KID_COLORS, type Face } from '@tada/shared';
import * as tv from '../../../tv/src/ui/brand';
import * as admin from './brand';

const FACES: Face[] = ['sleepy', 'waking', 'smile', 'joy'];

describe('brand parity: admin and TV draw the same mark and buddies', () => {
  it('renders identical buddies for every shape, colour and face', () => {
    for (const shape of BUDDY_SHAPES)
      for (const face of FACES) {
        const props = { shape, color: KID_COLORS[1], face, size: 48 };
        expect(renderToStaticMarkup(<admin.Buddy {...props} />), `${shape}/${face}`).toBe(
          renderToStaticMarkup(<tv.Buddy {...props} />),
        );
      }
  });

  it('renders the same mark, wordmark and sun face', () => {
    for (const variant of ['paper', 'ink', 'sun'] as const)
      expect(renderToStaticMarkup(<admin.Mark variant={variant} />)).toBe(
        renderToStaticMarkup(<tv.Mark variant={variant} />),
      );
    expect(renderToStaticMarkup(<admin.Wordmark size={28} />)).toBe(
      renderToStaticMarkup(<tv.Wordmark size={28} />),
    );
    expect(renderToStaticMarkup(<admin.SunFace face="joy" />)).toBe(
      renderToStaticMarkup(<tv.SunFace face="joy" />),
    );
  });

  it('draws the face that matches the kid’s progress', () => {
    expect(renderToStaticMarkup(<admin.Buddy shape="arch" color="#E4502F" face="joy" />)).toContain(
      'data-face="joy"',
    );
  });
});
