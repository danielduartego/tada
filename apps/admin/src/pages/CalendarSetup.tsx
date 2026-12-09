import { useState, type FormEvent } from 'react';
import { deleteField, doc, setDoc } from 'firebase/firestore';
import { isGoogleIcalUrl, privateCalendarDoc, type PrivateCalendar } from '@tada/shared';
import { useCalendarSync } from '../lib/calendarSync';
import { db } from '../lib/firebase';
import { useLiveDoc } from '../lib/live';
import { routeHash } from '../lib/routes';
import { Loading, SubHead } from '../ui/parts';

const BAD_URL =
  "That doesn't look like a Google Calendar secret address. It starts with https://calendar.google.com/calendar/ical/ and ends with basic.ics.";

const STEPS = [
  'Make a Google Calendar just for the kids.',
  "On a computer, open that calendar's Settings, then Integrate calendar.",
  'Copy the Secret address in iCal format and paste it here.',
];

/**
 * Kids calendar setup (AdminCalendarSetup.dc.html): the secret iCal address lives in
 * private/calendar (parents only; TVs can't read it). Saving or removing syncs at once.
 */
export function CalendarSetup({ familyId }: { familyId: string }) {
  const cal = useLiveDoc<PrivateCalendar>(privateCalendarDoc(familyId));
  const ref = doc(db, privateCalendarDoc(familyId));
  const [draft, setDraft] = useState<string | null>(null);
  const { busy, note, setNote, sync } = useCalendarSync();
  if (cal === undefined) return <Loading />;
  const saved = cal?.icalUrl ?? '';
  const value = draft ?? saved;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const url = value.trim();
    if (!isGoogleIcalUrl(url)) return setNote({ ok: false, text: BAD_URL });
    if (await sync(setDoc(ref, { icalUrl: url }, { merge: true }))) {
      setDraft(null);
      location.hash = routeHash({ page: 'calendar' });
    }
  };

  const remove = () => {
    if (!confirm('Remove the Kids calendar? Its events leave the TV.')) return;
    setDraft(null);
    void sync(setDoc(ref, { icalUrl: deleteField() }, { merge: true }), true);
  };

  return (
    <>
      <SubHead title="Kids calendar" back={{ page: 'calendar' }} />
      <form className="body" onSubmit={(e) => void submit(e)}>
        <section className="card">
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s}>
                <span className="step-n">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className="card">
          <label className="field">
            <span className="label">Secret iCal address</span>
            <input
              className="input"
              value={value}
              onChange={(e) => {
                setDraft(e.target.value);
                setNote(null);
              }}
              placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </label>
          {note && <p className={note.ok ? 'ok' : 'error'}>{note.text}</p>}
        </section>
        <button className="btn primary" disabled={busy || !value.trim() || value.trim() === saved}>
          {busy ? 'Saving…' : saved ? 'Save address' : 'Add calendar'}
        </button>
        <p className="note center">Only parents can see this address. The TV never reads it.</p>
        {saved && (
          <button type="button" className="btn danger" disabled={busy} onClick={remove}>
            Remove calendar
          </button>
        )}
      </form>
    </>
  );
}
