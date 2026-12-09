import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TASK_ICONS } from '@tada/shared';
import { Icon } from './Icon';
import { iconKey } from '@tada/shared';

describe('Icon', () => {
  it('draws every task icon key from @tada/shared', () => {
    for (const k of TASK_ICONS) expect(iconKey(k)).toBe(k);
  });

  it('falls back to star for unknown or missing keys', () => {
    expect(iconKey('toilet')).toBe('star');
    expect(iconKey('')).toBe('star');
    expect(iconKey(undefined)).toBe('star');
    expect(renderToStaticMarkup(<Icon name="nope" />)).toContain('data-icon="star"');
  });

  it('maps the design aliases', () => {
    expect(iconKey('dance')).toBe('music');
    expect(iconKey('library')).toBe('book');
  });

  it('strokes outline icons and fills star and play', () => {
    const teeth = renderToStaticMarkup(<Icon name="teeth" size={68} />);
    expect(teeth).toContain('stroke="currentColor"');
    expect(teeth).toContain('fill="none"');
    expect(teeth).toContain('width="68"');
    expect(teeth).toContain('aria-hidden="true"');
    expect(renderToStaticMarkup(<Icon name="play" />)).toContain('fill="currentColor"');
  });
});
