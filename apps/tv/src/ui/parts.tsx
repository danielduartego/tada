/** Reusable pieces of the tada TV (docs/design/rebrand). */
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import type { KidShade } from '@tada/shared';
import { kidVars } from './kidVars';
import { Focusable } from '../nav/Focusable';
import { Icon } from './Icon';

/** How long the done sparkle runs (CSS animation in styles.css). */
export const SPARKLE_MS = 550;

/**
 * Two states (TASK-018): to do (the plain card) or done (kid tint + check). The focused
 * to-do tile is filled in the kid's colour and lifted, with the Ink ring (styles.css);
 * focus opens on each screen's next undone task, so that's the tile that looks "next".
 */
export type TileState = 'done' | 'todo';

/** A task tile (Main.dc.html). Turning done on screen plays a short sparkle. */
export function TaskTile({
  label,
  icon,
  state,
  shade,
  tile,
  isDefault,
  onClick,
  onFocus,
}: {
  label: string;
  icon: string;
  state: TileState;
  shade: KidShade;
  /** "kidId/taskId", for moving focus to the next task. */
  tile?: string;
  isDefault?: boolean;
  onClick?: () => void;
  onFocus?: () => void;
}) {
  const done = state === 'done';
  const was = useRef(done);
  const [sparkle, setSparkle] = useState(false);
  useEffect(() => {
    const turnedDone = done && !was.current;
    was.current = done;
    if (!turnedDone) return;
    setSparkle(true);
    const t = setTimeout(() => setSparkle(false), SPARKLE_MS);
    return () => clearTimeout(t);
  }, [done]);

  return (
    <Focusable
      className={['task', state, sparkle && 'sparkle'].filter(Boolean).join(' ')}
      style={kidVars(shade)}
      data-tile={tile}
      isDefault={isDefault}
      onClick={onClick}
      onFocus={onFocus}
      aria-label={done ? `${label}, done` : label}
    >
      <Icon name={icon} size={80} stroke={1.9} />
      <span className="task-label">{label}</span>
      {done && (
        <span className="badge" aria-hidden>
          <Icon name="check" size={34} stroke={3} />
        </span>
      )}
      {sparkle && (
        <span className="sparkles" aria-hidden>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Icon key={i} name="star" size={30} className={`spark s${i}`} />
          ))}
        </span>
      )}
    </Focusable>
  );
}

/** A full screen over home (a focus scope). `tone` picks the background. */
export function FullScreen({
  label,
  tone = 'paper',
  scopeRef,
  children,
}: {
  label: string;
  tone?: 'paper' | 'sun' | 'leaf' | 'ink';
  /** The scope element, for a screen whose own key listener must yield to Parent mode. */
  scopeRef?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <div
      ref={scopeRef}
      className={`fullscreen ${tone}`}
      data-focus-scope=""
      role="dialog"
      aria-label={label}
    >
      {children}
    </div>
  );
}
