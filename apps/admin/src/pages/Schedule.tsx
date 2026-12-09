import { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { familyDoc, formatTimeOfDay, type Weekday } from '@tada/shared';
import { db } from '../lib/firebase';
import type { FamilyData } from '../lib/live';
import { useSave } from '../lib/save';
import {
  DAY_NAMES,
  WEEKDAYS,
  cleanTime,
  copyMondayToWeekdays,
  dayMaps,
  setDayOn,
  setDestination,
  setLeaveTime,
  type DayMaps,
} from '../lib/schedule';
import { SavedText, SubHead, Switch } from '../ui/parts';

/**
 * Schedule (AdminSchedule.dc.html): a card per weekday with its switch; tap a day to set
 * its leave time and destination. Then the morning window.
 */
export function Schedule({ familyId, family }: FamilyData) {
  const save = useSave();
  const maps = dayMaps(family.settings);
  const ref = doc(db, familyDoc(familyId));
  const [open, setOpen] = useState<Weekday | null>('mon');
  const write = (m: DayMaps) =>
    save(
      updateDoc(ref, {
        'settings.leaveTimes': m.leaveTimes,
        'settings.destinations': m.destinations,
      }),
    );
  const morning = family.settings.morningWindow;

  return (
    <>
      <SubHead title="Schedule" back={{ page: 'settings' }} />
      <div className="body">
        <p className="lead">
          On a day with a leave time, the TV counts down and says when it's time to go.
        </p>
        {WEEKDAYS.map((d) => {
          const time = maps.leaveTimes[d];
          const on = !!time;
          const where = maps.destinations[d];
          const expanded = on && open === d;
          return (
            <section key={d} className="card">
              <div className="row">
                <button
                  type="button"
                  className="grow"
                  style={{ textAlign: 'left', minHeight: 44 }}
                  aria-expanded={on ? expanded : undefined}
                  disabled={!on}
                  onClick={() => setOpen(expanded ? null : d)}
                >
                  <span className="title" style={on ? undefined : { color: 'var(--muted)' }}>
                    {DAY_NAMES[d]}
                  </span>
                  <span className="sub">
                    {on
                      ? `${formatTimeOfDay(time, { ampm: true })}${where ? `, ${where}` : ''}`
                      : 'No leave time'}
                  </span>
                </button>
                <Switch
                  on={on}
                  label={`${DAY_NAMES[d]} leave time`}
                  onChange={(v) => {
                    write(setDayOn(maps, d, v));
                    if (v) setOpen(d);
                  }}
                />
              </div>
              {expanded && (
                <div className="pair">
                  <label className="field">
                    <span className="label">Leave at</span>
                    <input
                      className="input"
                      type="time"
                      value={time}
                      onChange={(e) => {
                        const t = cleanTime(e.target.value);
                        if (t) write(setLeaveTime(maps, d, t));
                      }}
                    />
                  </label>
                  <SavedText
                    label="Going to"
                    value={where ?? ''}
                    maxLength={40}
                    placeholder="School"
                    valid={() => true}
                    onSave={(v) => write(setDestination(maps, d, v))}
                  />
                </div>
              )}
            </section>
          );
        })}
        <button
          type="button"
          className="btn sand"
          onClick={() => write(copyMondayToWeekdays(maps))}
        >
          Copy Monday to all weekdays
        </button>
        <section className="card">
          <h2>Morning window</h2>
          <p className="note">The countdown shows from the start of the window until leave time.</p>
          <div className="pair">
            {(['start', 'end'] as const).map((k) => (
              <label key={k} className="field">
                <span className="label">{k === 'start' ? 'Starts' : 'Ends'}</span>
                <input
                  className="input"
                  type="time"
                  value={morning[k]}
                  onChange={(e) => {
                    const t = cleanTime(e.target.value);
                    if (t) save(updateDoc(ref, { [`settings.morningWindow.${k}`]: t }));
                  }}
                />
              </label>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
