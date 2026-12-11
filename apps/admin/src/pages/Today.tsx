import {
  FLAGS,
  ageInYears,
  buddyFace,
  cartoonUnlocked,
  countdown,
  dayDoc,
  effectiveTimeZone,
  gameSettings,
  kidShade,
  leaveToday,
  progress,
  weatherIcon,
  ymd,
  type Day,
} from '@tada/shared';
import type { CSSProperties } from 'react';
import { markDone, resetToday, setCartoonOverride, undoTask } from '../lib/day';
import { useLiveDoc, useNow, type FamilyData } from '../lib/live';
import { routeHash } from '../lib/routes';
import { useSave } from '../lib/save';
import { lastDone, overrideFor, tasksToGo, weatherSentence } from '../lib/today';
import { useForecast } from '../lib/weather';
import { Buddy, SunFace, Wordmark } from '../ui/brand';
import { Icon } from '../ui/Icon';

/**
 * Today (AdminToday.dc.html): the morning at a glance from the phone. Checks, Unlock,
 * Undo last and Reset today write days/{today} like Parent mode on the TV.
 */
export function Today({ familyId, family, kids, tasks }: FamilyData) {
  const save = useSave();
  const now = useNow(15_000);
  const tz = family.timezone;
  const today = ymd(new Date(now), tz);
  const day = useLiveDoc<Day>(dayDoc(familyId, today));
  const forecast = useForecast(family.location, tz);
  const routine = tasks.filter((t) => t.active);
  const kidIds = kids.map((k) => k.id);
  const taskIds = routine.map((t) => t.id);
  const prog = progress(kidIds, taskIds, day);
  const rule = family.settings.unlockRule;
  const byRule = cartoonUnlocked(rule, prog);
  const unlocked = cartoonUnlocked(rule, prog, day?.cartoonOverride);
  const last = lastDone(day, kidIds, taskIds);
  const isDone = (kidId: string, taskId: string) => taskId in (day?.kids?.[kidId]?.completed ?? {});

  const date = new Intl.DateTimeFormat('en-US', {
    timeZone: effectiveTimeZone(tz),
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(now);

  const toGo = tasksToGo(rule, prog);
  const cartoonLine =
    day?.cartoonOverride === 'unlocked' && !byRule
      ? 'Unlocked by you'
      : day?.cartoonOverride === 'locked' && byRule
        ? 'Locked by you'
        : unlocked
          ? `${day?.minutesWatched ?? 0} of ${family.settings.cartoonMinutes} min watched`
          : toGo === 1
            ? '1 task to go'
            : `${toGo} tasks to go`;

  const ready = kids.length > 0 && routine.length > 0;

  return (
    <>
      <header className="top">
        <Wordmark size={28} />
        <span className="top-date">{date}</span>
      </header>
      <div className="body">
        <Countdown family={family} now={now} />
        {FLAGS.teamQuest && gameSettings(family).enabled && (
          <a className="card row talk-row" href={routeHash({ page: 'talk' })}>
            <span className="well sm ink">
              <Icon name="mic" size={22} />
            </span>
            <span className="grow">
              <span className="title" style={{ fontSize: 16 }}>
                Talk
              </span>
              <span className="sub">Answer Team Quest by voice from this phone</span>
            </span>
            <Icon name="next" size={20} />
          </a>
        )}
        {!ready && (
          <section className="card empty">
            <p>
              {kids.length === 0
                ? 'Add your kids to see their morning here.'
                : 'Add tasks to the routine to see the morning here.'}
            </p>
            <a
              className="btn primary"
              href={routeHash(kids.length === 0 ? { page: 'kidAdd' } : { page: 'taskAdd' })}
            >
              {kids.length === 0 ? 'Add a kid' : 'Add a task'}
            </a>
          </section>
        )}
        {ready &&
          kids.map((k, i) => {
            const p = prog[i]!;
            const shade = kidShade(k.color, i);
            const vars = {
              '--kid': shade.base,
              '--kid-text': shade.text,
              '--kid-on': shade.onBase,
            } as CSSProperties;
            return (
              <section key={k.id} className="kid-card" style={vars}>
                <Buddy
                  shape={k.buddy}
                  color={shade.base}
                  index={i}
                  face={buddyFace(p.done, p.total)}
                  size={44}
                />
                <span className="kid-name">{k.name}</span>
                <div
                  className="squares"
                  role="group"
                  aria-label={`${k.name}: ${p.done} of ${p.total} done`}
                >
                  {routine.map((t) => {
                    const done = isDone(k.id, t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={done ? 'square done' : 'square'}
                        aria-pressed={done}
                        aria-label={
                          done
                            ? `${t.label} done for ${k.name}. Tap to undo.`
                            : `Mark ${t.label} done for ${k.name}`
                        }
                        onClick={() =>
                          save(
                            done
                              ? undoTask(familyId, today, k.id, t.id)
                              : markDone(familyId, today, k.id, t.id),
                          )
                        }
                      >
                        <Icon name={done ? 'check' : t.icon} size={24} stroke={done ? 3 : 2} />
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        {ready && (
          <>
            <section className="card row" style={{ padding: '14px 16px' }}>
              <span className={unlocked ? 'well sm leaf' : 'well sm'}>
                <Icon name={unlocked ? 'play' : 'lock'} size={22} />
              </span>
              <span className="grow">
                <span className="title" style={{ fontSize: 16 }}>
                  {unlocked ? 'Cartoons unlocked' : 'Cartoons locked'}
                </span>
                <span className="sub">{cartoonLine}</span>
              </span>
              <button
                type="button"
                className={unlocked ? 'pill ghost' : 'pill'}
                onClick={() =>
                  save(setCartoonOverride(familyId, today, overrideFor(!unlocked, byRule)))
                }
              >
                {unlocked ? 'Lock' : 'Unlock'}
              </button>
            </section>
            <div className="btn-row">
              <button
                type="button"
                className="btn"
                disabled={!last}
                onClick={() => last && save(undoTask(familyId, today, last.kidId, last.taskId))}
              >
                <Icon name="undo" size={20} />
                Undo last
              </button>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  confirm("Reset today? Everyone's checks are cleared and cartoons lock again.") &&
                  save(resetToday(familyId, today))
                }
              >
                Reset today
              </button>
            </div>
          </>
        )}
        <section className="weather">
          <span className="well sm">
            <Icon
              name={forecast ? weatherIcon(forecast.nowCode, forecast.isDay) : 'cloud'}
              size={24}
            />
          </span>
          {!family.location ? (
            <span>
              Add your city in <a href={routeHash({ page: 'family' })}>Family and location</a> to
              see the weather.
            </span>
          ) : forecast === undefined ? (
            <span className="muted">Getting the weather…</span>
          ) : forecast === null ? (
            <span className="muted">Couldn't get the weather right now.</span>
          ) : (
            <span>
              {weatherSentence(
                forecast,
                kids.map((k) => ({
                  name: k.name,
                  age: k.birthday ? ageInYears(k.birthday, today) : NaN,
                })),
              )}
            </span>
          )}
        </section>
      </div>
    </>
  );
}

/** The dark card: "Leave in 35 min" with the sun riding the bar, or today's leave time. */
function Countdown({ family, now }: { family: FamilyData['family']; now: number }) {
  const tz = family.timezone;
  const c = countdown(now, family.settings, tz);
  const leave = c?.leave ?? leaveToday(now, family.settings, tz);
  const where = leave ? `${leave.destination ? `${leave.destination} ` : ''}${leave.label}` : '';
  const big = c
    ? `Leave in ${c.minutes} min`
    : !leave
      ? 'No leave time today'
      : now < leave.at
        ? `Leave at ${leave.label}`
        : now < leave.at + 10 * 60_000
          ? 'Time to go!'
          : 'Off for the day';
  const gone = c ? Math.round((1 - c.fraction) * 100) : null;

  return (
    <section className="countdown">
      <div className="countdown-top">
        <span className="countdown-big">{big}</span>
        {where && <span className="countdown-where">{where}</span>}
      </div>
      {c && gone !== null && (
        <div className={`bar ${c.tone}`} role="img" aria-label={`${c.minutes} minutes left`}>
          <div className="bar-fill" style={{ width: `${gone}%` }} />
          <div className="bar-sun" style={{ left: `${gone}%` }}>
            <SunFace face={c.tone === 'go' ? 'smile' : 'joy'} size={34} />
          </div>
        </div>
      )}
    </section>
  );
}
