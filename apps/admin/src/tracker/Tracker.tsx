import { useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  boardColumns,
  filterTasks,
  needsAnswer,
  trackerBoardDoc,
  type TaskStatus,
  type TrackerBoard,
  type TrackerTask,
} from '@tada/shared';
import { auth, db } from '../lib/firebase';
import { BotIcon } from './BotIcon';

const REPO = 'https://github.com/danielduartego/tada';
const HIDE_DONE = 'tasktracker.hideDone';

const STATUS_LABEL: Record<TaskStatus, string> = {
  postponed: 'Postponed',
  ready: 'Ready',
  'in-progress': 'In progress',
  'in-review': 'In review',
  blocked: 'Blocked',
  done: 'Done',
};

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';

function ago(iso: string, now: number): string {
  const min = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  return h < 48 ? `${h} h ago` : day(iso);
}

type Access = { kind: 'loading' } | { kind: 'signedOut' } | { kind: 'denied' } | { kind: 'ok' };

/**
 * TaskTracker (TASK-022): Daniel's private board of every task in docs/tasks/. Data loads
 * only after sign-in, and only an account with the `tracker` claim can read it.
 */
export function Tracker() {
  const [access, setAccess] = useState<Access>({ kind: 'loading' });
  useEffect(
    () =>
      onAuthStateChanged(auth, (u: User | null) => {
        if (!u) return setAccess({ kind: 'signedOut' });
        // Fresh token: a claim granted since the last sign-in counts after a reload.
        void u.getIdTokenResult(true).then(
          (r) => setAccess({ kind: r.claims.tracker === true ? 'ok' : 'denied' }),
          () => setAccess({ kind: 'denied' }),
        );
      }),
    [],
  );

  if (access.kind === 'loading') return <div className="tt-center" aria-busy />;
  if (access.kind === 'denied')
    return (
      <div className="tt-center">
        <p className="tt-muted">Not available</p>
      </div>
    );
  if (access.kind === 'signedOut')
    return (
      <div className="tt-center">
        <BotIcon size={56} />
        <h1 className="tt-hero">TaskTracker</h1>
        <button
          type="button"
          className="tt-pill tt-primary"
          onClick={() => void signInWithPopup(auth, new GoogleAuthProvider()).catch(() => {})}
        >
          Sign in with Google
        </button>
      </div>
    );
  return <Board />;
}

function readHideDone(): boolean {
  try {
    return localStorage.getItem(HIDE_DONE) === '1';
  } catch {
    return false;
  }
}

function Board() {
  const [board, setBoard] = useState<TrackerBoard | null | undefined>(undefined);
  const [query, setQuery] = useState('');
  const [hideDone, setHideDone] = useState(readHideDone);
  const [openId, setOpenId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(
    () =>
      onSnapshot(
        doc(db, trackerBoardDoc()),
        (s) => setBoard(s.exists() ? (s.data() as TrackerBoard) : null),
        () => setBoard(null),
      ),
    [],
  );
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(HIDE_DONE, hideDone ? '1' : '0');
    } catch {
      // private mode
    }
  }, [hideDone]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenId(null);
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const tasks = board?.tasks ?? [];
  const shown = filterTasks(tasks, query, hideDone);
  const columns = boardColumns(shown).filter((c) => !(hideDone && c.status === 'done'));
  const open = tasks.find((t) => t.id === openId) ?? null;

  return (
    <div className="tt">
      <header className="tt-bar">
        <span className="tt-brand">
          <BotIcon size={26} />
          TaskTracker
        </span>
        <input
          className="tt-filter"
          type="search"
          placeholder="Filter tasks"
          aria-label="Filter tasks"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          type="button"
          className="tt-pill"
          aria-pressed={hideDone}
          onClick={() => setHideDone((h) => !h)}
        >
          Hide done
        </button>
        <button type="button" className="tt-pill tt-quiet" onClick={() => void signOut(auth)}>
          Sign out
        </button>
      </header>

      <main className="tt-main">
        <div className="tt-head">
          <h1 className="tt-hero">TaskTracker</h1>
          <p className="tt-muted">
            {board === undefined
              ? 'Loading…'
              : board === null
                ? 'No board yet. Run npm run tracker:sync.'
                : `${tasks.length} tasks · synced ${ago(board.syncedAt, now)}`}
          </p>
        </div>
        <div className="tt-board">
          {columns.map((c) => (
            <section key={c.status} className={`tt-col s-${c.status}`} aria-label={c.label}>
              <h2 className="tt-col-head">
                <span className={`tt-dot s-${c.status}`} aria-hidden />
                {c.label}
                <span className="tt-count">{c.tasks.length}</span>
              </h2>
              <div className="tt-cards">
                {c.tasks.map((t) => (
                  <Card
                    key={t.id}
                    t={t}
                    ask={needsAnswer(t, tasks)}
                    on={t.id === openId}
                    onOpen={() => setOpenId(t.id)}
                  />
                ))}
                {c.tasks.length === 0 && <p className="tt-empty">Nothing here</p>}
              </div>
            </section>
          ))}
        </div>
      </main>

      {open && <Panel t={open} ask={needsAnswer(open, tasks)} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function Card({
  t,
  ask,
  on,
  onOpen,
}: {
  t: TrackerTask;
  ask: boolean;
  on: boolean;
  onOpen: () => void;
}) {
  return (
    <button type="button" className={on ? 'tt-card on' : 'tt-card'} onClick={onOpen}>
      <span className="tt-card-top">
        <span className="tt-id">{t.id}</span>
        {ask && (
          <span className="tt-q" title="Waiting for an answer">
            ?
          </span>
        )}
      </span>
      <span className="tt-title">{t.title}</span>
      <span className="tt-meta">
        <span className={`tt-dot s-${t.status}`} aria-label={STATUS_LABEL[t.status]} />
        <span className="tt-chip">{t.deploy || '—'}</span>
        {t.doneAt && <span className="tt-date">{day(t.doneAt)}</span>}
      </span>
    </button>
  );
}

function Panel({ t, ask, onClose }: { t: TrackerTask; ask: boolean; onClose: () => void }) {
  return (
    <>
      <div className="tt-scrim" onClick={onClose} aria-hidden />
      <aside className="tt-panel" aria-label={t.id}>
        <div className="tt-panel-top">
          <span className="tt-id">{t.id}</span>
          <button type="button" className="tt-pill tt-quiet" onClick={onClose}>
            Close
          </button>
        </div>
        <h2 className="tt-panel-title">{t.title}</h2>
        <p className="tt-panel-status">
          <span className={`tt-dot s-${t.status}`} aria-hidden />
          {STATUS_LABEL[t.status]}
          {t.blocked && <span className="tt-chip tt-pink">Blocked section</span>}
          {ask && <span className="tt-chip">Questions waiting</span>}
        </p>
        {t.summary && <p className="tt-summary">{t.summary}</p>}
        <dl className="tt-facts">
          <dt>Deploy</dt>
          <dd>{t.deploy || '—'}</dd>
          <dt>Spec</dt>
          <dd>{t.spec || '—'}</dd>
          <dt>Opened</dt>
          <dd>{day(t.createdAt) || '—'}</dd>
          <dt>Done</dt>
          <dd>{day(t.doneAt) || '—'}</dd>
        </dl>
        <div className="tt-links">
          <a
            className="tt-pill"
            href={`${REPO}/blob/main/${t.file}`}
            target="_blank"
            rel="noreferrer"
          >
            Task file
          </a>
          {t.report && (
            <a
              className="tt-pill"
              href={`${REPO}/blob/main/${t.report}`}
              target="_blank"
              rel="noreferrer"
            >
              Report
            </a>
          )}
        </div>
        {t.commits.length > 0 && (
          <>
            <h3 className="tt-sub">Commits</h3>
            <div className="tt-links">
              {t.commits.map((c) => (
                <a
                  key={c}
                  className="tt-pill tt-mono"
                  href={`${REPO}/commit/${c}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {c.slice(0, 7)}
                </a>
              ))}
            </div>
          </>
        )}
      </aside>
    </>
  );
}
