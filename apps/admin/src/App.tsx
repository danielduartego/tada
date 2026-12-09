import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  familyDoc,
  kidsCol,
  liveGameDoc,
  tasksCol,
  videosCol,
  type Family,
  type Kid,
  type LiveGame,
  type Task,
  type Video,
} from '@tada/shared';
import { usingEmulators } from './lib/firebase';
import { useLiveDoc, useLiveOrdered, useMyFamilyId, useNow, useUser } from './lib/live';
import { TABS, parseRoute, routeHash, tabOf, type Route } from './lib/routes';
import { SaveContext, writeError, type SaveState } from './lib/save';
import { liveTurn } from './lib/talk';
import { Calendar } from './pages/Calendar';
import { CalendarSetup } from './pages/CalendarSetup';
import { Cartoons } from './pages/Cartoons';
import { CreateFamily } from './pages/CreateFamily';
import { Devices } from './pages/Devices';
import { FamilyPage } from './pages/FamilyPage';
import { KidAdd, KidEdit } from './pages/KidForm';
import { Kids } from './pages/Kids';
import { Routine } from './pages/Routine';
import { Schedule } from './pages/Schedule';
import { Settings } from './pages/Settings';
import { SignIn } from './pages/SignIn';
import { Talk } from './pages/Talk';
import { TaskAdd, TaskEdit } from './pages/TaskForm';
import { Today } from './pages/Today';
import { Icon } from './ui/Icon';
import { Loading } from './ui/parts';

/** Parent app: sign in, create a family, then Today, Routine, Calendar and Settings. */
export function App() {
  const user = useUser();
  const [state, setState] = useState<SaveState>({ kind: 'idle' });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const save = useCallback((write: Promise<unknown>) => {
    clearTimeout(timer.current);
    setState({ kind: 'saving' });
    write.then(
      () => {
        setState({ kind: 'saved' });
        timer.current = setTimeout(() => setState({ kind: 'idle' }), 1800);
      },
      (e: unknown) => setState({ kind: 'error', text: writeError(e) }),
    );
  }, []);

  return (
    <SaveContext.Provider value={save}>
      <div className="app">
        {usingEmulators && <p className="emulators">Emulators (demo-tada)</p>}
        {user === undefined ? <Loading /> : user === null ? <SignIn /> : <SignedIn user={user} />}
        <SaveToast state={state} onDismiss={() => setState({ kind: 'idle' })} />
      </div>
    </SaveContext.Provider>
  );
}

function SignedIn({ user }: { user: User }) {
  const familyId = useMyFamilyId(user.uid);
  if (familyId === undefined) return <Loading />;
  if (familyId === null) return <CreateFamily />;
  return <FamilyHome familyId={familyId} email={user.email} />;
}

function useRoute(): Route {
  const [hash, setHash] = useState(() => location.hash);
  useEffect(() => {
    const on = () => {
      setHash(location.hash);
      scrollTo(0, 0);
    };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return parseRoute(hash);
}

function FamilyHome({ familyId, email }: { familyId: string; email: string | null }) {
  const family = useLiveDoc<Family>(familyDoc(familyId));
  const kids = useLiveOrdered<Kid>(kidsCol(familyId));
  const tasks = useLiveOrdered<Task>(tasksCol(familyId));
  const videos = useLiveOrdered<Video>(videosCol(familyId));
  const route = useRoute();
  const live = useLiveDoc<LiveGame>(liveGameDoc(familyId));
  const now = useNow(15_000);
  const loaded = family && kids && tasks && videos;
  const data = { familyId, family: family!, kids: kids!, tasks: tasks!, videos: videos! };

  // The Talk page (TASK-021) is just its button: no tab bar.
  if (route.page === 'talk') return <Talk familyId={familyId} />;

  return (
    <>
      <main className="main">
        {!loaded ? (
          <Loading />
        ) : route.page === 'today' ? (
          <Today {...data} />
        ) : route.page === 'routine' ? (
          <Routine {...data} />
        ) : route.page === 'taskAdd' ? (
          <TaskAdd {...data} />
        ) : route.page === 'taskEdit' ? (
          <TaskEdit {...data} taskId={route.id} />
        ) : route.page === 'calendar' ? (
          <Calendar {...data} />
        ) : route.page === 'calendarSetup' ? (
          <CalendarSetup familyId={familyId} />
        ) : route.page === 'settings' ? (
          <Settings {...data} email={email} />
        ) : route.page === 'kids' ? (
          <Kids {...data} />
        ) : route.page === 'kidAdd' ? (
          <KidAdd {...data} />
        ) : route.page === 'kidEdit' ? (
          <KidEdit {...data} kidId={route.id} />
        ) : route.page === 'schedule' ? (
          <Schedule {...data} />
        ) : route.page === 'cartoons' ? (
          <Cartoons {...data} />
        ) : route.page === 'family' ? (
          <FamilyPage {...data} />
        ) : (
          <Devices familyId={familyId} timeZone={data.family.timezone} />
        )}
      </main>
      {liveTurn(live, now) && (
        <a className="talk-fab" href={routeHash({ page: 'talk' })}>
          <Icon name="mic" size={22} />
          Talk
        </a>
      )}
      <nav className="tabbar" aria-label="Main">
        {TABS.map((t) => {
          const on = tabOf(route) === t.id;
          return (
            <a
              key={t.id}
              href={routeHash({ page: t.id })}
              className="tab"
              aria-current={on ? 'page' : undefined}
            >
              <span className="tab-pill">
                <Icon name={t.icon} size={22} stroke={on ? 2.4 : 2} />
              </span>
              {t.label}
            </a>
          );
        })}
      </nav>
    </>
  );
}

function SaveToast({ state, onDismiss }: { state: SaveState; onDismiss: () => void }) {
  if (state.kind === 'idle') return null;
  return (
    <div className={`toast ${state.kind}`} role="status" aria-live="polite">
      {state.kind === 'saving' ? 'Saving…' : state.kind === 'saved' ? 'Saved' : state.text}
      {state.kind === 'error' && (
        <button type="button" onClick={onDismiss}>
          OK
        </button>
      )}
    </div>
  );
}
