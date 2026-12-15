import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ageInYears,
  dayDoc,
  developmentContentDoc,
  deviceDoc,
  eventsCol,
  effectiveTimeZone,
  familyDoc,
  kidsCol,
  tasksCol,
  videosCol,
  contentItems,
  growingUpToday,
  ymd,
  type CalendarEvent,
  type DevelopmentContent,
  type Day,
  type Device,
  type Family,
  type Kid,
  type Task,
  type KidShade,
  type Video,
  buddyFace,
  gameSettings,
  gameRoundsLeft,
  gameVoiceDoc,
  gameVoiceSettings,
  type GameVoiceManifest,
  kidShade,
} from '@tada/shared';
import { eventView, eventsOn, timeLabel, whoFor, type EventView } from '@tada/shared';
import { clothingFor, combinedClothing, items } from '@tada/shared';
import { markCartoonOpened, markDone } from '../lib/day';
import {
  afterChoice,
  devGameLink,
  gameEntry,
  teamQuestOn,
  watchEntry,
  type GameEntry,
} from '../lib/game';
import { appNow } from '../lib/clock';
import { EMPTY_DAY, activeTasks, clock, greeting } from '../lib/home';
import {
  DIM_LEVEL,
  burnInShift,
  inMorningWindow,
  offlineSince,
  shouldDim,
  showOfflineBanner,
} from '../lib/resilience';
import { useLiveDoc, useLiveOrdered, useNow, type WithId } from '../lib/live';
import {
  KID_PALETTE,
  cartoonUnlocked,
  countdown,
  dueWarning,
  kidColor,
  leaveToday,
  nextFocus,
  progress,
  promptAllowed,
  shouldOpenCartoon,
  shouldShowTimeToGo,
  type Countdown,
  type Warning,
} from '@tada/shared';
import { play, playPrompt, promptFor } from '../lib/sound';
import { MINUTE, badgeMinutes, leftBeforeLeaving, leftMs } from '../lib/watch';
import { useWeather, weatherView, type WeatherState } from '../lib/weather';
import { Focusable } from '../nav/Focusable';
import { ensureFocus, focusDefault, focusElement } from '../nav/useSpatialNav';
import { Icon } from '../ui/Icon';
import { Buddy, SunFace, Wordmark } from '../ui/brand';
import { kidVars } from '../ui/kidVars';
import { TaskTile } from '../ui/parts';
import { CartoonUnlocked } from './CartoonUnlocked';
import { GrowingUp } from './GrowingUp';
import { ParentMenu, type RegisterMenuBack } from './ParentMenu';
import { Player } from './Player';
import { TeamQuest, type RegisterScreenBack } from './TeamQuest';
import { TimeToGo } from './TimeToGo';
import { Week } from './Week';

export type FullScreenKind = 'cartoon' | 'player' | 'timeToGo' | 'week' | 'growingUp' | 'game';

interface Props {
  familyId: string;
  deviceId: string;
  /** The device was unlinked or moved to another family, or access was revoked. */
  onUnlinked: () => void;
  /** A full screen over home: opens by itself (unlock, leave time) or from Parent mode. */
  screen: FullScreenKind | null;
  onScreen: (screen: FullScreenKind | null) => void;
  /** Parent mode (hold OK) is open. */
  menu: boolean;
  onCloseMenu: () => void;
  onUnpair: () => Promise<void>;
  /** Back inside Parent mode goes up a level; App asks this first. */
  registerMenuBack: RegisterMenuBack;
  /** Back inside a full screen that handles it (Team Quest's "Stop playing?"). */
  registerScreenBack: RegisterScreenBack;
}

const tileKey = (kidId: string, taskId: string) => `${kidId}/${taskId}`;
const focusEl = (selector: string) => focusElement(document.querySelector<HTMLElement>(selector));

export interface KidView extends WithId<Kid> {
  /** In the tada palette (v1 colours mapped). */
  color: string;
  shade: KidShade;
  age: number;
}

/** Morning home (rebrand Main.dc.html): everything read live from the family in Firestore. */
export function Home(props: Props) {
  const {
    familyId,
    deviceId,
    onUnlinked,
    screen,
    onScreen,
    menu,
    onCloseMenu,
    onUnpair,
    registerMenuBack,
    registerScreenBack,
  } = props;
  const now = useNow(1000);
  const family = useLiveDoc<Family>(familyDoc(familyId));
  // BC's permanent UTC-7 even where the tz data is stale (effectiveTimeZone).
  const tz = effectiveTimeZone(family.data?.timezone ?? 'UTC');
  const today = ymd(new Date(now), tz);
  const device = useLiveDoc<Device>(deviceDoc(deviceId));
  const kids = useLiveOrdered<Kid>(kidsCol(familyId));
  const tasks = useLiveOrdered<Task>(tasksCol(familyId));
  const day = useLiveDoc<Day>(dayDoc(familyId, today));
  const videos = useLiveOrdered<Video>(videosCol(familyId));
  const eventDocs = useLiveOrdered<CalendarEvent>(eventsCol(familyId), 'start');
  const weather = useWeather(family.data?.location, tz, today);
  // Growing Up content, shared by every family (three small docs).
  const content3 = useLiveDoc<DevelopmentContent>(developmentContentDoc('3y'));
  const content4 = useLiveDoc<DevelopmentContent>(developmentContentDoc('4y'));
  const content5 = useLiveDoc<DevelopmentContent>(developmentContentDoc('5y'));

  const lostAccess = [family, kids, tasks].some((l) => l.error?.code === 'permission-denied');
  // Only trust the server: a cached copy can still say "unlinked" right after a re-pair.
  const unlinked =
    !device.fromCache &&
    (device.data === null || (device.data !== undefined && device.data.familyId !== familyId));
  useEffect(() => {
    if (unlinked || lostAccess) onUnlinked();
  }, [unlinked, lostAccess, onUnlinked]);

  // Memoized by the React Compiler.
  const routine = activeTasks(tasks.data ?? []);
  const kidList: KidView[] = (kids.data ?? []).map((k, i) => ({
    ...k,
    color: kidColor(k.color, i),
    shade: kidShade(k.color, i),
    age: ageInYears(k.birthday, today),
  }));
  const loading = kids.data === undefined || tasks.data === undefined || day.data === undefined;

  const perKid = progress(
    kidList.map((k) => k.id),
    routine.map((t) => t.id),
    day.data,
  );
  const settings = family.data?.settings;
  const unlocked = settings
    ? cartoonUnlocked(settings.unlockRule, perKid, day.data?.cartoonOverride)
    : false;
  const count = settings ? countdown(now, settings, tz) : null;
  const leave = settings ? leaveToday(now, settings, tz) : null;
  const cartoonMinutes = settings?.cartoonMinutes ?? 0;
  // What's left today, for the tile and Cartoon time (the player keeps the exact count):
  // the allowance or the time to go, whichever comes first (TASK-045).
  const minutesLeft = badgeMinutes(
    leftBeforeLeaving(
      leftMs(cartoonMinutes, (day.data?.minutesWatched ?? 0) * MINUTE),
      now,
      leave?.at ?? null,
    ),
  );
  const hasVideos = (videos.data?.length ?? 0) > 0;

  // Team Quest (behind FLAGS.teamQuest): Play beside Watch, same lock, daily cap.
  const game = gameSettings(family.data);
  // The host voice's generated lines (TASK-020); none = today's clips.
  const gameVoice = gameVoiceSettings(family.data);
  const voice = useLiveDoc<GameVoiceManifest>(gameVoiceDoc(familyId, gameVoice?.voiceId ?? 'none'));
  const entry = gameEntry({
    flag: teamQuestOn(),
    settings: game,
    unlocked,
    roundsToday: day.data?.gameRounds,
  });
  /** Parent mode's "Play Team Quest now" (or a dev link): no lock, no cap. */
  const [gameNoCap, setGameNoCap] = useState(false);
  const openGame = (noCap: boolean) => {
    setGameNoCap(noCap);
    onScreen('game');
  };
  // Dev `?game=…` links open the game once the family is in.
  const devOpened = useRef(false);
  useEffect(() => {
    if (devOpened.current || loading || !devGameLink(location.search)) return;
    devOpened.current = true;
    setGameNoCap(true);
    onScreen('game');
  }, [loading, onScreen]);

  // Default focus: the first undone task, kid by kid; the cartoon tile once all are done.
  const firstUndone = (() => {
    for (const kid of kidList) {
      const done = day.data?.kids?.[kid.id]?.completed ?? {};
      const t = routine.find((t) => !(t.id in done));
      if (t) return `${kid.id}/${t.id}`;
    }
    return null;
  })();

  // Open on the first undone task once the data is in; afterwards only recover lost focus.
  useEffect(() => {
    if (!loading && !screen) focusDefault();
  }, [loading, screen]);
  useEffect(() => {
    ensureFocus();
  }, [kidList.length, routine.length, firstUndone]);

  // Stable, so Time to go's 10-minute timer isn't restarted by the 1 s clock re-render.
  const closeScreen = useCallback(() => onScreen(null), [onScreen]);
  // The game and the player end on the Watch or Play choice while unlocked (TASK-018).
  // Stable too (Team Quest's idle timer depends on it), so it reads `unlocked` from a ref.
  const unlockedNow = useRef(unlocked);
  useEffect(() => {
    unlockedNow.current = unlocked;
  }, [unlocked]);
  const endChoice = useCallback(() => onScreen(afterChoice(unlockedNow.current)), [onScreen]);

  // ---- Checking a task (OK released on an undone tile) ----
  const isDone = (kidId: string, taskId: string) =>
    taskId in (day.data?.kids?.[kidId]?.completed ?? {});
  const check = (kidId: string, taskId: string) => {
    if (isDone(kidId, taskId)) return; // kids can't uncheck; Parent mode can undo
    markDone(familyId, today, kidId, taskId);
    play('cheer', 'effect');
    play('great-job', 'priority');
    const key = tileKey(kidId, taskId);
    const target = nextFocus(
      kidList.map((k) => k.id),
      routine.map((t) => t.id),
      (k, t) => tileKey(k, t) === key || isDone(k, t),
      kidId,
      taskId,
    );
    if (target === 'cartoon') focusEl('[data-cartoon]');
    else focusEl(`[data-tile="${tileKey(target.kidId, target.taskId)}"]`);
  };

  // ---- Task prompt on focus, at most once every 3 s per tile ----
  const lastPrompt = useRef(new Map<string, number>());
  const prompt = (kidId: string, task: WithId<Task>) => {
    // The parent's recorded clip first, then the built-in one for the icon.
    const clip = promptFor(task.icon);
    const key = tileKey(kidId, task.id);
    const at = Date.now();
    if ((!clip && !task.audioUrl) || !promptAllowed(lastPrompt.current.get(key), at)) return;
    lastPrompt.current.set(key, at);
    playPrompt(task.audioUrl, clip);
  };

  // ---- Cartoon time opens by itself, once a day ----
  const openedFor = useRef<string | null>(null);
  useEffect(() => {
    if (openedFor.current === today) return;
    const open = shouldOpenCartoon({
      unlocked,
      unlockedAt: day.data?.cartoonUnlockedAt,
      fromCache: day.fromCache,
    });
    if (!open) return;
    openedFor.current = today;
    markCartoonOpened(familyId, today);
    play('all-done', 'priority');
    if (screen !== 'timeToGo' && screen !== 'player' && screen !== 'game') onScreen('cartoon');
  }, [unlocked, day.data, day.fromCache, today, familyId, screen, onScreen]);

  // ---- Leave warnings at 10, 5 and 1 minutes, once each ----
  const warned = useRef<{ leaveAt: number; played: Set<Warning> }>({
    leaveAt: 0,
    played: new Set(),
  });
  useEffect(() => {
    if (!leave) return;
    if (warned.current.leaveAt !== leave.at)
      warned.current = { leaveAt: leave.at, played: new Set() };
    const w = dueWarning(leave.at - now, warned.current.played);
    if (!w) return;
    warned.current.played.add(w);
    play(`warn-${w}`, 'priority');
  }, [leave, now]);

  // ---- Time to go opens at leave time from any screen (and stops cartoons) ----
  const goneFor = useRef(0);
  useEffect(() => {
    if (!settings || !leave || goneFor.current === leave.at) return;
    if (!shouldShowTimeToGo(now, settings, tz)) return;
    goneFor.current = leave.at;
    onCloseMenu();
    play('time-to-go', 'priority');
    onScreen('timeToGo');
  }, [now, settings, leave, tz, onScreen, onCloseMenu]);

  // ---- Offline banner: Firestore disconnected (only cached data) for over 30 s ----
  const offline = device.fromCache || (typeof navigator !== 'undefined' && !navigator.onLine);
  const [offlineAt, setOfflineAt] = useState<number | null>(null);
  // Adjusted while rendering (React's "storing information from previous renders").
  const nextOfflineAt = offlineSince(offlineAt, offline, now);
  if (nextOfflineAt !== offlineAt) setOfflineAt(nextOfflineAt);

  // ---- Burn-in guard: shift every 5 min; dim outside the morning when idle 10 min ----
  const [lastInputAt, setLastInputAt] = useState(() => appNow());
  useEffect(() => {
    const wake = () => setLastInputAt(appNow());
    document.addEventListener('keydown', wake, true);
    return () => document.removeEventListener('keydown', wake, true);
  }, []);
  // No burn-in shift during a round (the cards must not move under the kids), nor under
  // the cartoon player: moving the stage animated the video's iframe too (TASK-026).
  const shift = screen === 'game' || screen === 'player' ? { x: 0, y: 0 } : burnInShift(now);
  const dim = shouldDim({
    now,
    lastInputAt,
    morning: settings ? inMorningWindow(now, settings, tz) : true,
    playing: screen === 'player' || screen === 'game',
  });

  // What to wear: everyone together on Time to go (the home footer has no chips, TASK-025).
  const forecast = weather.forecast;
  const wear = forecast ? kidList.map((k) => ({ kid: k, keys: clothingFor(forecast, k.age) })) : [];
  const doorClothing = items(combinedClothing(wear.map((w) => w.keys)));

  // One Growing Up item per kid, stable all day.
  const growing = growingUpToday(
    kidList,
    {
      '3y': contentItems(content3.data),
      '4y': contentItems(content4.data),
      '5y': contentItems(content5.data),
    },
    today,
  );

  // Kids calendar (written by syncKidsCalendar).
  const events = (eventDocs.data ?? []).map((e) => eventView(e.id, e));

  const { time, date } = clock(now, tz);
  const totals = perKid.reduce((a, p) => ({ done: a.done + p.done, total: a.total + p.total }), {
    done: 0,
    total: 0,
  });

  const doneOf = (kidId: string) => day.data?.kids?.[kidId]?.completed ?? {};
  const shown = (kidId: string) => {
    const done = doneOf(kidId);
    return routine.filter((t) => t.id in done).length;
  };
  const left = Math.max(0, totals.total - totals.done);

  return (
    <div
      // `covered`: the player is over home; home isn't painted under it (TASK-026), which
      // leaves the shared WebView renderer to YouTube on a busy 1 GB stick.
      className={screen === 'player' ? 'stage home-stage covered' : 'stage home-stage'}
      style={{ transform: `translate(${shift.x}px, ${shift.y}px)` }}
    >
      <header className="topbar">
        <Wordmark size={68} />
        <div className="timebar">
          <div className="clock">
            <span className="time">{time}</span>
            <span className="date">{date}</span>
          </div>
          {count ? (
            <>
              <LeaveTrack c={count} />
              <span className="door-box" aria-hidden>
                <Icon name="door" size={50} />
              </span>
              <div className="leave">
                <span className="leave-min">{count.minutes} min</span>
                <span className="date">
                  {count.leave.destination ? `${count.leave.destination} at ` : 'Leave at '}
                  {count.leave.label}
                </span>
              </div>
            </>
          ) : (
            <span className="greet">{greeting(now, tz)}</span>
          )}
        </div>
      </header>

      <main className="home">
        <div
          className="kids-rows"
          style={{ '--rows': Math.max(kidList.length, 1) } as CSSProperties}
        >
          {loading ? null : kidList.length === 0 ? (
            <div className="empty-home">
              <Buddy shape="arch" color={KID_PALETTE[0]} face="sleepy" size={150} />
              <p>Add your kids in the tada app on your phone.</p>
            </div>
          ) : (
            kidList.map((kid) => (
              <KidRow
                key={kid.id}
                kid={kid}
                tasks={routine}
                done={doneOf(kid.id)}
                defaultTask={firstUndone}
                onCheck={check}
                onPrompt={prompt}
              />
            ))
          )}
        </div>
        <CartoonPanel
          kids={kidList}
          tasks={routine}
          doneCount={shown}
          doneOf={doneOf}
          unlocked={unlocked}
          left={left}
          minutes={minutesLeft}
          isDefault={!loading && firstUndone === null}
          onOpen={() => onScreen('cartoon')}
          entry={entry}
          onWatch={() => onScreen(hasVideos ? 'player' : 'cartoon')}
          onPlay={() => openGame(false)}
        />
      </main>

      <footer className="footbar">
        <WeatherBit weather={weather} place={family.data?.location ?? null} now={now} tz={tz} />
        <TodayBit events={eventsOn(events, today, tz)} kids={kidList} tz={tz} now={now} />
        <div className="foot-buttons">
          <Focusable className="foot-btn" onClick={() => onScreen('week')}>
            <Icon name="calendar" size={38} />
            Week
          </Focusable>
          <Focusable className="foot-btn" onClick={() => onScreen('growingUp')}>
            <span className="mini-buddies" aria-hidden>
              {kidList.slice(0, 3).map((k, i) => (
                <Buddy key={k.id} shape={k.buddy} color={k.color} index={i} size={34} />
              ))}
            </span>
            Growing up
          </Focusable>
        </div>
      </footer>

      {screen === 'cartoon' && (
        <CartoonUnlocked
          kids={kidList}
          minutes={minutesLeft}
          leave={leave}
          hasVideos={hasVideos}
          onWatch={() => onScreen('player')}
          entry={entry}
          onPlay={() => openGame(false)}
        />
      )}
      {screen === 'game' && (
        <TeamQuest
          familyId={familyId}
          today={today}
          timeZone={tz}
          kids={kidList}
          roundsLeft={gameRoundsLeft(game, day.data?.gameRounds)}
          ignoreCap={gameNoCap}
          voice={gameVoice ? (voice.data ?? null) : null}
          canWatch={hasVideos && minutesLeft > 0}
          registerBack={registerScreenBack}
          onWatch={() => onScreen('player')}
          onExit={endChoice}
        />
      )}
      {screen === 'player' && (
        <Player
          familyId={familyId}
          deviceId={deviceId}
          today={today}
          videos={videos.data ?? []}
          limitMinutes={cartoonMinutes}
          leaveAt={leave?.at ?? null}
          savedMinutes={day.data?.minutesWatched}
          playlist={day.data?.playlist}
          played={day.data?.played}
          kids={kidList}
          registerBack={registerScreenBack}
          onExit={endChoice}
        />
      )}
      {screen === 'timeToGo' && (
        <TimeToGo kids={kidList} leave={leave} clothing={doorClothing} onClose={closeScreen} />
      )}
      {screen === 'week' && (
        <Week events={events} kids={kidList} today={today} tz={tz} onClose={closeScreen} />
      )}
      {screen === 'growingUp' && <GrowingUp today={growing} onClose={closeScreen} />}
      {showOfflineBanner(offlineAt, now) && (
        <div className="offline-banner" role="status">
          <Icon name="cloud" size={34} />
          Offline. Checks are saved and sync when the internet is back.
        </div>
      )}
      <div
        className={dim ? 'dim on' : 'dim'}
        style={{ '--dim': 1 - DIM_LEVEL } as CSSProperties}
        aria-hidden
      />
      {menu && (
        <ParentMenu
          familyId={familyId}
          today={today}
          familyTimeZone={family.data?.timezone ?? 'UTC'}
          kids={kidList}
          tasks={routine}
          day={day.data ?? null}
          registerBack={registerMenuBack}
          onPreview={(s) => {
            onCloseMenu();
            onScreen(s);
          }}
          onPlayNow={
            teamQuestOn() && game.enabled
              ? () => {
                  onCloseMenu();
                  openGame(true);
                }
              : undefined
          }
          onUnpair={onUnpair}
          onClose={onCloseMenu}
        />
      )}
    </div>
  );
}

/** The countdown track: green for the time gone, the sun riding at "now". */
function LeaveTrack({ c }: { c: Countdown }) {
  const gone = Math.round((1 - c.fraction) * 1000) / 10;
  return (
    <div
      className={`track ${c.tone}`}
      role="img"
      aria-label={`${c.minutes} minutes until it is time to leave`}
    >
      <div className="track-fill" style={{ width: `${gone}%` }} />
      <div className="track-sun" style={{ left: `${gone}%` }}>
        <SunFace face={c.tone === 'late' ? 'waking' : 'smile'} size={84} />
      </div>
    </div>
  );
}

function KidRow({
  kid,
  tasks,
  done,
  defaultTask,
  onCheck,
  onPrompt,
}: {
  kid: KidView;
  tasks: WithId<Task>[];
  done: Record<string, unknown>;
  defaultTask: string | null;
  onCheck: (kidId: string, taskId: string) => void;
  onPrompt: (kidId: string, task: WithId<Task>) => void;
}) {
  const doneCount = tasks.filter((t) => t.id in done).length;
  return (
    <div className="kid-row" style={kidVars(kid.shade)}>
      <div className="kid-who">
        <Buddy
          shape={kid.buddy}
          color={kid.color}
          face={buddyFace(doneCount, tasks.length)}
          size={tasks.length ? 150 : 120}
        />
        <span className="kid-name">{kid.name}</span>
      </div>
      {tasks.length === 0 ? (
        <p className="empty small">Add tasks in the tada app</p>
      ) : (
        <div className="tiles">
          {tasks.map((t) => (
            <TaskTile
              key={t.id}
              label={t.label}
              icon={t.icon}
              shade={kid.shade}
              state={t.id in done ? 'done' : 'todo'}
              tile={tileKey(kid.id, t.id)}
              isDefault={defaultTask === tileKey(kid.id, t.id)}
              onClick={() => onCheck(kid.id, t.id)}
              onFocus={() => onPrompt(kid.id, t)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** Cartoons (Main.dc.html): a dot per task per kid, then the lock or the play button. */
function CartoonPanel({
  kids,
  tasks,
  doneOf,
  unlocked,
  left,
  minutes,
  isDefault,
  onOpen,
  entry,
  onWatch,
  onPlay,
}: {
  kids: KidView[];
  tasks: WithId<Task>[];
  doneCount: (kidId: string) => number;
  doneOf: (kidId: string) => Record<string, unknown>;
  unlocked: boolean;
  left: number;
  minutes: number;
  isDefault: boolean;
  onOpen: () => void;
  /** Team Quest: when Play shows, the tile offers Watch and Play (two D-pad targets). */
  entry: GameEntry;
  onWatch: () => void;
  onPlay: () => void;
}) {
  const rows = kids.slice(0, 4);
  const watch = watchEntry(minutes);
  const [top, bottom] = [
    rows.slice(0, Math.ceil(rows.length / 2)),
    rows.slice(Math.ceil(rows.length / 2)),
  ];
  const dots = (k: KidView, i: number) => (
    <div key={k.id} className="dot-row" style={kidVars(k.shade)}>
      <Buddy shape={k.buddy} color={k.color} index={i} size={56} />
      <span className="dots">
        {tasks.map((t) => (
          <span key={t.id} className={t.id in doneOf(k.id) ? 'dot on' : 'dot'} />
        ))}
      </span>
    </div>
  );
  if (unlocked && entry.show) {
    return (
      <div className="focusable cartoons open split" aria-label={`Cartoons, ${minutes} minutes`}>
        <span className="cartoons-head">
          <span className="tv-box" aria-hidden>
            <Icon name="tv" size={38} />
          </span>
          Cartoons
        </span>
        <span className="dot-group">{top.map((k) => dots(k, kids.indexOf(k)))}</span>
        <span className="cartoons-mid">
          <span className="mid-main">Cartoon time!</span>
          <span className="mid-sub">{minutes} min</span>
        </span>
        <span className="cartoons-split">
          <Focusable
            className={watch.canWatch ? 'split-btn watch' : 'split-btn watch later'}
            data-cartoon=""
            isDefault={isDefault}
            onClick={watch.canWatch ? onWatch : undefined}
          >
            {watch.canWatch && <Icon name="play" size={34} />}
            {watch.label}
          </Focusable>
          <Focusable
            className={entry.canPlay ? 'split-btn play' : 'split-btn play later'}
            data-play=""
            onClick={entry.canPlay ? onPlay : undefined}
          >
            {entry.canPlay && <Icon name="rocket" size={38} />}
            {entry.label}
          </Focusable>
        </span>
        <span className="dot-group">{bottom.map((k) => dots(k, kids.indexOf(k)))}</span>
      </div>
    );
  }
  return (
    <Focusable
      className={unlocked ? 'cartoons open' : 'cartoons locked'}
      isDefault={isDefault}
      data-cartoon=""
      onClick={unlocked ? onOpen : undefined}
      aria-label={unlocked ? `Cartoons, ${minutes} minutes. Press OK` : `Cartoons, locked`}
    >
      <span className="cartoons-head">
        <span className="tv-box" aria-hidden>
          <Icon name="tv" size={38} />
        </span>
        Cartoons
      </span>
      <span className="dot-group">{top.map((k) => dots(k, kids.indexOf(k)))}</span>
      <span className="cartoons-mid">
        {unlocked ? (
          <>
            <span className="lock-disc open" aria-hidden>
              <Icon name="play" size={46} />
            </span>
            <span className="mid-main">Cartoon time!</span>
            <span className="mid-sub">{minutes} min · press OK</span>
          </>
        ) : (
          <>
            <span className="lock-disc" aria-hidden>
              <Icon name="lock" size={46} />
            </span>
            <span className="mid-main">
              {tasks.length === 0 ? 'Add tasks first' : `${left} more to go`}
            </span>
            <span className="mid-sub">then {minutes} min</span>
          </>
        )}
      </span>
      <span className="dot-group">{bottom.map((k) => dots(k, kids.indexOf(k)))}</span>
    </Focusable>
  );
}

/** Weather now (TASK-039): the sky from `current` with day/night; never an old forecast as now. */
function WeatherBit({
  weather,
  place,
  now,
  tz,
}: {
  weather: WeatherState;
  place: { label?: string } | null;
  now: number;
  tz: string;
}) {
  const v = weatherView(weather, now, tz);
  return (
    <div className="weather-bit">
      <span className="weather-box" aria-hidden>
        <Icon name={v?.icon ?? 'cloud'} size={64} stroke={1.9} />
      </span>
      <div className="weather-text">
        {v ? (
          <>
            {v.temp !== null && <span className="temp">{v.temp}</span>}
            <span className={v.temp === null ? 'sub wrap' : 'sub'}>{v.line}</span>
            {v.updated && <span className="sub updated">{v.updated}</span>}
          </>
        ) : (
          <span className="sub">
            {!place
              ? 'Add your city in the tada app'
              : weather.offline
                ? "Can't get the weather"
                : 'Getting the weather…'}
          </span>
        )}
      </div>
    </div>
  );
}

/** The next event today, or "Free day" (EMPTY_DAY). */
function TodayBit({
  events,
  kids,
  tz,
  now,
}: {
  events: EventView[];
  kids: KidView[];
  tz: string;
  now: number;
}) {
  const coming = events.filter((e) => e.allDay || e.end > now);
  const e = coming[0];
  if (!e)
    return (
      <div className="today-bit">
        <span className="event-box quiet" aria-hidden>
          <Icon name="calendar" size={40} />
        </span>
        <span className="today-text">
          <span className="title">{EMPTY_DAY}</span>
        </span>
      </div>
    );
  const who = whoFor(e, kids);
  const kid = kids.find((k) => e.kidIds.length === 1 && k.id === e.kidIds[0]);
  const when = e.allDay ? 'Today' : timeLabel(e, tz);
  return (
    <div className="today-bit">
      <span
        className="event-box"
        style={kid ? { background: kid.shade.base, color: kid.shade.onBase } : undefined}
        aria-hidden
      >
        <Icon name={e.icon} size={42} />
      </span>
      <span className="today-text">
        <span className="title">{e.title}</span>
        <span className="sub">
          {when}, {who.names === 'Everyone' ? 'everyone' : who.names}
        </span>
      </span>
    </div>
  );
}
