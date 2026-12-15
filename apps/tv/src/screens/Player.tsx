import { useEffect, useRef, useState } from 'react';
import type { Video } from '@tada/shared';
import { appNow } from '../lib/clock';
import { markPlayed, markVideoBroken, saveMinutesWatched } from '../lib/day';
import type { WithId } from '../lib/live';
import { PlayerSession, type SessionPhase } from '../lib/playerSession';
import { markTvSlow, markTvSmooth } from '../lib/slowTv';
import { getPref, setPref } from '../lib/prefs';
import { chime } from '../lib/sound';
import { todaysOrder } from '../lib/todayMix';
import { badgeMinutes, watchedKey } from '../lib/watch';
import { createPlayer } from '../lib/youtube';
import { Focusable } from '../nav/Focusable';
import { focusDefault, screenOwnsKeys } from '../nav/useSpatialNav';
import { Icon } from '../ui/Icon';
import { Buddy } from '../ui/brand';
import { FullScreen } from '../ui/parts';
import type { RegisterScreenBack } from './TeamQuest';
import type { KidView } from './Home';

interface Props {
  familyId: string;
  /** This TV, for the slow-TV tip in the admin (TASK-027). */
  deviceId: string;
  today: string;
  videos: WithId<Video>[];
  /** Today's allowance (settings.cartoonMinutes). */
  limitMinutes: number;
  /** Today's leave time (epoch ms), or null: the badge shows whichever comes first. */
  leaveAt: number | null;
  /** days/{today}.minutesWatched from the server. */
  savedMinutes: number | undefined;
  /** days/{today}.playlist from the live snapshot (used offline). */
  playlist: string[] | undefined;
  /** days/{today}.played from the live snapshot: Watch goes on after these. */
  played: string[] | undefined;
  /** The kids, for the sleepy buddies on "See you tomorrow!". */
  kids: KidView[];
  /** Back (and OK on "See you tomorrow!") leaves through this: to the Watch or Play choice. */
  registerBack: RegisterScreenBack;
  onExit: () => void;
}

/**
 * Full-screen cartoon player (TASK-006). The session itself (one YouTube player from open
 * to close, minutes, played, stall recovery, skipping broken videos) is the plain class in
 * lib/playerSession.ts (TASK-026): this component creates it once per open and only passes
 * it new props, so nothing here can recreate the iframe.
 * OK pauses or plays, Left/Right change video, Back (App) goes to the choice with the time
 * kept. Time to go replaces this screen, which saves on unmount.
 */
export function Player({
  familyId,
  deviceId,
  today,
  videos,
  limitMinutes,
  leaveAt,
  savedMinutes,
  playlist,
  played,
  kids,
  registerBack,
  onExit,
}: Props) {
  const [phase, setPhase] = useState<SessionPhase>('starting');
  /** Whole minutes left (the badge): the state changes once a minute, not every tick. */
  const [left, setLeft] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [warn, setWarn] = useState(false);
  /** The player's focus scope: Left/Right yield to Parent mode opened above it. */
  const scopeEl = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const session = useRef<PlayerSession | null>(null);

  // Live props for the session; read once on open for the saved minutes and playlist.
  const props = { videos, limitMinutes, savedMinutes, leaveAt };
  const propsRef = useRef(props);
  useEffect(() => {
    propsRef.current = props;
    session.current?.update(props);
  });
  const dayAtOpen = useRef({ playlist, played });

  useEffect(() => {
    const key = watchedKey(familyId, today);
    const s = new PlayerSession(
      propsRef.current,
      {
        createPlayer,
        now: appNow,
        readLocalMs: async () => {
          const n = Number(await getPref(key));
          return Number.isFinite(n) ? n : null;
        },
        writeLocalMs: (ms) => void setPref(key, String(ms)),
        todaysOrder: (ids) => todaysOrder(familyId, today, ids, dayAtOpen.current),
        saveMinutes: (m) => saveMinutesWatched(familyId, today, m),
        markPlayed: (id) => markPlayed(familyId, today, id),
        markBroken: (id, code) => markVideoBroken(familyId, id, code),
        chime,
        reportSlow: () => markTvSlow(deviceId),
        reportSmooth: () => void markTvSmooth(deviceId, today),
        visible: () => !document.hidden,
        log: (event, detail) =>
          console.info('TaDa player:', event, detail ? JSON.stringify(detail) : ''),
      },
      {
        phase: setPhase,
        left: (ms) => setLeft(badgeMinutes(ms)),
        paused: setPaused,
        warn: setWarn,
        video: (id) => {
          if (frame.current) frame.current.dataset.video = id;
        },
      },
    );
    session.current = s;
    if (frame.current)
      s.start(frame.current, () => document.createElement('div')).catch((e) => {
        console.warn('TaDa player: could not start', e);
        setPhase('broken');
      });

    // Remote: OK on the screen-sized button (below) toggles; Left/Right change video.
    // Window capture runs before the spatial nav's document listener.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (!screenOwnsKeys(scopeEl.current)) return; // Parent mode is open above
      e.preventDefault();
      e.stopPropagation();
      s.move(e.key === 'ArrowRight' ? 1 : -1);
    };
    const onVisibility = () => s.visibility();
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      document.removeEventListener('visibilitychange', onVisibility);
      s.dispose();
      session.current = null;
    };
  }, [familyId, deviceId, today]);

  useEffect(() => focusDefault(), [phase]);

  // Back ends on the Watch or Play choice too, not home (TASK-018); unmounting saves.
  useEffect(() => {
    registerBack(() => {
      onExit();
      return true;
    });
    return () => registerBack(null);
  }, [registerBack, onExit]);

  if (phase === 'done') {
    return (
      <FullScreen label="See you tomorrow" tone="ink">
        <Focusable
          className="fs-hit bye-screen"
          isDefault
          onClick={onExit}
          aria-label="Back to home"
        >
          <span className="bye-buddies" aria-hidden>
            {kids.slice(0, 4).map((k, i) => (
              <Buddy
                key={k.id}
                shape={k.buddy}
                color={k.color}
                index={i}
                face="sleepy"
                size={170}
              />
            ))}
          </span>
          <span className="bye-title">See you tomorrow!</span>
          <span className="bye-sub">That's all the cartoons for today.</span>
          <span className="bye-hint">Press OK to go back</span>
        </Focusable>
      </FullScreen>
    );
  }

  return (
    <div
      ref={scopeEl}
      className="fullscreen player"
      data-focus-scope=""
      role="dialog"
      aria-label="Cartoons"
    >
      <div className="player-frame" ref={frame} aria-hidden />
      <Focusable
        className="fs-hit player-hit"
        isDefault
        onClick={() => session.current?.toggle()}
        aria-label={paused ? 'Play' : 'Pause'}
      >
        {phase === 'broken' && (
          <span className="player-msg">
            These cartoons can't play on the TV. Try other links in the admin.
          </span>
        )}
        {paused && phase === 'playing' && (
          <span className="player-paused">
            <Icon name="play" size={96} />
            Paused
          </span>
        )}
      </Focusable>
      {left !== null && (
        <span className={warn ? 'player-badge warn' : 'player-badge'} aria-live="polite">
          <Icon name="clock" size={34} />
          {warn ? '2 minutes left' : `${left} min left`}
        </span>
      )}
    </div>
  );
}
