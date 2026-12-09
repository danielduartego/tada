import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ICON_NAMES, TASK_ICONS } from '@tada/shared';
import { Icon as TvIcon } from '../../../tv/src/ui/Icon';
import { Icon } from './Icon';

describe('icon parity: admin and TV draw the same set', () => {
  it('renders identical SVG for every icon and task key', () => {
    for (const name of [...ICON_NAMES, ...TASK_ICONS, 'unknown-key']) {
      const admin = renderToStaticMarkup(<Icon name={name} size={40} />);
      const tv = renderToStaticMarkup(<TvIcon name={name} size={40} />);
      expect(admin, name).toBe(tv);
    }
  });
});
