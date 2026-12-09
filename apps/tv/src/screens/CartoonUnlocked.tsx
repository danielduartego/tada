import { useEffect, useState } from 'react';
import type { Leave } from '@tada/shared';
import { choiceFocus, watchEntry, type GameEntry } from '../lib/game';
import { Focusable } from '../nav/Focusable';
import { focusDefault } from '../nav/useSpatialNav';
import { Buddy } from '../ui/brand';
import { Icon } from '../ui/Icon';
import { FullScreen } from '../ui/parts';
import type { KidView } from './Home';

interface Props {
  kids: KidView[];
  minutes: number;
  leave: Leave | null;
  /** The family has videos to play. */
  hasVideos: boolean;
  onWatch: () => void;
  /** Team Quest's Play (shown when entry.show; "More tomorrow!" once the rounds are used). */
  entry: GameEntry;
  onPlay: () => void;
}

/** Tilts that alternate, so two buddies lean towards each other. */
const TILT = [-6, 6, -4, 4];

/**
 * Ta-da, cartoons unlocked (TaDaReveal.dc.html): opens by itself once when the unlock rule
 * is met, and again whenever the game or the player ends (afterChoice), so the kids can
 * pick the other one. Watch and Play side by side, Watch focused (TASK-018); each reads
 * "See you tomorrow" / "More tomorrow!" once it's used up today. Back returns home.
 */
export function CartoonUnlocked({
  kids,
  minutes,
  leave,
  hasVideos,
  onWatch,
  entry,
  onPlay,
}: Props) {
  const watch = watchEntry(minutes);
  const focus = choiceFocus(watch, entry);
  const [notice, setNotice] = useState(false);
  useEffect(() => focusDefault(), []);
  const size = kids.length > 2 ? 170 : 230;

  return (
    <FullScreen label="Ta-da! Cartoons unlocked" tone="sun">
      <div className="reveal">
        <div className="reveal-buddies">
          {kids.slice(0, 4).map((k, i) => (
            <Buddy
              key={k.id}
              shape={k.buddy}
              color={k.color}
              index={i}
              face="joy"
              size={size}
              tilt={TILT[i]}
            />
          ))}
        </div>
        <div className="reveal-words">
          <h1 className="reveal-title">Ta-da!</h1>
          <p className="reveal-sub">
            {kids.length === 1 ? `${kids[0]!.name} is ready.` : 'Everyone is ready.'}
          </p>
        </div>
        <div className="reveal-actions">
          <Focusable
            className={watch.canWatch ? 'pill-btn ink' : 'pill-btn card'}
            isDefault={focus === 'watch'}
            data-watch=""
            onClick={watch.canWatch ? () => (hasVideos ? onWatch() : setNotice(true)) : undefined}
          >
            {watch.canWatch && <Icon name="play" size={54} />}
            {watch.label}
          </Focusable>
          {entry.show && (
            <Focusable
              className="pill-btn card"
              isDefault={focus === 'play'}
              data-play=""
              onClick={entry.canPlay ? onPlay : undefined}
            >
              {entry.canPlay && <Icon name="rocket" size={58} />}
              {entry.label}
            </Focusable>
          )}
        </div>
        <div className="reveal-info">
          {notice ? (
            <span className="info-pill">Add cartoons in the tada app on your phone</span>
          ) : (
            <>
              {watch.canWatch && (
                <span className="info-pill">
                  <Icon name="tv" size={32} />
                  {minutes} min of cartoons
                </span>
              )}
              {leave && (
                <span className="info-pill">
                  <Icon name="door" size={32} />
                  Leave at {leave.label}
                  {leave.destination ? ` for ${leave.destination}` : ''}
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </FullScreen>
  );
}
