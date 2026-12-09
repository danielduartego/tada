import { useMemo, useState, type FormEvent } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { familyDoc, type Family } from '@tada/shared';
import { db } from '../lib/firebase';
import { timezones } from '../lib/format';
import type { FamilyData } from '../lib/live';
import { searchPlaces, type Place } from '../lib/places';
import { useSave } from '../lib/save';
import { Icon } from '../ui/Icon';
import { SavedText, SubHead } from '../ui/parts';

/** Family and location (AdminFamily.dc.html): name, timezone and the city for the weather. */
export function FamilyPage({ familyId, family }: FamilyData) {
  const save = useSave();
  const ref = doc(db, familyDoc(familyId));
  const tz = useMemo(() => timezones(), []);
  const zones = tz.all.includes(family.timezone) ? tz.all : [family.timezone, ...tz.all];

  return (
    <>
      <SubHead title="Family and location" back={{ page: 'settings' }} />
      <div className="body">
        <section className="card">
          <SavedText
            label="Family name"
            value={family.name}
            maxLength={60}
            onSave={(name) => save(updateDoc(ref, { name }))}
          />
          <label className="field">
            <span className="label">Timezone</span>
            <select
              className="input"
              value={family.timezone}
              onChange={(e) => save(updateDoc(ref, { timezone: e.target.value }))}
            >
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </label>
        </section>
        <section className="card">
          <h2>Privacy</h2>
          <p className="note">Voice answers are turned into text and deleted right away.</p>
        </section>
        <Location
          family={family}
          onPick={(p) =>
            save(updateDoc(ref, { location: { lat: p.lat, lon: p.lon, label: p.label } }))
          }
        />
      </div>
    </>
  );
}

function Location({ family, onPick }: { family: Family; onPick: (p: Place) => void }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await searchPlaces(q);
      setResults(r);
      if (r.length === 0)
        setError('No places found. Check the spelling, or try without the part after the comma.');
    } catch {
      setError("Couldn't search right now. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={(e) => void search(e)}>
      <h2>Location</h2>
      <p className="note">For the weather on the TV.</p>
      <div className="place">
        <span className="well sm ink">
          <Icon name="pin" size={22} />
        </span>
        {family.location?.label ?? 'Not set yet'}
      </div>
      <label className="field">
        <span className="label">Find your city</span>
        <span className="search-row">
          <input
            className="input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Kingston, ON"
            required
            minLength={2}
          />
          <button className="btn primary" disabled={busy}>
            {busy ? 'Searching…' : 'Search'}
          </button>
        </span>
      </label>
      <p className="note">Not listed? Add the province, state or country after a comma.</p>
      {error && <p className="error">{error}</p>}
      {results && results.length > 0 && (
        <ul className="results">
          {results.map((p) => (
            <li key={`${p.lat},${p.lon}`}>
              <button
                type="button"
                className="result"
                onClick={() => {
                  onPick(p);
                  setResults(null);
                  setQ('');
                }}
              >
                <span className="title">{p.label}</span>
                <span className="sub">{p.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
