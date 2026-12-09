import {
  eventView,
  eventsCol,
  kidShade,
  privateCalendarDoc,
  timeLabel,
  week,
  whoFor,
  ymd,
  type CalendarEvent,
  type PrivateCalendar,
} from '@tada/shared';
import { useCalendarSync } from '../lib/calendarSync';
import { ago } from '../lib/format';
import { useLiveDoc, useLiveOrdered, useNow, type FamilyData } from '../lib/live';
import { routeHash } from '../lib/routes';
import { Icon } from '../ui/Icon';
import { Head, Loading } from '../ui/parts';

/**
 * Calendar (AdminCalendar.dc.html): the sync status, Sync now, and the next 7 days as
 * the TV's week screen shows them, so parents can check kid tags and icons.
 */
export function Calendar({ familyId, family, kids }: FamilyData) {
  const cal = useLiveDoc<PrivateCalendar>(privateCalendarDoc(familyId));
  const now = useNow();
  const { busy, note, sync } = useCalendarSync();

  if (cal === undefined)
    return (
      <>
        <Head title="Calendar" />
        <Loading />
      </>
    );

  const lastSync = cal?.lastSyncAt?.toMillis();
  const count = cal?.lastSyncCount;
  return (
    <>
      <Head title="Calendar" lead="What the TV shows for today and the week." />
      <div className="body">
        {!cal?.icalUrl ? (
          <section className="card">
            <div className="row">
              <span className="well sm sun">
                <Icon name="calendar" size={22} />
              </span>
              <span className="grow">
                <span className="title">No calendar yet</span>
                <span className="sub">
                  Add a Google Calendar for the kids and the TV shows today and the week.
                </span>
              </span>
            </div>
            <a className="btn primary" href={routeHash({ page: 'calendarSetup' })}>
              Set up the calendar
            </a>
          </section>
        ) : (
          <>
            <section className="card">
              <div className="row">
                <span className={cal.lastSyncError ? 'well sm' : 'well sm leaf'}>
                  <Icon name={cal.lastSyncError ? 'close' : 'check'} size={22} stroke={2.6} />
                </span>
                <span className="grow">
                  <span className="title">
                    {cal.lastSyncError
                      ? "Couldn't sync"
                      : lastSync === undefined
                        ? 'Not synced yet'
                        : `Synced ${ago(lastSync, now)}`}
                  </span>
                  <span className="sub">
                    {cal.lastSyncError ??
                      `${count === undefined ? '' : count === 1 ? '1 event coming up. ' : `${count} events coming up. `}tada checks every 15 minutes.`}
                  </span>
                </span>
              </div>
              <div className="btn-row">
                <button type="button" className="btn" disabled={busy} onClick={() => void sync()}>
                  <Icon name="refresh" size={20} />
                  {busy ? 'Syncing…' : 'Sync now'}
                </button>
                <a className="btn" href={routeHash({ page: 'calendarSetup' })}>
                  Change address
                </a>
              </div>
              {note && <p className={note.ok ? 'ok' : 'error'}>{note.text}</p>}
            </section>
            <Upcoming familyId={familyId} timeZone={family.timezone} now={now} kids={kids} />
          </>
        )}
      </div>
    </>
  );
}

function Upcoming({
  familyId,
  timeZone,
  now,
  kids,
}: {
  familyId: string;
  timeZone: string;
  now: number;
  kids: FamilyData['kids'];
}) {
  const events = useLiveOrdered<CalendarEvent>(eventsCol(familyId), 'start');
  if (!events) return <Loading />;
  const today = ymd(new Date(now), timeZone);
  const days = week(
    events.map((e) => eventView(e.id, e)),
    today,
    timeZone,
  ).filter((d) => d.events.length > 0);
  const colored = kids.map((k, i) => ({ ...k, color: kidShade(k.color, i).base }));

  return (
    <section className="card">
      <h2>Next 7 days</h2>
      {days.length === 0 ? (
        <p className="note">No events in the next 7 days.</p>
      ) : (
        <div className="days">
          {days.map((d) => (
            <div key={d.day} className="day">
              <h3>{d.label}</h3>
              {d.events.map((e) => {
                const who = whoFor(e, colored);
                const tagged = colored.filter((k) => e.kidIds.includes(k.id));
                const shade = tagged.length === 1 ? kidShade(tagged[0]!.color) : null;
                return (
                  <div key={e.id} className="row">
                    <span
                      className="well sm"
                      style={{
                        background: shade?.base ?? 'var(--sun)',
                        color: shade?.onBase ?? 'var(--ink)',
                      }}
                    >
                      <Icon name={e.icon} size={22} />
                    </span>
                    <span className="grow">
                      <span className="title">{e.title}</span>
                      <span className="sub">
                        {who.names}, {timeLabel(e, timeZone).replace(/^All day$/, 'all day')}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
