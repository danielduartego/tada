import { describe, expect, it } from 'vitest';
import { nearest, type Direction, type Rect } from './spatial';
import { innermost, ownsKeys } from './useSpatialNav';

describe('who owns the keys (TASK-018: Parent mode over a game)', () => {
  const game = { name: 'Team Quest' };
  const player = { name: 'Player' };
  const menu = { name: 'Parent mode' };
  const stop = { name: 'Stop playing?' };

  it('a full screen keeps its keys while nothing is open above it', () => {
    expect(ownsKeys(game, [game])).toBe(true);
    expect(ownsKeys(player, [player])).toBe(true);
  });

  it('Parent mode (or a dialog) above a screen takes Up/Down/Left/Right from it', () => {
    expect(ownsKeys(game, [game, menu])).toBe(false);
    expect(ownsKeys(player, [player, menu])).toBe(false);
    expect(ownsKeys(game, [game, stop])).toBe(false);
    expect(innermost([game, menu])).toBe(menu);
    expect(innermost([])).toBeNull();
    expect(ownsKeys(null, [])).toBe(false);
  });
});

/** Parent mode's main view at 1920×1080 (styles.css: 2 columns, 92px rows, 22px gaps). */
function menuRects(items: number): Rect[] {
  const rects: Rect[] = [];
  const left = [474, 959];
  for (let i = 0; i < items; i++) {
    const top = 240 + Math.floor(i / 2) * 114;
    const l = left[i % 2]!;
    rects.push({ left: l, top, right: l + 485, bottom: top + 92 });
  }
  // Close, full width under the grid.
  const top = 240 + Math.ceil(items / 2) * 114;
  rects.push({ left: 474, top, right: 1444, bottom: top + 92 });
  return rects;
}

describe('Parent mode with the remote', () => {
  it('reaches every item from the first one with the D-pad', () => {
    for (const items of [6, 7]) {
      const rects = menuRects(items);
      const seen = new Set([0]);
      const queue = [0];
      while (queue.length) {
        const at = queue.shift()!;
        for (const dir of ['up', 'down', 'left', 'right'] as Direction[]) {
          const others = rects.map((r, i) => ({ r, i })).filter((x) => x.i !== at);
          const n = nearest(
            rects[at]!,
            others.map((x) => x.r),
            dir,
          );
          const to = others[n]?.i;
          if (to !== undefined && !seen.has(to)) {
            seen.add(to);
            queue.push(to);
          }
        }
      }
      expect(seen.size).toBe(rects.length);
    }
  });

  it('Down walks a column and ends on Close', () => {
    const rects = menuRects(7);
    let at = 1; // Reset today, right column
    const path = [at];
    for (;;) {
      const others = rects.map((r, i) => ({ r, i })).filter((x) => x.i !== at);
      const n = nearest(
        rects[at]!,
        others.map((x) => x.r),
        'down',
      );
      if (n < 0 || others[n] === undefined) break;
      at = others[n]!.i;
      path.push(at);
    }
    expect(path).toEqual([1, 3, 5, 7]);
  });
});
