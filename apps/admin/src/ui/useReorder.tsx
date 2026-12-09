import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { dropIndex } from '../lib/ordering';
import { Grip } from './parts';

interface Drag {
  from: number;
  to: number;
  dy: number;
  startY: number;
  mids: number[];
  pitch: number;
}

/**
 * Reorder by dragging a row's handle (pointer) or with the arrow keys on it. `onMove`
 * gets the old and new positions once, on drop.
 */
export function useReorder(count: number, onMove: (from: number, to: number) => void) {
  const rows = useRef<(HTMLElement | null)[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);

  const rowProps = (i: number) => {
    let style: CSSProperties | undefined;
    if (drag) {
      if (i === drag.from) style = { transform: `translateY(${drag.dy}px)` };
      else if (drag.from < i && i <= drag.to)
        style = { transform: `translateY(${-drag.pitch}px)`, transition: 'transform 0.15s' };
      else if (drag.to <= i && i < drag.from)
        style = { transform: `translateY(${drag.pitch}px)`, transition: 'transform 0.15s' };
      else style = { transition: 'transform 0.15s' };
    }
    return {
      ref: (el: HTMLElement | null) => {
        rows.current[i] = el;
      },
      style,
      dragging: drag?.from === i,
    };
  };

  const handleProps = (i: number, label: string) => ({
    type: 'button' as const,
    className: 'handle',
    'aria-label': `Drag to reorder ${label}. Arrow keys move it.`,
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const rects = rows.current.slice(0, count).map((el) => el?.getBoundingClientRect());
      const mids = rects.map((r) => (r ? r.top + r.height / 2 : 0));
      const pitch = mids.length > 1 ? (mids[mids.length - 1]! - mids[0]!) / (mids.length - 1) : 0;
      setDrag({ from: i, to: i, dy: 0, startY: e.clientY, mids, pitch });
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      if (!drag || drag.from !== i) return;
      const dy = e.clientY - drag.startY;
      setDrag({ ...drag, dy, to: dropIndex(drag.mids, i, drag.mids[i]! + dy) });
    },
    onPointerUp: () => {
      if (drag && drag.from === i && drag.to !== i) onMove(i, drag.to);
      setDrag(null);
    },
    onPointerCancel: () => setDrag(null),
    onKeyDown: (e: KeyboardEvent) => {
      const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : null;
      if (to === null) return;
      e.preventDefault();
      if (to >= 0 && to < count) onMove(i, to);
    },
    children: <Grip />,
  });

  return { rowProps, handleProps };
}
