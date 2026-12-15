import { describe, expect, it } from 'vitest';
import { watchedLately } from './watched';

const TODAY = '2026-12-15';
const VIDEOS = [
  { id: 'v1', title: 'Counting song' },
  { id: 'v2', title: 'The red train' },
];

describe('watchedLately (TASK-045)', () => {
  it('lists each day, latest first, with titles in the order they played', () => {
    expect(
      watchedLately(
        [
          { id: '2026-12-13', played: ['v1'] },
          { id: '2026-12-14', played: ['v2'] },
          { id: TODAY, played: ['v2', 'v1'] },
        ],
        VIDEOS,
        TODAY,
      ),
    ).toEqual([
      { day: TODAY, label: 'Today', titles: ['The red train', 'Counting song'] },
      { day: '2026-12-14', label: 'Yesterday', titles: ['The red train'] },
      { day: '2026-12-13', label: 'Sunday, Dec 13', titles: ['Counting song'] },
    ]);
  });

  it('leaves out days with no cartoons and names videos removed since', () => {
    expect(
      watchedLately([{ id: '2026-12-14' }, { id: TODAY, played: ['gone', 'v1'] }], VIDEOS, TODAY),
    ).toEqual([{ day: TODAY, label: 'Today', titles: ['Removed video', 'Counting song'] }]);
  });
});
