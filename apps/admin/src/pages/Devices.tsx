import { useState, type FormEvent } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { DEFAULT_TV_NAME, SLOW_TV_TIP, deviceDoc, slowNotice } from '@tada/shared';
import { claimPairingCode } from '../lib/api';
import { db } from '../lib/firebase';
import { ago, errorText } from '../lib/format';
import { useFamilyDevices, useNow, type DeviceRow } from '../lib/live';
import { Icon } from '../ui/Icon';
import { SubHead } from '../ui/parts';

/**
 * TVs (AdminTVs.dc.html): pair a TV with the code it shows; list or unlink the family's TVs.
 * Under each TV, the slow-Firestick tip, highlighted after the TV reported it was slow
 * (TASK-027).
 */
export function Devices({ familyId, timeZone }: { familyId: string; timeZone: string }) {
  const devices = useFamilyDevices(familyId);
  const now = useNow();
  const [code, setCode] = useState('');
  const [name, setName] = useState(DEFAULT_TV_NAME);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const pair = async (e: FormEvent) => {
    e.preventDefault();
    if (code.replace(/[\s-]/g, '').length !== 6)
      return setMessage({ ok: false, text: 'Type the 6 letters and numbers the TV shows.' });
    setBusy(true);
    setMessage(null);
    try {
      const res = await claimPairingCode({ code, name });
      setMessage({ ok: true, text: `Paired "${res.name}". It switches over in a few seconds.` });
      setCode('');
    } catch (err) {
      setMessage({ ok: false, text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SubHead title="TVs" back={{ page: 'settings' }} />
      <div className="body">
        <form className="card" onSubmit={(e) => void pair(e)}>
          <h2>Pair a TV</h2>
          <p className="note">Open tada on the TV and type the code it shows.</p>
          <label className="field">
            <span className="label">Code</span>
            <input
              className="input code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABC 234"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={8}
              required
            />
          </label>
          <label className="field">
            <span className="label">TV name</span>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              required
            />
          </label>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Pairing…' : 'Pair TV'}
          </button>
          {message && <p className={message.ok ? 'ok' : 'error'}>{message.text}</p>}
        </form>

        <section className="card">
          <h2>Your TVs</h2>
          {devices === undefined ? (
            <p className="note">Loading…</p>
          ) : devices.length === 0 ? (
            <p className="note">No TVs yet.</p>
          ) : (
            devices.map((d) => <DeviceItem key={d.id} device={d} now={now} timeZone={timeZone} />)
          )}
        </section>
      </div>
    </>
  );
}

function DeviceItem({
  device,
  now,
  timeZone,
}: {
  device: DeviceRow;
  now: number;
  timeZone: string;
}) {
  const slow = slowNotice(device, now, timeZone);
  const [busy, setBusy] = useState(false);
  const unlink = async () => {
    if (!confirm(`Unlink "${device.name}"? It goes back to showing a pairing code.`)) return;
    setBusy(true);
    try {
      // Parents may only set familyId to null (firestore.rules).
      await updateDoc(doc(db, deviceDoc(device.id)), { familyId: null });
    } catch {
      setBusy(false);
      alert("Couldn't unlink. Try again.");
    }
  };
  return (
    <div className="tv-item">
      <div className="row">
        <span className="well sm">
          <Icon name="tv" size={22} />
        </span>
        <span className="grow">
          <span className="title">{device.name}</span>
          <span className="sub">Last seen {ago(device.lastSeenAt?.toMillis(), now)}</span>
        </span>
        <button type="button" className="pill danger" disabled={busy} onClick={() => void unlink()}>
          Unlink
        </button>
      </div>
      {slow ? (
        <p className="tv-tip slow" role="status">
          <strong>{slow}.</strong> {SLOW_TV_TIP}
        </p>
      ) : (
        <p className="tv-tip">{SLOW_TV_TIP}</p>
      )}
    </div>
  );
}
