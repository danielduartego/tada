import { useEffect, useState } from 'react';
import { type CartoonOverride, type Day, type Task } from '@tada/shared';
import { resetToday, setCartoonOverride, undoTask } from '../lib/day';
import { appNow } from '../lib/clock';
import { timeZoneLine } from '../lib/home';
import type { WithId } from '../lib/live';
import { setSoundOn, soundOn } from '../lib/sound';
import { Focusable } from '../nav/Focusable';
import { focusDefault, restoreFocus } from '../nav/useSpatialNav';
import type { FullScreenKind, KidView } from './Home';

/**
 * Registers Parent mode's Back handler with App: it returns true if it went up a level
 * (App then keeps the menu open). null unregisters.
 */
export type RegisterMenuBack = (handler: (() => boolean) | null) => void;

type View =
  | { kind: 'main' }
  | { kind: 'undoKid' }
  | { kind: 'undoTask'; kidId: string }
  | { kind: 'reset' }
  | { kind: 'preview' };

interface Props {
  familyId: string;
  today: string;
  familyTimeZone: string;
  kids: KidView[];
  tasks: WithId<Task>[];
  day: Day | null;
  registerBack: RegisterMenuBack;
  onPreview: (screen: FullScreenKind) => void;
  /** Team Quest now, ignoring the lock and the daily cap (undefined while it's off). */
  onPlayNow?: () => void;
  onUnpair: () => Promise<void>;
  onClose: () => void;
}

const OVERRIDE_NEXT: Record<'auto' | CartoonOverride, CartoonOverride | null> = {
  auto: 'unlocked',
  unlocked: 'locked',
  locked: null,
};
const OVERRIDE_LABEL = { auto: 'Automatic', unlocked: 'Unlocked', locked: 'Locked' };

/** Parent mode (hold OK for 2 s): undo, reset today, cartoon override, sound, previews, unpair. */
export function ParentMenu(p: Props) {
  const [view, setView] = useState<View>({ kind: 'main' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sound, setSound] = useState(soundOn());
  // What had the focus when the menu opened (read while rendering, before the menu takes it).
  const [before] = useState(() =>
    typeof document === 'undefined' ? null : document.activeElement,
  );

  // Closing goes back to where the remote was (the tile, Watch, a game card).
  useEffect(() => () => restoreFocus(before), [before]);
  // Each view opens on its default item.
  useEffect(() => focusDefault(), [view]);
  // Back goes up a level before closing the menu.
  const { registerBack } = p;
  useEffect(() => {
    registerBack(() => {
      if (view.kind === 'main') return false;
      setView(view.kind === 'undoTask' ? { kind: 'undoKid' } : { kind: 'main' });
      return true;
    });
    return () => registerBack(null);
  }, [view, registerBack]);

  const doneOf = (kidId: string) => p.day?.kids?.[kidId]?.completed ?? {};
  const override = p.day?.cartoonOverride ?? 'auto';

  const unpair = () => {
    setBusy(true);
    setError(null);
    p.onUnpair().catch(() => {
      setBusy(false);
      setError("Couldn't unpair. Check the internet connection and try again.");
    });
  };

  let body;
  if (view.kind === 'undoKid') {
    body = (
      <>
        <h2>Undo a task: who?</h2>
        {p.kids.map((k) => {
          const n = p.tasks.filter((t) => t.id in doneOf(k.id)).length;
          const first = p.kids.find((x) => p.tasks.some((t) => t.id in doneOf(x.id)));
          return (
            <Focusable
              key={k.id}
              className="menu-item"
              isDefault={first?.id === k.id}
              disabled={n === 0}
              onClick={() => setView({ kind: 'undoTask', kidId: k.id })}
            >
              {k.name} ({n} done)
            </Focusable>
          );
        })}
        <Focusable
          className="menu-item"
          isDefault={!p.day}
          onClick={() => setView({ kind: 'main' })}
        >
          ‹ Back
        </Focusable>
      </>
    );
  } else if (view.kind === 'undoTask') {
    const kid = p.kids.find((k) => k.id === view.kidId);
    const done = p.tasks.filter((t) => t.id in doneOf(view.kidId));
    body = (
      <>
        <h2>Undo for {kid?.name ?? 'kid'}</h2>
        {done.length === 0 && <p className="muted menu-note">Nothing done yet.</p>}
        {done.map((t, i) => (
          <Focusable
            key={t.id}
            className="menu-item"
            isDefault={i === 0}
            onClick={() => undoTask(p.familyId, p.today, view.kidId, t.id)}
          >
            Undo: {t.label}
          </Focusable>
        ))}
        <Focusable
          className="menu-item"
          isDefault={done.length === 0}
          onClick={() => setView({ kind: 'undoKid' })}
        >
          ‹ Back
        </Focusable>
      </>
    );
  } else if (view.kind === 'reset') {
    body = (
      <>
        <h2>Reset today?</h2>
        <p className="muted menu-note">
          Clears every check mark, the cartoon setting and today's Team Quest rounds.
        </p>
        <Focusable
          className="menu-item danger"
          onClick={() => {
            resetToday(p.familyId, p.today);
            p.onClose();
          }}
        >
          Yes, reset today
        </Focusable>
        <Focusable className="menu-item" isDefault onClick={() => setView({ kind: 'main' })}>
          No, keep it
        </Focusable>
      </>
    );
  } else if (view.kind === 'preview') {
    body = (
      <>
        <h2>Preview</h2>
        <Focusable className="menu-item" isDefault onClick={() => p.onPreview('cartoon')}>
          Cartoon time
        </Focusable>
        <Focusable className="menu-item" onClick={() => p.onPreview('timeToGo')}>
          Time to go
        </Focusable>
        <Focusable className="menu-item" onClick={() => setView({ kind: 'main' })}>
          ‹ Back
        </Focusable>
      </>
    );
  } else {
    body = (
      <>
        <h2>Parent mode</h2>
        <div className="menu-grid">
          <Focusable className="menu-item" isDefault onClick={() => setView({ kind: 'undoKid' })}>
            Undo a task
          </Focusable>
          <Focusable className="menu-item" onClick={() => setView({ kind: 'reset' })}>
            Reset today
          </Focusable>
          <Focusable
            className="menu-item"
            onClick={() => setCartoonOverride(p.familyId, p.today, OVERRIDE_NEXT[override])}
          >
            Cartoons: {OVERRIDE_LABEL[override]}
          </Focusable>
          <Focusable
            className="menu-item with-note"
            data-sound=""
            aria-pressed={sound}
            onClick={() => {
              const on = !sound;
              setSound(on);
              void setSoundOn(on);
            }}
          >
            Sound: {sound ? 'On' : 'Off'}
            <span className="item-note">Game voice always on</span>
          </Focusable>
          <Focusable className="menu-item" onClick={() => setView({ kind: 'preview' })}>
            Preview ›
          </Focusable>
          {p.onPlayNow && (
            <Focusable className="menu-item" onClick={p.onPlayNow}>
              Play Team Quest now
            </Focusable>
          )}
          <Focusable className="menu-item" onClick={unpair} disabled={busy}>
            {busy ? 'Unpairing…' : 'Unpair this TV'}
          </Focusable>
        </div>
        <Focusable className="menu-item" onClick={p.onClose}>
          Close
        </Focusable>
        <p className="tz-line">{timeZoneLine(p.familyTimeZone, appNow())}</p>
        {error && <p className="problem">{error}</p>}
      </>
    );
  }

  return (
    <div className="overlay" data-focus-scope="" role="dialog" aria-label="Parent mode">
      <div className="menu">{body}</div>
    </div>
  );
}
