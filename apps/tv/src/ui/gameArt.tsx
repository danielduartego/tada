/**
 * Team Quest drawings (TASK-014): the eight shapes, six things to count and the size
 * bar, as flat SVGs in the tada icon style (filled, a thin Ink edge so yellow reads on the
 * cream cards). Colours come from the --g-* tokens in tokens.css.
 */
import type { CSSProperties } from 'react';
import type { GameItem } from '@tada/shared';

const fill = (colour: string) => `var(--g-${colour})`;
const EDGE = { stroke: 'var(--ink)', strokeWidth: 3, strokeLinejoin: 'round' as const };

const STAR =
  'M50 6l12.6 27.4 29.9 3.4-22.3 20.3 6.2 29.5L50 71.6 23.6 86.6l6.2-29.5L7.5 36.8l29.9-3.4z';
const HEART =
  'M50 88C22 68 6 52 6 33 6 19 17 9 30 9c9 0 16 5 20 12 4-7 11-12 20-12 13 0 24 10 24 24 0 19-16 35-44 55z';

function Body({ item }: { item: GameItem }) {
  const c = fill(item.colour);
  switch (item.shape) {
    case 'circle':
      return <circle cx="50" cy="50" r="42" fill={c} {...EDGE} />;
    case 'square':
      return <rect x="10" y="10" width="80" height="80" rx="10" fill={c} {...EDGE} />;
    case 'triangle':
      return <path d="M50 8L94 88H6z" fill={c} {...EDGE} />;
    case 'star':
      return <path d={STAR} fill={c} {...EDGE} />;
    case 'heart':
      return <path d={HEART} fill={c} {...EDGE} />;
    case 'rectangle':
      return <rect x="4" y="24" width="92" height="52" rx="8" fill={c} {...EDGE} />;
    case 'oval':
      return <ellipse cx="50" cy="50" rx="45" ry="30" fill={c} {...EDGE} />;
    case 'diamond':
      return <path d="M50 4L90 50 50 96 10 50z" fill={c} {...EDGE} />;
    case 'bar':
      return null; // drawn by GameThing at its own length
    case 'apple':
      return (
        <>
          <path
            d="M50 30c-6-5-14-7-22-4C14 31 9 47 15 63c5 14 15 27 26 27 4 0 6-2 9-2s5 2 9 2c11 0 21-13 26-27 6-16 1-32-13-37-8-3-16-1-22 4z"
            fill={c}
            {...EDGE}
          />
          <path
            d="M50 30c0-9 3-16 9-21"
            fill="none"
            stroke="var(--ink)"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path d="M57 18c6-6 15-7 22-3-5 7-14 9-22 3z" fill="var(--g-green)" {...EDGE} />
        </>
      );
    case 'ball':
      return (
        <>
          <circle cx="50" cy="50" r="42" fill={c} {...EDGE} />
          <path
            d="M14 36c22 10 50 10 72 0M14 64c22-10 50-10 72 0"
            fill="none"
            stroke="var(--card)"
            strokeWidth="6"
          />
        </>
      );
    case 'fish':
      return (
        <>
          <path d="M70 50L96 28v44z" fill={c} {...EDGE} />
          <ellipse cx="44" cy="50" rx="38" ry="26" fill={c} {...EDGE} />
          <circle cx="26" cy="45" r="5" fill="var(--ink)" />
        </>
      );
    case 'leaf':
      return (
        <>
          <path d="M14 86C10 46 36 12 88 10c2 52-30 80-74 76z" fill={c} {...EDGE} />
          <path
            d="M18 82C36 62 54 44 76 24"
            fill="none"
            stroke="var(--g-leaf-vein)"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </>
      );
  }
}

/** One item. `size` is the box; `item.scale` shrinks it inside (sizes questions). */
export function GameThing({
  item,
  size,
  style,
}: {
  item: GameItem;
  size: number;
  style?: CSSProperties;
}) {
  const s = item.scale ?? 1;
  if (item.shape === 'bar') {
    // Bars keep their height; the scale is their length.
    const w = Math.round(size * 1.6 * s);
    const h = Math.round(size * 0.32);
    return (
      <svg
        className="g-thing"
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        data-shape="bar"
        data-colour={item.colour}
        data-scale={s}
        aria-hidden
        style={style}
      >
        <rect
          x="2"
          y="2"
          width={w - 4}
          height={h - 4}
          rx={(h - 4) / 2}
          fill={fill(item.colour)}
          {...EDGE}
        />
      </svg>
    );
  }
  return (
    <svg
      className="g-thing"
      width={size * s}
      height={size * s}
      viewBox="0 0 100 100"
      data-shape={item.shape}
      data-colour={item.colour}
      data-scale={s}
      aria-hidden
      style={style}
    >
      <Body item={item} />
    </svg>
  );
}

/** Dice spots for 1 to 5, in a 3 × 3 grid (row, column). */
const DICE: Record<number, readonly (readonly [number, number])[]> = {
  1: [[1, 1]],
  2: [
    [0, 0],
    [2, 2],
  ],
  3: [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  4: [
    [0, 0],
    [0, 2],
    [2, 0],
    [2, 2],
  ],
  5: [
    [0, 0],
    [0, 2],
    [1, 1],
    [2, 0],
    [2, 2],
  ],
};

/**
 * A group of `count` items: dice spots up to 5 (`dice`), otherwise rows of `rowsOf`
 * (five by default), so a number is read the same way every time.
 */
export function GameGroup({
  item,
  count,
  size,
  dice = false,
  rowsOf = 5,
}: {
  item: GameItem;
  count: number;
  size: number;
  dice?: boolean;
  rowsOf?: number;
}) {
  if (dice && count >= 1 && count <= 5) {
    return (
      <span
        className="g-dice"
        style={{ '--cell': `${size}px` } as CSSProperties}
        data-count={count}
      >
        {DICE[count]!.map(([r, c], i) => (
          <span key={i} style={{ gridRow: r + 1, gridColumn: c + 1 }}>
            <GameThing item={item} size={size} />
          </span>
        ))}
      </span>
    );
  }
  const rows: number[] = [];
  for (let left = count; left > 0; left -= rowsOf) rows.push(Math.min(rowsOf, left));
  return (
    <span className="g-rows" data-count={count}>
      {rows.map((n, r) => (
        <span key={r} className="g-row">
          {Array.from({ length: n }, (_, i) => (
            <GameThing key={i} item={item} size={size} />
          ))}
        </span>
      ))}
    </span>
  );
}
