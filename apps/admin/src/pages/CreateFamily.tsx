import { useMemo, useState, type FormEvent } from 'react';
import { BUDDY_SHAPES, KID_COLORS } from '@tada/shared';
import { createFamily } from '../lib/api';
import { errorText, timezones } from '../lib/format';
import { Buddy, Wordmark } from '../ui/brand';

/** Shown to a signed-in user who isn't in a family yet. */
export function CreateFamily() {
  const tz = useMemo(() => timezones(), []);
  const [name, setName] = useState('');
  const [timezone, setTimezone] = useState(tz.current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await createFamily({ name, timezone });
      // useMyFamilyId picks up the new member doc and switches screens.
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <main className="create">
      <header className="top">
        <Wordmark size={28} />
      </header>
      <header className="head">
        <h1>Create your family</h1>
        <p>This is the name on your TV and in this app.</p>
      </header>
      <form className="body" style={{ flex: 'none' }} onSubmit={(e) => void submit(e)}>
        <section className="card">
          <label className="field">
            <span className="label">Family name</span>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="The Smiths"
              maxLength={60}
              required
            />
          </label>
          <label className="field">
            <span className="label">Timezone</span>
            <select
              className="input"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            >
              {tz.all.map((z) => (
                <option key={z} value={z}>
                  {z.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </label>
        </section>
        <button className="btn primary" disabled={busy}>
          {busy ? 'Creating…' : 'Create family'}
        </button>
        {error && <p className="error">{error}</p>}
        <p className="note center">Next you add your kids and pair the TV.</p>
      </form>
      <div className="buddy-row" aria-hidden>
        {FACES_IN_ORDER.map((face, i) => (
          <Buddy key={face} shape={BUDDY_SHAPES[i]} color={KID_COLORS[i]!} face={face} size={64} />
        ))}
      </div>
    </main>
  );
}

/** The four buddies waking up, sleepy to joy (AdminCreateFamily.dc.html). */
const FACES_IN_ORDER = ['sleepy', 'waking', 'smile', 'joy'] as const;
